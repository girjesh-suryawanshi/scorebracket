import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

test.describe('Phase 02 Design System Showcase', () => {
  test('renders cleanly across all 6 viewports without overflow or console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto('/design-system');
      await expect(page.getByRole('heading', { name: 'TournamentOS Design System' })).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(hasOverflow, `Horizontal overflow detected at ${vp.width}x${vp.height}`).toBe(false);

      if (vp.width === 1440 || vp.width === 390) {
        await page.screenshot({
          path: `test-results/phase02-design-system-${vp.width}.png`,
          fullPage: false,
        });
      }
    }

    expect(consoleErrors).toEqual([]);
  });

  test('supports modal open/escape close, toast trigger, and DataTable state switches', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/design-system');

    await page.getByRole('button', { name: 'Open CDK Dialog' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: 'Trigger Toast' }).click();
    await expect(page.getByText('Design System Toast')).toBeVisible();

    await page.getByRole('button', { name: 'Empty', exact: true }).click();
    await expect(page.getByText('No records found')).toBeVisible();

    await page.getByRole('button', { name: 'Error', exact: true }).click();
    await expect(page.getByText('Sample network error occurred.')).toBeVisible();
  });
});
