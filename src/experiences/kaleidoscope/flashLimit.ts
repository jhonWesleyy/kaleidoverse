/**
 * Quanto cada canal de cor pode mudar em um quadro, de 0 a 1.
 * Aumentar estes valores piora o risco de flashes: repita o teste de
 * fotossensibilidade antes de mexer.
 */
export const CHANGE_PER_SECOND = { normal: 1.15, calm: 0.6 } as const;

/** Quanto o limite aperta com as peças acesas: a luz dos sinos se soma à do movimento. */
const LIT = 0.2;

/** Abaixo de um passo de 8 bits a imagem ficaria presa. */
const SMALLEST_STEP = 1.01 / 255;

/** `lit` diz o quanto as peças estão acesas, de 0 a 1. */
export const flashLimit = (dt: number, calm: boolean, lit = 0) =>
  Math.max(SMALLEST_STEP, dt * (1 - LIT * lit) * (calm ? CHANGE_PER_SECOND.calm : CHANGE_PER_SECOND.normal));
