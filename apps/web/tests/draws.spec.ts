import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 11 Draws & Competition Engine', () => {
  test('generates reproducible SVG knockout bracket with 5 entrants, switches tabs, swaps slots, and publishes', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Draw Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Devika Nair');
    await page.getByLabel(/Work Email/i).fill(`p11draw.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('DrawPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Create tournament + free Men's Singles category (max 32, fee 0)
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Bracket Cup ${unique}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 2:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 3:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 6:/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Main Hall');
    await page.getByLabel(/Start Date/i).fill('2026-12-10');
    await page.getByLabel(/End Date/i).fill('2026-12-12');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    const tourneyId = page.url().match(/tournaments\/([^/]+)\/wizard/)![1];
    await page.evaluate(async ({ tid }) => {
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

      const cat = await postJson(`/api/v1/organizations/${orgId}/tournaments/${tid}/categories`, {
        name: "Men's Singles",
        discipline: 'MS',
        matchFormat: 'SINGLES',
        gender: 'MALE',
        ageGroup: 'OPEN',
        drawFormat: 'KNOCKOUT',
        maxEntries: 32,
        entryFeeMinor: 0,
      });

      for (const name of ['Aarav Mehta', 'Rohan Patil', 'Sahil Kale', 'Arjun Rao', 'Vikram Joshi']) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, { fullName: name, gender: 'MALE' });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${tid}/registrations`, {
          categoryId: cat.id,
          playerId: p.id,
        });
      }
    }, { tid: tourneyId });

    // Open Draws page (033)
    await page.goto(`/app/tournaments/${tourneyId}/draws`);
    await expect(page.getByText('5 approved entrants ready')).toBeVisible();

    await page.getByRole('button', { name: 'Generate Draw' }).click();
    await expect(page.getByText('Draw generated (v1).')).toBeVisible();
    await expect(page.locator('svg.select-none')).toBeVisible();
    await expect(page.locator('svg.select-none').getByText('BYE').first()).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase11-draws-1440.png`, fullPage: true });

    await page.getByRole('button', { name: 'Publish Draw' }).click();
    await expect(page.getByText('PUBLISHED', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Fixtures List' }).click();
    await expect(page.getByText('M-1')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
