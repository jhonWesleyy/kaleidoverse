import { test } from '@playwright/test';
test('som preso', async ({ browser }) => {
  test.setTimeout(400_000);
  const from = Date.now();
  let stuck = 0;
  let n = 0;
  const times: number[] = [];
  while (Date.now() - from < 210_000) {
    n++;
    const page = await browser.newPage();
    await page.goto('http://localhost:4174/');
    await page.waitForFunction(() => (window as any).__palco?.renderer.info.memory.textures);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.getByRole('navigation', { name: 'Controles' }).waitFor();
    await page.keyboard.press('s');
    const r = await page.evaluate(async () => {
      const ctx = () => (window as any).__som.ambience.output?.context as AudioContext | undefined;
      const wait = async (ms: number) => {
        const t = performance.now();
        while (ctx()?.state !== 'running' && performance.now() - t < ms) await new Promise((d) => setTimeout(d, 20));
        return Math.round(performance.now() - t);
      };
      const first = await wait(7000);
      const c = ctx();
      if (c?.state === 'running') return { first };
      const info = { first, state: c?.state, time: c?.currentTime, focus: document.hasFocus(), hidden: document.hidden, active: (navigator as any).userActivation?.hasBeenActive, sound: localStorage.getItem('kaleidoverse') };
      const tries: string[] = [];
      let settled = 'pendente';
      c?.resume().then(() => (settled = 'cumprida'), (e) => (settled = String(e)));
      tries.push(`resume ${await wait(4000)} ${ctx()?.state} ${settled}`);
      if (ctx()?.state !== 'running') {
        c?.suspend().catch(() => undefined);
        await new Promise((d) => setTimeout(d, 300));
        c?.resume().catch(() => undefined);
        tries.push(`suspend+resume ${await wait(4000)} ${ctx()?.state}`);
      }
      const fresh = new AudioContext();
      fresh.resume().catch(() => undefined);
      await new Promise((d) => setTimeout(d, 4000));
      tries.push(`contexto novo ${fresh.state}; antigo ${ctx()?.state}`);
      return { ...info, tries };
    });
    if ('tries' in r) {
      stuck++;
      console.log('PRESO', n, JSON.stringify(r));
    } else times.push(r.first);
    await page.close();
  }
  console.log('RESUMO', `tentativas ${n} presas ${stuck} tempos ${times.sort((a, b) => a - b).join(' ')}`);
});
