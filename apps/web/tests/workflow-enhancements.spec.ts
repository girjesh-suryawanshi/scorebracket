import { expect, test } from '@playwright/test';
import { execSync } from 'node:child_process';

const SCRATCH =
  'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('MatchArena Multi-Phase Workflow Enhancements & Critical Fixes', () => {
  test.setTimeout(180_000);

  test('verifies duplicate category block, Club Rapid 15pt scoring, real-time workflow sync, custom field types, matrix rules, multi-category public reg, duplicate partner guard, bulk approve/reject, custom separation, optional check-in & Veterans naming', async ({ page }) => {
    try {
      execSync('docker exec tournamentos-redis redis-cli FLUSHDB', { stdio: 'ignore' });
    } catch {
      // ignore if docker not in PATH
    }

    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') {
        const txt = m.text();
        if (!txt.includes('409') && !txt.includes('422')) {
          consoleErrors.push(txt);
        }
      }
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Organization & complete onboarding via UI
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Workflow QA Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Deshmukh');
    await page.getByLabel(/Work Email/i).fill(`wf-qa-${ts}@matcharena.test`);
    await page.locator('#reg-password').fill('StrongPassword#99');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 20_000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 20_000 });

    // 2. Guided Tournament Creation Wizard: Basic Info -> Level/Type -> Categories (Duplicate Guard + Veterans) -> Club Rapid 15pt
    await page.goto('/app/tournaments/new');
    await page.locator('#w-name').fill(`Malwa Rapid Open ${ts}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 2:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Real-time Guided Workflow check in sidebar WITHOUT page reload
    const sidebar = page.locator('aside[aria-label="Workspace sidebar"]');
    await expect(sidebar).toContainText(`Malwa Rapid Open ${ts}`);

    // Step 3: Add Men's Singles -> attempt duplicate -> verify warning! Then add Men's Doubles & Veterans
    await expect(page.getByRole('heading', { name: /Step 3:/i })).toBeVisible();
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();

    // Attempt exact duplicate Men's Singles
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText(/Duplicate category prevented/i).first()).toBeVisible();

    // Add Men's Doubles (paid default so entries arrive RESERVED for Bulk Approve demo) + Veterans Singles (Age 45+)
    await page.locator('#wc-disc').selectOption('MD');
    await page.locator('#wc-free').uncheck();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Doubles (Open)").first()).toBeVisible();

    await page.locator('#wc-disc').selectOption('WR');
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Veterans Singles (Age 45+)').first()).toBeVisible();

    // Step 4: Select Club Rapid (Best of 3 to 15 Points)
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 4:/i })).toBeVisible();
    await page.getByText(/Club Rapid/i).first().click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 5: Drag-and-Drop Form Studio (add Jersey / T-Shirt Size from Field Library) + Disable QR Check-In
    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await expect(page.getByText(/Player Registration Form Designer/i)).toBeVisible();
    const jerseyRow = page.locator('#ma-field-palette > div').filter({ hasText: 'Jersey / T-Shirt Size' });
    await expect(jerseyRow).toBeVisible({ timeout: 10_000 });
    await jerseyRow.getByRole('button', { name: '+ Add' }).click();
    await expect(page.locator('#ma-form-canvas')).toContainText('Jersey / T-Shirt Size');
    const photoRow = page.locator('#ma-field-palette > div').filter({ hasText: 'Player Photograph' });
    await expect(photoRow).toBeVisible({ timeout: 10_000 });
    const addPhotoBtn = photoRow.getByRole('button', { name: '+ Add' });
    if ((await addPhotoBtn.count()) > 0) {
      await addPhotoBtn.click();
    }
    await expect(page.locator('#ma-form-canvas')).toContainText('Player Photograph');
    await expect(page.getByText(/Draw & Fixture Engine.*separate players/i)).toBeVisible();
    await page.locator('#w-club-opt-input').fill('Indore Region, Bhopal Region');
    await page.getByRole('button', { name: /\+ Add Dropdown Option\(s\)/i }).click();
    await expect(page.getByText('DROPDOWN ACTIVE')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/wf-wizard-step5-studio-1440.png`, fullPage: true });
    await page.getByLabel(/Enable optional QR Code Player Check-In/i).uncheck();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 6: Venue & Dates
    await expect(page.getByRole('heading', { name: /Step 6:/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Abhay Prashal Indore');
    await page.getByLabel(/Start Date/i).fill('2026-12-22');
    await page.getByLabel(/End Date/i).fill('2026-12-24');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 7: Custom Draw Separation Attribute & Group Mapping
    await expect(page.getByRole('heading', { name: /Step 7:/i })).toBeVisible();
    await page.locator('input[value="GROUP_TO_KNOCKOUT"]').check();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 8:/i })).toBeVisible();
    const tid = page.url().split('/').at(-2)!;

    // 3. Overview: Verify QR Check-In is disabled and hidden from sub-nav + sidebar guided workflow!
    await page.getByRole('button', { name: /Publish Tournament/i }).click();
    await expect(page).toHaveURL(new RegExp(`/app/tournaments/${tid}/overview`), { timeout: 15_000 });
    await expect(page.getByText('OPTIONAL / OFF')).toBeVisible();
    await expect(sidebar).not.toContainText('Manage Check-In');

    // Open Player Registration
    await page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' }).click();
    await expect(page.getByText('REGISTRATION_OPEN', { exact: true }).first()).toBeVisible();

    // Re-open Edit Wizard while REGISTRATION_OPEN -> must save updates cleanly without invalid PUBLISHED transition
    await page.getByRole('link', { name: /Edit Wizard/i }).click();
    await expect(page.getByRole('heading', { name: /Step 8: Review & Save Changes/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Publish Tournament/i })).toHaveCount(0);
    await page.getByRole('button', { name: /Save Changes & Return to Overview/i }).click();
    await expect(page).toHaveURL(new RegExp(`/app/tournaments/${tid}/overview`), { timeout: 15_000 });
    await expect(page.getByText('REGISTRATION_OPEN', { exact: true }).first()).toBeVisible();

    // 4. Form Builder: Add guided field 'region' and new field type 'EMAIL' ('Company Work Email')
    await page.goto(`/app/tournaments/${tid}/form-builder`);
    await page.locator('#f-label').fill('Region');
    await page.locator('#f-key').fill('region');
    await page.getByRole('button', { name: /Add Field/i }).click();
    await expect(page.getByText('Region').first()).toBeVisible();

    await page.locator('#f-label').fill('Company Work Email');
    await page.locator('#f-type').selectOption('EMAIL');
    await page.getByRole('button', { name: /Add Field/i }).click();
    await expect(page.getByText('Company Work Email').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/wf-form-builder-1440.png` });

    // 5. Rules Page: Configure Per-Category Participation Matrix (MS allows MD, restricts Veterans)
    await page.goto(`/app/tournaments/${tid}/rules`);
    await page.locator('#rule-cat-enabled').check();
    await page.getByRole('button', { name: /Veterans Singles/i }).last().click(); // restricted in matrix
    await page.getByRole('button', { name: /\+ Save Per-Category Rule/i }).click();
    await page.getByRole('button', { name: /Save Registration Rules/i }).click();
    await expect(page.getByText(/Tournament registration rules saved/i)).toBeVisible();

    // 6. Verify Club Rapid 15pt persisted on Categories page
    await page.goto(`/app/tournaments/${tid}/categories`);
    await expect(page.getByText(/Best of 3×15/i).first()).toBeVisible();

    // 7. Public Multi-Category Registration + Duplicate Partner Message
    await page.goto(`/app/tournaments/${tid}/registrations`);
    await expect(page.getByRole('link', { name: /Open Form/i })).toBeVisible({ timeout: 10_000 });
    const linkHref = await page.getByRole('link', { name: /Open Form/i }).getAttribute('href');
    expect(linkHref).toBeTruthy();

    await page.goto(linkHref!);
    const msBox = page.locator('label').filter({ hasText: "Men's Singles (Open)" }).locator('input[type="checkbox"]');
    const mdBox = page.locator('label').filter({ hasText: "Men's Doubles (Open)" }).locator('input[type="checkbox"]');
    await msBox.check();
    await mdBox.check();
    await expect(page.getByText(/2 selected/i)).toBeVisible();
    await expect(page.getByText(/Your Entry Plan/i)).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/wf-public-step1-categories-1440.png`, fullPage: true });
    await page.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await expect(page.getByText(/Who Plays What/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Change Categories/i })).toBeVisible();

    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    await page.locator('#tok-name').fill('Rohan Verma');
    await page.locator('#tok-email').fill(`rohan.${ts}@indore.test`);
    await page.locator('#tok-phone').fill('+91 9826000001');
    await page.locator('select#tok-club').selectOption('Indore Region');
    await page.locator('input[id^="pubdyn_region"]').fill('Indore');
    await page.locator('#pubdyn_player_photograph').setInputFiles({
      name: 'player1-photo.png',
      mimeType: 'image/png',
      buffer: tinyPng,
    });
    await expect(page.getByText(/Uploaded: player1-photo\.png/i)).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: `${SCRATCH}/wf-public-step2-player1-1440.png`, fullPage: true });
    await page.getByRole('button', { name: /Next: Partner Details/i }).click();

    await page.locator('input[id^="pname-"]').fill('Kabir Rao');
    await page.locator('input[id^="pemail-"]').fill(`kabir.${ts}@indore.test`);
    await page.locator('input[id^="pphone-"]').fill('+91 9826000002');
    await page.locator('input[id^="pdob-"]').fill('1994-08-18');
    await page.locator('select[id^="pclub-"]').selectOption('Bhopal Region');
    await page.locator('input[id^="pdyn_"][id$="_region"]').fill('Ujjain');
    await page.locator('select[id^="pdyn_"][id$="_tshirt_size"]').selectOption('L');
    await page.locator('input[id^="pdyn_"][id$="_company_work_email"]').fill('kabir.work@malwa.test');
    await page.locator('input[id^="pdyn_"][id$="_player_photograph"]').setInputFiles({
      name: 'partner-photo.png',
      mimeType: 'image/png',
      buffer: tinyPng,
    });
    await expect(page.getByText(/Uploaded: partner-photo\.png/i)).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: `${SCRATCH}/wf-public-step3-partner-1440.png`, fullPage: true });
    await page.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await expect(page.getByText(/Entry-by-Event Confirmation/i)).toBeVisible();
    await expect(page.getByText(/Solo: Rohan Verma/i)).toBeVisible();
    await expect(page.getByText(/Rohan Verma\s*&\s*Kabir Rao/i)).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/wf-public-step4-review-1440.png`, fullPage: true });
    await page.getByRole('button', { name: /Register for 2 Categories/i }).click();
    await expect(page.getByText(/Multi-Category Registration Submitted/i)).toBeVisible({ timeout: 15_000 });

    // Re-open link: unchecking Singles triggers Singles-not-selected reminder, Same-Person Guard catches own email, and Duplicate Partner error still triggers
    await page.goto(linkHref!);
    await msBox.uncheck();
    await mdBox.check();
    await expect(page.getByText(/Singles is not selected:/i)).toBeVisible();
    await page.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await expect(page.getByText(/Singles is not selected:/i)).toBeVisible();
    await page.locator('#tok-name').fill('Siddharth Patel');
    await page.locator('#tok-email').fill(`sid.${ts}@ujjain.test`);
    await page.locator('#tok-phone').fill('+91 9826000003');
    await page.locator('select#tok-club').selectOption('Bhopal Region');
    await page.getByRole('button', { name: /Next: Partner Details/i }).click();
    await expect(page.getByText(/Player 1 \(You\): Siddharth Patel/i)).toBeVisible();
    await page.locator('input[id^="pname-"]').fill('Siddharth Self');
    await page.locator('input[id^="pemail-"]').fill(`sid.${ts}@ujjain.test`);
    await expect(page.getByText(/Partner Email matches Player 1/i)).toBeVisible();
    await page.locator('input[id^="pname-"]').fill('Kabir Clone');
    await page.locator('input[id^="pemail-"]').fill(`kabir.${ts}@indore.test`);
    await page.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await page.getByRole('button', { name: /Complete Registration/i }).click();
    await expect(page.getByText(/Your details are already included in a Doubles registration with another player/i)).toBeVisible();

    // 8. Bulk Approval UI check + verify Partner Photo & Custom Fields persisted (unified with Player 1)
    await page.goto(`/app/tournaments/${tid}/registrations`);
    await expect(page.getByText('Ujjain').first()).toBeVisible();
    await expect(page.getByText('kabir.work@malwa.test').first()).toBeVisible();
    await expect(page.getByText('partner-photo.png').first()).toBeVisible();
    await expect(page.getByText('player1-photo.png').first()).toBeVisible();
    await expect(page.getByText(/Select All Visible/i)).toBeVisible();
    await page.getByRole('checkbox', { name: 'Select All Visible', exact: true }).check();
    await expect(page.getByText(/2 selected/i)).toBeVisible();
    await page.getByRole('button', { name: /Approve Selected/i }).click();
    await page.getByRole('button', { name: /Confirm Bulk Approve/i }).click();
    await expect(page.getByText(/registrations approved/i).first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/wf-bulk-registrations-1440.png` });

    // Verify Partner's club_name ('Bhopal Region') persisted on the organization's Players directory
    await page.goto('/app/players');
    await expect(page.getByText('Bhopal Region').first()).toBeVisible({ timeout: 10_000 });

    expect(consoleErrors).toEqual([]);
  });
});
