import type { Resonance } from '../../audio/Ambience';
import { type Texture, Vector2, Vector3, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import type { Experience, Frame, StageContext } from '../../stage/experience';
import type { QualityLevel } from '../../stage/quality';
import { flashLimit } from './flashLimit';
import { type GateView, gateView } from './gateView';
import { Motion } from './motion';
import { PALETTES } from './palettes';
import { LIGHTS, PieceLights } from './pieceLights';
import { FullscreenPass } from './passes/FullscreenPass';
import { glassTarget, imageTarget } from './passes/targets';
import blurShader from './shaders/blur.frag.glsl?raw';
import cosmosShader from './shaders/cosmos.frag.glsl?raw';
import glassShader from './shaders/glass.frag.glsl?raw';
import mirrorShader from './shaders/mirror.frag.glsl?raw';
import portalShader from './shaders/portal.frag.glsl?raw';
import raysShader from './shaders/rays.frag.glsl?raw';
import showShader from './shaders/show.frag.glsl?raw';
import toneShader from './shaders/tone.frag.glsl?raw';

/** Lado da textura da nebulosa. Ela é suave, então não precisa acompanhar a tela. */
const COSMOS_SIZE = 448;
/** Pixels do ladrilho de vidro por pixel de cena, no plano em foco mais próximo. Mais do que isso não aparece. */
const GLASS_DENSITY = 0.83;
const GLASS_STEP = 64;
/** O vidro e a nebulosa mudam devagar: cada quadro refaz metade. Com mais faixas a emenda entre elas apareceria. */
const STRIPS = 2;
/** Deslocamento das peças por quadro, em células, a partir do qual a emenda entre faixas apareceria. */
const FAST_SEED = 0.002;
/** Segundos até as cores assentarem depois de trocar de paleta. */
const REPAINT = 2.5;

/** Segundos que o brilho geral leva para alcançar o acorde. */
const CHORD_EASE = 0.9;

const texture = () => ({ value: null as Texture | null });
const vec2 = () => ({ value: new Vector2() });
const vec3 = () => ({ value: new Vector3() });
const color = () => ({ value: new Vector3() });

function createPasses() {
  // Cores compartilhadas: os passos leem os mesmos objetos.
  const wire = color();
  const deep = color();
  const glow = color();
  const pal = { value: Array.from({ length: 5 }, () => new Vector3()) };
  const t = { value: 0 };
  return {
    glass: new FullscreenPass(glassShader, {
      t, seed: vec2(), pal, wire, spread: { value: 1 }, lit: { value: Array.from({ length: LIGHTS }, () => new Vector3()) },
    }),
    cosmos: new FullscreenPass(cosmosShader, { t, pal, deep, glow }),
    mirror: new FullscreenPass(mirrorShader, {
      pal, wire, simple: { value: false }, cosmos: texture(),
      t, deep, glow, glass: texture(), nrm: texture(), res: vec2(), bend: vec2(), light: vec2(), cam: vec3(),
      fly: { value: 0 }, spin: { value: 0 }, mirrors: { value: 6 }, tex: { value: 0 }, layers: { value: 0 },
    }),
    blur: new FullscreenPass(blurShader, { src: texture(), dir: vec2(), first: { value: 0 } }),
    rays: new FullscreenPass(raysShader, { src: texture(), core: vec2() }),
    tone: new FullscreenPass(toneShader, { src: texture(), bloom: texture(), prev: texture(), limit: { value: 1 }, chord: { value: 0 } }),
    portal: new FullscreenPass(portalShader, {
      deep, glow, wire, src: texture(), res: vec2(), center: vec2(), light: vec2(),
      radius: { value: 1 }, zoom: { value: 1 }, detail: { value: 1 }, plain: { value: 1 },
    }),
    show: new FullscreenPass(showShader, { src: texture() }),
  };
}

function createTargets(width: number, height: number, halfFloat: boolean) {
  const image = (w: number, h: number) => imageTarget(w, h, halfFloat);
  const bloomWidth = Math.max(2, width >> 2);
  const bloomHeight = Math.max(2, height >> 2);
  return {
    scene: image(width, height),
    bloomA: image(bloomWidth, bloomHeight),
    bloomB: image(bloomWidth, bloomHeight),
    current: image(width, height),
    previous: image(width, height),
  };
}

/** Medida da cena usada na projeção, a mesma do passo dos espelhos. */
const sceneBase = ({ width, height }: { width: number; height: number }) =>
  Math.min(width, height) * 0.7 + Math.max(width, height) * 0.3;

const paletteAt = (index: number) => PALETTES[index] ?? PALETTES[0];

/** Corredor infinito de vitrais espelhados. */
export class Kaleidoscope implements Experience {
  readonly motion = new Motion();
  private readonly pieceLights = new PieceLights();
  private chord = 0;
  private renderer!: WebGLRenderer;
  private quality!: QualityLevel;
  private halfFloat = false;
  private passes!: ReturnType<typeof createPasses>;
  private glass: WebGLRenderTarget | null = null;
  private cosmos!: WebGLRenderTarget;
  private targets: ReturnType<typeof createTargets> | null = null;
  private glassSize = 0;
  private limit = 1;
  private view: GateView | null = null;
  /** Verdadeiro quando não há quadro anterior para o limitador comparar. */
  private fresh = true;
  private painted = false;
  private palette = -1;
  private repaint = 0;
  private strip = 0;
  /** Verdadeiro quando o vidro e a nebulosa precisam ser refeitos por inteiro. */
  private stale = true;
  private drawnSeed: readonly [number, number] = [0, 0];

  /** `listen` conta o que se ouve a cada quadro. Sem som, a imagem é a de sempre. */
  constructor(private readonly listen: () => Resonance) {}

  async init({ renderer, quality }: StageContext) {
    this.renderer = renderer;
    this.quality = quality;
    this.halfFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.passes = createPasses();
    this.fitGlass();
    this.cosmos = imageTarget(COSMOS_SIZE, COSMOS_SIZE, this.halfFloat);
    renderer.domElement.addEventListener('webglcontextrestored', this.onRestored);
  }

  resize(width: number, height: number) {
    const before = this.targets;
    this.targets = createTargets(width, height, this.halfFloat);
    this.fitGlass();
    if (before && !this.fresh) {
      // Leva a imagem atual para o novo tamanho: trocar a qualidade não pode piscar.
      this.passes.show.uniforms.src.value = before.previous.texture;
      this.passes.show.render(this.renderer, this.targets.previous);
    }
    if (before) for (const target of Object.values(before)) target.dispose();
  }

  setQuality(quality: QualityLevel) {
    this.quality = quality;
    this.fitGlass();
  }

  update(frame: Frame) {
    this.motion.advance(frame);
    this.paint(frame);
    this.resonate(frame);
    const [x, y] = this.motion.seed;
    const moved = Math.hypot(x - this.drawnSeed[0], y - this.drawnSeed[1]);
    if (frame.dt === 0 || this.repaint > 0 || moved > FAST_SEED) this.stale = true;
    // Ampliar a imagem pela abertura também muda o brilho de cada ponto da tela, e por isso o limite aperta.
    const crossing = !frame.still && frame.gate.progress < 1;
    const size = this.targets?.scene;
    if (size) this.view = gateView(frame.gate, size.width, size.height, frame.settings.calm);
    this.limit = this.fresh || (frame.still && frame.dt === 0) ? 1 : flashLimit(frame.dt, frame.settings.calm || crossing, this.pieceLights.total);
  }

  render() {
    const { targets, glass } = this;
    if (!targets || !glass) return;
    const { passes, renderer, motion, quality } = this;
    const { scene, bloomA, bloomB, current, previous } = targets;

    passes.glass.uniforms.t.value = motion.time;
    passes.glass.uniforms.seed.value.set(...motion.seed);
    passes.glass.uniforms.spread.value = quality.simple ? 0 : 1;
    this.pieceLights.lights.forEach(({ x, y, level }, i) => passes.glass.uniforms.lit.value[i]?.set(x, y, level));
    this.renderSlow(glass);

    const mirror = passes.mirror.uniforms;
    mirror.glass.value = glass.textures[0] ?? null;
    mirror.nrm.value = glass.textures[1] ?? null;
    mirror.simple.value = quality.simple;
    mirror.cosmos.value = this.cosmos.texture;
    mirror.res.value.set(scene.width, scene.height);
    mirror.bend.value.set(...motion.bend);
    mirror.light.value.set(...motion.light);
    mirror.cam.value.set(...motion.head);
    mirror.fly.value = motion.position;
    mirror.spin.value = motion.spin;
    mirror.tex.value = this.glassSize;
    mirror.layers.value = quality.layers;
    passes.mirror.render(renderer, scene);

    const { width, height } = bloomA;
    this.blur(scene, bloomA, 1.6 / width, 0, true);
    this.blur(bloomA, bloomB, 0, 1.6 / height);
    this.blur(bloomB, bloomA, 3.4 / width, 0);
    this.blur(bloomA, bloomB, 0, 3.4 / height);

    // Mesma projeção do passo dos espelhos: a luz fica no fim da curva do corredor.
    const base = sceneBase(scene);
    const rays = passes.rays.uniforms;
    rays.src.value = bloomB.texture;
    rays.core.value.set(0.5 + (motion.bend[0] * base) / scene.width / 4, 0.5 + (motion.bend[1] * base) / scene.height / 4);
    passes.rays.render(renderer, bloomA);

    const tone = passes.tone.uniforms;
    tone.src.value = scene.texture;
    tone.bloom.value = bloomA.texture;
    tone.prev.value = previous.texture;
    tone.limit.value = this.limit;
    tone.chord.value = this.chord;
    passes.tone.render(renderer, current);

    this.showThrough(current);

    targets.current = previous;
    targets.previous = current;
    this.fresh = false;
  }

  dispose() {
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onRestored);
    for (const pass of Object.values(this.passes)) pass.dispose();
    this.glass?.dispose();
    this.glass = null;
    this.cosmos.dispose();
    if (this.targets) for (const target of Object.values(this.targets)) target.dispose();
    this.targets = null;
  }

  /** O ladrilho só precisa do detalhe que os pixels da cena mostram. Custa o mesmo em qualquer resolução de tela. */
  private fitGlass() {
    const { targets, quality } = this;
    const shown = targets ? sceneBase(targets.scene) * GLASS_DENSITY : Infinity;
    const size = Math.min(quality.textureSize, Math.ceil(shown / GLASS_STEP) * GLASS_STEP);
    if (this.glass && size === this.glassSize) return;
    this.glass?.dispose();
    this.glass = glassTarget(size);
    this.stale = true;
    this.glassSize = size;
  }

  /** Reparte entre os quadros o custo fixo, que não diminui com a resolução da tela. */
  private renderSlow(glass: WebGLRenderTarget) {
    const { passes, renderer, cosmos } = this;
    if (this.stale) {
      passes.glass.render(renderer, glass);
      passes.cosmos.render(renderer, cosmos);
    } else {
      passes.glass.renderStrip(renderer, glass, this.strip, STRIPS);
      passes.cosmos.renderStrip(renderer, cosmos, this.strip, STRIPS);
    }
    this.strip = (this.strip + 1) % STRIPS;
    this.stale = false;
    this.drawnSeed = [...this.motion.seed];
  }

  /** Desenha na tela o que se vê pela abertura, ou a imagem inteira depois de entrar. */
  private showThrough({ texture, width, height }: WebGLRenderTarget) {
    const { uniforms } = this.passes.portal;
    uniforms.src.value = texture;
    uniforms.res.value.set(width, height);
    const { view, motion } = this;
    if (view) {
      const half = Math.min(width, height) / 2;
      uniforms.center.value.set(view.x, view.y);
      uniforms.light.value.set(width / 2 + motion.light[0] * half, height / 2 + motion.light[1] * half);
      uniforms.radius.value = view.radius;
      uniforms.zoom.value = view.zoom;
      uniforms.detail.value = view.detail;
      uniforms.plain.value = view.plain;
    }
    this.passes.portal.render(this.renderer, null);
  }

  private blur(from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number, first = false) {
    const { uniforms } = this.passes.blur;
    uniforms.src.value = from.texture;
    uniforms.dir.value.set(x, y);
    uniforms.first.value = first ? 1 : 0;
    this.passes.blur.render(this.renderer, to);
  }

  /** Os sinos acendem peças de vidro, e o acorde faz o brilho geral respirar. */
  private resonate({ dt, settings }: Frame) {
    const { chord, strikes } = this.listen();
    this.pieceLights.advance(dt, strikes, this.motion.seed, settings.calm);
    this.chord += (chord * (settings.calm ? 0.5 : 1) - this.chord) * (1 - Math.exp(-dt / CHORD_EASE));
  }

  /** Leva as cores aos poucos até a paleta escolhida. */
  private paint({ dt, settings }: Frame) {
    const palette = paletteAt(settings.palette);
    this.repaint = settings.palette === this.palette ? Math.max(0, this.repaint - dt) : REPAINT;
    this.palette = settings.palette;
    const amount = this.painted ? 1 - Math.exp(-dt * 2.2) : 1;
    this.painted = true;
    const target = new Vector3();
    const { pal, wire } = this.passes.glass.uniforms;
    const { deep, glow, mirrors } = this.passes.mirror.uniforms;
    pal.value.forEach((color, i) => color.lerp(target.set(...(palette.glass[i] ?? palette.wire)), amount));
    wire.value.lerp(target.set(...palette.wire), amount);
    deep.value.lerp(target.set(...palette.deep), amount);
    glow.value.lerp(target.set(...palette.glow), amount);
    mirrors.value = settings.mirrors;
  }

  private readonly onRestored = () => {
    this.fresh = true;
    this.stale = true;
  };
}
