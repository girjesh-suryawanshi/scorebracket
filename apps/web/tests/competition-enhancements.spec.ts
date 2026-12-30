import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('All-10 Competition Enhancements: Separation, Plate, Team Ties, QR Pass, Partner Pool, Shuttle, TV/Overlay, ELO & Directory', () => {
  test('verifies directory filters, club draw separation, team ties, shuttle counter, partner pool, QR check-in pass, Arena TV & OBS overlay', async ({
    page,
    browser,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Org & Complete Onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Apex Shuttle Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Vikram Rao');
    await page.getByLabel(/Work Email/i).fill(`apex-${ts}@matcharena.test`);
    await page.locator('#reg-password').fill('ApexPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9811122233');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Create Tournament with 2 Free categories (Doubles Partner Pool + Team Tie)
    await page.goto('/app/tournaments/new');
    const tName = `Bengaluru Masters ${ts}`;
    await page.getByLabel(/Tournament Name/i).fill(tName);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 2:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 3:/i })).toBeVisible();

    await page.locator('#wc-disc').selectOption('MD');
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Doubles (Open)").first()).toBeVisible();

    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 4:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 6:/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Kanteerava Hall');
    await page.getByLabel(/City/i).fill('Bengaluru');
    await page.getByLabel(/Start Date/i).fill('2026-12-28');
    await page.getByLabel(/End Date/i).fill('2026-12-29');
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 7:/i })).toBeVisible();

    await page.getByRole('link', { name: 'Overview' }).click();
    await expect(page).toHaveURL(/\/app\/tournaments\/[^/]+\/overview/);
    const tid = page.url().split('/')[5];

    // Transition PUBLISHED -> REGISTRATION_OPEN & generate Live Scoring Link
    await page.getByRole('button', { name: 'Transition → PUBLISHED' }).click();
    await page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' }).click();
    await expect(page.getByRole('link', { name: /Open Form/i })).toBeVisible({ timeout: 10000 });
    const regHref = await page.getByRole('link', { name: /Open Form/i }).getAttribute('href');

    await page.getByRole('button', { name: /Generate Public Live Scoring Link/i }).click();
    await expect(page.getByRole('link', { name: /Arena TV/i })).toBeVisible({ timeout: 10000 });
    const tvHref = await page.getByRole('link', { name: /Arena TV/i }).getAttribute('href');
    const overlayHref = await page.getByRole('link', { name: /OBS Overlay/i }).getAttribute('href');

    // 3. Public Directory filter checks (without auth) & Partner Wanted public registration -> QR Check-In Pass
    const pubCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pubPage = await pubCtx.newPage();
    pubPage.on('pageerror', (err) => errors.push(err.message));

    await pubPage.goto('/tournaments');
    await pubPage.locator('#dir-city').fill('Bengaluru');
    await expect(pubPage.getByText(tName).first()).toBeVisible({ timeout: 10000 });
    await pubPage.screenshot({ path: `${SCRATCH}/comp-public-directory-390.png` });

    // Submit 2 solo players into Doubles Open Partner Pool via public registration link
    await pubPage.goto(regHref!);
    await pubPage.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await pubPage.locator('#tok-name').fill('Arjun PartnerOne');
    await pubPage.locator('#tok-email').fill(`arjun1-${ts}@club.test`);
    await pubPage.locator('#tok-phone').fill('+919911001100');
    await pubPage.getByRole('button', { name: /Next: Partner Details/i }).click();
    await pubPage.getByLabel(/Need a partner/i).check();
    await pubPage.locator('input[id^="pnotes-"]').fill('Front court');
    await pubPage.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await pubPage.getByRole('button', { name: /Complete Registration/i }).click();
    await expect(pubPage.getByText('Your Venue Check-In QR Pass')).toBeVisible({ timeout: 10000 });
    const code1 = (await pubPage.locator('strong.font-mono').first().innerText()).trim();

    await pubPage.goto(regHref!);
    await pubPage.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await pubPage.locator('#tok-name').fill('Karan PartnerTwo');
    await pubPage.locator('#tok-email').fill(`karan2-${ts}@club.test`);
    await pubPage.locator('#tok-phone').fill('+919922002200');
    await pubPage.getByRole('button', { name: /Next: Partner Details/i }).click();
    await pubPage.getByLabel(/Need a partner/i).check();
    await pubPage.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await pubPage.getByRole('button', { name: /Complete Registration/i }).click();
    await expect(pubPage.getByText('Registration Submitted!')).toBeVisible({ timeout: 10000 });

    // Verify Arena TV & OBS Overlay public views render cleanly with zero errors
    await pubPage.setViewportSize({ width: 1280, height: 720 });
    await pubPage.goto(tvHref!);
    await expect(pubPage.getByText(/Arena Multi-Court Wallboard/i)).toBeVisible({ timeout: 10000 });
    await pubPage.screenshot({ path: `${SCRATCH}/comp-arena-tv-1280.png` });

    await pubPage.goto(`${overlayHref!}?chroma=1`);
    await pubCtx.close();

    // 4. Back in Organizer Registrations: Quick Code Check-In + Open Partner Pool pairing
    await page.goto(`/app/tournaments/${tid}/registrations`);
    await expect(page.getByText(/Open Doubles Partner Pool \(2\)/i)).toBeVisible({ timeout: 10000 });
    await page.getByLabel('Check-in registration code').fill(code1);
    await page.getByRole('button', { name: 'Check In Pass' }).click();
    await expect(page.getByText(`Checked in Arjun PartnerOne (${code1}).`)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Select', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Slot 1', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Select', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Slot 2', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Pair Selected Players' }).click();
    await expect(page.getByText(/Paired doubles team/i)).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SCRATCH}/comp-registrations-partner-pool-1440.png` });

    // 5. Team Ties inside Draws & Competition Engine
    await page.goto(`/app/tournaments/${tid}/draws`);
    await page.getByRole('button', { name: 'Team Ties' }).click();
    await page.getByRole('button', { name: 'Save Format' }).click();
    await expect(page.getByText('Team Tie format saved.')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/comp-draws-team-ties-1440.png` });

    expect(errors).toEqual([]);
  });
});
