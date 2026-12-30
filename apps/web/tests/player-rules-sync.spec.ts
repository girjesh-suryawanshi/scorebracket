import { expect, test } from '@playwright/test';

const SCRATCH = 'C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch';

test.describe('Player Sync, Unique ID Rules, Category Limits & Weight-Run Doubles/Mixed', () => {
  test('configures WRD/WRXD, Unique ID, max categories, tests synced manual & public registration, and previews rule impact', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (!txt.includes('409 (Conflict)')) {
          errors.push(txt);
        }
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const unique = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Organization & complete onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`RulesArena ${unique}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Sharma');
    await page.getByLabel(/Work Email/i).fill(`rules.${unique}@arena.test`);
    await page.locator('#reg-password').fill('RulesPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9876543210');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // 2. Create Corporate Tournament via Wizard & add Men's Singles + Weight-Run Doubles + Weight-Run Mixed Doubles
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Corporate Cup ${unique}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 2:/i })).toBeVisible();
    await page.locator('#w-level').selectOption('CORPORATE');
    await page.locator('#w-type').selectOption('INTERNAL_EVENT');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 3:/i })).toBeVisible();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();

    await page.locator('#wc-disc').selectOption('WRD');
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Veterans Doubles (Age 45+)').first()).toBeVisible();

    await page.locator('#wc-disc').selectOption('WRXD');
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Veterans Mixed Doubles (Age 45+)').first()).toBeVisible();

    // Advance to Step 5 (Registration Config), set Default Max = 2 and add Female (Max 3) + Veterans > 45 (Max 3) exceptions!
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 4:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await page.locator('#wz-max-cats').selectOption({ index: 2 }); // Maximum 2 Categories per player default
    await page.getByRole('button', { name: /\+ Female Players \(Max 3\)/i }).click();
    await page.getByRole('button', { name: /\+ Veterans > 45 \(Max 3\)/i }).click();
    await expect(page.getByText('Female Players Bonus Slot')).toBeVisible();
    await expect(page.getByText('Veterans (Age > 45) Extended Entry')).toBeVisible();
    await expect(page.getByText('Max 3 Categories').first()).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await expect(page.getByRole('heading', { name: /Step 6:/i })).toBeVisible();
    await page.getByLabel(/Primary Venue Name/i).fill('BKC Shuttle Hub');
    await page.getByLabel(/Start Date/i).fill('2026-12-20');
    await page.getByLabel(/End Date/i).fill('2026-12-22');
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 7:/i })).toBeVisible();
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await expect(page.getByRole('heading', { name: /Step 8:/i })).toBeVisible();
    const tid = page.url().split('/').at(-2)!;

    // Publish tournament & open player registration from overview
    await page.goto(`/app/tournaments/${tid}/overview`);
    await page.getByRole('button', { name: /Transition → PUBLISHED/i }).click();
    await expect(page.getByText('PUBLISHED', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Transition → REGISTRATION_OPEN/i })).toBeVisible();
    await page.getByRole('button', { name: /Transition → REGISTRATION_OPEN/i }).click();
    await expect(page.getByText('REGISTRATION_OPEN', { exact: true }).first()).toBeVisible();

    // 3. Configure Simple Unique ID (`employee_number`) in Rules page & screenshot
    await page.goto(`/app/tournaments/${tid}/rules`);
    await page.locator('#rule-uid-enabled').check();
    await page.getByRole('button', { name: /Employee Number/i }).click();
    await page.getByRole('button', { name: /Save Registration Rules/i }).click();
    await expect(page.getByText(/Tournament registration rules saved/i)).toBeVisible();
    await page.screenshot({ path: `${SCRATCH}/rules-editor-1440.png`, fullPage: true });

    // 4. Synced Manual "+ Add Player" on Players Directory -> Direct Tournament Enrollment + custom field
    await page.goto('/app/players');
    await page.getByRole('button', { name: /\+ Add Player/i }).click();
    await page.locator('#p-enroll-tid').selectOption(tid);
    await expect(page.getByText(/Synchronized Tournament Registration Fields/i)).toBeVisible();
    await page.locator('#p-name').fill('Ramesh Kulkarni');
    await page.locator('#p-email').fill(`ramesh.${unique}@arena.test`);
    await page.locator('#p-phone').fill('+91 9811100222');
    await page.locator('#p-dob').fill('1975-04-10');
    await page.getByLabel(/Employee Number/i).fill(`EMP-${unique}`);
    await page.getByLabel(/Department Name/i).selectOption('Engineering');
    await page.getByLabel(/Place of Posting/i).fill('Indore Plant');
    await page.screenshot({ path: `${SCRATCH}/synced-add-player-1440.png` });
    await page.getByRole('button', { name: /Add Athlete & Register/i }).click();
    await expect(page.getByText('Ramesh Kulkarni').first()).toBeVisible();

    // 5. Open Auto-Generated Public Registration Link & verify live pre-check shows instant rule & duplicate feedback on Employee Number input!
    await page.goto(`/app/tournaments/${tid}/registrations`);
    await expect(page.getByRole('link', { name: /Open Form/i })).toBeVisible({ timeout: 10000 });
    const linkHref = await page.getByRole('link', { name: /Open Form/i }).getAttribute('href');
    expect(linkHref).toBeTruthy();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(linkHref!);
    await expect(page.getByRole('button', { name: /Veterans \(45\+\)/i })).toBeVisible();
    await expect(page.getByText('Female Players Bonus Slot: Max 3', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Next: Player 1 Details/i }).click();
    await page.locator('#tok-name').fill('Ramesh Clone');
    await page.locator('#tok-email').fill(`clone.${unique}@arena.test`);
    await page.locator('#tok-phone').fill('+91 9822200333');
    await page.getByLabel(/Employee Number/i).fill(`emp-${unique}`);
    await page.getByLabel(/Department Name/i).selectOption('Engineering');
    await page.getByLabel(/Place of Posting/i).fill('Indore Plant');
    await expect(page.getByText(/Already registered in Men's Singles/i).first()).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: `${SCRATCH}/public-dup-blocked-390.png`, fullPage: true });

    // 6. Verify Safe Category Archive in Categories page
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/app/tournaments/${tid}/categories`);
    await page.getByRole('button', { name: /Archive/i }).first().click();
    await expect(page.getByText('ARCHIVED').first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
