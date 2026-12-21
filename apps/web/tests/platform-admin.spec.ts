import { expect, test } from '@playwright/test';

const SCRATCH_DIR = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 18 Platform Super Administration', () => {
  test('blocks non-admin tenants from /admin, authenticates Super Admin, inspects/suspends/reactivates org, and verifies audit trail', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    const orgName = `Phase18 Tenant ${ts}`;
    const ownerEmail = `tenant-${ts}@shuttle.test`;

    // 1. Register normal ORG_OWNER and verify strict 403 + route guard blocking /admin
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(orgName);
    await page.getByLabel(/Administrator Name/i).fill('Tenant Owner');
    await page.getByLabel(/Work Email/i).fill(ownerEmail);
    await page.locator('#reg-password').fill('StrongPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9811111111');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    const meRes = await page.request.get('/api/v1/auth/me');
    expect(meRes.status()).toBe(200);
    const adminOverviewRes = await page.request.get('/api/v1/admin/overview');
    expect(adminOverviewRes.status()).toBe(403);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // 2. Log out and sign in as synthetic Platform Super Admin (dev profile seeder)
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.getByLabel(/Email address/i).fill('superadmin@tournamentos.local');
    await page.locator('#login-password').fill('DevSuperAdmin#2026!');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await expect(page.getByText('Global Platform Telemetry')).toBeVisible();
    await expect(page.getByText('Active Subscription Plan Distribution')).toBeVisible();
    await expect(page.getByText('PLATFORM_SUPER_ADMIN')).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: `${SCRATCH_DIR}/phase18-admin-overview-1440.png` });

    // 3. Navigate to Organizations, filter, inspect (audited), suspend, and reactivate
    await page.getByRole('link', { name: 'Organizations', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/organizations/);
    await page.getByPlaceholder(/Search name, slug, or country/i).fill(orgName);
    await expect(page.getByText(orgName)).toBeVisible();

    await page.getByRole('link', { name: 'Inspect' }).first().click();
    await expect(page).toHaveURL(/\/admin\/organizations\/[0-9a-f-]+/);
    await expect(page.getByText('Read-Only Support Access Audited')).toBeVisible();
    await expect(page.getByText('Contracted Subscription Snapshot')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/phase18-admin-org-detail-1440.png` });

    await page.getByPlaceholder('Suspension reason...').fill('Compliance verification drill');
    await page.getByRole('button', { name: 'Suspend' }).click();
    await expect(page.getByText('SUSPENDED', { exact: true })).toBeVisible();
    await expect(page.getByText('Compliance verification drill')).toBeVisible();

    await page.getByRole('button', { name: 'Reactivate Organization' }).click();
    await expect(page.getByText('ACTIVE', { exact: true }).first()).toBeVisible();

    // 4. Verify Plans, Transactions, Audit Logs & System Health views
    await page.getByRole('link', { name: 'Plans & Entitlements' }).click();
    await expect(page.getByText('Subscription Plan Catalog')).toBeVisible();
    await expect(page.getByText('DEV_PRO')).toBeVisible();

    await page.getByRole('link', { name: 'Audit Logs' }).click();
    await expect(page.getByText('PLATFORM_SUPPORT_ACCESS').first()).toBeVisible();
    await expect(page.getByText('PLATFORM_ORG_SUSPENDED').first()).toBeVisible();

    await page.getByRole('link', { name: 'System Health' }).click();
    await expect(page.getByText('UP', { exact: true })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
