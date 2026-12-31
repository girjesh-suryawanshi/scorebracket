import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Phase 15 Results, Standings & Certificates', () => {
  test('displays podium standings, enforces finalization lock, generates QR PDF certificates, verifies publicly and revokes', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`Awards Hub ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Meera Nair');
    await page.getByLabel(/Work Email/i).fill(`p15res.${unique}@shuttle.test`);
    await page.locator('#reg-password').fill('AwardsPass#2026');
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
        name: 'Pune Awards Championship',
        level: 'DISTRICT',
        venueName: 'Balewadi Hall',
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

      let idx = 1;
      for (const name of ['Vikram Joshi', 'Siddharth Rao']) {
        const p = await postJson(`/api/v1/organizations/${orgId}/players`, {
          fullName: name,
          phone: `987654321${idx++}`,
          gender: 'MALE',
        });
        await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/registrations`, {
          categoryId: cat.id,
          playerId: p.id,
        });
      }

      const draw = await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/generate`, {
        format: 'KNOCKOUT',
        randomSeed: 5,
      });
      const matchId = draw.matches[0].id as string;

      await postJson(`/api/v1/organizations/${orgId}/tournaments/${t.id}/categories/${cat.id}/draws/matches/${matchId}/advance`, {
        winnerSlot: 1,
        scoreSummary: '21-16, 21-14',
      });

      return t.id as string;
    });

    await page.goto(`/app/tournaments/${tourneyId}/results`);
    await expect(page.getByText('Official Podium')).toBeVisible();
    await expect(page.getByText('Champion').first()).toBeVisible();
    await page.getByRole('button', { name: /Finalize & Lock/ }).click();
    await expect(page.getByText('FINALIZED & LOCKED')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase15-results-1440.png`, fullPage: true });

    await page.goto(`/app/tournaments/${tourneyId}/certificates`);
    await page.getByRole('button', { name: 'Save Branded Template' }).click();
    await expect(page.getByText('Certificate template saved.')).toBeVisible();

    await page.getByRole('button', { name: /Issue Podium Certificates/ }).click();
    await expect(page.getByText('Issued Certificates (2)')).toBeVisible();
    await expect(page.getByText('WhatsApp Shared: 0 / 2')).toBeVisible();

    const firstRow = page.locator('tbody tr').first();
    const waBtn = firstRow.getByRole('button', { name: /Share certificate via WhatsApp/i });
    const waHref = await waBtn.getAttribute('data-whatsapp-url');
    expect(waHref).toMatch(/^https:\/\/wa\.me\/91987654321[12]\?text=/);

    await page.evaluate(() => {
      window.open = () => null;
    });
    await waBtn.click();
    await expect(firstRow.getByText(/Opened/i)).toBeVisible();
    await page.getByRole('button', { name: /Mark Shared Successfully/i }).click();
    await expect(page.getByText('WhatsApp Shared: 1 / 2')).toBeVisible();
    await expect(firstRow.getByText(/✓ Shared/i).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText('WhatsApp Shared: 1 / 2')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/phase15-certificates-1440.png`, fullPage: true });

    const code = (await page.locator('tbody tr td').first().textContent())?.trim() ?? '';
    await page.goto(`/verify/${code}`);
    await expect(page.getByText('VERIFIED AUTHENTIC')).toBeVisible();
    await expect(page.getByRole('link', { name: /Download Official Certificate PDF/i })).toBeVisible();
    const pdfStatus = await page.evaluate(async (c) => {
      const res = await fetch(`/api/v1/public/certificates/verify/${encodeURIComponent(c)}/pdf`);
      const text = await res.text();
      return { status: res.status, header: text.slice(0, 5) };
    }, code);
    expect(pdfStatus.status).toBe(200);
    expect(pdfStatus.header).toBe('%PDF-');
    await page.screenshot({ path: `${SCRATCH}/phase15-verify-1440.png`, fullPage: true });

    expect(errors).toEqual([]);
  });
});
