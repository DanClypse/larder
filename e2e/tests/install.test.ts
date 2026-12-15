import { appendFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { copiedClientTest } from '../copied-client.ts';
import { expect, test } from '../fixtures.ts';

/** Budget for everything the service worker precaches (DESIGN Budgets, AC-41). */
const PRECACHE_BUDGET_BYTES = 2_000_000;

/** The fields of the web app manifest these tests read. */
interface Manifest {
  name?: unknown;
  short_name?: unknown;
  start_url?: unknown;
  display?: unknown;
  icons?: { src: string; sizes: string; type: string; purpose?: string }[];
}

/**
 * Opens a page and waits until the service worker is active and controls it, so the app shell
 * is precached.
 * @param page The test's page.
 * @param path Path to open first.
 */
async function openControlled(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // The first page load is not controlled; the next one is.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

test('AC-40: the web app manifest names Larder, opens in its own window and has icons', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/manifest.webmanifest');
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = (await response.json()) as Manifest;
  expect(manifest).toMatchObject({
    name: 'Larder',
    short_name: 'Larder',
    start_url: '/',
    display: 'standalone',
  });
  const icons = manifest.icons ?? [];
  for (const sizes of ['192x192', '512x512']) {
    expect(icons.some((icon) => icon.sizes === sizes && icon.type === 'image/png')).toBe(true);
  }
  expect(icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  // Every icon the manifest names is served.
  for (const icon of icons) {
    expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
  }
});

test('AC-40: Chromium finds the app installable', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium reports installability through CDP.');
  await openControlled(page, '/');
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as {
    installabilityErrors: { errorId: string }[];
  };
  expect(installabilityErrors).toEqual([]);
});

copiedClientTest(
  'AC-41, AC-64: after one online visit the app starts offline, under the same Content Security Policy',
  async ({ page, context, browserName, stopServer }) => {
    await openControlled(page, '/');
    // Firefox's offline switch fails navigations before the service worker sees them, which a
    // real offline device does not; there the server goes away instead.
    if (browserName === 'firefox') await stopServer();
    else await context.setOffline(true);

    const response = await page.goto('/');
    expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
    await expect(page.getByRole('heading', { level: 1, name: 'Larder' })).toBeVisible();

    // A deep link opens from the cache as well, and the client routes it.
    await page.goto('/no-such-view');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  },
);

test('AC-41: the precached app shell stays under 2 MB', async ({ page }) => {
  await openControlled(page, '/');
  const bytes = await page.evaluate(async () => {
    let total = 0;
    for (const name of await caches.keys()) {
      if (!name.includes('precache')) continue;
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        if (response) total += (await response.arrayBuffer()).byteLength;
      }
    }
    return total;
  });
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(PRECACHE_BUDGET_BYTES);
});

copiedClientTest(
  'RISK-06, AC-62: a new version waits until the person accepts the update prompt',
  async ({ page, clientDir, expectAccessible }) => {
    await openControlled(page, '/');
    const status = page.getByRole('status').filter({ hasText: 'new version' });
    await expect(status).toHaveCount(0);

    // The server now serves a changed service worker, as after an upgrade.
    appendFileSync(path.join(clientDir, 'sw.js'), '\n// next version\n');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });

    await expect(status).toContainText('A new version of Larder is ready.');
    await expectAccessible();
    // The page reloads only when the person chooses to update.
    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Update now' }).click();
    await reloaded;
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(status).toHaveCount(0);
    const waiting = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.waiting ?? null;
    });
    expect(waiting).toBeNull();
  },
);
