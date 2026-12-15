import { expect, test } from '../fixtures.ts';

test('AC-64, RISK-09: the client runs under a Content Security Policy that allows only the Larder origin', async ({
  page,
}) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/iu.test(message.text())) violations.push(message.text());
  });
  const response = await page.goto('/setup');
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
  // The setup form uses React Aria Components, which must run without inline styles or scripts.
  await expect(page.getByRole('heading', { level: 1, name: 'Set up Larder' })).toBeVisible();
  await page.getByRole('button', { name: 'Set up Larder' }).click();
  await expect(page.getByText('Enter a name for the household.')).toBeVisible();
  expect(violations).toEqual([]);
});

test('AC-64, RISK-09: a script on a Larder page cannot reach another host', async ({ page }) => {
  await page.goto('/');
  const reached = await page.evaluate(async () => {
    try {
      await fetch('https://example.com/larder-csp-test');
      return true;
    } catch {
      return false;
    }
  });
  // The policy refuses the request in the browser, so the network fixture sees none.
  expect(reached).toBe(false);
});

test('D-14: a deep link loads the app shell from the server, and the client routes it', async ({
  page,
}) => {
  await page.goto('/no-such-view');
  await expect(page.getByRole('banner')).toContainText('Larder');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
});
