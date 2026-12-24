import { type Page, expect, test } from '@playwright/test';

const enter = async (page: Page, button = 'Entrar') => {
  await page.goto('/');
  await page.waitForFunction(() => window.__palco?.renderer.info.memory.textures);
  await page.getByRole('button', { name: button, exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Controles' })).toBeVisible();
};

test('mostra o aviso antes de qualquer movimento @celular', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByText('Aviso de fotossensibilidade')).toBeVisible();
  await page.waitForFunction(() => window.__palco?.renderer.info.memory.textures);
  const frames = () => page.evaluate(() => window.__palco?.renderer.info.render.frame);
  const before = await frames();
  await page.waitForTimeout(500);
  expect(await frames()).toBe(before);
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('entra, ajusta e sai pelo teclado', async ({ page }) => {
  await enter(page);
  await page.keyboard.press('a');
  await expect(page.getByRole('region', { name: 'Ajustes' })).toBeVisible();
  await page.getByRole('button', { name: 'Eclipse' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Ajustes' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Kaleidoverse' })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem('kaleidoverse'));
  expect(JSON.parse(saved ?? '{}').state.palette).toBe(3);
});

test('o aviso e a entrada cabem na tela do celular sem rolar @so-celular', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 607 });
  await page.goto('/');
  await expect(page.getByText('Aviso de fotossensibilidade')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Entrar com movimento reduzido' })).toBeInViewport({ ratio: 1 });
});

test('Voltar e Avançar do navegador saem e entram', async ({ page }) => {
  await enter(page);
  await expect(page).toHaveURL('/kaleidoscope');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Kaleidoverse' })).toBeVisible();
  await expect(page).toHaveURL('/');
  await page.goForward();
  await expect(page.getByRole('navigation', { name: 'Controles' })).toBeVisible();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL('/');
});

test('o endereço da experiência passa pelo aviso', async ({ page }) => {
  await page.goto('/kaleidoscope');
  await expect(page.getByText('Aviso de fotossensibilidade')).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('clicar na abertura também entra', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__palco?.renderer.info.memory.textures);
  await page.mouse.click(465, 200);
  await expect(page.getByRole('navigation', { name: 'Controles' })).toBeVisible();
});

test('controles cabem na tela do celular @so-celular', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Ajustes' }).click();
  for (const name of ['Sair', 'Embaralhar', 'Pausar', 'Ajustes', 'Eclipse', 'Alta']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test('sair devolve toda a memória da GPU, 10 vezes seguidas', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 10; i++) {
    await page.waitForFunction(() => window.__palco?.renderer.info.memory.textures);
    const stage = await page.evaluateHandle(() => window.__palco);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    const left = await stage.evaluate((s) => ({ ...s?.renderer.info.memory, programs: s?.renderer.info.programs?.length }));
    expect(left).toMatchObject({ geometries: 0, textures: 0, programs: 0 });
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.waitForFunction((old) => window.__palco !== old, stage);
  }
});

test('nenhum pixel muda mais que o limite por quadro', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Ajustes' }).click();
  await page.getByRole('button', { name: 'Baixa' }).click();
  await page.waitForTimeout(500);
  const worst = await page.evaluate(() => {
    const stage = window.__palco;
    if (!stage) throw new Error('palco');
    stage.halt();
    // O limite vale por ponto da cena. Na travessia a cena é ampliada, e quem a cobre é o teste de flashes.
    for (let i = 0; i < 60; i++) stage.step(1 / 20);
    const gl = stage.renderer.getContext();
    const { width, height } = stage.renderer.domElement;
    let last = new Uint8Array(width * height * 4);
    let worst = 0;
    for (let i = 0; i < 30; i++) {
      if (i % 5 === 0) stage.input.requestShake();
      stage.step(1 / 30);
      const now = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, now);
      if (i > 0) for (let p = 0; p < now.length; p++) worst = Math.max(worst, Math.abs((now[p] ?? 0) - (last[p] ?? 0)));
      last = now;
    }
    return worst;
  });
  // 1,3 por segundo a 30 fps, mais o arredondamento e o ruído da cópia final.
  expect(worst).toBeGreaterThan(5);
  expect(worst).toBeLessThanOrEqual(Math.ceil((1.3 / 30) * 255) + 2);
});

test('explica quando não há WebGL 2', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText('não oferece WebGL 2')).toBeVisible();
});
