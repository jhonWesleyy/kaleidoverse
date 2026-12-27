import { WebGLRenderer } from 'three';
import { AutoQuality } from './autoQuality';
import type { Experience, Settings } from './experience';
import { FrameStats } from './frameStats';
import { GateMotion } from './gate';
import { StageInput } from './input';
import { type QualityChoice, START_LEVEL, levelAt, renderSize } from './quality';

export interface StageSettings extends Settings {
  readonly quality: QualityChoice;
  readonly started: boolean;
}

export interface StageReport {
  readonly fps: number | null;
  readonly average: number | null;
  readonly worst: number | null;
  readonly width: number;
  readonly height: number;
  readonly level: number;
}

interface StageOptions {
  readonly label: string;
  /** Lido a cada quadro, sem passar pelo React. */
  readonly settings: () => StageSettings;
  /** Onde a abertura está na página, antes de entrar. */
  readonly hole: () => DOMRect | null;
  /** Chamado no máximo duas vezes por segundo. */
  readonly onReport: (report: StageReport) => void;
}

const MAX_STEP = 0.05;
const REPORT_MS = 500;
/** Por quanto tempo a prévia continua se acomodando depois que o ponteiro para. */
const PREVIEW_MS = 1500;
/** Trocar de nível recria texturas. Os quadros logo depois não representam o nível novo. */
const HITCH_MS = 400;

/** Dono do canvas, do laço de quadros e da experiência em cena. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly input: StageInput;
  readonly gpuName: string;
  private readonly canvas: HTMLCanvasElement;
  private readonly abort = new AbortController();
  private readonly observer: ResizeObserver;
  private readonly gate = new GateMotion();
  private hole: DOMRect | null = null;
  private readonly stats = new FrameStats();
  private auto = new AutoQuality(performance.now());
  private quality: QualityChoice;
  private level: number;
  private size = { width: 0, height: 0 };
  private last = 0;
  private reportedAt = 0;
  private measureFrom = 0;
  private request = 0;
  private wasStarted = false;
  private ready = false;
  private disposed = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly experience: Experience,
    private readonly options: StageOptions,
  ) {
    // Canvas novo a cada palco: assim o contexto da GPU pode ser devolvido ao sair.
    this.canvas = document.createElement('canvas');
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', options.label);
    const context = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!context) throw new Error('webgl2');
    this.renderer = new WebGLRenderer({ canvas: this.canvas, context });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    const info = context.getExtension('WEBGL_debug_renderer_info');
    this.gpuName = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER));

    host.append(this.canvas);
    this.input = new StageInput(this.canvas);
    this.quality = options.settings().quality;
    this.level = START_LEVEL[this.quality];
    this.observer = new ResizeObserver(() => this.resize());

    const { signal } = this.abort;
    document.addEventListener('visibilitychange', () => this.restartClock(), { signal });
    this.canvas.addEventListener('webglcontextrestored', () => this.redraw(), { signal });
  }

  async start() {
    await this.experience.init({ renderer: this.renderer, quality: levelAt(this.level) });
    if (this.disposed) {
      this.experience.dispose();
      return;
    }
    this.ready = true;
    this.resize();
    this.observer.observe(this.host);
    this.last = performance.now();
    this.request = requestAnimationFrame(this.frame);
  }

  focus() {
    this.canvas.focus({ preventScroll: true });
  }

  /** Redesenha a prévia quando a abertura muda de lugar na página. */
  refresh() {
    if (!this.options.settings().started) this.redraw();
  }

  /** Apressa a travessia. Sem efeito depois que ela termina. */
  skipGate() {
    this.gate.skip();
  }

  /** Os engasgos dos últimos 10 segundos, para a medição copiada. */
  hitches() {
    return this.stats.hitches();
  }

  /** Interrompe o laço. Usado pelos testes, que avançam o tempo com step. */
  halt() {
    cancelAnimationFrame(this.request);
  }

  step(dt: number) {
    const settings = this.options.settings();
    if (settings.started) this.gate.advance(dt, settings.calm);
    else this.hole = this.options.hole() ?? this.hole;
    const box = this.host.getBoundingClientRect();
    const gate = this.gate.place(this.hole, box, this.size.width, this.size.height);
    this.experience.update({ dt, still: !settings.started, gate, input: this.input.read(), settings });
    this.experience.render();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.halt();
    this.abort.abort();
    this.observer.disconnect();
    this.input.dispose();
    if (this.ready) this.experience.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private readonly frame = (now: number) => {
    this.request = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    this.last = now;
    const { quality, started, calm } = this.options.settings();
    if (started !== this.wasStarted) {
      this.wasStarted = started;
      this.restartClock();
    }
    if (!started) {
      // Antes de entrar a imagem fica parada, já desenhada por resize. Só o ponteiro da pessoa a move.
      if (!calm && now - this.input.movedAt < PREVIEW_MS) this.step(Math.min(ms / 1000, MAX_STEP));
      return;
    }
    if (quality !== this.quality) this.chooseQuality(quality);

    if (now >= this.measureFrom) this.stats.add(ms);
    if (quality === 'auto') {
      const summary = this.stats.summary();
      const level = summary && this.auto.evaluate(summary.average, now);
      if (level !== null) this.setLevel(level);
    }
    this.step(Math.min(ms / 1000, MAX_STEP));
    this.report(now);
  };

  private report(now: number) {
    if (now - this.reportedAt < REPORT_MS) return;
    this.reportedAt = now;
    const summary = this.stats.summary();
    this.options.onReport({
      fps: this.stats.current(),
      average: summary?.average ?? null,
      worst: summary?.worst ?? null,
      ...this.size,
      level: this.level,
    });
  }

  private chooseQuality(quality: QualityChoice) {
    this.quality = quality;
    this.auto = new AutoQuality(performance.now());
    this.setLevel(START_LEVEL[quality]);
  }

  private setLevel(level: number) {
    this.level = level;
    this.resetStats();
    this.experience.setQuality(levelAt(level));
    this.resize();
  }

  private resetStats() {
    this.stats.reset();
    this.measureFrom = performance.now() + HITCH_MS;
  }

  private restartClock() {
    this.resetStats();
    this.last = performance.now();
    this.auto.settle(this.last);
  }

  private resize() {
    if (!this.ready) return;
    const size = renderSize(levelAt(this.level), this.host.clientWidth, this.host.clientHeight, window.devicePixelRatio);
    if (size.width !== this.size.width || size.height !== this.size.height) {
      this.size = size;
      this.renderer.setSize(size.width, size.height, false);
      this.experience.resize(size.width, size.height);
    }
    // Mudar o tamanho apaga o canvas: redesenha antes que a tela mostre o vazio.
    this.redraw();
  }

  private redraw() {
    if (this.ready) this.step(0);
  }
}
