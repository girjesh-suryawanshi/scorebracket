import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 14 Web Live Scoring & Realtime', () => {
  test('scores live BWF match points, propagates real-time STOMP updates across two browser tabs, supports undo and mobile touch view', async ({
    browser,
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Score Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Karan Kulkarni');
    await page.getByLabel(/Work Email/i).fill(`p14score.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('ScorePass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });

    const { matchId, courtId } = await page.evaluate(async () => {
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

      const v = await postJson(`/api/v1/organizations/${orgId}/venues`, {
        name: 'Scoring Arena',
        city: 'Pune',
        primary: true,
      });
      const ct = await postJson(`/api/v1/organizations/${orgId}/venues/${v.id}/courts`, {
        name: 'Center Court',
        courtNumber: 1,
        hallName: 'Main',
      });

      const t = await postJson(`/api/v1/organizations/${orgId}/tournaments`, {
        name: 'Shuttle Live Open',
        level: 'DISTRICT',
        venueName: 'Scoring Arena',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
      });

      const cat = await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories`, {
        name: "Men's Singles",
        discipline: 'MS',
        matchFormat: 'SINGLES',
        gender: 'MALE',
        ageGroup: 'OPEN',
        drawFormat: 'KNOCKOUT',
        maxEntries: 16,
        entryFeeMinor: 0,
      });

      for (const name of ['Rohan Kulkarni', 'Arjun Mehta']) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, { fullName: name, gender: 'MALE' });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p.id,
        });
      }

      const draw = await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/generate`, {
        format: 'KNOCKOUT',
        randomSeed: 12,
      });
      const mId = draw.matches[0].id as string;

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/operations/matches/${mId}/call`, {
        courtId: ct.id,
        umpireName: 'S. Iyer',
      });

      return { matchId: mId, courtId: ct.id as string };
    });

    await page.goto('/app/scoring');
    await expect(page.getByText('Ready to Score (1)')).toBeVisible();
    await page.getByRole('button', { name: 'Start Scoring →' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/scoring/${matchId}`));
    await expect(page.getByText('WS: CONNECTED')).toBeVisible({ timeout: 10000 });

    // Open court display tab and confirm live STOMP score sync
    const displayPage = await browser.newPage({ storageState: await page.context().storageState() });
    await displayPage.goto(`http://localhost:4201/court-display/${courtId}`);
    await expect(displayPage.getByText('WS: CONNECTED')).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /\+1 Point.*Arjun Mehta|\+1 Point.*Rohan Kulkarni/i }).first().click();
    await expect(page.getByText('1 – 0').first()).toBeVisible();
    await expect(displayPage.getByText('1 – 0').first()).toBeVisible({ timeout: 8000 });

    await page.getByRole('button', { name: /\+1 Point/i }).last().click();
    await expect(page.getByText('1 – 1').first()).toBeVisible();

    await page.screenshot({ path: `${SCRATCH}/phase14-scoring-1440.png`, fullPage: true });

    await page.getByRole('button', { name: /Undo Point/ }).click();
    await expect(page.getByText('1 – 0').first()).toBeVisible();

    // Verify 390px mobile umpire touch controls view
    await displayPage.goto(`http://localhost:4201/umpire/matches/${matchId}`);
    await displayPage.setViewportSize({ width: 390, height: 844 });
    await expect(displayPage.getByText('Umpire Point Controls')).toBeVisible();
    await displayPage.screenshot({ path: `${SCRATCH}/phase14-umpire-390.png`, fullPage: true });

    await displayPage.close();
    expect(errors).toEqual([]);
  });
});
