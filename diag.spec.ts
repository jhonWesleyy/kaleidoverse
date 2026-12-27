import { test } from '@playwright/test';
test('custo do atraso', async ({ browser }) => {
  test.setTimeout(400_000);
  for (const variant of ['normal', 'sem outputLatency', 'normal', 'sem outputLatency']) {
    const lines: string[] = [];
    for (let n = 0; n < 5; n++) {
      const t0 = Date.now();
      const mark: number[] = [];
      const page = await browser.newPage();
      if (variant !== 'normal') await page.addInitScript(() => Object.defineProperty(AudioContext.prototype, 'outputLatency', { get: () => 0 }));
      await page.goto('http://localhost:4174/');
      await page.waitForFunction(() => (window as any).__palco?.renderer.info.memory.textures);
      mark.push(Date.now() - t0);
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await page.getByRole('navigation', { name: 'Controles' }).waitFor();
      await page.keyboard.press('s');
      const r = await page.evaluate(async () => {
        const ctx = () => (window as any).__som.ambience.output?.context as AudioContext | undefined;
        const t = performance.now();
        while (ctx()?.state !== 'running' && performance.now() - t < 9000) await new Promise((d) => setTimeout(d, 20));
        const start = Math.round(performance.now() - t);
        let frames = 0;
        let on = true;
        const f = () => { frames++; if (on) requestAnimationFrame(f); };
        f();
        const u = performance.now();
        await new Promise((d) => setTimeout(d, 2000));
        on = false;
        const fps = Math.round((frames * 1000) / (performance.now() - u));
        const cost: number[] = [];
        for (let i = 0; i < 5; i++) { const a = performance.now(); void ctx()?.outputLatency; cost.push(Math.round(performance.now() - a)); }
        return { start, fps, cost, latency: ctx()?.outputLatency, base: ctx()?.baseLatency };
      });
      const c = Date.now();
      await page.close();
      lines.push(`pronta ${mark[0]} inicio ${r.start} fps ${r.fps} getter ${r.cost.join('/')} ms valor ${r.latency} base ${r.base} fechar ${Date.now() - c}`);
    }
    console.log(`RESUMO ${variant}\nRESUMO   ${lines.join('\nRESUMO   ')}`);
  }
});
