import { LEVELS, START_LEVEL } from './quality';

const SETTLE_MS = 2500;
/** Comparar dois níveis pede mais tempo, porque o custo da cena varia ao longo do corredor. */
const COMPARE_MS = 6000;
const CLIMB_MS = 5000;
const SLOW_FPS = 50;
const SMOOTH_FPS = 57;
/** Queda em relação ao fps aceito que reabre a busca, como quando o aparelho esquenta. */
const RELAPSE = 0.75;

/**
 * Procura o maior nível de qualidade que se mantém fluido.
 * Se descer de nível não melhora o fps, quem limita é a tela (30 Hz ou economia
 * de energia), não a GPU: o nível anterior volta e a busca para, a não ser que
 * o fps caia bem mais depois.
 */
export class AutoQuality {
  level = START_LEVEL.auto;
  private ceiling = LEVELS.length - 1;
  private changedAt: number;
  private fpsBeforeDrop: number | null = null;
  /** Fps com que a busca parou, ou nulo enquanto ela continua. */
  private accepted: number | null = null;

  constructor(now: number) {
    this.changedAt = now;
  }

  /** Recomeça a contagem depois de uma pausa da aba. */
  settle(now: number) {
    this.changedAt = now;
  }

  /** Devolve o novo nível quando ele muda. */
  evaluate(averageFps: number, now: number): number | null {
    const elapsed = now - this.changedAt;
    if (elapsed < SETTLE_MS) return null;

    if (this.accepted !== null) {
      if (averageFps >= this.accepted * RELAPSE) return null;
      this.accepted = null;
    }

    if (this.fpsBeforeDrop !== null && averageFps < this.fpsBeforeDrop * 1.08 && averageFps > 28) {
      if (elapsed < COMPARE_MS) return null;
      this.accepted = averageFps;
      this.fpsBeforeDrop = null;
      return this.moveTo(this.level + 1, now);
    }
    this.fpsBeforeDrop = null;

    if (averageFps < SLOW_FPS && this.level > 0) {
      this.fpsBeforeDrop = averageFps;
      this.ceiling = this.level - 1;
      return this.moveTo(this.level - 1, now);
    }
    if (averageFps > SMOOTH_FPS && this.level < this.ceiling && elapsed > CLIMB_MS) {
      return this.moveTo(this.level + 1, now);
    }
    return null;
  }

  private moveTo(level: number, now: number) {
    this.level = level;
    this.changedAt = now;
    return level;
  }
}
