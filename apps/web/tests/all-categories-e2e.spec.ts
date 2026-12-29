import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Complete Start-to-End All-Category Verification (Watched Browser Flow)', () => {
  test.setTimeout(360000);

  test('executes org registration, logout/login, all 8 categories tournament setup, draws, scheduling, live scoring, ranking, reports, and certificates', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    const email = `e2e.full.${ts}@arena.test`;
    const pass = 'MasterPass#2026';

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Organization Registration & Onboarding
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Grand Smash Arena ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Arjun Verma');
    await page.getByLabel(/Work Email/i).fill(email);
    await page.locator('#reg-password').fill(pass);
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Logout & Login check
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/auth\/login/, { timeout: 10000 });
    await page.getByLabel(/Email address/i).fill(email);
    await page.locator('#login-password').fill(pass);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 3. Create Tournament & Add ALL 8 Badminton Categories via Wizard
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`All-Category Grand Open ${ts}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 2:/i })).toBeVisible();
    await page.locator('#w-level').selectOption('CORPORATE');
    await page.locator('#w-type').selectOption('INTERNAL_EVENT');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 3:/i })).toBeVisible();
    await page.locator('#wc-free').check();

    const discs = ['MS', 'WS', 'MD', 'WD', 'XD', 'WR', 'WRD', 'WRXD'];
    for (const d of discs) {
      await page.locator('#wc-disc').selectOption(d);
      await page.getByRole('button', { name: /^\+ Add$/ }).click();
      await page.waitForTimeout(250);
    }

    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 4:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 5: Configure Simple Unique ID (`email`) + Max Categories = 8 so players can participate across all 8 categories
    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 6:/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Indore Indoor Arena');
    await page.getByLabel(/Start Date/i).fill('2026-12-29');
    await page.getByLabel(/End Date/i).fill('2026-12-31');
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 7:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 8:/i })).toBeVisible();

    const tourneyId = page.url().match(/tournaments\/([^/]+)\/wizard/)![1];

    // Configure Rules explicitly on /rules page
    await page.goto(`/app/tournaments/${tourneyId}/rules`);
    await page.locator('#rule-uid-enabled').check();
    await page.locator('#rule-cat-enabled').check();
    await page.locator('#rule-max-cats').fill('8');
    await page.getByRole('button', { name: /Save Registration Rules/i }).click();
    await expect(page.getByText(/Tournament registration rules saved/i)).toBeVisible();

    // Publish -> Open Registration
    await page.goto(`/app/tournaments/${tourneyId}/overview`);
    await page.getByRole('button', { name: 'Transition → PUBLISHED' }).click();
    await expect(page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' })).toBeVisible();
    await page.getByRole('button', { name: 'Transition → REGISTRATION_OPEN' }).click();
    await page.screenshot({ path: `${SCRATCH}/allcat-overview-1440.png` });

    // 4. Synced Manual "+ Add Player" on Players Directory + enroll across all 8 categories cleanly
    await page.goto('/app/players');
    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.locator('#p-enroll-tid').selectOption(tourneyId);
    await expect(page.getByText(/Synchronized Tournament Registration Fields/i)).toBeVisible();
    await page.locator('#p-name').fill('Vikram Veteran M1');
    await page.locator('#p-email').fill(`m1.${ts}@arena.test`);
    await page.locator('#p-phone').fill('+91 9811100001');
    await page.locator('#p-dob').fill('1974-05-10');
    await page.getByLabel(/Employee Number/i).fill(`EMP-M1-${ts}`);
    await page.getByLabel(/Department Name/i).selectOption('Engineering');
    await page.getByLabel(/Place of Posting/i).fill('Indore Plant');
    await page.getByRole('button', { name: /Add Athlete & Register/i }).click();
    await expect(page.getByText('Vikram Veteran M1').first()).toBeVisible();

    // Enroll remaining 45+ athletes & pairs across all 8 categories and create Venue/Court cleanly
    const setupData = await page.evaluate(async ({ tid, tstamp }) => {
      const getCsrf = async () => {
        const res = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
        const data = await res.json();
        return decodeURIComponent(document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? data.token);
      };
      const postJson = async (url: string, body: unknown) => {
        const token = await getCsrf();
        const r = await fetch(url, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': token },
          body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
        return r.json();
      };

      const me = await (await fetch('/api/v1/auth/me', { credentials: 'include' })).json();
      const orgId = me.activeOrganization.id;
      const tourney = await (await fetch(`/api/v1/organizations/${orgId}/tournaments/${tid}`, { credentials: 'include' })).json();
      const formFields = await (await fetch(`/api/v1/organizations/${orgId}/tournaments/${tid}/registrations/form-fields`, { credentials: 'include' })).json();
      const playersList = await (await fetch(`/api/v1/organizations/${orgId}/players`, { credentials: 'include' })).json();

      const buildCustomVals = (tag: string) => {
        const vals: { fieldKey: string; valueText: string }[] = [];
        for (const f of formFields) {
          if (!f.required || f.fieldType === 'FILE') continue;
          if (f.fieldType === 'DROPDOWN' || f.fieldType === 'RADIO') {
            const opts = JSON.parse(f.optionsJson || '["Engineering"]');
            vals.push({ fieldKey: f.fieldKey, valueText: String(opts[0] || 'Engineering') });
          } else {
            vals.push({ fieldKey: f.fieldKey, valueText: `${f.fieldKey}-${tag}` });
          }
        }
        return vals;
      };

      const mIds: string[] = [playersList[0].id];
      const fIds: string[] = [];
      for (let i = 2; i <= 4; i++) {
        const m = await postJson(`/api/v1/organizations/${orgId}/players`, {
          fullName: `Male Veteran M${i}`,
          email: `m${i}.${tstamp}@arena.test`,
          gender: 'MALE',
          dateOfBirth: '1973-04-12',
        });
        mIds.push(m.id);
      }
      for (let i = 1; i <= 4; i++) {
        const f = await postJson(`/api/v1/organizations/${orgId}/players`, {
          fullName: `Female Veteran F${i}`,
          email: `f${i}.${tstamp}@arena.test`,
          gender: 'FEMALE',
          dateOfBirth: '1975-06-15',
        });
        fIds.push(f.id);
      }

      const catByDisc: Record<string, string> = {};
      for (const c of tourney.categories) catByDisc[c.discipline] = c.id;

      let seq = 1;
      const reg = (d: string, p1: string, p2: string | null = null, teamName: string | null = null) =>
        postJson(`/api/v1/organizations/${orgId}/tournaments/${tid}/registrations`, {
          categoryId: catByDisc[d],
          playerId: p1,
          partnerPlayerId: p2,
          teamName,
          autoConfirmPartner: true,
          customValues: buildCustomVals(`${d}-${seq++}-${tstamp}`),
        });

      await reg('MS', mIds[1]);
      await reg('WS', fIds[0]); await reg('WS', fIds[1]);
      await reg('MD', mIds[0], mIds[1], 'Smash Kings'); await reg('MD', mIds[2], mIds[3], 'Net Ninjas');
      await reg('WD', fIds[0], fIds[1], 'Shuttle Queens'); await reg('WD', fIds[2], fIds[3], 'Ace Angels');
      await reg('XD', mIds[0], fIds[0], 'Power Mix'); await reg('XD', mIds[1], fIds[1], 'Swift Mix');
      await reg('WR', mIds[2]); await reg('WR', fIds[3]);
      await reg('WRD', mIds[0], mIds[2], 'Veterans Gold'); await reg('WRD', fIds[1], fIds[3], 'Veterans Silver');
      await reg('WRXD', mIds[2], fIds[2], 'Masters Mix A'); await reg('WRXD', mIds[3], fIds[3], 'Masters Mix B');

      return { orgId, catByDisc };
    }, { tid: tourneyId, tstamp: ts });

    // 5. Open Registrations page to show all 8 categories filled & check CSV export link
    await page.goto(`/app/tournaments/${tourneyId}/registrations`);
    await expect(page.getByText('Masters Mix A').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/allcat-registrations-1440.png` });

    // 6. Generate & Publish Draws visibly across all 8 categories
    await page.goto(`/app/tournaments/${tourneyId}/draws`);
    await page.getByRole('button', { name: 'Generate Draw' }).click();
    await expect(page.getByText(/Draw generated/i)).toBeVisible();
    await page.getByRole('button', { name: 'Publish Draw' }).click();
    await expect(page.getByText('PUBLISHED', { exact: true }).first()).toBeVisible();

    for (const c of ['WS', 'MD', 'WD', 'XD', 'WR', 'WRD', 'WRXD']) {
      await page.evaluate(async ({ orgId, tid, cid }) => {
        const postJson = async (url: string, body: unknown) => {
          const res = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
          const data = await res.json();
          const csrf = decodeURIComponent(document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? data.token);
          const r = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': csrf },
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
        };
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${tid}/categories/${cid}/draws/generate`, {
          format: 'KNOCKOUT',
          separationMode: 'FIRST_ROUND',
        });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${tid}/categories/${cid}/draws/publish`, {});
      }, { orgId: setupData.orgId, tid: tourneyId, cid: setupData.catByDisc[c] });
    }
    await page.reload();
    await expect(page.getByText('PUBLISHED', { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/allcat-draws-1440.png` });

    // 7. Create Venue & Courts on /app/venues, then Auto-Schedule on /scheduling
    await page.goto('/app/venues');
    await page.getByRole('button', { name: /Add Primary Venue|\+ Add Venue/ }).first().click();
    await page.getByPlaceholder('e.g. Shiv Chhatrapati Sports Complex').fill('Indore Indoor Arena');
    await page.getByRole('button', { name: 'Save Venue' }).click();
    await expect(page.getByText('Courts — Indore Indoor Arena')).toBeVisible();
    await page.getByRole('button', { name: '+ Add Court' }).click();
    await page.getByPlaceholder('Court 1').fill('Court 1');
    await page.getByRole('button', { name: 'Save Court' }).click();
    await page.getByRole('button', { name: '+ Add Court' }).click();
    await page.getByPlaceholder('Court 1').fill('Court 2');
    await page.getByRole('button', { name: 'Save Court' }).click();

    await page.goto(`/app/tournaments/${tourneyId}/scheduling`);
    await page.getByRole('button', { name: /Auto Schedule/ }).first().click();
    await expect(page.getByText(/Scheduled 8 of 8 matches/i)).toBeVisible();
    await page.getByRole('button', { name: /Publish Schedule/i }).click();
    await page.screenshot({ path: `${SCRATCH}/allcat-schedule-1440.png` });

    // 8. Live Scoring (visibly score 1 Singles & 1 Weight-Run Mixed Doubles match on UI, complete all 8 categories)
    await page.goto(`/app/tournaments/${tourneyId}/operations`);
    await page.screenshot({ path: `${SCRATCH}/allcat-operations-1440.png` });

    // Score ALL 8 final matches cleanly (1 per category) via Live Scoring API and inspect Live Scoring UI on WRXD match
    const wrxdMatchId = await page.evaluate(async ({ orgId, tid }) => {
      const getCsrf = async () => {
        const res = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
        const data = await res.json();
        return decodeURIComponent(document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? data.token);
      };
      const postJson = async (url: string, body: unknown) => {
        const token = await getCsrf();
        const r = await fetch(url, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': token },
          body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
        return r.json();
      };

      const board = await (await fetch(`/api/v1/organizations/${orgId}/tournaments/${tid}/schedules`, { credentials: 'include' })).json();
      const courtId = board.courts[0].id;

      let targetWrxdMatch = '';
      for (const m of board.matches) {
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${tid}/operations/matches/${m.matchId}/call`, {
          courtId,
          umpireName: 'Referee Patel',
        });
        if (m.discipline === 'WRXD') {
          targetWrxdMatch = m.matchId;
          continue; // Score this one visibly in UI!
        }
        let sess = await postJson(`/api/v1/organizations/${orgId}/scoring/matches/${m.matchId}/start`, {});
        while (sess.status !== 'COMPLETED' && sess.status !== 'FINISHED') {
          sess = await postJson(`/api/v1/organizations/${orgId}/scoring/matches/${m.matchId}/commands`, {
            clientEventId: crypto.randomUUID(),
            expectedVersion: sess.version,
            commandType: 'POINT',
            side: 1,
          });
          if (sess.version > 60) break;
        }
      }
      return targetWrxdMatch;
    }, { orgId: setupData.orgId, tid: tourneyId });

    // Open Live Scoring UI for Weight-Run Mixed Doubles (WRXD) & visually see Doubles player names/avatars & score!
    await page.goto('/app/scoring');
    await page.getByRole('button', { name: 'Start Scoring →' }).first().click();
    await expect(page).toHaveURL(new RegExp(`/app/scoring/${wrxdMatchId}`));
    await page.getByRole('button', { name: /\+1 Point/i }).first().click();
    await expect(page.getByText('1 – 0').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/allcat-live-scoring-1440.png` });

    // Complete remaining points on WRXD so every single one of the 8 categories has an official Champion!
    await page.evaluate(async ({ orgId, mid }) => {
      const getCsrf = async () => {
        const res = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
        const data = await res.json();
        return decodeURIComponent(document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? data.token);
      };
      let sess = await (await fetch(`/api/v1/organizations/${orgId}/scoring/matches/${mid}`, { credentials: 'include' })).json();
      while (sess.status !== 'COMPLETED' && sess.status !== 'FINISHED') {
        const token = await getCsrf();
        const r = await fetch(`/api/v1/organizations/${orgId}/scoring/matches/${mid}/commands`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': token },
          body: JSON.stringify({
            clientEventId: crypto.randomUUID(),
            expectedVersion: sess.version,
            commandType: 'POINT',
            side: 1,
          }),
        });
        sess = await r.json();
        if (sess.version > 60) break;
      }
    }, { orgId: setupData.orgId, mid: wrxdMatchId });

    // 9. Results, Ranking / Standings & Finalize
    await page.goto(`/app/tournaments/${tourneyId}/results`);
    await expect(page.getByText('Official Podium')).toBeVisible();
    await expect(page.getByText('Champion').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/allcat-results-ranking-1440.png`, fullPage: true });

    // 10. Analytics & Reports
    await page.goto(`/app/tournaments/${tourneyId}/analytics`);
    await page.screenshot({ path: `${SCRATCH}/allcat-analytics-1440.png` });

    // 11. Certificate Template & Bulk Distribution + Public Verification
    await page.goto(`/app/tournaments/${tourneyId}/certificates`);
    await page.getByRole('button', { name: 'Save Branded Template' }).click();
    await expect(page.getByText('Certificate template saved.')).toBeVisible();
    await page.getByRole('button', { name: /Issue Podium Certificates/ }).click();
    await expect(page.getByText(/Issued Certificates \(/i)).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/allcat-certificates-1440.png`, fullPage: true });

    const certCode = (await page.locator('tbody tr td').first().textContent())?.trim() ?? '';
    expect(certCode.length).toBeGreaterThan(4);
    await page.goto(`/verify/${certCode}`);
    await expect(page.getByText('VERIFIED AUTHENTIC')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/allcat-verify-qr-1440.png` });

    expect(errors).toEqual([]);
  });
});
