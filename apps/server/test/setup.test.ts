import type { FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/app.ts';
import { hashPassword, verifyPassword } from '../src/auth/password.ts';
import { hashToken, SESSION_COOKIE } from '../src/auth/session.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import type { Database } from '../src/db/schema.ts';

const PASSWORD = 'correct horse battery';
const body = { username: 'alex', password: PASSWORD, householdName: 'Home' };

let db: Kysely<Database>;
let app: FastifyInstance;

async function start(publicUrl?: string) {
  const config = {
    ...loadConfig(publicUrl === undefined ? {} : { LARDER_PUBLIC_URL: publicUrl }),
    logLevel: 'silent' as const,
  };
  app = await buildApp({ config, db });
  await app.ready();
}

function setup(payload: object = body) {
  return app.inject({ method: 'POST', url: '/api/v1/setup', payload });
}

beforeEach(async () => {
  db = await openDatabase<Database>({ path: ':memory:' });
});

afterEach(async () => {
  await app.close();
  await db.destroy();
});

describe('first-run setup', () => {
  test('AC-07: a new instance needs setup, and no longer does after it', async () => {
    await start();
    const before = await app.inject({ method: 'GET', url: '/api/v1/setup' });
    expect(before.json()).toEqual({ needed: true });
    expect((await setup()).statusCode).toBe(201);
    const after = await app.inject({ method: 'GET', url: '/api/v1/setup' });
    expect(after.json()).toEqual({ needed: false });
  });

  test('AC-07, AC-01: setup creates the administrator, owner of the new household', async () => {
    await start();
    const response = await setup();
    expect(response.statusCode).toBe(201);
    const result = response.json<{
      account: { id: string; username: string };
      household: { id: string; name: string };
    }>();
    expect(result.account.username).toBe('alex');
    expect(result.household.name).toBe('Home');

    const account = await db.selectFrom('accounts').selectAll().executeTakeFirstOrThrow();
    expect(account).toMatchObject({ id: result.account.id, username: 'alex', is_admin: 1 });
    const memberships = await db.selectFrom('memberships').selectAll().execute();
    expect(memberships).toEqual([
      expect.objectContaining({
        household_id: result.household.id,
        account_id: result.account.id,
        role: 'owner',
      }),
    ]);
  });

  test('AC-12: the new household has Pantry, Fridge and Freezer as synced records', async () => {
    await start();
    await setup();
    const locations = await db
      .selectFrom('locations')
      .select(['name', 'version', 'field_versions'])
      .orderBy('version')
      .execute();
    expect(locations).toEqual([
      { name: 'Pantry', version: 1, field_versions: '{"name":1}' },
      { name: 'Fridge', version: 2, field_versions: '{"name":2}' },
      { name: 'Freezer', version: 3, field_versions: '{"name":3}' },
    ]);
    const household = await db.selectFrom('households').select('seq').executeTakeFirstOrThrow();
    expect(household.seq).toBe(3);
  });

  test('AC-07: setup runs only once, also when two requests arrive together', async () => {
    await start();
    const results = await Promise.all([setup(), setup({ ...body, username: 'sam' })]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const refused = results.find((r) => r.statusCode === 409);
    expect(refused?.json()).toMatchObject({ code: 'already_set_up' });
    expect(await db.selectFrom('accounts').select('id').execute()).toHaveLength(1);
    expect(await db.selectFrom('households').select('id').execute()).toHaveLength(1);
  });

  test('AC-69: neither the password nor the session token is stored in plain text', async () => {
    await start();
    const response = await setup();
    const cookie = response.cookies.find((c) => c.name === SESSION_COOKIE);
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    const token = cookie?.value ?? '';
    expect(token.length).toBeGreaterThanOrEqual(43);

    const account = await db.selectFrom('accounts').selectAll().executeTakeFirstOrThrow();
    expect(account.password_hash).not.toContain(PASSWORD);
    expect(account.password_hash).toMatch(/^scrypt\$32768\$8\$1\$/u);
    expect(await verifyPassword(PASSWORD, account.password_hash)).toBe(true);

    const sessions = await db.selectFrom('sessions').selectAll().execute();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.token_hash).toBe(hashToken(token));
    expect(JSON.stringify(sessions)).not.toContain(token);
  });

  test('AC-69: the session cookie is Secure when the public URL is https', async () => {
    await start('https://larder.example.org');
    const cookie = (await setup()).cookies.find((c) => c.name === SESSION_COOKIE);
    expect(cookie?.secure).toBe(true);
  });

  test('RISK-11: invalid setup input is refused and stores nothing', async () => {
    await start();
    const invalid = [
      { ...body, password: 'short' },
      { ...body, username: 'a b' },
      { ...body, householdName: '   ' },
      { username: 'alex', password: PASSWORD },
    ];
    for (const payload of invalid) {
      const response = await setup(payload);
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ code: 'invalid_request' });
    }
    expect(await db.selectFrom('accounts').select('id').execute()).toEqual([]);
  });
});

describe('password hashing', () => {
  test('AC-69: a wrong password or a malformed hash does not verify', async () => {
    const hash = await hashPassword(PASSWORD);
    expect(await verifyPassword('wrong password!', hash)).toBe(false);
    expect(await verifyPassword(PASSWORD, 'plain')).toBe(false);
    expect(await hashPassword(PASSWORD)).not.toBe(hash);
  });
});
