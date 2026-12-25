export interface QualityLevel {
  /** Pixels de renderização por pixel CSS. */
  readonly scale: number;
  readonly maxPixels: number;
  /** Planos do corredor desenhados em profundidade. */
  readonly layers: number;
  /** Lado da textura das peças, em pixels. */
  readonly textureSize: number;
  /** Versão simples dos efeitos mais caros. */
  readonly simple: boolean;
}

export const LEVELS = [
  { scale: 0.6, maxPixels: 0.45e6, layers: 6, textureSize: 512, simple: true },
  { scale: 0.8, maxPixels: 0.9e6, layers: 8, textureSize: 512, simple: false },
  { scale: 1, maxPixels: 1.6e6, layers: 9, textureSize: 768, simple: false },
  { scale: 1.5, maxPixels: 2.6e6, layers: 11, textureSize: 1024, simple: false },
  { scale: 2, maxPixels: 5e6, layers: 13, textureSize: 1024, simple: false },
] as const satisfies readonly QualityLevel[];

export type QualityChoice = 'auto' | 'baixa' | 'media' | 'alta';

/** Nível em que cada escolha começa. O modo Auto parte do meio e se ajusta. */
export const START_LEVEL: Record<QualityChoice, number> = { auto: 2, baixa: 0, media: 2, alta: 4 };

export function levelAt(index: number): QualityLevel {
  return LEVELS[Math.min(LEVELS.length - 1, Math.max(0, index))] ?? LEVELS[0];
}

export function renderSize(level: QualityLevel, cssWidth: number, cssHeight: number, pixelRatio: number) {
  const wanted = Math.min(level.scale, Math.max(pixelRatio, 1));
  const scale = Math.min(wanted, Math.sqrt(level.maxPixels / Math.max(1, cssWidth * cssHeight)));
  return { width: Math.max(2, Math.round(cssWidth * scale)), height: Math.max(2, Math.round(cssHeight * scale)) };
}
