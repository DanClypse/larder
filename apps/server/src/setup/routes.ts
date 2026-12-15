import { randomUUID } from 'node:crypto';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { applyOperation } from '@larder/domain';
import type { FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';
import { Type } from 'typebox';
import { hashPassword } from '../auth/password.js';
import { createSession, SESSION_COOKIE, SESSION_SECONDS } from '../auth/session.js';
import type { Config } from '../config.js';
import type { Database } from '../db/schema.js';
import { ApiError, ErrorBody } from '../errors.js';

/** Locations every new household starts with (AC-12). */
export const DEFAULT_LOCATIONS = ['Pantry', 'Fridge', 'Freezer'] as const;

/** Body of `POST /api/v1/setup`. */
export const SetupBody = Type.Object(
  {
    username: Type.String({ minLength: 3, maxLength: 32, pattern: '^[A-Za-z0-9._-]+$' }),
    password: Type.String({ minLength: 10, maxLength: 200 }),
    householdName: Type.String({ minLength: 1, maxLength: 200, pattern: '\\S' }),
  },
  { additionalProperties: false },
);

const SetupResult = Type.Object({
  account: Type.Object({ id: Type.String(), username: Type.String() }),
  household: Type.Object({ id: Type.String(), name: Type.String() }),
});

/**
 * Registers first-run setup (AC-07): `GET /api/v1/setup` says whether the instance still needs
 * it; `POST /api/v1/setup` creates the administrator account, a household with its default
 * locations, the owner membership (AC-01) and a session, all in one transaction. Once any
 * account exists, setup answers 409 `already_set_up`.
 * @param app The Fastify app.
 * @param db The database.
 * @param config Server configuration; the session cookie is `Secure` when the public URL is https.
 */
export function registerSetupRoutes(
  app: FastifyInstance,
  db: Kysely<Database>,
  config: Pick<Config, 'publicUrl'>,
): void {
  const typed = app.withTypeProvider<TypeBoxTypeProvider>();

  typed.get(
    '/api/v1/setup',
    { schema: { response: { 200: Type.Object({ needed: Type.Boolean() }) } } },
    async () => {
      const account = await db.selectFrom('accounts').select('id').limit(1).executeTakeFirst();
      return { needed: account === undefined };
    },
  );

  typed.post(
    '/api/v1/setup',
    { schema: { body: SetupBody, response: { 201: SetupResult, 409: ErrorBody } } },
    async (request, reply) => {
      const { username, password } = request.body;
      const householdName = request.body.householdName.trim();
      // Hash before the transaction: it is the slow part and needs no database.
      const passwordHash = await hashPassword(password);
      const now = new Date();
      const created = now.toISOString();
      const accountId = randomUUID();
      const householdId = randomUUID();

      const token = await db.transaction().execute(async (trx) => {
        const existing = await trx.selectFrom('accounts').select('id').limit(1).executeTakeFirst();
        if (existing !== undefined) {
          throw new ApiError(409, 'already_set_up', 'Larder is already set up. Sign in instead.');
        }
        await trx
          .insertInto('accounts')
          .values({
            id: accountId,
            username,
            password_hash: passwordHash,
            is_admin: 1,
            created_at: created,
          })
          .execute();
        await trx
          .insertInto('households')
          .values({ id: householdId, name: householdName, created_at: created })
          .execute();
        await trx
          .insertInto('memberships')
          .values({
            household_id: householdId,
            account_id: accountId,
            role: 'owner',
            created_at: created,
          })
          .execute();

        // Default locations are created through the same operations devices send, one household
        // sequence number each, so sync sees them like any other change.
        let seq = 0;
        for (const name of DEFAULT_LOCATIONS) {
          seq += 1;
          const result = applyOperation(
            undefined,
            {
              op: 'create',
              id: randomUUID(),
              deviceId: 'server',
              kind: 'location',
              recordId: randomUUID(),
              fields: { name },
            },
            seq,
          );
          if (result.status === 'rejected')
            throw new Error(`default location rejected: ${result.reason}`);
          await trx
            .insertInto('locations')
            .values({
              household_id: householdId,
              id: result.record.id,
              name,
              version: result.record.version,
              field_versions: JSON.stringify(result.record.fieldVersions),
              deleted_at: null,
            })
            .execute();
        }
        await trx.updateTable('households').set({ seq }).where('id', '=', householdId).execute();
        return createSession(trx, accountId, now);
      });

      void reply.setCookie(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.publicUrl?.protocol === 'https:',
        path: '/',
        maxAge: SESSION_SECONDS,
      });
      return reply.status(201).send({
        account: { id: accountId, username },
        household: { id: householdId, name: householdName },
      });
    },
  );
}
