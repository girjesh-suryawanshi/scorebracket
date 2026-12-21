import { expect, test } from '@playwright/test';

test('renders TournamentOS foundation status and live backend data without console errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/foundation');

  await expect(page.getByRole('heading', { name: /TournamentOS Foundation/i })).toBeVisible();
  await expect(page.getByText('API: connected')).toBeVisible();
  await expect(page.getByText('Badminton (BADMINTON)')).toBeVisible();

  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(desktopOverflow).toBe(false);

  await page.setViewportSize({ width: 360, height: 800 });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(mobileOverflow).toBe(false);

  expect(consoleErrors).toEqual([]);
});
