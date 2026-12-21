import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 19 Full Production Lifecycle Regression', () => {
  test('executes end-to-end tournament SaaS lifecycle from onboarding & billing through scoring, QR certificates & analytics export', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Organization & Complete Onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`National Release Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Arjun Deshpande');
    await page.getByLabel(/Work Email/i).fill(`e2e-${ts}@shuttle.test`);
    await page.locator('#reg-password').fill('ReleaseE2E#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9811122334');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Activate Pro Subscription Plan
    await page.goto('/app/billing/plans');
    await expect(page.getByText('Professional (Dev Synthetic)')).toBeVisible();
    await page.getByRole('button', { name: 'Select Plan' }).nth(1).click();
    await expect(page).toHaveURL(/\/app\/billing\/subscription/, { timeout: 15000 });

    // 3. Create Tournament, Paid Category, Publish, Players, Registrations & Payment Orders
    const prep = await page.evaluate(async () => {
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
        if (!r.ok) throw new Error(`POST ${url} HTTP ${r.status}: ${await r.text()}`);
        return r.json();
      };

      const me = await (await fetch('/api/v1/auth/me', { credentials: 'include' })).json();
      const orgId = me.activeOrganization.id as string;

      const t = await postJson(`/api/v1/organizations/${orgId}/tournaments`, {
        name: 'All India Release Open',
        level: 'STATE',
        venueName: 'Balewadi National Stadium',
        city: 'Pune',
        startDate: '2026-12-18',
        endDate: '2026-12-20',
        visibility: 'PUBLIC',
      });

      const cat = await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories`, {
        name: "Men's Singles Open",
        discipline: 'MS',
        matchFormat: 'SINGLES',
        gender: 'MALE',
        ageGroup: 'OPEN',
        drawFormat: 'KNOCKOUT',
        maxEntries: 16,
        entryFeeMinor: 50000,
      });

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, {
        targetStatus: 'PUBLISHED',
      });

      const orderIds: string[] = [];
      for (const name of ['Rohan Kulkarni', 'Siddharth Menon']) {
        const player = await postJson(`/api/v1/organizations/${orgId}/players`, { fullName: name, gender: 'MALE' });
        const reg = await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: player.id,
        });
        const order = await postJson(`/api/v1/organizations/${orgId}/payments/entry-fee-orders`, {
          registrationId: reg.id,
        });
        orderIds.push(order.id as string);
      }

      return { orgId, tournamentId: t.id as string, slug: t.slug as string, categoryId: cat.id as string, orderIds };
    });

    // 4. Complete Server-Verified HMAC Sandbox Checkout for Both Paid Entrants
    for (const orderId of prep.orderIds) {
      await page.goto(`/app/checkout/${orderId}`);
      await page.getByRole('button', { name: /Authorize & Verify Payment/i }).click();
      await expect(page.getByText(/Payment verified and captured cleanly/i)).toBeVisible();
    }

    // 5. Generate Draw, Provision Venue/Court, Auto-Schedule, Call-to-Court, Warmup & Score Winner
    await page.evaluate(async (ctx) => {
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
        if (!r.ok) throw new Error(`POST ${url} HTTP ${r.status}: ${await r.text()}`);
        return r.json();
      };

      const venue = await postJson(`/api/v1/organizations/${ctx.orgId}/venues`, {
        name: 'Balewadi Complex',
        city: 'Pune',
        primary: true,
      });
      const court = await postJson(`/api/v1/organizations/${ctx.orgId}/venues/${venue.id}/courts`, {
        name: 'Show Court 1',
        courtNumber: 1,
        hallName: 'Main Hall',
      });

      const draw = await postJson(
        `/api/v1/organizations/${ctx.orgId}/tournaments/${ctx.tournamentId}/categories/${ctx.categoryId}/draws/generate`,
        { format: 'KNOCKOUT', randomSeed: 7 },
      );
      const matchId = draw.matches[0].id as string;

      await postJson(`/api/v1/organizations/${ctx.orgId}/tournaments/${ctx.tournamentId}/schedules/auto`, {
        slotMinutes: 45,
      });
      await postJson(
        `/api/v1/organizations/${ctx.orgId}/tournaments/${ctx.tournamentId}/operations/matches/${matchId}/call`,
        { courtId: court.id },
      );
      await postJson(
        `/api/v1/organizations/${ctx.orgId}/tournaments/${ctx.tournamentId}/operations/matches/${matchId}/warmup`,
        {},
      );
      await postJson(
        `/api/v1/organizations/${ctx.orgId}/tournaments/${ctx.tournamentId}/categories/${ctx.categoryId}/draws/matches/${matchId}/advance`,
        { winnerSlot: 1, scoreSummary: '21-15, 21-12' },
      );
    }, prep);

    // 6. Finalize Results, Generate & Publicly Verify QR PDF Certificate
    await page.goto(`/app/tournaments/${prep.tournamentId}/results`);
    await expect(page.getByText('Official Podium')).toBeVisible();
    await page.getByRole('button', { name: /Finalize & Lock/ }).click();
    await expect(page.getByText('FINALIZED & LOCKED')).toBeVisible();

    await page.goto(`/app/tournaments/${prep.tournamentId}/certificates`);
    await page.getByRole('button', { name: 'Save Branded Template' }).click();
    await expect(page.getByText('Certificate template saved.')).toBeVisible();
    await page.getByRole('button', { name: /Issue Podium Certificates/ }).click();
    await expect(page.getByText('Issued Certificates (2)')).toBeVisible();
    const certCode = (await page.locator('tbody tr td').first().textContent())?.trim() ?? '';

    await page.goto(`/verify/${certCode}`);
    await expect(page.getByText('VERIFIED AUTHENTIC')).toBeVisible();

    // 7. Public Portal Home + Analytics Dashboard
    await page.goto(`/t/${prep.slug}`);
    await expect(page.getByText('All India Release Open')).toBeVisible();

    await page.goto(`/app/tournaments/${prep.tournamentId}/analytics`);
    await expect(page.getByText('All India Release Open')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase19-e2e-verified-1440.png` });

    expect(errors).toEqual([]);
  });
});
