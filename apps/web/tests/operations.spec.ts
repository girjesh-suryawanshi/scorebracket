import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 13 Match Operations & Command Center', () => {
  test('receives realtime STOMP updates across two browser tabs during check-in, call-to-court, warmup, incident, and walkover progression', async ({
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
    await page.getByLabel(/Organization Name/i).fill(`Ops Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Deshpande');
    await page.getByLabel(/Work Email/i).fill(`p13ops.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('OpsPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });

    const tourneyId = await page.evaluate(async () => {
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
        name: 'Command Arena',
        city: 'Pune',
        primary: true,
      });
      await postJson(`/api/v1/organizations/${orgId}/venues/${v.id}/courts`, {
        name: 'Show Court 1',
        courtNumber: 1,
        hallName: 'Main',
      });

      const t = await postJson(`/api/v1/organizations/${orgId}/tournaments`, {
        name: 'Command Championship',
        level: 'DISTRICT',
        venueName: 'Command Arena',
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

      for (const name of ['Player Alpha', 'Player Beta', 'Player Gamma', 'Player Delta']) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, { fullName: name, gender: 'MALE' });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p.id,
        });
      }

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/generate`, {
        format: 'KNOCKOUT',
        randomSeed: 77,
      });

      return t.id as string;
    });

    await page.goto(`/app/tournaments/${tourneyId}/operations`);
    await expect(page.getByText('WS: CONNECTED')).toBeVisible({ timeout: 10000 });

    // Open second authenticated observer page in same context to verify realtime STOMP push!
    const observer = await browser.newPage({ storageState: await page.context().storageState() });
    await observer.goto(`http://localhost:4201/app/tournaments/${tourneyId}/operations`);
    await expect(observer.getByText('WS: CONNECTED')).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Check In Both' }).first().click();
    await expect(page.getByText('✓ Both Checked In').first()).toBeVisible();
    await expect(observer.getByText('✓ Both Checked In').first()).toBeVisible({ timeout: 8000 });

    await page.getByRole('button', { name: 'Call to Court' }).first().click();
    await page.getByLabel('Chair Umpire').fill('R. Krishnan');
    await page.getByRole('button', { name: 'Call Match' }).click();
    await expect(page.getByText('CALLED').first()).toBeVisible();
    await expect(observer.getByText('CALLED').first()).toBeVisible({ timeout: 8000 });

    await page.getByRole('button', { name: 'Start Warmup' }).first().click();
    await expect(page.getByText('IN_WARMUP').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase13-operations-1440.png`, fullPage: true });

    await page.getByRole('button', { name: '+ Incident' }).first().click();
    await page.getByLabel('Description').fill('Shuttlecock speed check delay');
    await page.getByRole('button', { name: 'Save Incident' }).click();
    await expect(page.getByText('Shuttlecock speed check delay')).toBeVisible();

    await page.getByRole('button', { name: 'Walkover / Retire' }).first().click();
    await page.getByLabel('Official Reason').fill('Ankle injury prior to match');
    await page.getByRole('button', { name: 'Confirm Outcome' }).click();
    await expect(page.getByText('WALKOVER').first()).toBeVisible();

    await page.goto(`/app/tournaments/${tourneyId}/operations/matches`);
    await expect(page.getByText('Match M-1')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase13-operations-list-1440.png`, fullPage: true });

    await observer.close();
    expect(errors).toEqual([]);
  });
});
