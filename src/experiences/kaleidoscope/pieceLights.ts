import type { Strike } from '../../audio/Ambience';

/** Quantas peças podem estar acesas ao mesmo tempo. O passo do vidro usa o mesmo número. */
export const LIGHTS = 8;
/** Última linha e última coluna de células que aparecem no ladrilho de vidro. */
const LAST = 3;
/** Segundos para acender e para apagar. O apagar lento impede que a mesma peça pisque. */
const RISE = 0.07;
const RISE_CALM = 0.35;
const FALL = 1.1;
/** Uma peça mais acesa do que isto não perde o lugar para outra: apagaria de repente. */
const BUSY = 0.08;

export interface PieceLight {
  /** Célula da peça na grade do vidro. */
  x: number;
  y: number;
  /** De 0 a 1. */
  level: number;
}

/** As peças de vidro que acendem com os sinos. Cada nota tem sempre o seu par de lugares opostos no ladrilho, para que um dos dois esteja à vista. */
export class PieceLights {
  private readonly slots = Array.from({ length: LIGHTS }, () => ({ x: 0, y: 0, level: 0, charge: 0 }));

  get lights(): readonly PieceLight[] {
    return this.slots;
  }

  /** O quanto o conjunto está aceso, de 0 a 1. */
  get total() {
    return Math.min(1, this.slots.reduce((sum, { level }) => sum + level, 0));
  }

  advance(dt: number, strikes: readonly Strike[], [seedX, seedY]: readonly [number, number], calm: boolean) {
    const left = Math.floor(seedX);
    const bottom = Math.floor(seedY);
    for (const { note, strength } of strikes) {
      const place = (((note * 3) % 8) + 8) % 8;
      const x = place % 4;
      const y = Math.floor(place / 4);
      const charge = Math.min(1, strength) * (calm ? 0.5 : 1);
      this.light(left + x, bottom + y, charge);
      this.light(left + LAST - x, bottom + LAST - y, charge);
    }
    const rise = 1 - Math.exp(-dt / (calm ? RISE_CALM : RISE));
    const fall = Math.exp(-dt / FALL);
    for (const slot of this.slots) {
      slot.level += (slot.charge - slot.level) * rise;
      slot.charge *= fall;
    }
  }

  private light(x: number, y: number, strength: number) {
    let slot = this.slots.find((s) => s.x === x && s.y === y);
    if (!slot) {
      slot = this.slots.reduce((least, s) => (s.level + s.charge < least.level + least.charge ? s : least));
      if (Math.max(slot.level, slot.charge) > BUSY) return;
      Object.assign(slot, { x, y, level: 0, charge: 0 });
    }
    slot.charge = Math.max(slot.charge, strength);
  }
}
