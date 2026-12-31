import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 16 Public Tournament Portal & Player Self-Service', () => {
  test('publishes tournament, accepts public player registration + sandbox checkout, shows public draws & player self-service lookup across desktop and mobile', async ({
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
    await page.getByLabel(/Organization Name/i).fill(`Portal Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Neha Gokhale');
    await page.getByLabel(/Work Email/i).fill(`p16pub.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('PortalPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    const slug = await page.evaluate(async () => {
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

      const closesAtIso = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
      const t = await postJson(`/api/v1/organizations/${orgId}/tournaments`, {
        name: 'Pune Public Shuttle Cup',
        level: 'DISTRICT',
        venueName: 'Shiv Complex',
        city: 'Pune',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        registrationClosesAt: closesAtIso,
      });

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories`, {
        name: "Men's Singles",
        discipline: 'MS',
        matchFormat: 'SINGLES',
        gender: 'MALE',
        ageGroup: 'OPEN',
        drawFormat: 'KNOCKOUT',
        maxEntries: 16,
        entryFeeMinor: 25000,
      });

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, {
        targetStatus: 'PUBLISHED',
      });
      return t.slug as string;
    });

    // Unauthenticated incognito public context!
    const pubCtx = await browser.newContext();
    const pubPage = await pubCtx.newPage();
    pubPage.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await pubPage.setViewportSize({ width: 1440, height: 900 });
    await pubPage.goto(`http://localhost:4201/t/${slug}`);
    await expect(pubPage.getByText('Pune Public Shuttle Cup')).toBeVisible();
    await pubPage.screenshot({ path: `${SCRATCH}/phase16-public-home-1440.png`, fullPage: true });

    await pubPage.goto(`http://localhost:4201/t/${slug}/register`);
    await expect(pubPage.getByText('Live Player Registration Link')).toBeVisible();
    await expect(pubPage.getByRole('timer')).toBeVisible();
    await expect(pubPage.getByText('Days')).toBeVisible();
    await expect(pubPage.getByText('Sec')).toBeVisible();
    await pubPage.getByRole('button', { name: /Next/i }).click();
    await pubPage.getByLabel('Player Full Name').fill('Public Entrant');
    await pubPage.getByLabel('Email').fill(`pubentrant.${unique}@club.test`);
    await pubPage.getByRole('button', { name: /Next/i }).click();
    await pubPage.getByRole('button', { name: 'Submit Entry' }).click();
    await expect(pubPage.getByText('Registration Code:')).toBeVisible();

    const code = (await pubPage.locator('span.font-mono.text-\\[\\#0755FF\\]').textContent())?.trim() ?? '';
    await pubPage.getByRole('button', { name: /Complete Sandbox Payment/ }).click();
    await expect(pubPage.getByText('Status: APPROVED · Payment: PAID')).toBeVisible();

    await pubPage.setViewportSize({ width: 360, height: 800 });
    await pubPage.goto(`http://localhost:4201/player/portal`);
    await pubPage.getByLabel('Registration Code').fill(code);
    await pubPage.getByLabel('Registered Email').fill(`pubentrant.${unique}@club.test`);
    await pubPage.getByRole('button', { name: 'Lookup Entry' }).click();
    await expect(pubPage.getByText(`Public Entrant (${code})`)).toBeVisible();
    await pubPage.screenshot({ path: `${SCRATCH}/phase16-player-portal-360.png`, fullPage: true });

    await pubCtx.close();
    expect(errors).toEqual([]);
  });
});
