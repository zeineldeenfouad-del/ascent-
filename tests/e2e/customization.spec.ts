import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';

test.describe('ASCENT SHOP 3D Customization Lifecycle', () => {
  test('loads storefront, opens Studio, and exposes AR / Try-On / Print Proof controls', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/ASCENT/i);

    const customizeBtn = page.getByRole('button', { name: /customize/i }).first();
    await expect(customizeBtn).toBeVisible({ timeout: 15000 });
    await customizeBtn.click();

    await expect(page.getByRole('button', { name: /print proof/i })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByRole('button', { name: /try-on/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /^ar$/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('server APIs expose manifests, 9 print techniques, and block unauthenticated admin routes', async ({
    request,
  }) => {
    const manifestsRes = await request.get(`${BASE_URL}/api/customization/manifests`);
    expect(manifestsRes.ok()).toBeTruthy();
    const manifestsJson = await manifestsRes.json();
    expect(manifestsJson.count).toBeGreaterThanOrEqual(65);

    const techRes = await request.get(`${BASE_URL}/api/customization/print-techniques`);
    expect(techRes.ok()).toBeTruthy();
    const techJson = await techRes.json();
    expect(techJson.techniques).toHaveLength(9);

    const adminRes = await request.get(`${BASE_URL}/api/admin/customization/health`);
    expect(adminRes.status()).toBe(401);

    const iccUnauth = await request.post(`${BASE_URL}/api/admin/customization/icc-profile`, {
      data: { filename: 'shop.icc', dataBase64: 'AAAA' },
    });
    expect(iccUnauth.status()).toBe(401);
  });
});
