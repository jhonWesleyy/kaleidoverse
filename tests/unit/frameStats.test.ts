import { expect, it } from 'vitest';
import { FrameStats } from '../../src/stage/frameStats';

it('diz quanto durou e há quanto tempo foi cada engasgo, do maior para o menor', () => {
  const stats = new FrameStats();
  const smooth = (seconds: number) => {
    for (let i = 0; i < seconds * 50; i++) stats.add(20);
  };
  smooth(1);
  expect(stats.hitches()).toEqual([]);
  stats.add(50);
  smooth(2);
  stats.add(120);
  smooth(1);
  expect(stats.hitches()).toEqual([
    { ms: 120, ago: 1 },
    { ms: 50, ago: 3.12 },
  ]);
  smooth(12);
  expect(stats.hitches()).toEqual([]);
});
