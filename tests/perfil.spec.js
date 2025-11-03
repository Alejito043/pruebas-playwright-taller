const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://jpetstore.aspectran.com/';

test.describe('Módulo B - Gestión de cuenta', () => {
  test('Editar información de cuenta', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.getByRole('link', { name: /Sign In/i }).click();
    await page.locator('input[name="username"]').fill('j2ee');
    await page.locator('input[name="password"]').fill('j2ee');
    await page.getByRole('button', { name: /Login/i }).click();

    // abrir menú antes de ir a My Account
    await page.locator('#dropdownMenuButton').click();
    await page.getByRole('link', { name: /My Account/i }).click();

    // esperar carga
    await page.waitForLoadState('networkidle');
    await expect(page.locator('input[name="lastName"]')).toBeVisible();

    // editar los campos
    await page.locator('input[name="lastName"]').fill('Ramirez');
    await page.locator('input[name="phone"]').fill('302637643');
    await page.getByRole('button', { name: /Save Account Information/i }).click();

    await expect(page.locator('text=Your account has been updated.')).toBeVisible();
  });
});

