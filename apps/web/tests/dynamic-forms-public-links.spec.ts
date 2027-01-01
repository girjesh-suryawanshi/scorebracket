import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

const MINIMAL_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
  0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
  0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

test.describe('Dynamic Categories, Form Builder, Public Registration Links, Live Scoring & QR Codes', () => {
  test('full end-to-end flow: custom category & form builder, tokenized mobile registration, export, and read-only live scoring link', async ({
    page,
    browser,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register new organization & complete onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Dynamic Arena ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Neha Kulkarni');
    await page.getByLabel(/Work Email/i).fill(`dyn-${ts}@matcharena.test`);
    await page.locator('#reg-password').fill('DynamicPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9822001122');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Create tournament via wizard with custom category + duplicate rule
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Corporate Badminton Cup ${ts}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Add Free custom category
    await page.locator('#wc-disc').selectOption('CUSTOM');
    await page.locator('#wc-cdisc').fill('EMP_SINGLES');
    await page.locator('#wc-csub').fill('Engineering Division');
    await page.locator('#wc-name').fill('Employee Singles');
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Employee Singles').first()).toBeVisible();

    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByLabel(/Primary Venue Name/i).fill('Corporate Indoor Arena');
    await page.getByLabel(/Start Date/i).fill('2027-01-15');
    await page.getByLabel(/End Date/i).fill('2027-01-16');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Configure duplicate rule on Step 5 and navigate to Form Builder
    await page.getByRole('link', { name: 'Overview' }).click();
    await expect(page).toHaveURL(/\/app\/tournaments\/[^/]+\/overview/);
    const tournamentUrl = page.url();
    const tid = tournamentUrl.split('/')[5];

    // 3. Open Form Builder -> load employee starter fields -> check Live Preview
    await page.getByRole('link', { name: 'Form Builder' }).click();
    await expect(page).toHaveURL(/\/form-builder$/);

    await page.getByRole('button', { name: /Load Employee Tournament Fields Pack/i }).click();
    await expect(page.getByText(/Added \d+ employee registration fields|Employee fields already present/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Employee Number').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Department Name').first()).toBeVisible();
    await expect(page.getByText('Player Photograph').first()).toBeVisible();

    await page.getByRole('button', { name: /Live Form Preview/i }).click();
    await expect(page.getByText('PREVIEW MODE')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/dyn-form-builder-preview-1440.png` });

    // 4. Transition PUBLISHED -> REGISTRATION_OPEN (auto-generates registration token) & generate Live Scoring link
    await page.goto(`/app/tournaments/${tid}/overview`);
    await page.getByRole('button', { name: 'Transition → PUBLISHED' }).click();
    await page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' }).click();
    await expect(page.getByText('Public Registration Link', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open Form/i })).toBeVisible({ timeout: 10000 });

    const regOpenHref = await page.getByRole('link', { name: /Open Form/i }).getAttribute('href');
    expect(regOpenHref).toMatch(/\/p\/register\//);

    await page.getByRole('button', { name: 'Show QR' }).first().click();
    await page.getByRole('button', { name: /Generate Public Live Scoring Link/i }).click();
    await expect(page.getByRole('link', { name: /Open Live Board/i })).toBeVisible({ timeout: 10000 });
    const liveOpenHref = await page.getByRole('link', { name: /Open Live Board/i }).getAttribute('href');
    expect(liveOpenHref).toMatch(/\/p\/live\//);

    await page.screenshot({ path: `${SCRATCH}/dyn-overview-share-links-1440.png` });

    // 5. Open public tokenized registration link in an unauthenticated mobile context (390x844)
    const publicContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pubPage = await publicContext.newPage();
    pubPage.on('pageerror', (err) => errors.push(err.message));

    await pubPage.goto(regOpenHref!);
    await expect(pubPage.getByText('Player Registration Form')).toBeVisible({ timeout: 15000 });
    await expect(pubPage.getByText('Live Player Registration Link')).toBeVisible();
    await expect(pubPage.getByRole('button', { name: 'Copy Link' })).toBeVisible();
    await expect(pubPage.getByRole('timer')).toBeVisible();
    await expect(pubPage.getByText('Days')).toBeVisible();
    await expect(pubPage.getByText('Sec')).toBeVisible();
    await pubPage.locator('section[aria-label="Registration Link & Closing Countdown"]').screenshot({
      path: `${SCRATCH}/reg-countdown-mobile-390.png`,
    });
    await pubPage.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await pubPage.locator('#tok-name').fill('Rohan Deshmukh');
    await pubPage.locator('#tok-email').fill(`rohan-${ts}@corp.test`);
    await pubPage.locator('#tok-phone').fill('+919822334455');
    await pubPage.locator('#tok-dob').fill('1993-05-14');
    await pubPage.locator('#pubdyn_employee_number').fill('EMP-778');
    await pubPage.locator('#pubdyn_department_name').selectOption('Engineering');
    await pubPage.locator('#pubdyn_place_of_posting').fill('Pune BKC');
    await pubPage.locator('#pubdyn_player_photograph').setInputFiles({
      name: 'employee-photo.png',
      mimeType: 'image/png',
      buffer: MINIMAL_PNG,
    });
    await expect(pubPage.getByText(/Uploaded: employee-photo\.png/i)).toBeVisible({ timeout: 10000 });
    await pubPage.screenshot({ path: `${SCRATCH}/dyn-public-reg-mobile-390.png` });

    await pubPage.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await pubPage.getByRole('button', { name: /Complete Registration/i }).click();
    await expect(pubPage.getByText('Registration Submitted!')).toBeVisible({ timeout: 10000 });
    await expect(pubPage.getByText('APPROVED').first()).toBeVisible();

    // 6. Verify organizer dashboard receives dynamic entry, searches custom field, and exports XLSX/CSV
    await page.goto(`/app/tournaments/${tid}/registrations`);
    await page.getByLabel('Search registrations').fill('EMP-778');
    await expect(page.getByText('Rohan Deshmukh').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('EMP-778').first()).toBeVisible();

    const xlsxHref = await page.getByRole('link', { name: 'Export Excel' }).getAttribute('href');
    expect(xlsxHref).toBeTruthy();
    const xlsxRes = await page.request.get(xlsxHref!);
    expect(xlsxRes.status()).toBe(200);
    expect((await xlsxRes.body()).byteLength).toBeGreaterThan(500);

    // 7. Deactivate public registration link & check public page displays unavailable state
    await page.getByRole('checkbox', { name: /Link Active/i }).uncheck();
    await expect(page.getByText('Public link deactivated.')).toBeVisible();
    await pubPage.goto(regOpenHref!);
    await expect(pubPage.getByText('Registration Link Unavailable')).toBeVisible({ timeout: 10000 });

    // 8. Check public read-only live scoring link on mobile, then revoke it and verify block
    await pubPage.goto(liveOpenHref!);
    await expect(pubPage.getByText('Public Read-Only View')).toBeVisible({ timeout: 15000 });
    await expect(pubPage.locator('body')).not.toContainText(`rohan-${ts}@corp.test`);
    await expect(pubPage.locator('body')).not.toContainText('9822334455');
    await pubPage.screenshot({ path: `${SCRATCH}/dyn-public-live-mobile-390.png` });

    await page.goto(`/app/tournaments/${tid}/overview`);
    await page.getByRole('button', { name: 'Revoke' }).nth(1).click();
    await expect(page.getByText('Public link permanently revoked.')).toBeVisible();
    await pubPage.goto(liveOpenHref!);
    await expect(pubPage.getByText('Live Scoreboard Unavailable')).toBeVisible({ timeout: 10000 });

    await publicContext.close();
    expect(errors).toEqual([]);
  });
});
