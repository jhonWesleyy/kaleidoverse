import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MIRRORS, PALETTE_NAMES } from '../experiences/kaleidoscope/options';
import type { QualityChoice } from '../stage/quality';

const QUALITIES: readonly QualityChoice[] = ['auto', 'baixa', 'media', 'alta'];

interface Saved {
  mirrors: number;
  palette: number;
  quality: QualityChoice;
  calm: boolean;
}

export interface AppState extends Saved {
  started: boolean;
  paused: boolean;
  /** Muda a cada saída, para recriar o palco do zero. */
  visit: number;
  set: (values: Partial<Saved>) => void;
  enter: (calm: boolean) => void;
  leave: () => void;
  togglePause: () => void;
}

/** Descarta valores salvos que não existem mais. */
export function readSaved(value: unknown, prefersCalm: boolean): Saved {
  const saved = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Saved, unknown>>;
  const { mirrors, palette, quality } = saved;
  return {
    mirrors:
      Number.isInteger(mirrors) && Number(mirrors) >= MIRRORS.min && Number(mirrors) <= MIRRORS.max
        ? Number(mirrors)
        : MIRRORS.initial,
    palette: Number.isInteger(palette) && Number(palette) >= 0 && Number(palette) < PALETTE_NAMES.length ? Number(palette) : 0,
    quality: QUALITIES.find((q) => q === quality) ?? 'auto',
    calm: prefersCalm || saved.calm === true,
  };
}

const prefersCalm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      ...readSaved(null, prefersCalm()),
      started: false,
      paused: false,
      visit: 0,
      set: (values) => set(values),
      enter: (calm) => set((s) => ({ started: true, paused: false, calm: calm || s.calm })),
      leave: () => set((s) => ({ started: false, paused: false, visit: s.visit + 1 })),
      togglePause: () => set((s) => ({ paused: !s.paused })),
    }),
    {
      name: 'kaleidoverse',
      partialize: ({ mirrors, palette, quality, calm }) => ({ mirrors, palette, quality, calm }),
      merge: (saved, current) => ({ ...current, ...readSaved(saved, prefersCalm()) }),
    },
  ),
);
