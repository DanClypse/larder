import { expect, test } from '../fixtures.ts';

test.describe('AC-64 harness: requests to other hosts', () => {
  test.use({ allowOutsideRequests: true });

  // A blank page has no Content Security Policy, so the request reaches the fixture; on Larder's
  // own pages the policy blocks it first (see csp.test.ts).
  test('are blocked and recorded', async ({ page, outsideRequests }) => {
    await page.setContent('<p>Network test</p>');
    const reached = await page.evaluate(async () => {
      try {
        await fetch('https://example.com/larder-network-test');
        return true;
      } catch {
        return false;
      }
    });
    expect(reached).toBe(false);
    expect(outsideRequests).toEqual(['https://example.com/larder-network-test']);
  });
});

test('AC-62 harness: the axe check reports a planted violation', async ({ page, scanA11y }) => {
  await page.goto('/');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">',
    );
  });
  const ids = (await scanA11y()).map((v) => v.id);
  expect(ids).toContain('image-alt');
});
