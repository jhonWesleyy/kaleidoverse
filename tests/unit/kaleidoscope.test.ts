import { describe, expect, it } from 'vitest';
import { gateView } from '../../src/experiences/kaleidoscope/gateView';
import { flashLimit } from '../../src/experiences/kaleidoscope/flashLimit';
import { MOODS, pitch } from '../../src/experiences/kaleidoscope/score';
import { CORRIDOR_LENGTH, Motion } from '../../src/experiences/kaleidoscope/motion';
import { LIGHTS, PieceLights } from '../../src/experiences/kaleidoscope/pieceLights';
import { PALETTE_NAMES } from '../../src/experiences/kaleidoscope/options';
import { PALETTES } from '../../src/experiences/kaleidoscope/palettes';
import type { Frame } from '../../src/stage/experience';
import { readSaved } from '../../src/store/settings';

const frame = (change: { dt?: number; travel?: number; calm?: boolean; paused?: boolean } = {}): Frame => ({
  dt: change.dt ?? 1 / 60,
  still: false,
  gate: { progress: 1, x: 0, y: 0, radius: 1 },
  input: { pointer: [0, 0], travel: change.travel ?? 0, spin: 0, shake: false },
  settings: { mirrors: 6, palette: 0, calm: change.calm ?? false, paused: change.paused ?? false },
});

const travelled = (first: Frame, seconds = 1) => {
  const motion = new Motion();
  const from = motion.position;
  motion.advance(first);
  for (let i = 1; i < seconds * 60; i++) motion.advance({ ...first, input: { ...first.input, travel: 0 } });
  return motion.position - from;
};

describe('movimento', () => {
  it('anda sozinho, e bem mais devagar no movimento reduzido', () => {
    expect(travelled(frame())).toBeCloseTo(0.34, 2);
    expect(travelled(frame({ calm: true }))).toBeCloseTo(0.07, 2);
  });

  it('limita a velocidade por mais forte que seja o scroll', () => {
    expect(travelled(frame({ travel: 1000 }))).toBeLessThan(2.4);
    expect(travelled(frame({ travel: 1000, calm: true }))).toBeLessThan(0.5);
  });

  it('conta ao som a velocidade, sempre positiva, e cada embaralhada', () => {
    const motion = new Motion();
    expect(motion).toMatchObject({ pace: 0, shakes: 0 });
    const shaken = frame({ travel: -1 });
    motion.advance({ ...shaken, input: { ...shaken.input, shake: true } });
    expect(motion.pace).toBeGreaterThan(0.9);
    expect(motion.shakes).toBe(1);
  });

  it('para ao pausar', () => {
    expect(travelled(frame({ paused: true }))).toBeCloseTo(0, 10);
  });

  it('dá a volta no corredor nos dois sentidos', () => {
    const motion = new Motion();
    motion.position = 0.001;
    motion.advance(frame({ travel: -2 }));
    expect(motion.position).toBeGreaterThan(CORRIDOR_LENGTH - 1);
    motion.advance(frame({ travel: 5, dt: 0.5 }));
    expect(motion.position).toBeLessThan(2);
  });

  it('balança a cabeça de leve, e nada no movimento reduzido', () => {
    const sway = (calm: boolean) => {
      const motion = new Motion();
      let most = 0;
      for (let i = 0; i < 1800; i++) {
        motion.advance(frame({ calm }));
        most = Math.max(most, ...motion.head.map(Math.abs));
      }
      return most;
    };
    expect(sway(false)).toBeGreaterThan(0.01);
    expect(sway(false)).toBeLessThan(0.05);
    expect(sway(true)).toBe(0);
  });
});

describe('portal', () => {
  const [width, height] = [1200, 700];
  const at = (progress: number, calm = false) => gateView({ progress, x: 900, y: 350, radius: 230 }, width, height, calm);

  it('começa exatamente sobre a abertura da página', () => {
    expect(at(0)).toMatchObject({ x: 900, y: 350, radius: 230, plain: 0 });
  });

  it('cresce sempre e nunca mostra além da borda da cena', () => {
    let last = 0;
    for (let i = 0; i < 100; i++) {
      const { x, y, radius, zoom } = at(i / 100);
      expect(radius).toBeGreaterThanOrEqual(last);
      last = radius;
      // Pontos da tela dentro da abertura, medidos na cena a partir do centro dela.
      const reach = (from: number, size: number) => Math.min(radius, Math.max(from, size - from)) * zoom;
      expect(reach(x, width)).toBeLessThanOrEqual(width / 2 + 1);
      expect(reach(y, height)).toBeLessThanOrEqual(height / 2 + 1);
    }
  });

  it('termina com a abertura fora da tela e a cena no tamanho real', () => {
    const end = at(0.999);
    expect(end.radius).toBeGreaterThan(Math.hypot(width, height) / 2);
    expect(end.zoom).toBe(1);
    expect(at(1).plain).toBe(1);
  });

  it('não cresce no movimento reduzido', () => {
    expect(at(0.5, true)).toMatchObject({ x: 900, y: 350, radius: 230, plain: 0.5 });
  });
});

describe('limitador de flashes', () => {
  it('cresce com o tempo do quadro e é mais rígido no movimento reduzido', () => {
    expect(flashLimit(0.05, false)).toBeCloseTo(0.0575, 4);
    expect(flashLimit(0.05, true)).toBeCloseTo(0.03, 4);
  });
  it('nunca trava a imagem', () => {
    expect(flashLimit(0, true)).toBeGreaterThan(1 / 255);
  });
});

describe('som', () => {
  it('é afinado com o Lá em 432 Hz', () => {
    expect(pitch(0)).toBe(432);
    // Ré, Si, Fá e Dó graves: as notas base de Vitral, Abissal, Opala e Eclipse.
    const roots = [72.08, 60.61, 85.72, 64.22];
    MOODS.forEach((mood, i) => expect(pitch(mood.root)).toBeCloseTo(roots[i] ?? 0, 1));
  });
});

describe('configurações', () => {
  it('cada nome de atmosfera tem uma paleta e um som', () => {
    expect(PALETTES).toHaveLength(PALETTE_NAMES.length);
    expect(MOODS).toHaveLength(PALETTE_NAMES.length);
  });
  it('descarta valores salvos inválidos', () => {
    expect(readSaved({ mirrors: 99, palette: -1, quality: 'ultra', calm: 'sim', sound: 1, volume: 400 }, false)).toEqual({
      mirrors: 6, palette: 0, quality: 'auto', calm: false, sound: false, volume: 70,
    });
    expect(readSaved({ mirrors: 9, palette: 3, quality: 'baixa', calm: false, sound: true, volume: 0 }, true)).toEqual({
      mirrors: 9, palette: 3, quality: 'baixa', calm: true, sound: true, volume: 0,
    });
  });
});

describe('peças acesas pelos sinos', () => {
  const strike = (note: number, strength = 1) => ({ at: 0, note, strength });
  const run = (lights: PieceLights, seconds: number, calm = false) => {
    for (let i = 0; i < seconds * 60; i++) lights.advance(1 / 60, [], [3.2, 8], calm);
  };
  const brightest = (lights: PieceLights) => Math.max(...lights.lights.map(({ level }) => level));

  it('ficam apagadas em silêncio, acendem depressa e apagam devagar', () => {
    const lights = new PieceLights();
    run(lights, 1);
    expect(brightest(lights)).toBe(0);
    lights.advance(1 / 60, [strike(5)], [3.2, 8], false);
    run(lights, 0.2);
    expect(brightest(lights)).toBeGreaterThan(0.75);
    expect(flashLimit(1 / 60, false, lights.total)).toBeLessThan(flashLimit(1 / 60, false));
    run(lights, 1);
    expect(brightest(lights)).toBeGreaterThan(0.25);
    run(lights, 6);
    expect(brightest(lights)).toBeLessThan(0.01);
  });

  it('acendem menos e mais devagar no movimento reduzido', () => {
    const lights = new PieceLights();
    lights.advance(1 / 60, [strike(5)], [3.2, 8], true);
    expect(brightest(lights)).toBeLessThan(0.05);
    run(lights, 0.5, true);
    expect(brightest(lights)).toBeLessThan(0.5);
  });

  it('nunca apagam de repente para dar lugar a outra', () => {
    const lights = new PieceLights();
    let before = lights.lights.map(({ level }) => level);
    for (let i = 0; i < 600; i++) {
      lights.advance(1 / 60, i % 3 ? [] : [strike(i / 3)], [3.2 + i / 90, 8], false);
      const now = lights.lights.map(({ level }) => level);
      expect(now).toHaveLength(LIGHTS);
      now.forEach((level, slot) => expect((before[slot] ?? 0) - level).toBeLessThan(0.1));
      before = now;
    }
  });
});
