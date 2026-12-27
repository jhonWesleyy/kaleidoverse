import { test } from '@playwright/test';
test('tempo do audio', async ({ page }) => {
  test.setTimeout(200_000);
  await page.goto('/favicon.svg');
  await page.goto('about:blank');
  const start = () => page.evaluate(async () => {
    const t = performance.now();
    const ctx = new AudioContext({ latencyHint: 'playback' });
    ctx.resume().catch(() => undefined);
    while (ctx.state !== 'running' && performance.now() - t < 25000) await new Promise((d) => setTimeout(d, 20));
    const ms = Math.round(performance.now() - t);
    const state = ctx.state;
    await ctx.close();
    return `${state} ${ms}`;
  });
  await page.mouse.click(5, 5);
  for (let i = 0; i < 2; i++) console.log('VAZIA', i, await start());
  for (let i = 0; i < 3; i++) {
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__palco?.renderer.info.memory.textures);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForTimeout(1000);
    const t = Date.now();
    await page.keyboard.press('s');
    const r = await page.evaluate(async () => {
      const t = performance.now(); let frames = 0; let on = true;
      const f = () => { frames++; if (on) requestAnimationFrame(f); }; f();
      const state = () => (window as any).__som.ambience.output?.context.state;
      while (state() !== 'running' && performance.now() - t < 25000) await new Promise((d) => setTimeout(d, 20));
      const ms = performance.now() - t; const n = frames; frames = 0;
      await new Promise((d) => setTimeout(d, 2000)); on = false;
      return { state: state(), ms: Math.round(ms), quadros: n, fpsDepois: frames / 2 };
    });
    console.log('CENA', i, Date.now() - t, JSON.stringify(r));
  }
});
