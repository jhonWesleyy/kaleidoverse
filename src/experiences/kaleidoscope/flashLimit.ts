/**
 * Quanto cada canal de cor pode mudar em um quadro, de 0 a 1.
 * Aumentar estes valores piora o risco de flashes: repita o teste de
 * fotossensibilidade antes de mexer.
 */
export const CHANGE_PER_SECOND = { normal: 1.3, calm: 0.6 } as const;

/** Abaixo de um passo de 8 bits a imagem ficaria presa. */
const SMALLEST_STEP = 1.01 / 255;

export const flashLimit = (dt: number, calm: boolean) =>
  Math.max(SMALLEST_STEP, dt * (calm ? CHANGE_PER_SECOND.calm : CHANGE_PER_SECOND.normal));
