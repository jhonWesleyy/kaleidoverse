import type { Gate } from '../../stage/experience';

export interface GateView {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** Quantos pixels da cena cabem em um pixel da abertura. */
  readonly zoom: number;
  /** Relevo do aro. Some durante a travessia: riscos finos passando depressa pela tela piscariam. */
  readonly detail: number;
  /** Quanto da imagem em tela cheia já aparece por cima. */
  readonly plain: number;
}

/** Parte da travessia em que o aro perde o relevo, enquanto ainda quase não se move. */
const DETAIL_FADE = 0.2;

const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * A abertura cresce em ritmo constante para o olho, como quando se anda até ela.
 * No começo ela mostra a cena reduzida; quando alcança a altura da tela, a cena
 * já está no tamanho real e no centro, e nada salta ao terminar.
 */
export function gateView(gate: Gate, width: number, height: number, calm: boolean): GateView {
  const { progress, x, y, radius: start } = gate;
  if (progress >= 1) return { x: width / 2, y: height / 2, radius: width + height, zoom: 1, detail: 0, plain: 1 };
  const full = Math.min(width, height) / 2;
  // No movimento reduzido nada cresce: uma imagem se dissolve na outra.
  if (calm) return { x, y, radius: start, zoom: Math.max(1, full / start), detail: 1, plain: smooth(progress) };

  const end = Math.hypot(width, height) * 0.51;
  const radius = start * (end / start) ** smooth(progress);
  const arrived = start < full ? smooth(Math.min(1, (radius - start) / (full - start))) : 1;
  return {
    x: mix(x, width / 2, arrived),
    y: mix(y, height / 2, arrived),
    radius,
    zoom: Math.max(1, full / radius),
    detail: 1 - smooth(Math.min(1, progress / DETAIL_FADE)),
    plain: 0,
  };
}
