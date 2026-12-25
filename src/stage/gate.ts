import type { Gate } from './experience';

const SECONDS = 2.6;
const CALM_SECONDS = 1.2;
/** Quanto a travessia acelera quando a pessoa pede para pular. Rápida, mas sem corte seco. */
const HURRY = 5;

/** A abertura por onde se vê a experiência antes de entrar, e a travessia por ela. */
export class GateMotion {
  private progress = 0;
  private hurry = false;

  get open() {
    return this.progress >= 1;
  }

  /** Termina a travessia mais depressa. */
  skip() {
    this.hurry = true;
  }

  advance(dt: number, calm: boolean) {
    const rate = (this.hurry ? HURRY : 1) / (calm ? CALM_SECONDS : SECONDS);
    this.progress = Math.min(1, this.progress + dt * rate);
  }

  /** Posição da abertura em pixels de renderização, com a origem embaixo à esquerda. */
  place(hole: DOMRect | null, box: DOMRect, width: number, height: number): Gate {
    const scale = width / Math.max(1, box.width);
    if (!hole || hole.width === 0) {
      return { progress: this.progress, x: width / 2, y: height / 2, radius: Math.min(width, height) * 0.36 };
    }
    return {
      progress: this.progress,
      x: (hole.left + hole.width / 2 - box.left) * scale,
      y: (box.bottom - hole.top - hole.height / 2) * scale,
      radius: (hole.width / 2) * scale,
    };
  }
}
