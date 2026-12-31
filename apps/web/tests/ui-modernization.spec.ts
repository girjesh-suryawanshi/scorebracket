import { expect, test } from '@playwright/test';

test.describe('MatchArena UI/UX Modernization Verification', () => {
  test('verifies landing discovery, auth UX, guided sidebar, certificate templates, celebrations, and responsive viewports', async ({
    page,
  }) => {
    test.setTimeout(90000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const ts = Date.now();
    const orgEmail = `modern-${ts}@matcharena.test`;

    // 1. Landing Page Hero + Auth Screens
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every Tournament\.\s*One Powerful Platform\./i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Ongoing & Upcoming Badminton Tournaments/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Built for Modern Badminton Operations/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /How ScoreBracket Works/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Ready to Organize Your Next Tournament\?/i })).toBeVisible();
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-landing-1440.png', fullPage: true });

    await page.goto('/auth/login');
    await expect(page.getByRole('heading', { name: /Welcome Back/i })).toBeVisible();
    await expect(page.getByText(/Login to your ScoreBracket account/i)).toBeVisible();
    await expect(page.getByText(/Secure & Safe/i)).toBeVisible();
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-login-1440.png', fullPage: false });
    await page.setViewportSize({ width: 390, height: 844 });
    const loginOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(loginOverflow, 'Login overflow at 390').toBe(false);
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-login-390.png', fullPage: false });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /Show password/i }).click();
    await expect(page.locator('#login-password')).toHaveAttribute('type', 'text');

    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /Database-Driven SaaS Plans/i })).toBeVisible();
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-pricing-1440.png', fullPage: true });

    await page.goto('/tournaments');
    await expect(page.getByRole('heading', { name: /Discover Public Badminton Tournaments/i })).toBeVisible();
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-tournaments-1440.png', fullPage: false });

    // 2. Register Org & Setup Public Tournament
    await page.goto('/auth/register');
    await expect(page.getByRole('heading', { name: /Set Up Your Organization/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Create Your Organization/i })).toBeVisible();
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-register-1440.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    const regOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(regOverflow, 'Register overflow at 390').toBe(false);
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-register-390.png', fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel(/Organization Name/i).fill(`Modern Shuttle Club ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Rao');
    await page.getByLabel(/Work Email/i).fill(orgEmail);
    await page.locator('#reg-password').fill('ModernPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9822001122');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-onboarding-1440.png', fullPage: true });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    const created = await page.evaluate(async (stamp) => {
      const getCsrf = async () => {
        const res = await fetch('/api/v1/auth/csrf', { cache: 'no-store', credentials: 'include' });
        const d = await res.json();
        const cookieRow = document.cookie.split('; ').find((row) => row.startsWith('XSRF-TOKEN='));
        return cookieRow ? decodeURIComponent(cookieRow.slice('XSRF-TOKEN='.length)) : (d.token as string);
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
      const me = await (await fetch('/api/v1/auth/me', { credentials: 'include' })).json();
      const orgId = me.activeOrganization.id as string;

      const t = await post(`/api/v1/organizations/${orgId}/tournaments`, {
        name: `Grand Discovery Open ${stamp}`,
        level: 'STATE',
        tournamentType: 'OPEN',
        venueName: 'MatchArena Stadium',
        city: 'Pune',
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
        fullName: 'Vikram Singh',
        email: `vikram.${stamp}@test.local`,
        phone: '+919800010001',
        gender: 'MALE',
      });
      const p2 = await post(`/api/v1/organizations/${orgId}/players`, {
        fullName: 'Arjun Nair',
        email: `arjun.${stamp}@test.local`,
        phone: '+919800010002',
        gender: 'MALE',
      });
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
        randomSeed: 7,
      });
      await post(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/publish`, {});
      const matchId = draw.matches[0].id as string;

      await post(`/api/v1/organizations/${orgId}/scoring/matches/${matchId}/start`, {});
      return { tid: t.id as string, tName: t.name as string, matchId };
    }, ts);

    // 3. Dashboard Live Insights & Guided Sidebar Verification (Zero Phase 08/12 Stubs)
    await page.goto('/app/dashboard');
    await expect(page.getByText(created.tName).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Phase 08|Phase 12/i)).toHaveCount(0);
    await expect(page.getByText('Guided Workflow')).toBeVisible();
    await expect(page.getByText(/Next:/i).first()).toBeVisible();

    // 4. Verify Public Tournament Appears Dynamically on Landing Page
    await page.goto('/');
    await page.locator('#lp-search').fill(created.tName);
    await expect(page.getByText(created.tName).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: /View Details/i }).first()).toBeVisible();

    // 5. Scoring Page: 3D Court Toggle + Set/Match Victory Celebration
    await page.goto(`/app/scoring/${created.matchId}`);
    await expect(page.getByRole('button', { name: /2D Top-Down View|3D Court View/i })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /2D Top-Down View|3D Court View/i }).click();

    const side1Btn = page.locator('button:has-text("+1 Point")').first();
    for (let i = 0; i < 21; i++) {
      await expect(side1Btn).toBeEnabled({ timeout: 5000 });
      await side1Btn.click();
    }
    await expect(page.getByText(/Congratulations! Set Won!/i)).toBeVisible({ timeout: 10000 });

    for (let i = 0; i < 21; i++) {
      await expect(side1Btn).toBeEnabled({ timeout: 5000 });
      await side1Btn.click();
    }
    await expect(page.getByText(/Congratulations, Champion!/i)).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Continue/i }).click();

    // 6. Multi-Template Certificate Designer + Issuance + Verify
    await page.goto(`/app/tournaments/${created.tid}/certificates`);
    await page.getByRole('button', { name: '🥈 Runner-Up' }).click();
    await expect(page.getByText('Silver Achievement').first()).toBeVisible();
    await page.getByRole('button', { name: '🏸 Participation' }).click();
    await expect(page.getByText('Classic Participation').first()).toBeVisible();
    await page.getByRole('button', { name: '🏆 Winner' }).click();
    await page.getByRole('button', { name: 'Save Branded Template' }).click();
    await expect(page.getByText('Certificate template saved.')).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /Issue Podium Certificates/i }).click();
    await expect(page.getByText(/Download Bulk ZIP/i)).toBeVisible({ timeout: 10000 });

    // 7. Responsive Overflow Check (390px Mobile & 768px Tablet)
    for (const vp of [
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      const lpOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(lpOverflow, `Landing overflow at ${vp.width}`).toBe(false);
      if (vp.width === 390) {
        await expect(page.getByRole('heading', { name: /Every Tournament\./i })).toBeVisible();
        await page.screenshot({ path: 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/redesign-landing-390.png', fullPage: false });
      }

      await page.goto('/app/dashboard');
      const dashOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(dashOverflow, `Dashboard overflow at ${vp.width}`).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
  });
});
