import { expect, test } from '@playwright/test';

test.use({
  viewport: { width: 1440, height: 900 },
  launchOptions: { slowMo: 220 },
});

test.describe('TournamentOS Full Live Showcase Walkthrough (Headed Chrome)', () => {

  test('executes start-to-end tournament lifecycle visibly in Chrome', async ({ page, browser }) => {
    test.setTimeout(240000);
    const ts = Date.now();
    const orgEmail = `live-demo-${ts}@matcharena.test`;

    // 1. Landing -> Register Organization & Complete Onboarding
    await page.goto('/');
    await page.getByRole('link', { name: /Get started/i }).first().click();
    await expect(page).toHaveURL(/\/auth\/register/);

    await page.getByLabel(/Organization Name/i).fill(`Apex Live Shuttle Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Vikram Deshmukh');
    await page.getByLabel(/Work Email/i).fill(orgEmail);
    await page.locator('#reg-password').fill('DemoPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9822110099');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();

    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Create Venue ("Main Badminton Arena") & 2 Courts ("Court 1", "Court 2")
    await page.getByRole('complementary', { name: 'Workspace sidebar' }).getByRole('link', { name: /Venues & Courts/i }).click();
    await expect(page).toHaveURL(/\/app\/venues/);

    await page.getByRole('button', { name: /Add Primary Venue|\+ Add Venue/i }).first().click();
    await page.locator('#vc-venue-name').fill('Main Badminton Arena');
    await page.locator('#vc-venue-city').fill('Pune');
    await page.locator('#vc-venue-addr').fill('Balewadi Sports Complex, Pune');
    await page.getByRole('button', { name: 'Save Venue' }).click();
    await expect(page.getByText('Main Badminton Arena').first()).toBeVisible({ timeout: 10000 });

    for (const cNum of [1, 2]) {
      await page.getByRole('button', { name: /\+ Add Court/i }).click();
      await page.locator('#vc-court-name').fill(`Court ${cNum}`);
      await page.locator('#vc-court-num').fill(String(cNum));
      await page.locator('#vc-court-hall').fill('Main Indoor Hall');
      await page.getByRole('button', { name: 'Save Court' }).click();
      await expect(page.getByText(`Court ${cNum}`).first()).toBeVisible({ timeout: 10000 });
    }

    // 3. Walk through all 8 Guided Wizard Steps
    await page.goto('/app/tournaments/new');
    await expect(page.getByRole('heading', { name: /Step 1: Basic Tournament Information/i })).toBeVisible();
    await page.getByLabel(/Tournament Name/i).fill(`Apex Live Championship ${ts}`);
    await page.locator('#w-desc').fill('Complete start-to-end live badminton championship walkthrough.');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 2: Competition Level/i })).toBeVisible();
    await page.locator('#w-level').selectOption('DISTRICT');
    await page.locator('#w-type').selectOption('OPEN');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 3: Sports & Competition Categories/i })).toBeVisible();
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Select Club Rapid 3x15 preset so live rally scoring finishes crisply on screen
    await expect(page.getByRole('heading', { name: /Step 4: Tournament Rules/i })).toBeVisible();
    await page.getByText(/Club Rapid/i).first().click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 5: Player Registration/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 6: Venue, Courts/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Main Badminton Arena');
    await page.getByLabel(/City/i).fill('Pune');
    await page.getByLabel(/Start Date/i).fill('2026-12-26');
    await page.getByLabel(/End Date/i).fill('2026-12-28');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 7: Draw & Competition Format/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 8: Review & Publish/i })).toBeVisible();
    await expect(page.getByText(/Ready to publish/i)).toBeVisible();
    await page.getByRole('button', { name: /Publish Tournament/i }).click();

    await expect(page).toHaveURL(/\/app\/tournaments\/[^/]+\/overview/, { timeout: 15000 });
    const tid = page.url().split('/')[5];

    // 4. Open Registration
    await page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' }).click();
    await expect(page.getByText('REGISTRATION_OPEN').first()).toBeVisible({ timeout: 10000 });

    // 5. Add 4 Dummy Players in Players Directory via UI
    const dummyPlayers = [
      { name: 'Aarav Mehta', phone: '+919800001001', email: `aarav.${ts}@shuttle.test` },
      { name: 'Rohan Kulkarni', phone: '+919800001002', email: `rohan.${ts}@shuttle.test` },
      { name: 'Kabir Sharma', phone: '+919800001003', email: `kabir.${ts}@shuttle.test` },
      { name: 'Siddharth Nair', phone: '+919800001004', email: `siddharth.${ts}@shuttle.test` },
    ];
    await page.getByRole('link', { name: /^Players$/ }).click();
    await expect(page).toHaveURL(/\/app\/players/);
    for (const p of dummyPlayers) {
      await page.getByRole('button', { name: /\+ Add Player/i }).click();
      await page.locator('#p-name').fill(p.name);
      await page.locator('#p-email').fill(p.email);
      await page.locator('#p-phone').fill(p.phone);
      await page.locator('#p-dob').fill('1996-05-10');
      await page.locator('#p-club').fill('Pune Shuttle Club');
      await page.getByRole('button', { name: /^Add Player$/i }).click();
      await expect(page.getByText(p.name).first()).toBeVisible({ timeout: 10000 });
    }

    // 6. Register All 4 Dummy Players via Registrations Modal UI
    await page.goto(`/app/tournaments/${tid}/registrations`);
    for (const p of dummyPlayers) {
      await page.getByRole('button', { name: /\+ Add Registration/i }).click();
      const playerOptions = await page.locator('#reg-player option').allTextContents();
      const matchedOpt = playerOptions.findIndex((txt) => txt.includes(p.name));
      expect(matchedOpt).toBeGreaterThanOrEqual(0);
      const val = await page.locator('#reg-player option').nth(matchedOpt).getAttribute('value');
      await page.locator('#reg-player').selectOption(val!);
      await page.getByRole('button', { name: 'Submit Registration' }).click();
      await expect(page.getByText(p.name).first()).toBeVisible({ timeout: 10000 });
    }

    // Grab first registration code & matching phone for QR Self Check-In demo
    const firstRowText = await page.locator('tbody tr').first().innerText();
    const firstRegCode = firstRowText.match(/REG-[A-Z0-9]+/)?.[0] ?? '';
    expect(firstRegCode).toMatch(/^REG-/);
    const matchedPlayer = dummyPlayers.find((p) => firstRowText.includes(p.name)) ?? dummyPlayers[3];

    // 7. QR Check-In Session + Public Mobile QR Self Check-In + Manual Check-In on Dashboard
    await page.goto(`/app/tournaments/${tid}/check-in`);
    await page.locator('#chk-title').fill('Arena Main Entrance QR');
    await page.getByRole('button', { name: /\+ Generate Check-In QR Code/i }).click();
    await expect(page.getByText('Arena Main Entrance QR').first()).toBeVisible({ timeout: 10000 });
    const checkInHref = await page.getByRole('link', { name: 'Open ↗' }).first().getAttribute('href');

    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto(checkInHref!);
    await mobilePage.locator('#pchk-code').fill(firstRegCode);
    await mobilePage.locator('#pchk-contact').fill(matchedPlayer.phone);
    await mobilePage.getByRole('button', { name: /Verify & Mark Check-In/i }).click();
    await expect(mobilePage.getByText(/Check-In Confirmed!/i)).toBeVisible({ timeout: 10000 });
    await mobileCtx.close();

    await page.getByRole('button', { name: /Refresh Live Stats/i }).click();
    await expect(page.getByText('25%').first()).toBeVisible({ timeout: 10000 });
    while ((await page.getByRole('button', { name: 'Manual Check-In' }).count()) > 0) {
      await page.getByRole('button', { name: 'Manual Check-In' }).first().click();
      await page.waitForTimeout(350);
    }
    await expect(page.getByText('100%').first()).toBeVisible({ timeout: 10000 });

    // 8. Close Registration, Generate & Publish Draws
    await page.goto(`/app/tournaments/${tid}/overview`);
    await page.getByRole('button', { name: 'Transition → REGISTRATION_CLOSED' }).click();
    await page.getByRole('link', { name: /Draws & Fixtures/i }).click();
    await page.getByRole('button', { name: 'Generate Draw' }).click();
    await expect(page.getByText('M-1').first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Publish Draw' }).click();
    await expect(page.getByText(/PUBLISHED/i).first()).toBeVisible({ timeout: 10000 });

    // 9. Auto-Schedule Matches & Publish Schedule
    await page.getByRole('link', { name: /← Overview/i }).click();
    await page.getByRole('link', { name: 'Scheduling' }).click();
    await page.getByRole('button', { name: /Auto Schedule/i }).click();
    await expect(page.getByText('3 / 3 scheduled').first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Publish Schedule' }).click();
    await expect(page.getByText(/Schedule v1/i).first()).toBeVisible({ timeout: 10000 });

    // 10 & 11. Match Operations & Live Scoring for Semifinals (M-1, M-2) and Final (M-3)
    const prepareMatchOnOperations = async (matchCode: string, umpireName: string) => {
      await page.goto(`/app/tournaments/${tid}/operations`);
      const card = page.locator('div.rounded-xl', { hasText: `${matchCode} ·` }).first();
      await expect(card).toBeVisible({ timeout: 10000 });
      await card.getByRole('button', { name: /Check In Both/i }).click();
      await card.getByRole('button', { name: 'Call to Court' }).click();
      await page.locator('#ops-call-umpire').fill(umpireName);
      await page.getByRole('button', { name: 'Call Match' }).click();
      await expect(card.getByRole('button', { name: 'Start Warmup' })).toBeVisible({ timeout: 10000 });
      await card.getByRole('button', { name: 'Start Warmup' }).click();
    };

    const scoreTwoQuickGames = async (preferSide: 1 | 2) => {
      const plusShuttle = page.locator('button', { hasText: /^\+$/ }).first();
      await plusShuttle.click();
      const targetBtn = page.locator('button:has-text("+1 Point")').nth(preferSide - 1);
      const completedBadge = page.getByText('COMPLETED', { exact: true }).first();
      for (let step = 0; step < 50; step++) {
        if (await completedBadge.isVisible().catch(() => false)) {
          break;
        }
        await expect(targetBtn.or(completedBadge)).toBeVisible({ timeout: 5000 });
        if (await completedBadge.isVisible().catch(() => false)) {
          break;
        }
        // Wait for either button enabled OR match completed (avoids click -> busy -> COMPLETED race)
        await expect.poll(async () => {
          if (await completedBadge.isVisible().catch(() => false)) return 'COMPLETED';
          return (await targetBtn.isEnabled().catch(() => false)) ? 'ENABLED' : 'WAIT';
        }, { timeout: 10000 }).not.toBe('WAIT');
        if (await completedBadge.isVisible().catch(() => false)) {
          break;
        }
        await targetBtn.click();
      }
      await expect(page.getByText('COMPLETED', { exact: true }).first()).toBeVisible({ timeout: 15000 });
    };

    // Semifinal 1 (M-1)
    await prepareMatchOnOperations('M-1', 'Umpire R. Krishnan');
    await page.goto('/app/scoring');
    await page.getByRole('button', { name: /Start Scoring/i }).first().click();
    await expect(page).toHaveURL(/\/app\/scoring\/.+/);
    await scoreTwoQuickGames(1);

    // Semifinal 2 (M-2)
    await prepareMatchOnOperations('M-2', 'Umpire S. Iyer');
    await page.goto('/app/scoring');
    await page.getByRole('button', { name: /Start Scoring/i }).first().click();
    await expect(page).toHaveURL(/\/app\/scoring\/.+/);
    await scoreTwoQuickGames(1);

    // Final (M-3)
    await prepareMatchOnOperations('M-3', 'Umpire M. Rao');
    await page.goto('/app/scoring');
    await page.getByRole('button', { name: /Start Scoring/i }).first().click();
    await expect(page).toHaveURL(/\/app\/scoring\/.+/);
    await scoreTwoQuickGames(1);

    // 12. Results Podium, Finalize & Lock, Issue & Verify QR Certificate!
    await page.goto(`/app/tournaments/${tid}/results`);
    await expect(page.getByText('Official Podium').first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Finalize & Lock/i }).click();
    await expect(page.getByText('FINALIZED & LOCKED').first()).toBeVisible({ timeout: 10000 });

    await page.goto(`/app/tournaments/${tid}/certificates`);
    await page.getByRole('button', { name: 'Save Branded Template' }).click();
    await expect(page.getByText('Certificate template saved.')).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Issue Podium Certificates/i }).click();
    await expect(page.getByText(/Issued Certificates/i).first()).toBeVisible({ timeout: 10000 });
    const certCode = (await page.locator('tbody tr td').first().textContent())?.trim() ?? '';
    expect(certCode.length).toBeGreaterThan(3);

    await page.goto(`/verify/${certCode}`);
    await expect(page.getByText('VERIFIED AUTHENTIC')).toBeVisible({ timeout: 10000 });
  });
});
