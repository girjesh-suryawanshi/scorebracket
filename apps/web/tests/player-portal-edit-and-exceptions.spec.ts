import { expect, test } from '@playwright/test';

test.describe('Validation, Designation/Department Dropdowns, Mixed Open Exception & Player Hub Self-Edit', () => {
  test('verifies strict phone/email validation, Designation dropdown + Other, Mixed Doubles Open exception, and Email-OTP Player Hub self-edit before deadline', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('409 (Conflict)') && !text.includes('400 (Bad Request)')) errors.push(text);
      }
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const ts = Date.now();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Register Organization & Complete Onboarding
    await page.goto('/auth/register');
    await page.getByLabel(/Organization Name/i).fill(`OpenHubClub ${ts}`);
    await page.getByLabel(/Administrator Name/i).fill('Ananya Joshi');
    await page.getByLabel(/Work Email/i).fill(`ananya.${ts}@hub.test`);
    await page.locator('#reg-password').fill('HubPass#2026');
    await page.getByLabel(/Phone Number/i).fill('+91 9826100100');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Organization/i }).click();
    await expect(page).toHaveURL(/\/auth\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // 2. Create Tournament with Corporate Pack (Designation & Department Dropdowns) + Mixed Doubles Open Exception
    await page.goto('/app/tournaments/new');
    await page.getByLabel(/Tournament Name/i).fill(`Corporate Open ${ts}`);
    await page.getByRole('button', { name: /Save & Next/i }).click();

    await page.locator('#w-level').selectOption('CORPORATE');
    await page.locator('#w-type').selectOption('INTERNAL_EVENT');
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Add Men's Singles + Mixed Doubles (Open)
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText("Men's Singles (Open)").first()).toBeVisible();
    await page.locator('#wc-disc').selectOption('XD');
    await page.locator('#wc-free').check();
    await page.getByRole('button', { name: /^\+ Add$/ }).click();
    await expect(page.getByText('Mixed Doubles (Open)').first()).toBeVisible();

    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    // Step 5: Configure Max 1 category + Mixed Doubles Open Exception (No Age Limit + Exempt from Cap)
    await expect(page.getByRole('heading', { name: /Step 5:/i })).toBeVisible();
    await page.locator('#wz-max-cats').selectOption({ label: 'Maximum 2 Categories per player' });
    await page.getByRole('button', { name: /\+ Mixed Doubles Open/i }).click();
    await expect(page.getByText(/Mixed Doubles Open \(Any Age · 1 Male \+ 1 Female\)/i)).toBeVisible();

    // Configure future self-edit deadline (tomorrow)
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const tomorrowLocal = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T18:00`;
    await page.locator('#wz-edit-deadline').fill(tomorrowLocal);

    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByLabel(/Primary Venue Name/i).fill('Central Indoor Hall');
    await page.getByLabel(/Start Date/i).fill('2027-02-10');
    await page.getByLabel(/End Date/i).fill('2027-02-12');
    await page.getByRole('button', { name: /Save & Next/i }).click();
    await page.getByRole('button', { name: /Save & Next/i }).click();

    const tid = page.url().split('/').at(-2)!;

    // Also mark Mixed Doubles Open exception as exemptFromMaxLimit via rules overview UI? Let's verify rule persisted!
    await page.goto(`/app/tournaments/${tid}/overview`);
    await page.getByRole('button', { name: /Transition → PUBLISHED/i }).click();
    await expect(page.getByRole('button', { name: /Transition → REGISTRATION_OPEN/i })).toBeVisible();
    await page.getByRole('button', { name: /Transition → REGISTRATION_OPEN/i }).click();
    await expect(page.getByRole('link', { name: /Open Form/i })).toBeVisible({ timeout: 10_000 });
    const linkHref = await page.getByRole('link', { name: /Open Form/i }).getAttribute('href');
    expect(linkHref).toBeTruthy();

    // 3. Public Registration: verify Open Exception badge, strict email/phone validation, Designation DROPDOWN + Other!
    await page.goto(linkHref!);
    await expect(page.getByText(/Open Exception · Any Age/i)).toBeVisible();
    const xdBox = page.locator('label').filter({ hasText: 'Mixed Doubles (Open)' }).locator('input[type="checkbox"]');
    await xdBox.check();
    await page.getByRole('button', { name: /Next: Player 1 Details/i }).click();

    const playerEmail = `rahul.hub.${ts}@corp.test`;
    await page.locator('#tok-name').fill('Rahul Sharma');
    await page.locator('#tok-email').fill('invalid-email');
    await page.locator('#tok-phone').fill('12345');
    await page.getByRole('button', { name: /Next: Partner Details/i }).click();
    await expect(page.getByText(/Please enter a valid Email Address/i)).toBeVisible();

    await page.locator('#tok-email').fill(playerEmail);
    await page.getByRole('button', { name: /Next: Partner Details/i }).click();
    await expect(page.getByText(/Please enter a valid 10-15 digit Mobile Number/i)).toBeVisible();

    await page.locator('#tok-phone').fill('+91 9826100201');
    await page.locator('#tok-dob').fill('1998-04-12');
    await page.locator('#pubdyn_employee_number').fill(`EMP-${ts % 10000}`);
    await page.locator('#pubdyn_department_name').selectOption('Engineering');
    await page.locator('#pubdyn_designation').selectOption('Other');
    await page.locator('#pubdyn_designation_other').fill('Principal Architect');
    await page.locator('#pubdyn_place_of_posting').fill('Indore HQ');
    await page.getByRole('button', { name: /Next: Partner Details/i }).click();

    // Partner (Age > 45 Female pairing with Age 28 Male in Mixed Doubles Open!)
    await page.locator('input[id^="pname-"]').fill('Meera Nair');
    await page.locator('input[id^="pemail-"]').fill(`meera.hub.${ts}@corp.test`);
    await page.locator('input[id^="pphone-"]').fill('+91 9826100202');
    await page.locator('input[id^="pdob-"]').fill('1975-06-15');
    await page.locator('select[id^="pgender-"]').selectOption('FEMALE');
    await page.locator('input[id^="pdyn_"][id$="_employee_number"]').fill(`EMP-P-${ts % 10000}`);
    await page.locator('select[id^="pdyn_"][id$="_department_name"]').selectOption('Operations');
    await page.locator('select[id^="pdyn_"][id$="_designation"]').selectOption('Senior Manager');
    await page.locator('input[id^="pdyn_"][id$="_place_of_posting"]').fill('Bhopal Branch');

    await page.getByRole('button', { name: /Next: Review & Submit/i }).click();
    await page.getByRole('button', { name: /Register for 2 Categories|Complete Registration/i }).click();
    await expect(page.getByText(/Registration Submitted!/i)).toBeVisible({ timeout: 15_000 });

    // 4. Player Hub Email OTP Login + Self-Edit before Deadline
    await page.goto('/player/portal');
    await page.locator('#hub-otp-email').fill(playerEmail);
    await page.getByRole('button', { name: /Send 6-Digit OTP/i }).click();
    await expect(page.getByText(/Dev Mode OTP:/i)).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: /Auto-Fill/i }).click();
    await page.getByRole('button', { name: /Verify & Open Player Hub/i }).click();

    await expect(page.getByText(/Verified Player Hub/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Self-Edit Open/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Edit Registration Details/i }).first().click();

    const phoneInput = page.locator('input[id^="ed-phone-"]').first();
    await phoneInput.fill('+91 9826100999');
    await page.getByRole('button', { name: /Save Registration Changes/i }).click();
    await expect(page.getByText(/Updated .* successfully!/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('+91 9826100999')).toBeVisible();

    // Verify Match History & Certificates tabs render cleanly
    await page.getByRole('button', { name: /Match History/i }).click();
    await expect(page.getByText(/Match History & Upcoming Fixtures/i)).toBeVisible();
    await page.getByRole('button', { name: /Certificates & PDFs/i }).click();
    await expect(page.getByText(/Your Certificates & Official PDFs/i)).toBeVisible();

    expect(errors).toEqual([]);
  });
});
