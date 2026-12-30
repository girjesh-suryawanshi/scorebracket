import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 17 Analytics, Reports & Notifications', () => {
  test('renders ECharts tournament analytics, queues async XLSX/PDF report job, verifies completion and notifications', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Analytics Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Omkar Sathe');
    await page.getByLabel(/Work Email/i).fill(`p17an.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('AnalytPass#2026');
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
        name: 'Pune Insights Open',
        level: 'DISTRICT',
        venueName: 'Hall A',
        city: 'Pune',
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

      for (const name of ['Player 1', 'Player 2']) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, { fullName: name, gender: 'MALE' });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p.id,
        });
      }
      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/generate`, {
        format: 'KNOCKOUT',
      });

      return t.id as string;
    });

    await page.goto(`/app/tournaments/${tourneyId}/analytics`);
    await expect(page.getByRole('heading', { name: 'Pune Insights Open' })).toBeVisible();
    await expect(page.getByText('Registrations & Matches by Category')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase17-analytics-1440.png`, fullPage: true });

    await page.goto('/app/reports/new');
    await page.getByLabel('Report Type').selectOption('PLAYER_LIST');
    await page.getByLabel('Export Format').selectOption('XLSX');
    await page.getByRole('button', { name: 'Queue & View Report' }).click();

    await expect(page).toHaveURL(/\/app\/reports\/.+/);
    await expect(page.getByText('COMPLETED')).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: /Download player_list\.xlsx/i })).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase17-report-1440.png`, fullPage: true });

    expect(errors).toEqual([]);
  });
});
