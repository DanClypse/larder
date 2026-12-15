import { expect, test } from '../fixtures.ts';

test('AC-07, AC-62, AC-64: a new instance opens the setup screen, with no WCAG 2.2 AA violations and no outside requests', async ({
  page,
  expectAccessible,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Set up Larder' })).toBeVisible();
  await expectAccessible();
});
