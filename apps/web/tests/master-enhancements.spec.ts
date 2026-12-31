import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Master Enhancements: Mixed Doubles, Intelligent CSV, Draw Guidance & PDFs, Floating Help, Public Live UI', () => {
  test('verifies Mixed Doubles registration, CSV import, guided draw PDFs, score sheet PDFs, floating help, and broadcast public live page', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Organization + Complete Onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`MasterEnh Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Nikhil Verma');
    await page.getByLabel(/Work Email/i).fill(`mastere2e-${ts}@matcharena.test`);
    await page.locator('#reg-password').fill('MasterPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9826001122');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Test Floating Contextual Help Assistant across admin workspace
    const helpBtn = page.getByRole('button', { name: /Open ScoreBracket Contextual Help Assistant/i });
    await expect(helpBtn).toBeVisible();
    await helpBtn.click();
    await expect(page.getByText(/ScoreBracket Quick Start/i)).toBeVisible();
    await page.getByRole('button', { name: /Close help drawer/i }).click();

    // 3. Seed Tournament + Mixed Doubles (XD) Category + Players + Public Links via authenticated API
    const setup = await page.evaluate(async (stamp) => {
      const getCsrf = async () => {
        const res = await fetch('/api/v1/auth/csrf', { cache: 'no-store', credentials: 'include' });
        const d = await res.json();
        const row = document.cookie.split('; ').find((r) => r.startsWith('XSRF-TOKEN='));
        return row ? decodeURIComponent(row.slice('XSRF-TOKEN='.length)) : (d.token as string);
      };
      const post = async (url: string, body: unknown) => {
        const tk = await getCsrf();
        const r = await fetch(url, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': tk },
          body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(`${url} -> ${r.status} ${await r.text()}`);
        return r.json();
      };
      const me = await (await fetch('/api/v1/auth/me', { credentials: 'include' })).json();
      const orgId = me.activeOrganization.id as string;

      const t = await post(`/api/v1/organizations/${orgId}/tournaments`, {
        name: `Master Enhancements Cup ${stamp}`,
        level: 'STATE',
        tournamentType: 'OPEN',
        venueName: 'Abhay Prashal',
        city: 'Indore',
        startDate: '2026-12-26',
        endDate: '2026-12-28',
        isPublic: true,
      });

      const xdCat = await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories`, {
        name: 'Mixed Doubles Open',
        discipline: 'XD',
        matchFormat: 'DOUBLES',
        gender: 'MIXED',
        ageGroup: 'OPEN',
        drawFormat: 'KNOCKOUT',
        maxEntries: 16,
        entryFeeMinor: 0,
      });

      const p1 = await post(`/api/v1/organizations/${orgId}/players`, {
        fullName: 'Siddharth Rao',
        email: `sid.${stamp}@test.local`,
        phone: '+919826000011',
        gender: 'MALE',
      });
      const p2 = await post(`/api/v1/organizations/${orgId}/players`, {
        fullName: 'Kavya Nair',
        email: `kavya.${stamp}@test.local`,
        phone: '+919826000012',
        gender: 'FEMALE',
      });
      const p3 = await post(`/api/v1/organizations/${orgId}/players`, {
        fullName: 'Ananya Sharma',
        email: `ananya.${stamp}@test.local`,
        phone: '+919826000013',
        gender: 'FEMALE',
      });

      await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, { targetStatus: 'PUBLISHED' });
      await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, { targetStatus: 'REGISTRATION_OPEN' });

      const regLink = await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/public-links/REGISTRATION/ensure`, {});
      const liveLink = await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/public-links/LIVE_SCORING/ensure`, {});

      return {
        orgId,
        tid: t.id as string,
        xdCatId: xdCat.id as string,
        p1Id: p1.id as string,
        p2Id: p2.id as string,
        p3Id: p3.id as string,
        regToken: regLink.token as string,
        liveToken: liveLink.token as string,
      };
    }, ts);

    // 4. Register Mixed Doubles Pair via UI & Edit Team Members in Registrations
    await page.goto(`/app/tournaments/${setup.tid}/registrations`);
    await page.getByRole('button', { name: /\+ Add Registration/i }).click();
    await page.locator('#reg-team-name').fill('Malwa Smashers');
    await page.locator('#reg-player').selectOption(setup.p1Id);
    await page.locator('#reg-partner').selectOption(setup.p2Id);
    await page.getByRole('button', { name: /Submit Registration/i }).click();
    await expect(page.getByText(/Malwa Smashers/).first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /Edit Doubles Team/i }).click();
    await page.locator('#ed-team-name').fill('Malwa Smashers Pro');
    await page.locator('#ed-p2').selectOption(setup.p3Id);
    await page.getByRole('button', { name: /Save Team Changes/i }).click();
    await expect(page.getByText(/Malwa Smashers Pro/).first()).toBeVisible({ timeout: 10000 });

    // 5. Intelligent CSV Import Modal inside Registrations (Download Sample CSV link + Preview + Error Report + Commit)
    await page.getByRole('button', { name: /Import CSV/i }).click();
    await expect(page.getByRole('link', { name: /Download Sample CSV/i })).toBeVisible();
    const csvBuffer = Buffer.from(
      'team_name,player1_name,player1_email,player1_phone,player1_gender,player1_dob,player2_name,player2_email,player2_phone,player2_gender,player2_dob,club_name\n'
        + `Indore Aces,Rohan Csv,rohan.csv.${ts}@club.test,+919826100001,MALE,1996-03-10,Priya Csv,priya.csv.${ts}@club.test,+919826100002,FEMALE,1998-07-12,Indore Club\n`
        + `Invalid Pair,Amit Bad,amit.bad.${ts}@club.test,+919826100003,MALE,1995-01-01,Raj Bad,raj.bad.${ts}@club.test,+919826100004,MALE,1996-01-01,Indore Club\n`,
      'utf-8',
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: 'mixed_doubles.csv',
      mimeType: 'text/csv',
      buffer: csvBuffer,
    });
    await expect(page.getByRole('button', { name: /Download Error Report CSV/i })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Confirm & Import 1 Valid Entries/i }).click();
    await expect(page.getByText(/Registered successfully/i).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /^Close$/i }).click();

    // 6. Public Tokenized Registration Link: Filter by Mixed Doubles, verify inline gender validation on unauth page
    const pubCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pubPage = await pubCtx.newPage();
    await pubPage.goto(`/p/register/${setup.regToken}`);
    await pubPage.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await pubPage.locator('#tok-gender').selectOption('MALE');
    await pubPage.locator('#tok-name').fill('Karan Public');
    await pubPage.locator('#tok-email').fill(`karan.pub.${ts}@club.test`);
    await pubPage.locator('#tok-phone').fill('+919826200001');
    await pubPage.getByRole('button', { name: /Next: Partner Details/i }).click();
    await expect(pubPage.getByText(/Mixed Doubles Partner Details/i)).toBeVisible({ timeout: 10000 });
    await pubPage.locator('select[id^="pgender-"]').selectOption('MALE');
    await pubPage.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await expect(pubPage.getByText(/Mixed Doubles.*requires 1 Male and 1 Female player/i)).toBeVisible();
    await pubPage.locator('select[id^="pgender-"]').selectOption('FEMALE');
    await pubPage.locator('input[id^="tname-"]').fill('Public Strikers');
    await pubPage.locator('input[id^="pname-"]').fill('Meera Public');
    await pubPage.locator('input[id^="pemail-"]').fill(`meera.pub.${ts}@club.test`);
    await pubPage.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await pubPage.getByRole('button', { name: /Complete Registration/i }).click();
    await expect(pubPage.getByText('Registration Submitted!')).toBeVisible({ timeout: 10000 });

    // 7. Guided Draw Management, Contextual Help, Readiness & Printable Draw PDFs
    await page.goto(`/app/tournaments/${setup.tid}/draws`);
    await expect(page.getByText(/Step-by-Step Draw Creation/i)).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Generate Draw/i }).click();
    await expect(page.getByText(/Draw generated/i)).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SCRATCH}/master-draws-guided-1440.png`, fullPage: false });

    const drawPdfStatus = await page.evaluate(async (s) => {
      const r = await fetch(`/api/v1/organizations/${s.orgId}/tournaments/${s.tid}/categories/${s.xdCatId}/draws/pdf?pageSize=A4`, {
        credentials: 'include',
      });
      return r.status;
    }, setup);
    expect(drawPdfStatus).toBe(200);

    await page.getByRole('button', { name: /Review & Publish/i }).click();
    await page.getByRole('button', { name: /Confirm & Publish Draw/i }).click();
    await expect(page.getByText('PUBLISHED', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    // 8. Start Match -> Blank & Completed Score Sheet PDFs -> Public Read-Only Broadcast Scoreboard
    const matchId = await page.evaluate(async (s) => {
      const getCsrf = async () => {
        const res = await fetch('/api/v1/auth/csrf', { cache: 'no-store', credentials: 'include' });
        const d = await res.json();
        const row = document.cookie.split('; ').find((r) => r.startsWith('XSRF-TOKEN='));
        return row ? decodeURIComponent(row.slice('XSRF-TOKEN='.length)) : (d.token as string);
      };
      const dr = await (await fetch(`/api/v1/organizations/${s.orgId}/tournaments/${s.tid}/categories/${s.xdCatId}/draws`, { credentials: 'include' })).json();
      const liveM = dr.matches.find((m: { roundNumber: number; bye: boolean }) => m.roundNumber === 1 && !m.bye);
      const tk = await getCsrf();
      await fetch(`/api/v1/organizations/${s.orgId}/scoring/matches/${liveM.id}/start`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-XSRF-TOKEN': tk },
      });
      return liveM.id as string;
    }, setup);

    await page.goto(`/app/scoring/${matchId}`);
    await page.locator('button:has-text("+1 Point")').first().click();
    await expect(page.getByText(/Download Score Sheet PDF/i)).toBeVisible();

    const sheetPdfStatus = await page.evaluate(async (args) => {
      const r = await fetch(`/api/v1/organizations/${args.orgId}/scoring/matches/${args.mid}/scoresheet.pdf?mode=AUTO`, {
        credentials: 'include',
      });
      return r.status;
    }, { orgId: setup.orgId, mid: matchId });
    expect(sheetPdfStatus).toBe(200);

    // Inspect Redesigned Broadcast Public Live Score Page
    await pubPage.setViewportSize({ width: 390, height: 844 });
    await pubPage.goto(`/p/live/${setup.liveToken}`);
    await expect(pubPage.getByText(/Player \/ Team A/i).first()).toBeVisible({ timeout: 10000 });
    await expect(pubPage.getByText(/Player \/ Team B/i).first()).toBeVisible();
    const liveOverflow390 = await pubPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(liveOverflow390, 'Public live scoreboard overflow at 390').toBe(false);
    await pubPage.screenshot({ path: `${SCRATCH}/master-public-live-390.png`, fullPage: true });

    await pubPage.setViewportSize({ width: 1280, height: 800 });
    await pubPage.screenshot({ path: `${SCRATCH}/master-public-live-1280.png`, fullPage: true });
    await pubCtx.close();

    expect(consoleErrors).toEqual([]);
  });
});
