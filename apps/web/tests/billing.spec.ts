import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 06 Subscriptions & Entitlements', () => {
  test('displays database-driven plans, activates plan, views usage & invoice', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pricing');
    await expect(page.getByText('Professional (Dev Synthetic)')).toBeVisible({ timeout: 10000 });

    const unique = Date.now();
    const email = `billing.${unique}@shuttle.test`;

    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Billing Org ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Vikram Rao');
    await page.getByLabel(/Work Email/i).fill(email);
    await page.locator('#reg-password').fill('Billing#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/app/billing/plans');
    await expect(page.getByRole('heading', { name: 'Subscription Plans' })).toBeVisible();
    await expect(page.getByText('Professional (Dev Synthetic)')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase06-billing-plans-1440.png`, fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCRATCH}/phase06-billing-plans-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByRole('button', { name: 'Select Plan' }).nth(1).click();
    await expect(page).toHaveURL(/\/app\/billing\/subscription/);
    await expect(page.getByText('Professional (Dev Synthetic)')).toBeVisible();
    await expect(page.getByText('active_tournaments')).toBeVisible();

    await page.goto('/app/billing/invoices');
    await expect(page.getByRole('heading', { name: 'Subscription Invoices' })).toBeVisible();
    await expect(page.getByText('299900')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
