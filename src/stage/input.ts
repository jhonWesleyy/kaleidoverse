import type { InputState } from './experience';

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const ARROWS: Record<string, { travel: number; spin: number }> = {
  ArrowUp: { travel: 0.5, spin: 0 },
  ArrowDown: { travel: -0.5, spin: 0 },
  ArrowLeft: { travel: 0, spin: -0.35 },
  ArrowRight: { travel: 0, spin: 0.35 },
};

/** Junta mouse, toque, scroll e setas em impulsos que o palco lê uma vez por quadro. */
export class StageInput {
  private readonly abort = new AbortController();
  private readonly touches = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private pointer: [number, number] = [0.25, 0.2];
  private travel = 0;
  private spin = 0;
  private shake = false;
  /** Quando o ponteiro se mexeu pela última vez. */
  movedAt = -Infinity;

  constructor(private readonly target: HTMLElement) {
    const { signal } = this.abort;
    target.addEventListener('pointerdown', this.onDown, { signal });
    // Na janela, para a luz seguir o ponteiro também por cima dos textos e botões.
    window.addEventListener('pointermove', this.onMove, { signal });
    target.addEventListener('pointerup', this.onUp, { signal });
    target.addEventListener('pointercancel', this.onUp, { signal });
    target.addEventListener('wheel', this.onWheel, { signal, passive: false });
    window.addEventListener('keydown', this.onKey, { signal });
  }

  requestShake() {
    this.shake = true;
  }

  /** Soma um impulso de viagem e de giro. */
  push(travel: number, spin: number) {
    this.travel += travel;
    this.spin += spin;
  }

  /** Entrega os impulsos acumulados e zera a contagem. */
  read(): InputState {
    const state = { pointer: this.pointer, travel: this.travel, spin: this.spin, shake: this.shake };
    this.travel = 0;
    this.spin = 0;
    this.shake = false;
    return state;
  }

  dispose() {
    this.abort.abort();
  }

  private place(e: PointerEvent) {
    const box = this.target.getBoundingClientRect();
    this.movedAt = performance.now();
    const half = Math.min(box.width, box.height) / 2;
    this.pointer = [
      clamp((e.clientX - box.left - box.width / 2) / half, -1.4, 1.4),
      clamp((box.top + box.height / 2 - e.clientY) / half, -1.4, 1.4),
    ];
  }

  private spread() {
    const [a, b] = [...this.touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private readonly onDown = (e: PointerEvent) => {
    this.target.setPointerCapture(e.pointerId);
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pinch = this.spread();
    this.place(e);
  };

  private readonly onMove = (e: PointerEvent) => {
    this.place(e);
    const last = this.touches.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.touches.size === 1) {
      this.spin += dx * 0.009;
      if (e.pointerType !== 'mouse') this.travel -= dy * 0.014;
    } else if (this.touches.size === 2) {
      const spread = this.spread();
      this.travel += (spread - this.pinch) * 0.016;
      this.pinch = spread;
    }
  };

  private readonly onUp = (e: PointerEvent) => {
    this.touches.delete(e.pointerId);
    this.pinch = this.spread();
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 400 : 1;
    this.travel += clamp(e.deltaY * unit, -240, 240) * 0.0045;
  };

  private readonly onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest('button, input')) return;
    const push = ARROWS[e.key];
    if (!push) return;
    e.preventDefault();
    this.push(push.travel, push.spin);
  };
}
