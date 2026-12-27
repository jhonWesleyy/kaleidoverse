/** O que a pessoa está fazendo na cena, para o som acompanhar. */
export interface Movement {
  /** Velocidade da viagem, sempre positiva. */
  readonly pace: number;
  /** Quantas vezes as peças foram embaralhadas. */
  readonly shakes: number;
}

export interface SoundSettings {
  readonly palette: number;
  readonly calm: boolean;
}

/** Um sino tocado. */
export interface Strike {
  /** Quando soa, em segundos do contexto. */
  readonly at: number;
  /** Em semitons. */
  readonly note: number;
  /** De 0 a 1. */
  readonly strength: number;
}

/** O que se ouve agora, para a imagem acompanhar. */
export interface Resonance {
  /** Força do acorde de fundo, de 0 a 1. Muda ao longo de vários segundos. */
  readonly chord: number;
  /** Os sinos que soaram desde a última pergunta. */
  readonly strikes: readonly Strike[];
}

export const SILENCE: Resonance = { chord: 0, strikes: [] };

/** Música gerada ao vivo. Escreve sempre um pouco à frente do relógio do áudio. */
export interface Score {
  /** Agenda o que acontece entre `from` e `to`, em segundos do contexto. */
  write(from: number, to: number, settings: SoundSettings, movement: Movement): void;
  /** O que soa no instante `now`. Cada sino é contado uma vez só. */
  hear(now: number): Resonance;
}

export interface SoundState extends SoundSettings {
  /** Ligado pela pessoa, com a experiência em cena e em andamento. */
  readonly wanted: boolean;
  /** De 0 a 100. */
  readonly volume: number;
}

type CreateScore = (ctx: BaseAudioContext, out: AudioNode) => Score;

const TICK_MS = 60;
/** Folga para o som não falhar quando um quadro demora. */
const AHEAD = 0.18;
const FADE_IN = 1.6;
const FADE_OUT = 0.5;
/** Ao trocar de aba o navegador pode congelar a página a qualquer momento. */
const FADE_HIDDEN = 0.12;
const STILL: Movement = { pace: 0, shakes: 0 };

export const soundSupported = () => 'AudioContext' in globalThis;

/**
 * Segundos entre o relógio do áudio e o que sai nas caixas. No Firefox, ler outputLatency a cada quadro
 * trava a página, às vezes por minutos: ali vale só a parte do atraso que é barata de ler.
 */
const speakerDelay = (ctx: AudioContext) =>
  (navigator.userAgent.includes('Firefox') ? 0 : ctx.outputLatency) || ctx.baseLatency || 0;

/** O ouvido percebe o volume em curva, não em linha reta. */
export const loudness = (volume: number) => (Math.min(100, Math.max(0, volume)) / 100) ** 2;

/** Dona do contexto de áudio: cria, liga, silencia aos poucos e põe para dormir. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private score: Score | null = null;
  private state: SoundState = { wanted: false, volume: 0, palette: 0, calm: false };
  private movement: Movement = STILL;
  private playing = false;
  private writtenTo = 0;
  private ticker = 0;
  private sleeper = 0;

  constructor(private readonly createScore: CreateScore) {}

  /** Só para medir. Não existe antes de a pessoa ligar o som. */
  get output(): GainNode | null {
    return this.master;
  }

  readonly follow = (movement: Movement | null) => {
    this.movement = movement ?? STILL;
  };

  /** Chamado a cada quadro pela cena. Desconta o atraso até as caixas, que em fones sem fio é grande. */
  listen(): Resonance {
    const { ctx, score, state } = this;
    if (!ctx || !score || !this.playing || ctx.state !== 'running' || state.volume <= 0) return SILENCE;
    return score.hear(ctx.currentTime - speakerDelay(ctx));
  }

  /** Precisa rodar dentro do clique ou toque: os navegadores só liberam som nesse momento. */
  update(state: SoundState) {
    const volumeChanged = state.volume !== this.state.volume;
    this.state = state;
    const play = state.wanted && !document.hidden;
    if (play && !this.playing) this.play();
    else if (!play && this.playing) this.stop(document.hidden ? FADE_HIDDEN : FADE_OUT);
    else if (play && volumeChanged) this.fade(loudness(state.volume), 0.08);
  }

  /** Tenta de novo quando o navegador segurou o som, como depois de uma ligação no celular. */
  wake() {
    if (this.playing && this.ctx && this.ctx.state !== 'running') this.resume();
  }

  dispose() {
    window.clearInterval(this.ticker);
    window.clearTimeout(this.sleeper);
    this.playing = false;
    this.ctx?.close().catch(() => undefined);
    this.ctx = this.master = this.score = null;
  }

  private play() {
    const ctx = this.open();
    this.playing = true;
    window.clearTimeout(this.sleeper);
    this.resume();
    this.writtenTo = Math.max(this.writtenTo, ctx.currentTime);
    this.write();
    this.ticker = window.setInterval(this.write, TICK_MS);
    this.fade(loudness(this.state.volume), FADE_IN / 4);
  }

  private stop(seconds: number) {
    this.playing = false;
    window.clearInterval(this.ticker);
    this.fade(0, seconds / 5);
    window.clearTimeout(this.sleeper);
    // Dormindo, o áudio não gasta processador nem bateria.
    this.sleeper = window.setTimeout(() => void this.ctx?.suspend().catch(() => undefined), seconds * 1000);
  }

  private open() {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext({ latencyHint: 'playback' });
    this.ctx = ctx;
    this.master = new GainNode(ctx, { gain: 0 });
    this.master.connect(ctx.destination);
    this.score = this.createScore(ctx, this.master);
    return ctx;
  }

  private resume() {
    // Sem permissão o navegador recusa ou deixa esperando, e wake tenta no próximo toque.
    this.ctx?.resume().catch(() => undefined);
  }

  private fade(to: number, timeConstant: number) {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(to, now, timeConstant);
  }

  private readonly write = () => {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const from = Math.max(this.writtenTo, this.ctx.currentTime);
    const to = this.ctx.currentTime + AHEAD;
    if (to <= from) return;
    this.writtenTo = to;
    this.score?.write(from, to, this.state, this.movement);
  };
}
