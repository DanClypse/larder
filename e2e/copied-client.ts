import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp, loadConfig, openDatabase, type Database } from '@larder/server';
import { test } from './fixtures.ts';

const BUILT_CLIENT = fileURLToPath(new URL('../apps/web/dist/', import.meta.url));

/** Fixtures of {@link copiedClientTest}. */
export interface CopiedClientFixtures {
  /** Directory of the test's own copy of the built client; the test may change its files. */
  clientDir: string;
  /** Stops the test's server, so the browser can no longer reach it. Safe to call twice. */
  stopServer: () => Promise<void>;
}

/** The running server behind {@link copiedClientTest}. */
interface RunningServer {
  /** Origin the pages open. */
  url: string;
  /** Closes the server and its database once. */
  stop: () => Promise<void>;
}

/**
 * Larder's `test` with its own server, in the test's process, serving a copy of the built
 * client, so a test can change client files as a new release would (RISK-06). The database is
 * in memory. `baseURL` points at this server, so the AC-64 network check treats it as the
 * Larder host.
 */
export const copiedClientTest = test.extend<CopiedClientFixtures & { server: RunningServer }>({
  // Playwright reads fixture dependencies from the first parameter; this one needs none.
  // eslint-disable-next-line no-empty-pattern
  clientDir: async ({}, use) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'larder-e2e-client-'));
    cpSync(BUILT_CLIENT, dir, { recursive: true });
    await use(dir);
    rmSync(dir, { recursive: true, force: true });
  },
  server: async ({ clientDir }, use) => {
    const config = loadConfig({ LARDER_LOG_LEVEL: 'warn' });
    const db = await openDatabase<Database>({ path: ':memory:' });
    const app = await buildApp({ config, db, clientDir });
    // Port 0 lets the system pick a free port.
    const url = await app.listen({ host: '127.0.0.1', port: 0 });
    let stopped: Promise<void> | undefined;
    const stop = (): Promise<void> => {
      stopped ??= app.close().then(() => db.destroy());
      return stopped;
    };
    await use({ url: url.replace('127.0.0.1', 'localhost'), stop });
    await stop();
  },
  baseURL: async ({ server }, use) => {
    await use(server.url);
  },
  stopServer: async ({ server }, use) => {
    await use(server.stop);
  },
});
