import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 08 Tournament Management', () => {
  test('walks through 8-step creation wizard, categories, overview, and duplication cleanly', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = Date.now();
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Shuttle Ops ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Raj Kulkarni');
    await page.getByLabel(/Work Email/i).fill(`tourn.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('Tourney#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('link', { name: /\+ Create Tournament/i }).click();
    await expect(page).toHaveURL(/\/app\/tournaments\/new/);

    // Step 1: Basic Info
    await page.getByLabel(/Tournament Name/i).fill(`Pune District Open ${unique}`);
    await page.screenshot({ path: `${SCRATCH}/phase08-wizard-1440.png`, fullPage: true });
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 2: Competition Level & Type
    await expect(page.getByRole('heading', { name: /Step 2: Competition Level/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 3: Sports & Categories
    await expect(page.getByRole('heading', { name: /Step 3: Sports & Competition Categories/i })).toBeVisible();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 4 -> 5 -> 6 (Venue & Dates) -> 7 (Draw Format) -> 8 (Review & Publish)
    await expect(page.getByRole('heading', { name: /Step 4: Tournament Rules/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 5: Player Registration/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 6: Venue, Courts/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Balewadi Sports Complex');
    await page.getByLabel(/City/i).fill('Pune');
    await page.getByLabel(/Start Date/i).fill('2026-12-10');
    await page.getByLabel(/End Date/i).fill('2026-12-14');
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 7: Draw & Competition Format/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 8: Review & Publish
    await expect(page.getByRole('heading', { name: /Step 8: Review & Publish/i })).toBeVisible();
    await expect(page.getByText(/All required fields and categories are complete/i)).toBeVisible();
    await page.getByRole('button', { name: /Publish Tournament/i }).click();

    // Lands on Overview matching 041
    await expect(page).toHaveURL(/\/app\/tournaments\/.*\/overview/);
    await expect(page.getByText('PUBLISHED').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase08-overview-1440.png`, fullPage: true });

    // Categories screen matching 009
    await page.getByRole('link', { name: /\+ Manage Categories/i }).click();
    await expect(page).toHaveURL(/\/app\/tournaments\/.*\/categories/);
    await page.getByLabel(/Category Name/i).fill("Women's Doubles (U19)");
    await page.getByLabel(/Discipline/i).selectOption('WD');
    await page.getByRole('button', { name: /Save Category/i }).click();
    await expect(page.getByText("Women's Doubles (U19)")).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase08-categories-1440.png`, fullPage: true });

    // Duplicate check from list page
    await page.goto('/app/tournaments');
    await page.getByRole('button', { name: 'Duplicate' }).first().click();
    await expect(page.getByRole('heading', { name: /\(Copy\)/ })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
