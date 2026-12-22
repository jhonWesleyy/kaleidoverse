import type { Frame } from '../../stage/experience';

type Pair = [number, number];

const clamp = (x: number, limit: number) => Math.min(limit, Math.max(-limit, x));
/** Fração do caminho até o alvo em dt segundos, igual em qualquer fps. */
const ease = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);

/** Os planos se repetem a cada 1024: o corredor não tem fim e os números não crescem. */
export const CORRIDOR_LENGTH = 1024;
const SEED_START: Pair = [3.1, 8.4];

export class Motion {
  time = 20;
  position = 3.35;
  spin = 0.2;
  seed: Pair = [...SEED_START];
  bend: Pair = [0.1, 0.06];
  light: Pair = [0.3, 0.35];
  private speed = 0;
  private spinSpeed = 0;
  private seedTarget: Pair = [...SEED_START];

  advance({ dt, input, settings }: Frame, random: () => number = Math.random) {
    const { calm } = settings;
    const run = settings.paused ? 0 : 1;
    this.time += dt * run * (calm ? 0.35 : 1);

    this.speed = clamp(this.speed + input.travel, calm ? 0.5 : 2.4);
    const drift = (calm ? 0.07 : 0.34) * run;
    this.position = (this.position + dt * (drift + this.speed) + CORRIDOR_LENGTH) % CORRIDOR_LENGTH;
    this.speed *= Math.exp(-dt * 1.7);

    this.spinSpeed = clamp(this.spinSpeed + input.spin, calm ? 0.25 : 2);
    this.spin += dt * ((calm ? 0 : 0.035) * run + this.spinSpeed);
    this.spinSpeed *= Math.exp(-dt * 2.2);

    if (input.shake) this.shake(calm ? 1.6 : 4, random);

    for (const i of [0, 1] as const) {
      this.seed[i] += (this.seedTarget[i] - this.seed[i]) * ease(calm ? 0.8 : 2, dt);
      const sway = calm ? 0 : 0.16 * Math.sin(this.time * (i ? 0.17 : 0.23) + i * 2);
      const bend = calm ? 0 : input.pointer[i] * 0.42 + sway;
      this.bend[i] += (bend - this.bend[i]) * ease(1.6, dt);
      this.light[i] += (input.pointer[i] - this.light[i]) * ease(calm ? 1 : 4, dt);
    }
  }

  private shake(distance: number, random: () => number) {
    const angle = random() * Math.PI * 2;
    const [x, y] = this.seedTarget;
    this.seedTarget = [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
    // Longe da origem os números perdem precisão no shader.
    if (Math.hypot(...this.seedTarget) > 200) this.seedTarget = [...SEED_START];
  }
}
