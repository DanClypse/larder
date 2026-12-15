import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from './fixtures.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/**
 * Larder's `test` with its own server per test, on an empty data directory, for flows that
 * change instance state such as first-run setup. Pages open on that server: `baseURL` points
 * at it, so the AC-64 network check treats it as the Larder host.
 */
export const freshTest = test.extend({
  // Playwright reads fixture dependencies from the first parameter; this one needs none.
  // eslint-disable-next-line no-empty-pattern
  baseURL: async ({}, use, testInfo) => {
    const dataDir = mkdtempSync(path.join(tmpdir(), 'larder-e2e-fresh-'));
    // One port per parallel worker, away from the shared server on 4173.
    const port = 4300 + testInfo.parallelIndex;
    const server = spawn(process.execPath, ['apps/server/dist/main.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        LARDER_PORT: String(port),
        LARDER_DATA_DIR: dataDir,
        LARDER_LOG_LEVEL: 'warn',
      },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const exited = new Promise((resolve) => server.once('exit', resolve));
    const url = `http://localhost:${String(port)}`;

    // Wait up to 10 s for the health check.
    let healthy = false;
    for (let i = 0; i < 100 && !healthy; i += 1) {
      healthy = await fetch(`${url}/api/v1/health`).then(
        (r) => r.ok,
        () => false,
      );
      if (!healthy) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!healthy) throw new Error(`The fresh Larder server on port ${String(port)} did not start.`);

    await use(url);

    server.kill();
    await exited;
    rmSync(dataDir, { recursive: true, force: true });
  },
});
