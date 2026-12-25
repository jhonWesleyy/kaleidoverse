import {
  BufferGeometry, Float32BufferAttribute, GLSL3, type IUniform, Mesh, NoBlending, OrthographicCamera,
  RawShaderMaterial, type WebGLRenderer, type WebGLRenderTarget,
} from 'three';
import vertexShader from '../shaders/fullscreen.vert.glsl?raw';

const camera = new OrthographicCamera();

/** Desenha um shader na tela inteira ou em um alvo. */
export class FullscreenPass<U extends Record<string, IUniform>> {
  private readonly geometry = new BufferGeometry();
  private readonly material: RawShaderMaterial;
  private readonly mesh: Mesh;

  constructor(fragmentShader: string, readonly uniforms: U) {
    this.geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, blending: NoBlending, depthTest: false, depthWrite: false,
    });
    this.mesh = new Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
  }

  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null) {
    renderer.setRenderTarget(target);
    renderer.render(this.mesh, camera);
  }

  /** Desenha só uma das `count` faixas horizontais do alvo e conserva as outras. */
  renderStrip(renderer: WebGLRenderer, target: WebGLRenderTarget, index: number, count: number) {
    const height = target.height / count;
    target.scissor.set(0, index * height, target.width, height);
    target.scissorTest = true;
    this.render(renderer, target);
    target.scissorTest = false;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
