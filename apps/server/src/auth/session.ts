import { createHash, randomBytes } from 'node:crypto';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';

/** Name of the cookie that carries the session token. */
export const SESSION_COOKIE = 'larder_session';

/** How long a session lasts, in seconds (30 days). */
export const SESSION_SECONDS = 30 * 24 * 60 * 60;

/**
 * Hashes a session token for storage and lookup; the token itself is never stored (AC-69).
 * @param token The token from the cookie.
 * @returns SHA-256 of the token, in hex.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Starts a session for an account.
 * @param db The database or an open transaction.
 * @param accountId Account that signed in.
 * @param now The current time.
 * @returns The new session token (32 random bytes, base64url) for the cookie.
 */
export async function createSession(
  db: Kysely<Database>,
  accountId: string,
  now: Date,
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db
    .insertInto('sessions')
    .values({
      token_hash: hashToken(token),
      account_id: accountId,
      created_at: now.toISOString(),
      expires_at: new Date(now.getTime() + SESSION_SECONDS * 1000).toISOString(),
    })
    .execute();
  return token;
}
