import type { Movement, Resonance, Score, SoundSettings, Strike } from '../../audio/Ambience';

interface Mood {
  /** Notas longas do fundo, em semitons a partir da base. */
  readonly pad: readonly number[];
  /** Notas dos sinos de vidro, em semitons a partir da base. */
  readonly bells: readonly number[];
  /** Nota base, em semitons a partir do Lá de referência. */
  readonly root: number;
  /** Até onde o fundo tem brilho, em hertz. */
  readonly bright: number;
  /** Segundos entre um sino e outro, em média, com a viagem calma. */
  readonly every: number;
  /** Quanto os sinos demoram a sumir. */
  readonly ring: number;
}

/** Lá de referência, em hertz. O padrão dos instrumentos é 440. */
export const TUNING = 432;

/** Uma para cada paleta, na mesma ordem. */
export const MOODS: readonly [Mood, ...Mood[]] = [
  // Vitral: quente e aberto, como uma nave de catedral.
  { root: -31, pad: [0, 7, 12, 16, 21, 26], bells: [36, 38, 40, 43, 45, 48, 50, 52], bright: 1100, every: 2.6, ring: 1 },
  // Abissal: grave e distante, sinos raros e longos.
  { root: -34, pad: [0, 7, 15, 19, 22, 26], bells: [31, 34, 36, 38, 43, 46, 48], bright: 620, every: 4.2, ring: 1.6 },
  // Opala: claro e leve, quase uma caixa de música.
  { root: -28, pad: [0, 7, 16, 19, 23, 30], bells: [40, 42, 43, 47, 50, 52, 54, 55], bright: 1500, every: 2, ring: 0.8 },
  // Eclipse: tenso, com o meio-tom sobre a base.
  { root: -33, pad: [0, 7, 12, 13, 19, 24], bells: [31, 32, 36, 39, 43, 44, 48], bright: 760, every: 3.4, ring: 1.3 },
];

/** Proporções dos modos de vibração de uma taça: é isso que faz soar como vidro. */
const GLASS = [
  { ratio: 1, level: 1, decay: 1.5 },
  { ratio: 2.32, level: 0.34, decay: 0.7 },
  { ratio: 4.25, level: 0.13, decay: 0.32 },
  { ratio: 6.63, level: 0.05, decay: 0.16 },
] as const;

/** Volume geral, medido para ficar perto de -20 LUFS no máximo da escala. */
const LEVEL = 1.5;
const PAD_LEVEL = 0.05;
const BELL_LEVEL = 0.075;
const CROSSFADE = 1.4;
/** Peças que se tocam ao embaralhar, e em quanto tempo caem. */
const PIECES = 11;
const TUMBLE = 1.1;
const TUMBLE_GAP = 0.4;
/** Um sino que soou há mais tempo do que isto já não acende nada na imagem. */
const LATE = 0.4;

/** O balanço de cada nota do fundo: média, alcance e período em segundos. */
const SWELL = 0.55;
const swellDepth = (i: number) => (i === 0 ? 0.15 : 0.42);
const swellPeriod = (i: number) => 13 + ((i * 7) % 17);

/** Frequência de uma nota, em semitons a partir do Lá de referência. */
export const pitch = (note: number) => TUNING * 2 ** (note / 12);

/** Som do corredor: um fundo que respira, sinos de vidro que ecoam de um lado ao outro e o ar da viagem. */
export class KaleidoscopeScore implements Score {
  private readonly bus: GainNode;
  /** Entrada do eco entre os espelhos. */
  private readonly echo: GainNode;
  private readonly air: GainNode;
  private readonly noise: AudioBuffer;
  private pad: { palette: number; out: GainNode; sources: OscillatorNode[]; at: number; notes: number } | null = null;
  private nextBell: number;
  private lastNote = -1;
  private shakes: number | null = null;
  private strikes: Strike[] = [];
  private tumbledAt = -Infinity;

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    private readonly random: () => number = Math.random,
  ) {
    this.noise = this.createNoise(4, () => 1);
    this.bus = new GainNode(ctx, { gain: LEVEL });
    this.nextBell = ctx.currentTime + 1.2;

    // Rede de segurança: por mais sons que se somem, a saída não estala.
    const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(i / 512 - 1));
    const soft = new WaveShaperNode(ctx, { curve });
    soft.connect(out);
    this.bus.connect(soft);

    // A sala: o rabo longo de um lugar grande e vazio.
    const hall = new ConvolverNode(ctx, { buffer: this.createNoise(3.2, (t) => Math.min(1, t * 60) * Math.exp(-t * 2.1)) });
    const damp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3400, Q: 0 });
    this.bus.connect(damp).connect(hall).connect(new GainNode(ctx, { gain: 0.9 })).connect(soft);

    this.echo = this.createEcho();
    this.air = this.createAir();
  }

  write(from: number, to: number, settings: SoundSettings, movement: Movement) {
    const { calm } = settings;
    this.strikes = this.strikes.filter(({ at }) => at > from - LATE * 2);
    const mood = MOODS[settings.palette] ?? MOODS[0];
    if (this.pad?.palette !== settings.palette) this.changePad(settings.palette, mood, from);

    const pace = Math.min(1, movement.pace / 2);
    this.air.gain.setTargetAtTime(0.006 + 0.05 * pace, from, 0.35);

    this.shakes ??= movement.shakes;
    if (movement.shakes !== this.shakes) {
      const shaken = movement.shakes > this.shakes;
      this.shakes = movement.shakes;
      if (shaken && from - this.tumbledAt > TUMBLE_GAP) this.tumble(from, mood, calm);
    }

    if (this.nextBell < from) this.nextBell = from;
    while (this.nextBell < to) {
      const note = this.pickNote(mood);
      const strength = 0.35 + 0.65 * this.random();
      this.strikes.push({ at: this.nextBell, note, strength });
      this.bell(this.nextBell, pitch(note), strength, mood.ring, calm);
      const every = (mood.every * (calm ? 1.8 : 1)) / (1 + 1.8 * pace);
      this.nextBell += 0.25 + every * -Math.log(1 - 0.95 * this.random());
    }
  }

  hear(now: number): Resonance {
    const strikes = this.strikes.filter(({ at }) => at <= now && at > now - LATE);
    this.strikes = this.strikes.filter(({ at }) => at > now);
    return { chord: this.chord(now), strikes };
  }

  /** A soma dos balanços das notas do fundo, que são os mesmos do som. */
  private chord(now: number) {
    if (!this.pad || now <= this.pad.at) return 0;
    const { at, notes } = this.pad;
    let sum = 0;
    for (let i = 0; i < notes; i++) sum += swellDepth(i) * Math.sin((2 * Math.PI * (now - at)) / swellPeriod(i));
    const swell = Math.min(1, Math.max(0, 0.5 + sum / notes / 0.4));
    return swell * (1 - Math.exp(-(now - at) / CROSSFADE));
  }

  private pickNote(mood: Mood) {
    let index = Math.floor(this.random() * mood.bells.length);
    if (index === this.lastNote) index = (index + 1) % mood.bells.length;
    this.lastNote = index;
    return mood.root + (mood.bells[index] ?? 36);
  }

  private bell(at: number, frequency: number, strength: number, ring: number, soft: boolean) {
    const pan = new StereoPannerNode(this.ctx, { pan: this.random() * 1.4 - 0.7 });
    pan.connect(this.bus);
    pan.connect(this.echo);
    const attack = soft ? 0.07 : 0.006;
    for (const { ratio, level, decay } of GLASS) {
      const partial = frequency * ratio;
      if (partial > 11000) continue;
      const fall = decay * ring;
      const end = at + attack + fall * 5.5;
      const tone = new OscillatorNode(this.ctx, { frequency: partial, detune: this.random() * 6 - 3 });
      const gain = new GainNode(this.ctx, { gain: 0 });
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(BELL_LEVEL * strength * level, at + attack);
      gain.gain.setTargetAtTime(0, at + attack, fall);
      tone.connect(gain).connect(pan);
      tone.start(at);
      tone.stop(end);
    }
  }

  /** As peças do caleidoscópio caindo umas sobre as outras. */
  private tumble(at: number, mood: Mood, calm: boolean) {
    this.tumbledAt = at;
    const pieces = calm ? 4 : PIECES;
    for (let i = 0; i < pieces; i++) {
      const progress = i / pieces;
      const when = at + TUMBLE * progress ** 1.4 + this.random() * 0.05;
      const note = this.pickNote(mood);
      const frequency = pitch(note) * 2 * (1 + (this.random() - 0.5) * 0.03);
      const strength = (0.65 - 0.45 * progress) * (0.6 + 0.4 * this.random());
      this.strikes.push({ at: when, note, strength });
      this.bell(when, frequency, strength, 0.14 + 0.1 * progress, calm);
    }
  }

  /** Cada nota sobe e desce no próprio ritmo, então o acorde nunca se repete igual. */
  private changePad(palette: number, mood: Mood, at: number) {
    this.retirePad(at);
    const { ctx } = this;
    const out = new GainNode(ctx, { gain: 0 });
    out.gain.setTargetAtTime(PAD_LEVEL, at, CROSSFADE);
    out.connect(this.bus);
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: mood.bright, Q: 0.3 });
    filter.connect(out);

    const sources: OscillatorNode[] = [];
    const start = (options: OscillatorOptions, to: AudioNode | AudioParam) => {
      const node = new OscillatorNode(ctx, options);
      if (to instanceof AudioParam) node.connect(to);
      else node.connect(to);
      node.start(at);
      sources.push(node);
    };
    mood.pad.forEach((note, i) => {
      const pan = new StereoPannerNode(ctx, { pan: i === 0 ? 0 : (i % 2 ? -1 : 1) * 0.55 });
      const swell = new GainNode(ctx, { gain: SWELL });
      swell.connect(pan).connect(filter);
      const depth = new GainNode(ctx, { gain: swellDepth(i) });
      depth.connect(swell.gain);
      start({ frequency: 1 / swellPeriod(i) }, depth);
      const frequency = pitch(mood.root + note);
      start({ type: 'triangle', frequency, detune: -4 }, swell);
      start({ type: 'triangle', frequency, detune: 5 }, swell);
    });
    this.pad = { palette, out, sources, at, notes: mood.pad.length };
  }

  private retirePad(at: number) {
    if (!this.pad) return;
    const { out, sources } = this.pad;
    out.gain.cancelScheduledValues(at);
    out.gain.setTargetAtTime(0, at, CROSSFADE);
    for (const source of sources) source.stop(at + CROSSFADE * 7);
    sources[0]?.addEventListener('ended', () => out.disconnect());
  }

  /** O som bate de um espelho no outro, da esquerda para a direita, cada vez mais fraco e abafado. */
  private createEcho() {
    const { ctx, bus } = this;
    const input = new GainNode(ctx, { gain: 0.42 });
    const left = new DelayNode(ctx, { delayTime: 0.43, maxDelayTime: 1 });
    const right = new DelayNode(ctx, { delayTime: 0.43, maxDelayTime: 1 });
    const damp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600, Q: 0 });
    input.connect(left).connect(right).connect(damp).connect(new GainNode(ctx, { gain: 0.45 })).connect(left);
    left.connect(new StereoPannerNode(ctx, { pan: -0.8 })).connect(bus);
    right.connect(new GainNode(ctx, { gain: 0.7 })).connect(new StereoPannerNode(ctx, { pan: 0.8 })).connect(bus);
    return input;
  }

  /** O ar passando, que cresce com a velocidade da viagem. */
  private createAir() {
    const { ctx } = this;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 520, Q: 0.7 });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(band).connect(gain).connect(this.bus);
    source.start();
    return gain;
  }

  private createNoise(seconds: number, shape: (t: number) => number) {
    const { sampleRate } = this.ctx;
    const buffer = new AudioBuffer({ length: Math.ceil(seconds * sampleRate), numberOfChannels: 2, sampleRate });
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (this.random() * 2 - 1) * shape(i / sampleRate);
    }
    return buffer;
  }
}
