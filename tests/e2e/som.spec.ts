import { type Page, expect, test } from '@playwright/test';

const enter = async (page: Page) => {
  await page.waitForFunction(() => window.__palco?.renderer.info.memory.textures);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Controles' })).toBeVisible();
};

/** Estado do áudio: nulo enquanto a página nem criou um contexto. */
const audio = (page: Page) => page.evaluate(() => window.__som?.ambience.output?.context.state ?? null);

/**
 * Espera o som começar. O Firefox leva 2 s para abrir a saída de áudio no Linux, mesmo em uma página vazia,
 * e em um servidor lento isso já passou dos 5 s que o Playwright espera por padrão.
 */
const playing = (page: Page) => expect.poll(() => audio(page), { timeout: 20_000 }).toBe('running');

/** Maior amplitude que sai para as caixas durante um instante. */
const loudest = (page: Page) =>
  page.evaluate(async () => {
    const output = window.__som?.ambience.output;
    if (!output) return 0;
    const meter = new AnalyserNode(output.context, { fftSize: 8192 });
    output.connect(meter);
    const data = new Float32Array(meter.fftSize);
    let peak = 0;
    for (let i = 0; i < 6; i++) {
      await new Promise((done) => setTimeout(done, 100));
      meter.getFloatTimeDomainData(data);
      peak = data.reduce((most, x) => Math.max(most, Math.abs(x)), peak);
    }
    output.disconnect(meter);
    return peak;
  });

const hide = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('o som só começa quando a pessoa liga @celular', async ({ page }) => {
  await page.goto('/');
  await enter(page);
  const button = page.getByRole('button', { name: 'Som', exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  expect(await audio(page)).toBeNull();

  // Pelo teclado: no servidor sem placa de vídeo os controles somem antes de o toque chegar.
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await playing(page);
  await expect.poll(() => loudest(page)).toBeGreaterThan(0.005);
});

test('pausar, trocar de aba, desligar e sair silenciam', async ({ page }) => {
  await page.goto('/');
  await enter(page);
  await page.keyboard.press('s');
  await playing(page);

  await page.keyboard.press(' ');
  await expect.poll(() => audio(page)).toBe('suspended');
  await page.keyboard.press(' ');
  await playing(page);

  await hide(page, true);
  await expect.poll(() => audio(page)).toBe('suspended');
  await hide(page, false);
  await playing(page);

  await page.keyboard.press('s');
  await expect.poll(() => audio(page)).toBe('suspended');
  await page.keyboard.press('s');
  await playing(page);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Kaleidoverse' })).toBeVisible();
  await expect.poll(() => audio(page)).toBe('suspended');
});

test('lembra a escolha e o volume, mas espera a entrada para tocar', async ({ page }) => {
  await page.goto('/');
  await enter(page);
  await page.keyboard.press('s');
  await page.keyboard.press('a');
  await page.getByRole('slider', { name: 'Volume do som' }).fill('0');
  await expect.poll(() => loudest(page)).toBeLessThan(0.001);
  await page.getByRole('slider', { name: 'Volume do som' }).fill('90');

  await page.reload();
  await page.waitForFunction(() => window.__som);
  expect(await audio(page)).toBeNull();
  await enter(page);
  await playing(page);
  await page.keyboard.press('a');
  await expect(page.getByRole('slider', { name: 'Volume do som' })).toHaveValue('90');
});

test('os sinos chegam à imagem uma vez cada, e calam junto com o som', async ({ page }) => {
  await page.goto('/');
  await enter(page);
  const heard = (seconds: number) =>
    page.evaluate(async (seconds) => {
      const stage = window.__palco;
      const ambience = window.__som?.ambience;
      if (!stage || !ambience) throw new Error('som');
      stage.halt();
      const bells: number[] = [];
      let chord = 0;
      for (const end = performance.now() + seconds * 1000; performance.now() < end; ) {
        await new Promise((done) => setTimeout(done, 16));
        const now = ambience.listen();
        chord = Math.max(chord, now.chord);
        bells.push(...now.strikes.map(({ at }) => at));
      }
      return { bells, chord };
    }, seconds);

  expect(await heard(0.3)).toEqual({ bells: [], chord: 0 });
  await page.keyboard.press('s');
  await playing(page);
  const { bells, chord } = await heard(12);
  expect(bells.length).toBeGreaterThan(1);
  expect(new Set(bells).size).toBe(bells.length);
  expect(chord).toBeGreaterThan(0.2);

  await page.keyboard.press('s');
  await expect.poll(() => audio(page)).toBe('suspended');
  expect(await heard(0.3)).toEqual({ bells: [], chord: 0 });
});

test('nenhuma atmosfera estala, nem viajando e embaralhando sem parar', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__som);
  for (const palette of [0, 1, 2, 3]) {
    const { peak, average } = await page.evaluate(async (palette) => {
      if (!window.__som) throw new Error('som');
      const seconds = 12;
      const ctx = new OfflineAudioContext(2, seconds * 22050, 22050);
      const score = new window.__som.Score(ctx, ctx.destination);
      for (let t = 0; t < seconds; t += 0.06) {
        score.write(t, t + 0.06, { palette, calm: false }, { pace: 2.4, shakes: Math.floor(t * 2) });
      }
      const data = (await ctx.startRendering()).getChannelData(0);
      let peak = 0;
      let sum = 0;
      for (const x of data) {
        peak = Math.max(peak, Math.abs(x));
        sum += x * x;
      }
      return { peak, average: Math.sqrt(sum / data.length) };
    }, palette);
    expect(peak).toBeLessThan(0.77);
    expect(average).toBeGreaterThan(0.02);
    expect(average).toBeLessThan(0.25);
  }
});
