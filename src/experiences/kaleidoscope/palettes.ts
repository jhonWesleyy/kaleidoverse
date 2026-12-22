export type Rgb = [number, number, number];

export interface Palette {
  readonly glass: readonly Rgb[];
  readonly wire: Rgb;
  readonly deep: Rgb;
  readonly glow: Rgb;
}

/** Cor hexadecimal em luz linear. */
const hex = (color: string): Rgb => {
  const channel = (at: number) => (parseInt(color.slice(at, at + 2), 16) / 255) ** 2.2;
  return [channel(1), channel(3), channel(5)];
};

const palette = (glass: string[], wire: string, deep: string, glow: string): Palette => {
  const [r, g, b] = hex(deep);
  return { glass: glass.map(hex), wire: hex(wire), deep: [r * 0.8, g * 0.8, b * 0.8], glow: hex(glow) };
};

export const PALETTES: readonly [Palette, ...Palette[]] = [
  palette(['#d81e4a', '#1f4fd8', '#f2a03d', '#0f9d8a', '#8a2fc9'], '#ffd9a0', '#1a0826', '#ffd2a8'),
  palette(['#0b7f9e', '#12c2b0', '#ff7d6b', '#1b3fa8', '#9fd8c4'], '#c9fff0', '#03182b', '#9ff0e4'),
  palette(['#ee7f9f', '#4fa9e0', '#f2c275', '#8562dc', '#5fd0a4'], '#ffeedd', '#24123f', '#ffcfdf'),
  palette(['#e8401c', '#7a0f2e', '#f6c9a0', '#2b1240', '#c81d6b'], '#ff9a6b', '#12040c', '#ff8a5c'),
];
