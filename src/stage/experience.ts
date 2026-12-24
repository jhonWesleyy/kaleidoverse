import type { WebGLRenderer } from 'three';
import type { QualityLevel } from './quality';

export interface StageContext {
  readonly renderer: WebGLRenderer;
  readonly quality: QualityLevel;
}

/** O que a pessoa fez desde o último quadro. */
export interface InputState {
  /** Posição do ponteiro. O centro é zero e o lado menor da tela vai de -1 a 1. */
  readonly pointer: readonly [number, number];
  readonly travel: number;
  readonly spin: number;
  readonly shake: boolean;
}

export interface Settings {
  readonly mirrors: number;
  readonly palette: number;
  readonly calm: boolean;
  readonly paused: boolean;
}

/** Abertura por onde se vê a experiência antes de entrar, em pixels de renderização. */
export interface Gate {
  /** 0 antes de entrar, 1 quando a experiência ocupa a tela inteira. */
  readonly progress: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Frame {
  /** Segundos desde o último quadro. */
  readonly dt: number;
  /** Antes de a pessoa entrar: a cena não anda, só responde ao ponteiro. */
  readonly still: boolean;
  readonly gate: Gate;
  readonly input: InputState;
  readonly settings: Settings;
}

/** Contrato de toda experiência. Só o palco chama estes métodos. */
export interface Experience {
  init(ctx: StageContext): Promise<void>;
  /** Tamanho em pixels de renderização. */
  resize(width: number, height: number): void;
  setQuality(level: QualityLevel): void;
  update(frame: Frame): void;
  render(): void;
  /** Libera tudo o que init criou. */
  dispose(): void;
}
