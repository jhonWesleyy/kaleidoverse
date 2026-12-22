import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, UnsignedByteType, WebGLRenderTarget } from 'three';

/** Alvo de imagem. Usa 16 bits por canal quando a GPU permite, para evitar faixas de cor. */
export const imageTarget = (width: number, height: number, halfFloat: boolean) =>
  new WebGLRenderTarget(width, height, {
    type: halfFloat ? HalfFloatType : UnsignedByteType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });

/** Ladrilho das peças: cor e cobertura na primeira textura, relevo na segunda. */
export const glassTarget = (size: number) =>
  new WebGLRenderTarget(size, size, {
    count: 2,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
