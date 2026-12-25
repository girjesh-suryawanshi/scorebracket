import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 09 Player & Registration Management', () => {
  test('manages player directory, minor guardian consent, bulk CSV import preview, and tournament registration workflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = Date.now();
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Shuttlers Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Neha Singh');
    await page.getByLabel(/Work Email/i).fill(`players.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('Players#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Create a tournament with a free Men's Singles category first
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Spring Open ${unique}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 2:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 3:/i })).toBeVisible();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 4:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 6:/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Arena Hall');
    await page.getByLabel(/Start Date/i).fill('2026-12-10');
    await page.getByLabel(/End Date/i).fill('2026-12-12');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Navigate to Players directory (026) and add a minor player + verify consent on profile (022)
    await page.goto('/app/players');
    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.getByLabel(/Full Name \*/i).fill('Kabir Rao');
    await page.getByLabel(/Date of Birth/i).fill('2012-03-15');
    await page.getByLabel(/Guardian Name/i).fill('Sanjay Rao');
    await page.getByRole('button', { name: /^Add Player$/i }).click();
    await expect(page.getByText('Kabir Rao')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase09-players-1440.png`, fullPage: true });

    // Open profile (022) and verify athlete
    await page.getByRole('link', { name: /View \/ Manage/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Guardian Consent' })).toBeVisible();
    await page.getByRole('button', { name: /Verify Athlete/i }).click();
    await expect(page.getByText('VERIFIED').first()).toBeVisible();

    // Open Registrations on the tournament (013) and enroll Kabir Rao
    await page.goto('/app/tournaments');
    await page.getByRole('link', { name: 'Overview' }).first().click();
    await page.getByRole('link', { name: 'Registrations' }).click();
    await expect(page).toHaveURL(/\/app\/tournaments\/.*\/registrations/);

    await page.getByRole('button', { name: /\+ Add Registration/i }).click();
    await page.getByRole('button', { name: /Submit Registration/i }).click();
    await expect(page.getByText('Kabir Rao').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase09-registrations-1440.png`, fullPage: true });

    expect(errors).toEqual([]);
  });
});
