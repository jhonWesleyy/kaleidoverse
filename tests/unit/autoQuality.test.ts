import { describe, expect, it } from 'vitest';
import { AutoQuality } from '../../src/stage/autoQuality';
import { FrameStats } from '../../src/stage/frameStats';
import { LEVELS, renderSize } from '../../src/stage/quality';

/** Avança 6 s por passo com o fps que o aparelho daria em cada nível. */
function settle(fpsAt: (level: number) => number, steps = 20) {
  const auto = new AutoQuality(0);
  const path = [auto.level];
  for (let i = 1; i <= steps; i++) if (auto.evaluate(fpsAt(auto.level), i * 6000) !== null) path.push(auto.level);
  return path;
}

describe('qualidade automática', () => {
  it('sobe até o máximo em aparelho rápido', () => {
    expect(settle(() => 60)).toEqual([2, 3, 4]);
  });

  it('para no último nível fluido, sem ficar oscilando', () => {
    expect(settle((level) => (level >= 3 ? 40 : 60))).toEqual([2, 3, 2]);
  });

  it('desce até o mínimo em aparelho lento', () => {
    expect(settle((level) => [24, 18, 12, 8, 5][level] ?? 5)).toEqual([2, 1, 0]);
  });

  it('não perde qualidade quando é a tela que limita a 30 fps', () => {
    expect(settle(() => 30)).toEqual([2, 1, 2]);
  });

  it('volta a descer se o aparelho esquentar depois', () => {
    const auto = new AutoQuality(0);
    for (let i = 1; i <= 5; i++) auto.evaluate(48, i * 6000);
    expect(auto.level).toBe(2);
    auto.evaluate(33, 60_000);
    expect(auto.level).toBe(1);
  });

  it('compara dois níveis com calma antes de desistir de descer', () => {
    const auto = new AutoQuality(0);
    expect(auto.evaluate(49, 3000)).toBe(1);
    expect(auto.evaluate(50, 6000)).toBeNull();
    expect(auto.evaluate(58, 8000)).toBeNull();
    expect(auto.level).toBe(1);
  });

  it('espera a medição estabilizar', () => {
    expect(new AutoQuality(0).evaluate(10, 1000)).toBeNull();
  });
});

describe('tamanho de renderização', () => {
  it('respeita o teto de pixels', () => {
    for (const level of LEVELS) {
      const { width, height } = renderSize(level, 3840, 2160, 2);
      expect(width * height).toBeLessThanOrEqual(level.maxPixels * 1.01);
    }
  });

  it('não passa da densidade da tela', () => {
    expect(renderSize(LEVELS[4], 800, 600, 1)).toEqual({ width: 800, height: 600 });
  });
});

describe('medidor de quadros', () => {
  it('calcula média e piores quadros e ignora pausas da aba', () => {
    const stats = new FrameStats();
    for (let i = 0; i < 99; i++) stats.add(1000 / 60);
    stats.add(50);
    stats.add(30_000);
    const summary = stats.summary();
    expect(summary?.average).toBeCloseTo(58.8, 1);
    expect(summary?.worst).toBeCloseTo(20);
  });
});
