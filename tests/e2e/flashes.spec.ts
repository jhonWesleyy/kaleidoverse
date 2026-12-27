import { expect, test } from '@playwright/test';
import { measureFlashes } from './flashes';

// Imagem pequena: a norma trata da área que pisca, não do detalhe.
test.use({ viewport: { width: 240, height: 150 } });

/** Limite da norma: um quarto do campo de visão. O nosso é a metade disso. */
const LIMIT = 0.125;

for (const [palette, name] of ['Vitral', 'Abissal', 'Opala', 'Eclipse'].entries()) {
  for (const sound of [false, true]) test(`${name}${sound ? ' com som' : ''} não passa do limite de flashes, nem com uso forçado`, async ({ page }) => {
    await page.addInitScript((palette) => {
      const state = { mirrors: 6, palette, quality: 'baixa', calm: false };
      localStorage.setItem('kaleidoverse', JSON.stringify({ state, version: 0 }));
    }, palette);
    await page.goto('/');
    await page.waitForFunction(() => window.__palco?.renderer.info.memory.textures);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    const { general, red } = await page.evaluate(measureFlashes, { seconds: 6, stress: true, sound });
    test.info().annotations.push({ type: 'medida', description: `geral ${general.toFixed(3)}, vermelho ${red.toFixed(3)}` });
    console.log(`${name}${sound ? ' com som' : ''}: geral ${(general * 100).toFixed(1)}%, vermelho ${(red * 100).toFixed(1)}%`);
    expect(general).toBeLessThan(LIMIT);
    expect(red).toBeLessThan(LIMIT);
  });
}

// Prova que a medição enxerga flashes de verdade: a tela toda alterna duas cores.
for (const { name, from, to, hz, general, red } of [
  { name: 'cinza e preto a 5 Hz', from: [0.7, 0.7, 0.7], to: [0, 0, 0], hz: 5, general: 1, red: 0 },
  { name: 'vermelho e azul de mesmo brilho a 5 Hz', from: [0.6, 0, 0], to: [0, 0.18, 0.62], hz: 5, general: 0, red: 1 },
  { name: 'cinza e preto a 2 Hz', from: [0.7, 0.7, 0.7], to: [0, 0, 0], hz: 2, general: 0, red: 0 },
]) {
  test(`a medição reconhece ${name}`, async ({ page }) => {
    await page.goto('about:blank');
    await page.evaluate(
      ({ from, to, hz }) => {
        const canvas = Object.assign(document.createElement('canvas'), { width: 24, height: 24 });
        const gl = canvas.getContext('webgl2');
        let time = 0;
        const step = (dt: number) => {
          const [r = 0, g = 0, b = 0] = Math.floor(time * hz * 2 + 1e-6) % 2 ? to : from;
          gl?.clearColor(r, g, b, 1);
          gl?.clear(gl.COLOR_BUFFER_BIT);
          time += dt;
        };
        Object.assign(window, { __palco: { halt() {}, step, renderer: { getContext: () => gl, domElement: canvas } } });
      },
      { from, to, hz },
    );
    expect(await page.evaluate(measureFlashes, { seconds: 3, stress: false })).toEqual({ general, red });
  });
}
