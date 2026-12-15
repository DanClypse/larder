import { expect } from '../fixtures.ts';
import { freshTest as test } from '../fresh-server.ts';

test('AC-07, AC-01, AC-62: a new instance opens setup, which creates the household', async ({
  page,
  expectAccessible,
}) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/setup$/u);
  await expect(page.getByRole('heading', { level: 1, name: 'Set up Larder' })).toBeVisible();
  await expectAccessible();

  await page.getByLabel('Username').fill('alex');
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByLabel('Household name').fill('Home');
  await page.getByRole('button', { name: 'Set up Larder' }).click();

  const welcome = page.getByRole('heading', { level: 1, name: 'Welcome to Home' });
  await expect(welcome).toBeVisible();
  await expect(welcome).toBeFocused();
  await expect(page.getByText('the owner of this household')).toBeVisible();
  await expectAccessible();

  // Setup runs once: afterwards, /setup leads home.
  await page.goto('/setup');
  await expect(page).toHaveURL(/\/$/u);
  await expect(page.getByRole('heading', { level: 1, name: 'Larder' })).toBeVisible();
});

test('AC-07, AC-62: setup names each field that needs fixing', async ({
  page,
  expectAccessible,
}) => {
  await page.goto('/setup');
  await page.getByLabel('Username').fill('a b');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Set up Larder' }).click();

  await expect(page.getByText('Use only letters, digits, dots')).toBeVisible();
  await expect(page.getByText('Enter a password of at least 10 characters.')).toBeVisible();
  await expect(page.getByText('Enter a name for the household.')).toBeVisible();
  await expect(page.getByLabel('Username')).toHaveAttribute('aria-invalid', 'true');
  await expectAccessible();
});

test('AC-63: setup works with the keyboard alone', async ({ page }) => {
  await page.goto('/setup');
  await expect(page.getByRole('heading', { level: 1, name: 'Set up Larder' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Username')).toBeFocused();
  await page.keyboard.type('alex');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Password')).toBeFocused();
  await page.keyboard.type('correct horse battery');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Household name')).toBeFocused();
  await page.keyboard.type('Home');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Set up Larder' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Home' })).toBeFocused();
});
