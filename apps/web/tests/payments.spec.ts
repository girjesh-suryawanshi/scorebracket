import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 10 Payments & Financial Management', () => {
  test('collects paid registration fee via server-verified checkout, displays ledger, and issues refund', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Finance Shuttle ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Deshmukh');
    await page.getByLabel(/Work Email/i).fill(`p10fin.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('Finance#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Create tournament + category (INR 499)
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Payment Open ${unique}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByLabel(/Primary Venue Name/i).fill('Sports Complex');
    await page.getByLabel(/Start Date/i).fill('2026-12-10');
    await page.getByLabel(/End Date/i).fill('2026-12-12');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Create adult player
    await page.goto('/app/players');
    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.getByLabel(/Full Name \*/i).fill('Rohan Deshpande');
    await page.getByRole('button', { name: /^Add Player$/i }).click();
    await expect(page.getByText('Rohan Deshpande')).toBeVisible();

    // Register -> click Collect Entry Fee Online -> verify signature on checkout
    await page.goto('/app/tournaments');
    await page.getByRole('link', { name: 'Overview' }).first().click();
    await page.getByRole('link', { name: 'Registrations' }).click();
    await page.getByRole('button', { name: /\+ Add Registration/i }).click();
    await page.getByRole('button', { name: /Submit Registration/i }).click();
    await expect(page.getByRole('button', { name: /Collect Entry Fee Online/i })).toBeVisible();
    await page.getByRole('button', { name: /Collect Entry Fee Online/i }).click();

    await expect(page).toHaveURL(/\/app\/checkout\//);
    await page.getByRole('button', { name: /Authorize & Verify Payment/i }).click();
    await expect(page.getByText(/Payment verified and captured cleanly/i)).toBeVisible();

    // Navigate to Payments Dashboard (002) and issue partial refund
    await page.getByRole('link', { name: /Return to Payments Dashboard/i }).click();
    await expect(page).toHaveURL(/\/app\/payments/);
    await expect(page.getByText('PAID').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase10-payments-1440.png`, fullPage: true });

    await page.getByRole('button', { name: 'Refund', exact: true }).first().click();
    await page.getByLabel(/Refund Amount/i).fill('100');
    await page.getByLabel(/Reason/i).fill('Early bird adjustment');
    await page.getByRole('button', { name: /Process Refund/i }).click();
    await expect(page.getByText('Refund processed cleanly.')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
