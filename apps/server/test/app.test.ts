import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { buildApp, CONTENT_SECURITY_POLICY } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import type { Database } from '../src/db/schema.ts';
import { ApiError } from '../src/errors.ts';

const config = { ...loadConfig({}), logLevel: 'silent' as const };
let clientDir: string;
let app: FastifyInstance;
let db: Kysely<Database>;

beforeAll(async () => {
  // A stand-in for apps/web/dist: the app shell and one asset.
  clientDir = mkdtempSync(path.join(tmpdir(), 'larder-client-'));
  writeFileSync(path.join(clientDir, 'index.html'), '<!doctype html><title>Larder</title>');
  mkdirSync(path.join(clientDir, 'assets'));
  writeFileSync(path.join(clientDir, 'assets', 'app.js'), 'export {};');
  db = await openDatabase<Database>({ path: ':memory:' });
  app = await buildApp({ config, db, clientDir });
  app.get('/api/v1/test/expected-error', () => {
    throw new ApiError(409, 'conflict', 'Planted conflict.');
  });
  app.get('/api/v1/test/unexpected-error', () => {
    throw new Error('secret detail');
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await db.destroy();
  rmSync(clientDir, { recursive: true, force: true });
});

describe('API', () => {
  test('D-07: GET /api/v1/health answers ok with the protocol version', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', protocol: 1 });
  });

  test('D-07: an unknown API path is a 404 with an error code, not the app shell', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/nothing-here' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      code: 'not_found',
      message: 'No route for GET /api/v1/nothing-here.',
    });
  });

  test('D-07: an ApiError becomes its status and code', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/test/expected-error' });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: 'conflict', message: 'Planted conflict.' });
  });

  test('D-07: an unexpected error is a 500 that does not leak its message', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/test/unexpected-error' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      code: 'internal_error',
      message: 'Something went wrong on the server.',
    });
  });
});

describe('client', () => {
  test('D-14: static files of the built client are served from the same origin', async () => {
    const response = await app.inject({ method: 'GET', url: '/assets/app.js' });
    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('export {};');
  });

  test('D-14: a client route that is not a file gets the app shell', async () => {
    const response = await app.inject({ method: 'GET', url: '/inventory?location=fridge' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toMatch(/^text\/html/u);
    expect(response.body).toContain('<title>Larder</title>');
  });
});

describe('security headers', () => {
  test.each(['/api/v1/health', '/', '/assets/app.js', '/api/v1/nothing-here'])(
    'AC-64, RISK-09: %s carries the Content Security Policy that allows only the Larder origin',
    async (url) => {
      const response = await app.inject({ method: 'GET', url });
      expect(response.headers['content-security-policy']).toBe(CONTENT_SECURITY_POLICY);
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['referrer-policy']).toBe('no-referrer');
    },
  );

  test('AC-64, RISK-09: the policy names no host other than self', () => {
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https?:|\*/u);
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
  });
});
