import { LEVELS, START_LEVEL } from './quality';

const SETTLE_MS = 2500;
const CLIMB_MS = 5000;
const SLOW_FPS = 50;
const SMOOTH_FPS = 57;

/**
 * Procura o maior nível de qualidade que se mantém fluido.
 * Se descer de nível não melhora o fps, quem limita é a tela (30 Hz ou economia
 * de energia), não a GPU: o nível anterior volta e a busca para.
 */
export class AutoQuality {
  level = START_LEVEL.auto;
  private ceiling = LEVELS.length - 1;
  private changedAt: number;
  private fpsBeforeDrop: number | null = null;
  private locked = false;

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
    if (this.locked || elapsed < SETTLE_MS) return null;

    if (this.fpsBeforeDrop !== null && averageFps < this.fpsBeforeDrop * 1.08 && averageFps > 28) {
      this.locked = true;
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
