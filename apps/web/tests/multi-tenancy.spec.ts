import { expect, test } from '@playwright/test';

test.describe('Phase 05 Multi-Tenancy, Orgs & Team', () => {
  test('creates second organization, switches workspace, and invites/revokes team member', async ({ page }) => {
    const unique = Date.now();
    const email = `multi.${unique}@shuttle.test`;

    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Primary Org ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Amit Deshmukh');
    await page.getByLabel(/Work Email/i).fill(email);
    await page.locator('#reg-password').fill('Tenant#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();

    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // Navigate to My Organizations and create a second org
    await page.goto('/app/organizations');
    await expect(page.getByRole('heading', { name: 'My Organizations' })).toBeVisible();
    await page.getByRole('button', { name: /\+ Create Organization/i }).click();
    await page.locator('#new-org-name').fill(`Secondary Org ${unique}`);
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByText(`Secondary Org ${unique}`).first()).toBeVisible();

    // Switch back to Primary Org
    await page.getByRole('button', { name: 'Switch Workspace' }).first().click();
    await expect(page.getByText(`Switched to Primary Org ${unique}`)).toBeVisible();

    // Navigate to Team & Roles and send + revoke invitation
    await page.goto('/app/team');
    await expect(page.getByRole('heading', { name: 'Team & Roles' })).toBeVisible();
    await page.getByRole('button', { name: /\+ Invite Member/i }).click();
    await page.locator('#invite-email').fill(`umpire.${unique}@shuttle.test`);
    await page.getByRole('button', { name: 'Send Invitation' }).click();
    await expect(page.getByText(`umpire.${unique}@shuttle.test`)).toBeVisible();

    await page.getByRole('button', { name: 'Revoke' }).click();
    await expect(page.getByText('REVOKED', { exact: true })).toBeVisible();
  });
});
