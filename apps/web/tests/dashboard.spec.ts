import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 07 Organization Administration', () => {
  test('renders scoped dashboard KPIs, search dialog, settings update, and notifications feed cleanly across viewports', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const email = `p7dash.${unique}@shuttle.test`;

    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Pune Admin ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Girjesh Sharma');
    await page.getByLabel(/Work Email/i).fill(email);
    await page.locator('#reg-password').fill('AdminPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole('heading', { name: /Command Center for Badminton Tournaments/i })).toBeVisible();
    await expect(page.getByText('Total Tournaments')).toBeVisible();
    await expect(page.getByText('Registered Players')).toBeVisible();
    await expect(page.getByText('Recent Organization Activity')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase07-dashboard-1440.png`, fullPage: true });

    // Mobile viewport check (sidebar must be hidden behind toggle, zero horizontal overflow)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SCRATCH}/phase07-dashboard-390.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Global Cmd/Ctrl+K search dialog finds active org member
    await page.getByRole('button', { name: /Search members/i }).click();
    const searchDialog = page.getByRole('dialog');
    await expect(searchDialog.getByRole('heading', { name: 'Search Workspace' })).toBeVisible();
    await searchDialog.getByLabel('Global workspace search input').fill('Girjesh');
    await expect(searchDialog.getByText('Girjesh Sharma')).toBeVisible();
    await page.keyboard.press('Escape');

    // Notifications page reflects onboarding notification and mark-all-read
    await page.goto('/app/notifications');
    await expect(page.getByText('Organization workspace configured')).toBeVisible();
    await page.getByRole('button', { name: /Mark All Read/i }).click();
    await expect(page.getByText('READ', { exact: true }).first()).toBeVisible();

    // Organization settings update persists to DB
    await page.goto('/app/settings');
    await page.getByLabel(/Organization Name/i).fill(`Updated Pune ${unique}`);
    await page.getByLabel(/Timezone/i).selectOption('Asia/Singapore');
    await page.getByRole('button', { name: /Save Settings/i }).click();
    await expect(page.getByText('Organization settings updated.')).toBeVisible();

    await page.goto('/app/dashboard');
    await expect(page.getByText(`Updated Pune ${unique}`)).toBeVisible();

    expect(errors).toEqual([]);
  });
});
