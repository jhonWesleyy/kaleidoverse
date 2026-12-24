import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MIRRORS, PALETTE_NAMES } from '../experiences/kaleidoscope/options';
import type { QualityChoice } from '../stage/quality';

const QUALITIES: readonly QualityChoice[] = ['auto', 'baixa', 'media', 'alta'];

const INITIAL_VOLUME = 70;

interface Saved {
  mirrors: number;
  palette: number;
  quality: QualityChoice;
  calm: boolean;
  /** Desligado até a pessoa ligar. */
  sound: boolean;
  /** De 0 a 100. */
  volume: number;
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
  toggleSound: () => void;
}

/** Descarta valores salvos que não existem mais. */
export function readSaved(value: unknown, prefersCalm: boolean): Saved {
  const saved = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Saved, unknown>>;
  const { mirrors, palette, quality, volume } = saved;
  return {
    mirrors:
      Number.isInteger(mirrors) && Number(mirrors) >= MIRRORS.min && Number(mirrors) <= MIRRORS.max
        ? Number(mirrors)
        : MIRRORS.initial,
    palette: Number.isInteger(palette) && Number(palette) >= 0 && Number(palette) < PALETTE_NAMES.length ? Number(palette) : 0,
    quality: QUALITIES.find((q) => q === quality) ?? 'auto',
    calm: prefersCalm || saved.calm === true,
    sound: saved.sound === true,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 100 ? Math.round(volume) : INITIAL_VOLUME,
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
      toggleSound: () => set((s) => ({ sound: !s.sound })),
    }),
    {
      name: 'kaleidoverse',
      partialize: ({ mirrors, palette, quality, calm, sound, volume }) => ({ mirrors, palette, quality, calm, sound, volume }),
      merge: (saved, current) => ({ ...current, ...readSaved(saved, prefersCalm()) }),
    },
  ),
);
