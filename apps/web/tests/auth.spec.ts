import { expect, test } from '@playwright/test';

test.describe('Phase 04 Authentication & Onboarding', () => {
  test('registers organization, completes onboarding, logs out, and logs back in', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const email = `p4auth.${unique}@shuttle.test`;

    // Unauthenticated guard check
    await page.goto('/app/dashboard');
    await expect(page).toHaveURL(/\/auth\/login/);
    await page.screenshot({ path: 'test-results/phase04-login-1440.png', fullPage: false });

    // Registration screen (003 reference)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/auth/register');
    await expect(page.getByRole('heading', { name: 'Create Your Organization' })).toBeVisible();
    await page.screenshot({ path: 'test-results/phase04-register-1440.png', fullPage: false });

    await page.getByLabel(/Organization Name/i).fill(`Deccan Badminton ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Sneha Patil');
    await page.getByLabel(/Work Email/i).fill(email);
    await page.locator('#reg-password').fill('Shuttle#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();

    // Redirects to onboarding
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await expect(page.getByRole('heading', { name: 'Complete Organization Onboarding' })).toBeVisible();
    await page.getByLabel(/Organization Type/i).selectOption('ACADEMY');
    await page.getByRole('button', { name: /Complete Setup/i }).click();

    // Lands on protected dashboard
    await expect(page).toHaveURL(/\/app\/dashboard/);
    await expect(page.getByText(/Welcome( back)?, Sneha Patil/i)).toBeVisible();
    await expect(page.getByText(/ACADEMY/i)).toBeVisible();

    // Logout & re-login
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.getByLabel(/Email address/i).fill(email);
    await page.locator('#login-password').fill('Shuttle#2026');
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL(/\/app\/dashboard/);
    await expect(page.getByText(/Welcome( back)?, Sneha Patil/i)).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
