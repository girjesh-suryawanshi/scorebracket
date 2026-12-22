import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Guided 8-Step Wizard, Intelligent Form Engine, Manual Drag & Drop Draws, and QR Check-In', () => {
  test('walks through 8-step wizard for Corporate event, verifies auto-generated form, manual draw editing, and player QR self check-in', async ({
    page,
    browser,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Org & Complete Onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Shuttle Enterprise ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Sharma');
    await page.getByLabel(/Work Email/i).fill(`ent-${ts}@matcharena.test`);
    await page.locator('#reg-password').fill('EnterPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9822334455');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/, { timeout: 15000 });
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15000 });

    // 2. Step 1 -> Step 2 (Corporate / Internal Event) -> Step 3 (Free Category) -> Step 4..8 -> Publish
    await page.goto('/app/tournaments/new');
    await expect(page.getByRole('heading', { name: /Step 1: Basic Tournament Information/i })).toBeVisible();
    await page.getByLabel(/Tournament Name/i).fill(`Enterprise Cup ${ts}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 2: Competition Level & Tournament Type/i })).toBeVisible();
    await page.locator('#w-level').selectOption('CORPORATE');
    await page.locator('#w-type').selectOption('INTERNAL_EVENT');
    await expect(page.getByText(/Corporate \/ Employee Event Pack/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 3: Sports & Competition Categories/i })).toBeVisible();
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 4: Tournament Rules/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 5: Player Registration Configuration/i })).toBeVisible();
    // Auto-populated Corporate fields appear automatically!
    await expect(page.getByText('Employee Number / Employee ID').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Department Name').first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 6: Venue, Courts/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('Corporate Sports Arena');
    await page.getByLabel(/City/i).fill('Bengaluru');
    await page.getByLabel(/Start Date/i).fill('2026-12-27');
    await page.getByLabel(/End Date/i).fill('2026-12-28');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 7: Draw & Competition Format/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 8: Review & Publish/i })).toBeVisible();
    await expect(page.getByText(/Ready to publish/i)).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/wizard-step8-review-1440.png` });
    await page.getByRole('button', { name: /Publish Tournament/i }).click();

    await expect(page).toHaveURL(/\/app\/tournaments\/[^/]+\/overview/, { timeout: 15000 });
    const tid = page.url().split('/')[5];

    // 3. Seed 4 approved registrations via API so we can test Manual Draw + QR Self Check-In cleanly
    const seededRegs = await page.evaluate(async ({ tId }) => {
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
      const tour = await (await fetch(`/api/v1/organizations/${orgId}/tournaments/${tId}`, { credentials: 'include' })).json();
      const catId = tour.categories[0].id;
      const regs = [];
      for (let i = 1; i <= 4; i++) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, {
          fullName: `Employee ${i}`,
          email: `emp${i}.${Date.now()}@matcharena.test`,
          phone: `+91987770000${i}`,
          gender: 'MALE',
          dateOfBirth: '1994-06-15',
        });
        const r = await postJson(`/api/v1/organizations/${orgId}/tournaments/${tId}/registrations`, {
          categoryId: catId,
          playerId: p.id,
          customValues: [
            { fieldKey: 'employee_number', valueText: `EMP-50${i}` },
            { fieldKey: 'department_name', valueText: 'Engineering' },
            { fieldKey: 'place_of_posting', valueText: 'Bengaluru Campus' },
          ],
        });
        regs.push({ registrationCode: r.registrationCode, phone: p.phone });
      }
      return regs;
    }, { tId: tid });

    // 4. Draws Page: Manual Draw Editor + Set BYE + Publish + Controlled Unlock + Revision History
    await page.goto(`/app/tournaments/${tid}/draws`);
    await page.getByRole('button', { name: 'Manual Draw' }).click();
    await expect(page.getByText(/Drag & Drop Manual Editor/i)).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SCRATCH}/draws-manual-editor-1440.png` });

    // Convert a Round-1 slot to BYE and place unplaced entrant back
    await page.getByRole('button', { name: 'Set BYE' }).first().click();
    await expect(page.getByText(/Unplaced Approved Entrants/i)).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Publish Draw' }).click();
    await expect(page.getByRole('button', { name: /Unlock Published Draw/i })).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /Unlock Published Draw/i }).click();
    await page.getByLabel(/Unlock draw reason/i).fill('Adjusting seeding after HR update');
    await page.getByRole('button', { name: 'Confirm Unlock' }).click();
    await expect(page.getByRole('button', { name: 'Publish Draw' })).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Revision History' }).click();
    await expect(page.getByText(/UNLOCKED_FOR_EDIT/i)).toBeVisible();

    // 5. QR Check-In Dashboard & Public Player Self Check-In Page (unauthenticated mobile view)
    await page.goto(`/app/tournaments/${tid}/check-in`);
    await page.locator('#chk-title').fill('Main Lobby QR Desk');
    await page.getByRole('button', { name: /\+ Generate Check-In QR Code/i }).click();
    await expect(page.getByText('Main Lobby QR Desk').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SCRATCH}/checkin-dashboard-1440.png` });

    const checkInHref = await page.getByRole('link', { name: 'Open ↗' }).first().getAttribute('href');
    expect(checkInHref).toMatch(/\/p\/check-in\/chk_/);

    // Public context scans QR code on smartphone (no organizer session!)
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto(checkInHref!);
    await expect(mobilePage.getByText(`Enterprise Cup ${ts}`)).toBeVisible({ timeout: 10000 });
    await mobilePage.locator('#pchk-code').fill(seededRegs[0].registrationCode);
    await mobilePage.locator('#pchk-contact').fill(seededRegs[0].phone);
    await mobilePage.getByRole('button', { name: /Verify & Mark Check-In/i }).click();

    await expect(mobilePage.getByText(/Check-In Confirmed!/i)).toBeVisible({ timeout: 10000 });
    await expect(mobilePage.getByText('Employee 1', { exact: true })).toBeVisible();
    await mobilePage.screenshot({ path: `${SCRATCH}/public-qr-checkin-390.png` });
    await mobileCtx.close();

    // Admin refreshes live dashboard and verifies 1/4 checked in (25%)
    await page.getByRole('button', { name: /Refresh Live Stats/i }).click();
    await expect(page.getByText('25%').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('QR_SELF_CHECKIN').first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
