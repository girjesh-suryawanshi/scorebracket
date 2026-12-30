import { expect, test } from '@playwright/test';

const ONE_BY_ONE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEYBxVAQAI/wMBy5rK5gAAAABJRU5ErkJggg==';

test.describe('Audit Enhancements: Landing Links, Veterans Max 3, Player Bulk CRUD, Cert Studio & Summary Exports', () => {
  test('verifies Veterans Max 3, bulk/individual player management, landing card deep-links, certificate studio & formatted summary exports', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('409 (Conflict)')) errors.push(text);
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Organization & Complete Onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`AuditArena ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Neha Deshmukh');
    await page.getByLabel(/Work Email/i).fill(`audit.${unique}@arena.test`);
    await page.locator('#reg-password').fill('AuditPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // 2. Wizard Step 5 Veterans 45+ Max 3 Preset + Publish Public Tournament
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Indore Audit Open ${unique}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await page.getByRole('button', { name: /\+ Veterans > 45 \(Max 3\)/i }).click();
    await expect(page.getByText('Veterans (Age > 45) Extended Entry')).toBeVisible();
    await expect(page.getByText('Max 3 Categories').first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByLabel(/Primary Venue Name/i).fill('Nehru Stadium');
    await page.getByLabel(/Start Date/i).fill('2026-12-20');
    await page.getByLabel(/End Date/i).fill('2026-12-22');
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    const tid = page.url().split('/').at(-2)!;
    await page.goto(`/app/tournaments/${tid}/overview`);
    await page.getByRole('button', { name: /Transition → PUBLISHED/i }).click();
    await expect(page.getByRole('button', { name: /Transition → REGISTRATION_OPEN/i })).toBeVisible();
    await page.getByRole('button', { name: /Transition → REGISTRATION_OPEN/i }).click();

    // Verify Sidebar Guided Workflow Step 3 ("Rules & Eligibility") navigates cleanly to /rules (not 404 /staff-rules)
    await page.getByRole('link', { name: /Rules & Eligibility/i }).click();
    await expect(page).toHaveURL(new RegExp(`/app/tournaments/${tid}/rules$`));
    await expect(page.getByRole('button', { name: /\+ Veterans > 45 \(Max 3\)/i })).toBeVisible();

    // 3. Landing Page Card Links Route to Distinct Destinations
    await page.goto('/');
    const searchInput = page.locator('#lp-search');
    await searchInput.fill(`Indore Audit Open ${unique}`);
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    const card = page.locator('app-ma-public-tournament-card', { hasText: `Indore Audit Open ${unique}` }).first();
    await expect(card).toBeVisible({ timeout: 10000 });
    await card.getByRole('link', { name: /Register Now/i }).click();
    await expect(page).toHaveURL(/\/t\/.+\/register$/);
    await expect(page.getByText('Player Self-Registration')).toBeVisible();

    // Check /tournaments/:slug alias also resolves cleanly
    const currentSlug = page.url().split('/t/')[1].split('/')[0];
    await page.goto(`/tournaments/${currentSlug}/schedule`);
    await expect(page.getByText(`Indore Audit Open ${unique}`)).toBeVisible();

    // 4. Bulk & Individual Player Management (Create 3 directory players via real UI, Bulk Verify, Delete)
    await page.goto('/app/players');
    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.locator('#p-enroll-tid').selectOption(tid);
    await page.locator('#p-name').fill('Vikram Patidar');
    await page.locator('#p-email').fill(`vikram.${unique}@club.test`);
    await page.locator('#p-city').fill('Indore');
    await page.getByRole('button', { name: /Add Athlete & Register/i }).click();
    await expect(page.getByText('Vikram Patidar').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.locator('#p-enroll-tid').selectOption('');
    await page.locator('#p-name').fill('Meera Joshi');
    await page.locator('#p-email').fill(`meera.${unique}@club.test`);
    await page.locator('#p-gender').selectOption('FEMALE');
    await page.locator('#p-city').fill('Bhopal');
    await page.getByRole('button', { name: /^Add Player$/i }).click();
    await expect(page.getByText('Meera Joshi').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.locator('#p-enroll-tid').selectOption('');
    await page.locator('#p-name').fill('Disposable Player');
    await page.locator('#p-email').fill(`disp.${unique}@club.test`);
    await page.locator('#p-city').fill('Ujjain');
    await page.getByRole('button', { name: /^Add Player$/i }).click();
    await expect(page.getByText('Disposable Player').first()).toBeVisible({ timeout: 10000 });

    await page.getByLabel('Select Vikram Patidar').first().check();
    await page.getByLabel('Select Meera Joshi').first().check();
    await page.getByRole('button', { name: /Verify Selected \(2\)/i }).click();
    await expect(page.getByText(/2 player\(s\) verified/i).first()).toBeVisible();

    // Edit Meera Joshi inline & Delete Disposable Player
    const meeraRow = page.locator('tr', { hasText: 'Meera Joshi' });
    await meeraRow.getByRole('button', { name: 'Edit' }).click();
    await page.locator('#ep-city').fill('Jabalpur');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText(/Athlete record updated/i).first()).toBeVisible();

    const disposableRow = page.locator('tr', { hasText: 'Disposable Player' });
    await disposableRow.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete Athlete' }).click();
    await expect(page.getByText('Disposable Player')).toHaveCount(0);

    // 5. Certificate Studio: Signature Upload, Typography, Positions, Saved Library & Issuance
    await page.goto(`/app/tournaments/${tid}/certificates`);
    await page.getByRole('button', { name: 'Signatures & BG' }).click();
    const pngBuf = Buffer.from(ONE_BY_ONE_PNG_BASE64, 'base64');
    const fileInputs = page.locator('input[type="file"]');
    await fileInputs.nth(2).setInputFiles({ name: 'sig1.png', mimeType: 'image/png', buffer: pngBuf });
    await expect(page.getByAltText('Signatory 1 signature preview').first()).toBeVisible({ timeout: 8000 });
    await fileInputs.nth(3).setInputFiles({ name: 'sig2.png', mimeType: 'image/png', buffer: pngBuf });
    await expect(page.getByAltText('Signatory 2 signature preview').first()).toBeVisible({ timeout: 8000 });
    await fileInputs.nth(4).setInputFiles({ name: 'bg.png', mimeType: 'image/png', buffer: pngBuf });
    await expect(page.getByAltText('Certificate background').first()).toBeVisible({ timeout: 8000 });

    await page.getByRole('button', { name: 'Text & Signatories' }).click();
    await page.locator('#cert-dir-desig').fill('Honorary Secretary');
    await page.getByLabel(/Save to Org Template Library/i).check();
    await page.getByRole('button', { name: /Save Branded Template/i }).click();
    await expect(page.getByText(/Certificate template saved/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Issue Participation Certificates/i }).click();
    await expect(page.getByText('MA-').first()).toBeVisible({ timeout: 10000 });

    // 6. Player Tournament Summary Report Queue & Direct Summary Export
    await page.goto('/app/reports/new');
    await page.getByLabel('Report Type').selectOption('PLAYER_TOURNAMENT_SUMMARY');
    await page.getByLabel('Export Format').selectOption('PDF');
    await page.getByRole('button', { name: 'Queue & View Report' }).click();
    await expect(page).toHaveURL(/\/app\/reports\/.+/);
    await expect(page.getByText('COMPLETED')).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: /Download player_tournament_summary\.pdf/i })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
