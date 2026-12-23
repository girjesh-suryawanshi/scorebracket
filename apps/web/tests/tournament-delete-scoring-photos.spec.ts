import { expect, test } from '@playwright/test';

const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ScAAAAASUVORK5CYII=';

test.describe('Tournament Edit/Delete & Scoring Player Images', () => {
  test('allows org to edit & delete draft tournament and shows player photos in live scoring', async ({ page }) => {
    test.setTimeout(90000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Photo Shuttle Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Vikram Rao');
    await page.getByLabel(/Work Email/i).fill(`ps-${ts}@matcharena.test`);
    await page.locator('#reg-password').fill('ShuttlePass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9822003344');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 1. Create Draft Tournament and test Edit & Delete UI on /app/tournaments
    const draftName = `Temp Draft ${ts}`;
    const liveSetup = await page.evaluate(
      async ({ stamp, dName, pngB64 }) => {
        const getCsrf = async () => {
          const res = await fetch('/api/v1/auth/csrf', { cache: 'no-store', credentials: 'include' });
          const d = await res.json();
          const row = document.cookie.split('; ').find((r) => r.startsWith('XSRF-TOKEN='));
          return row ? decodeURIComponent(row.slice('XSRF-TOKEN='.length)) : (d.token as string);
        };
        const post = async (url: string, body: unknown) => {
          const token = await getCsrf();
          const r = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': token },
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error(`${url} failed: ${r.status} ${await r.text()}`);
          return r.json();
        };
        const uploadPhoto = async (url: string) => {
          const token = await getCsrf();
          const raw = atob(pngB64);
          const arr = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
          const fd = new FormData();
          fd.append('file', new Blob([arr], { type: 'image/png' }), 'player.png');
          const r = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-XSRF-TOKEN': token },
            body: fd,
          });
          if (!r.ok) throw new Error(`${url} photo upload failed: ${r.status}`);
          return r.json();
        };

        const me = await (await fetch('/api/v1/auth/me', { credentials: 'include' })).json();
        const orgId = me.activeOrganization.id as string;

        await post(`/api/v1/organizations/${orgId}/tournaments`, {
          name: dName,
          level: 'CLUB',
          tournamentType: 'OPEN',
          venueName: 'Court 1',
          city: 'Indore',
          startDate: '2026-12-26',
          endDate: '2026-12-27',
        });

        const t = await post(`/api/v1/organizations/${orgId}/tournaments`, {
          name: `Singles Photo Cup ${stamp}`,
          level: 'STATE',
          tournamentType: 'OPEN',
          venueName: 'Arena Central',
          city: 'Indore',
          startDate: '2026-12-26',
          endDate: '2026-12-28',
          isPublic: true,
        });
        const cat = await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories`, {
          name: "Men's Singles",
          discipline: 'MS',
          matchFormat: 'SINGLES',
          gender: 'MALE',
          ageGroup: 'OPEN',
          drawFormat: 'KNOCKOUT',
          maxEntries: 8,
          entryFeeMinor: 0,
        });
        await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, { targetStatus: 'PUBLISHED' });
        await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, { targetStatus: 'REGISTRATION_OPEN' });

        const p1 = await post(`/api/v1/organizations/${orgId}/players`, {
          fullName: 'Siddharth Menon',
          email: `sid.${stamp}@test.local`,
          phone: '+919800010011',
          gender: 'MALE',
          dateOfBirth: '1997-05-10',
        });
        const p2 = await post(`/api/v1/organizations/${orgId}/players`, {
          fullName: 'Pranav Kulkarni',
          email: `pranav.${stamp}@test.local`,
          phone: '+919800010012',
          gender: 'MALE',
          dateOfBirth: '1996-08-20',
        });
        await uploadPhoto(`/api/v1/organizations/${orgId}/players/${p1.id}/photo`);
        await uploadPhoto(`/api/v1/organizations/${orgId}/players/${p2.id}/photo`);

        await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p1.id,
          approved: true,
        });
        await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p2.id,
          approved: true,
        });

        await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/transition`, { targetStatus: 'REGISTRATION_CLOSED' });
        const draw = await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/generate`, {
          format: 'KNOCKOUT',
          randomSeed: 9,
        });
        await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/publish`, {});
        const matchId = draw.matches[0].id as string;
        await post(`/api/v1/organizations/${orgId}/scoring/matches/${matchId}/start`, {});
        return { matchId, p1Id: p1.id as string };
      },
      { stamp: ts, dName: draftName, pngB64: PNG_1X1_BASE64 },
    );

    // Verify Edit & Delete Draft Tournament from /app/tournaments
    await page.goto('/app/tournaments');
    const draftCard = page.locator('article', { hasText: draftName });
    await expect(draftCard).toBeVisible({ timeout: 10000 });
    await draftCard.getByRole('link', { name: 'Edit' }).click();
    await expect(page).toHaveURL(/\/app\/tournaments\/.*\/wizard/, { timeout: 10000 });

    await page.goto('/app/tournaments');
    const draftCardAgain = page.locator('article', { hasText: draftName });
    await draftCardAgain.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Confirm Delete' }).click();
    await expect(page.getByText(/Tournament permanently deleted\./i)).toBeVisible({ timeout: 10000 });
    await expect(page.locator('article', { hasText: draftName })).toHaveCount(0);

    // Verify Player Profile shows uploaded portrait
    await page.goto(`/app/players/${liveSetup.p1Id}`);
    const profileImg = page.locator('img[alt="Siddharth Menon"]');
    await expect(profileImg).toBeVisible({ timeout: 10000 });
    await expect
      .poll(async () => profileImg.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0))
      .toBe(true);

    // Verify Scoring Window renders both player photos in scoreboard & buttons
    await page.goto(`/app/scoring/${liveSetup.matchId}`);
    await expect(page.getByRole('heading', { name: /Siddharth Menon/i }).first()).toBeVisible({ timeout: 10000 });
    const scorerImgs = page.locator('app-ma-player-avatar-group img');
    await expect(scorerImgs.first()).toBeVisible({ timeout: 10000 });
    const loadedCount = await scorerImgs.evaluateAll(
      (els) => els.filter((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0).length,
    );
    expect(loadedCount).toBeGreaterThanOrEqual(4);
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/scoring-with-photos-1440.png', fullPage: false });

    expect(consoleErrors).toEqual([]);
  });
});
