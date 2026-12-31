import { expect, test } from '@playwright/test';

test.describe('Phase 03 Public Marketing Website', () => {
  test('renders landing page, SEO tags, robots.txt, sitemap.xml, and marketing subpages cleanly', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every Tournament\.\s*One Powerful Platform\./i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Ongoing & Upcoming Badminton Tournaments/i })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://scorebracket.com/');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /badminton tournaments/i);

    await page.screenshot({ path: 'test-results/phase03-landing-1440.png', fullPage: false });

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(desktopOverflow).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: 'test-results/phase03-landing-390.png', fullPage: false });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);

    await page.goto('/features');
    await expect(page.getByRole('heading', { name: /Built for every stage/i })).toBeVisible();

    await page.goto('/solutions/clubs');
    await expect(page.getByRole('heading', { name: /Clubs & Community Organizers/i })).toBeVisible();

    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /Database-Driven SaaS Plans/i })).toBeVisible();

    await page.goto('/legal/privacy');
    await expect(page.getByText(/Release Notice/i)).toBeVisible();

    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Disallow: /app/');
    expect(robotsText).toContain('Disallow: /admin/');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain('<urlset');

    for (const asset of [
      '/favicon.svg',
      '/favicon.ico',
      '/favicon-32x32.png',
      '/apple-touch-icon.png',
      '/icons/icon-192.png',
      '/icons/icon-512.png',
      '/images/scorebracket-logo.svg',
    ]) {
      const res = await request.get(asset);
      expect(res.status(), `Missing asset ${asset}`).toBe(200);
    }

    expect(consoleErrors).toEqual([]);
  });

  test('submits contact inquiry to live backend API and displays reference ID', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/contact', { waitUntil: 'networkidle' });

    await page.getByLabel(/Full Name/i).fill('Rohan Kulkarni');
    await page.getByLabel(/Work Email/i).fill('rohan.kulkarni@badminton.test');
    await page.getByLabel(/Organization Name/i).fill('Pune Badminton Academy');
    await page.getByLabel(/Subject/i).fill('District Championship Setup');
    await page.getByLabel(/Message/i).fill('We want to run 6 categories across 4 courts next month.');
    await page.getByRole('button', { name: 'Send Message' }).click();

    await expect(page.getByRole('heading', { name: 'Inquiry received' })).toBeVisible();
    await expect(page.getByText(/Reference ID:/i)).toBeVisible();
  });
});
