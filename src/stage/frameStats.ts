const WINDOW_MS = 10_000;

/** A partir desta duração, em milissegundos, a pessoa percebe o engasgo. */
const HITCH = 40;

export interface Hitch {
  readonly ms: number;
  /** Há quantos segundos aconteceu. */
  readonly ago: number;
}

const fpsOf = (times: readonly number[]) => (1000 * times.length) / times.reduce((a, b) => a + b, 0);

/** Guarda a duração dos quadros dos últimos 10 segundos. */
export class FrameStats {
  private times: number[] = [];
  private total = 0;

  add(ms: number) {
    // Intervalos longos são pausas da aba, não quadros lentos.
    if (ms <= 0 || ms >= 1000) return;
    this.times.push(ms);
    this.total += ms;
    while (this.total > WINDOW_MS) this.total -= this.times.shift() ?? this.total;
  }

  reset() {
    this.times = [];
    this.total = 0;
  }

  /** Fps do último meio segundo, aproximadamente. */
  current(): number | null {
    const recent = this.times.slice(-30);
    return recent.length < 5 ? null : fpsOf(recent);
  }

  /** Os quadros que engasgaram, do mais longo para o mais curto. */
  hitches(): Hitch[] {
    let after = 0;
    const found: Hitch[] = [];
    for (const ms of [...this.times].reverse()) {
      if (ms >= HITCH) found.push({ ms, ago: after / 1000 });
      after += ms;
    }
    return found.sort((a, b) => b.ms - a.ms);
  }

  /** Média e fps do 1% de quadros mais lentos. */
  summary(): { average: number; worst: number } | null {
    if (this.times.length < 20) return null;
    const slowest = [...this.times].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(this.times.length * 0.01)));
    return { average: fpsOf(this.times), worst: fpsOf(slowest) };
  }
}
