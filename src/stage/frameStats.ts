const WINDOW_MS = 10_000;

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

  /** Média e fps do 1% de quadros mais lentos. */
  summary(): { average: number; worst: number } | null {
    if (this.times.length < 20) return null;
    const slowest = [...this.times].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(this.times.length * 0.01)));
    return { average: fpsOf(this.times), worst: fpsOf(slowest) };
  }
}
