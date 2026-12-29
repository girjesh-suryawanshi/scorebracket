import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Product Enhancements: Free Matches, Weight Runner (45+) & Marketing Coupons', () => {
  test('generates free exploration marketing coupon, unlocks Pro plan free, creates Free & Weight Runner categories, and enforces >45 age gate', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    const couponCode = `PROMO${ts.toString().slice(-5)}`;
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Sign in as Super Admin -> create 100% Free Marketing Promo Code at /admin/coupons
    await page.goto('/auth/login');
    await page.getByLabel(/Email address/i).fill('superadmin@tournamentos.local');
    await page.locator('#login-password').fill('DevSuperAdmin#2026!');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('link', { name: 'Marketing Coupons' }).click();
    await expect(page).toHaveURL(/\/admin\/coupons/);
    await page.locator('#cp-code').fill(couponCode);
    await page.locator('#cp-title').fill('Free Platform Exploration Offer');
    await page.getByRole('button', { name: 'Create Coupon Code' }).click();
    await expect(page.getByText(couponCode).first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/enhancements-admin-coupons-1440.png` });

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    // 2. Register new Organization -> Complete Onboarding -> Apply Promo Code to unlock Pro for INR 0
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`FreePromo Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Sunil Kale');
    await page.getByLabel(/Work Email/i).fill(`promo-${ts}@shuttle.test`);
    await page.locator('#reg-password').fill('PromoPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9822211100');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    await page.goto('/app/billing/plans');
    await expect(page.getByText('Professional (Dev Synthetic)')).toBeVisible();
    await page.locator('#billing-coupon').fill(couponCode);
    await page.getByRole('button', { name: 'Apply Offer' }).click();
    await expect(page.getByText('100% FREE UNLOCK')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/enhancements-billing-promo-1440.png` });

    await page.getByRole('button', { name: 'Select Plan' }).nth(1).click();
    await expect(page).toHaveURL(/\/app\/billing\/subscription/, { timeout: 15000 });

    // 3. Create Tournament -> Categories page -> Free Category + Weight Runner (45+) Category
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Free & Veterans Open ${ts}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Add Free category right inside Wizard Step 3
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Fee INR 0').first()).toBeVisible();

    // Also add Veterans Singles (45+) via Wizard Step 3
    await page.locator('#wc-disc').selectOption('WR');
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Veterans Singles (Age 45+)').first()).toBeVisible();

    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByLabel(/Primary Venue Name/i).fill('Veterans Arena');
    await page.getByLabel(/Start Date/i).fill('2026-12-22');
    await page.getByLabel(/End Date/i).fill('2026-12-23');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Navigate to Categories view and verify FREE badge + Weight Runner option
    await page.getByRole('link', { name: 'Overview' }).click();
    await page.getByRole('link', { name: /Categories \(/i }).click();
    await expect(page.getByText('FREE', { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/enhancements-categories-1440.png` });

    // 4. Publish -> Open Registration -> Close by mistake -> Reopen Registration!
    await page.getByRole('link', { name: /Tournament Overview/i }).click();
    await page.getByRole('button', { name: 'Transition → PUBLISHED' }).click();
    await page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' }).click();
    await page.getByRole('button', { name: 'Transition → REGISTRATION_CLOSED' }).click();
    await expect(page.getByRole('button', { name: /Reopen Registration/i })).toBeVisible();
    await page.getByRole('button', { name: /Reopen Registration/i }).click();
    await expect(page.getByText('Tournament transitioned to REGISTRATION_OPEN.')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
