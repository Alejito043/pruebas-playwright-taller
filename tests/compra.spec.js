// tests/compra.spec.js
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://jpetstore.aspectran.com/';

test.describe('Módulo A - Compra completa', () => {
  test('Flujo de compra desde inicio de sesión hasta confirmación', async ({ page }) => {
    // Helpers
    const dumpDebug = async (name = 'debug') => {
      const outDir = path.resolve(process.cwd(), 'debug-output');
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
      const png = path.join(outDir, `${name}.png`);
      const html = path.join(outDir, `${name}.html`);
      await page.screenshot({ path: png, fullPage: true });
      fs.writeFileSync(html, await page.content(), 'utf8');
      console.log(`DEBUG: screenshot -> ${png}`);
      console.log(`DEBUG: html -> ${html}`);
      return { png, html };
    };

    // 1) Ir al sitio e iniciar sesión
    await page.goto(BASE_URL);
    await page.getByRole('link', { name: /Sign In/i }).click();
    await page.locator('input[name="username"]').fill('j2ee');
    await page.locator('input[name="password"]').fill('j2ee');
    await page.getByRole('button', { name: /Login/i }).click();

    // 2) Confirmar login
    await page.locator('#dropdownMenuButton').click();
    await expect(page.getByRole('link', { name: /Sign Out/i })).toBeVisible();

    // 3) Seleccionar Fish
    await page.locator('a[href*="/categories/FISH"]').first().click();

    // 4) Seleccionar producto y agregar al carrito
    await page.getByRole('link', { name: /FI-SW-01/i }).click();
    await page.getByRole('link', { name: /Add to Cart/i }).first().click();

    // 5) Ir al checkout
    await page.getByRole('link', { name: /Proceed to Checkout/i }).click();

    // 6) Parchar ZIP si es texto
    const randomZip = Math.floor(100000 + Math.random() * 900000).toString();
    const zipField = page.locator('input[name="order.billZip"], input[name="billZip"], input[name="zip"]');
    if (await zipField.count() > 0 && await zipField.first().isVisible()) {
      const currentZip = await zipField.first().inputValue().catch(() => '');
      if (currentZip && isNaN(currentZip)) {
        await zipField.first().fill(randomZip);
      }
    }

    // 7) Click Continue (intento robusto)
    await page.waitForLoadState('networkidle');
    const continueButton = page.locator('button:has-text("Continue"), a:has-text("Continue")');
    await continueButton.first().waitFor({ state: 'visible', timeout: 15000 });
    await continueButton.first().click();

    // 8) Ahora la parte problemática: intentar confirmar con varias estrategias
    await page.waitForLoadState('networkidle');

    // Lista de selectores/estrategias a intentar (en orden)
    const strategies = [
      { desc: 'button text Confirm', locator: page.locator('button:has-text("Confirm")') },
      { desc: 'a text Confirm', locator: page.locator('a:has-text("Confirm")') },
      { desc: 'input[value="Confirm"]', locator: page.locator('input[value="Confirm"]') },
      { desc: '.btn-success (primero visible)', locator: page.locator('.btn-success') },
      // si hay un form con boton submit, intentar submit del formulario
      { desc: 'form submit (first form on page)', locator: null, formSubmit: true }
    ];

    let clicked = false;
    for (const s of strategies) {
      try {
        if (s.formSubmit) {
          // intentar submit del primer formulario visible
          const forms = page.locator('form');
          if (await forms.count() > 0) {
            for (let i = 0; i < await forms.count(); i++) {
              const f = forms.nth(i);
              if (await f.isVisible()) {
                await f.evaluate((form) => form.submit());
                clicked = true;
                console.log('STRATEGY: form.submit() used');
                break;
              }
            }
            if (clicked) break;
          }
          continue;
        }

        const loc = s.locator;
        if (!loc) continue;
        if (await loc.count() === 0) {
          console.log(`STRATEGY: ${s.desc} -> not found`);
          continue;
        }
        // esperar a visible (corto) y habilitado
        await loc.first().waitFor({ state: 'visible', timeout: 3000 });
        // intentar click directo
        await loc.first().click({ timeout: 5000 });
        console.log(`STRATEGY: ${s.desc} -> clicked`);
        clicked = true;
        break;
      } catch (err) {
        console.log(`STRATEGY: ${s.desc} -> failed (${err.message.replace(/\n/g,' ')})`);
        // continuar con la siguiente estrategia
      }
    }

    if (!clicked) {
      // guardar debug info y lanzar error con enlaces a archivos
      const { png, html } = await dumpDebug('confirm-failure');
      throw new Error(`No se pudo hacer click en Confirm con ninguna estrategia. Archivos debug: ${png}, ${html}`);
    }

    // 9) Validar mensaje final (dar tiempo extra)
    await expect(page.locator('text=Thank you, your order has been submitted.')).toBeVisible({ timeout: 20000 });
  });
});
