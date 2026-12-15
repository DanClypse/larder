import { expect, test } from '../fixtures.ts';

test('AC-62, AC-64: the home page has its heading, no WCAG 2.2 AA violations and no outside requests', async ({
  page,
  expectAccessible,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Larder' })).toBeVisible();
  await expectAccessible();
});
