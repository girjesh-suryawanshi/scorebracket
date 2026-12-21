import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 12 Venues, Courts & Scheduling', () => {
  test('creates venue and courts, generates draw, runs auto-schedule, enforces conflict check, and publishes schedule', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Sched Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Vikram Deshmukh');
    await page.getByLabel(/Work Email/i).fill(`p12sched.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('SchedPass#2026');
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

      const t = await postJson(`/api/v1/organizations/${orgId}/tournaments`, {
        name: 'Pune Venue Open',
        level: 'DISTRICT',
        venueName: 'Main Hall',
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

      for (const name of ['Player One', 'Player Two', 'Player Three', 'Player Four']) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, { fullName: name, gender: 'MALE' });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p.id,
        });
      }

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/generate`, {
        format: 'KNOCKOUT',
        randomSeed: 99,
      });

      return t.id as string;
    });

    // Navigate to Venues & Courts page (008/029)
    await page.goto('/app/venues');
    await page.getByRole('button', { name: /Add Primary Venue|\+ Add Venue/ }).first().click();
    await page.getByPlaceholder('e.g. Shiv Chhatrapati Sports Complex').fill('Shiv Chhatrapati Arena');
    await page.getByRole('button', { name: 'Save Venue' }).click();
    await expect(page.getByText('Courts — Shiv Chhatrapati Arena')).toBeVisible();

    await page.getByRole('button', { name: '+ Add Court' }).click();
    await page.getByPlaceholder('Court 1').fill('Court 1');
    await page.getByRole('button', { name: 'Save Court' }).click();
    await expect(page.getByText('C1 · AVAILABLE')).toBeVisible();

    await page.getByRole('button', { name: '+ Add Court' }).click();
    await page.getByPlaceholder('Court 1').fill('Court 2');
    await page.getByRole('button', { name: 'Save Court' }).click();
    await expect(page.getByText('C2 · AVAILABLE')).toBeVisible();

    await page.screenshot({ path: `${SCRATCH}/phase12-venues-1440.png`, fullPage: true });

    // Navigate to Tournament Scheduling page (001/028/019)
    await page.goto(`/app/tournaments/${tourneyId}/scheduling`);
    await expect(page.getByText('Unscheduled Matches (3)')).toBeVisible();

    await page.getByRole('button', { name: /Auto Schedule/ }).first().click();
    await expect(page.getByText('Scheduled 3 of 3 matches.')).toBeVisible();
    await expect(page.getByText('3 / 3 scheduled')).toBeVisible();

    await page.screenshot({ path: `${SCRATCH}/phase12-scheduling-1440.png`, fullPage: true });

    await page.getByRole('button', { name: 'Publish Schedule' }).click();
    await expect(page.getByText('Schedule v1 published.')).toBeVisible();
    await expect(page.getByText('PUBLISHED', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: /Conflicts/ }).click();
    await expect(page.getByText(/Zero hard court, player overlap/)).toBeVisible();

    expect(errors).toEqual([]);
  });
});
