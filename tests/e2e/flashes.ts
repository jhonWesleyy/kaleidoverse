/**
 * Conta flashes segundo o critério 2.3.1 da WCAG 2.2.
 * Definições: https://github.com/w3c/wcag/blob/main/guidelines/terms/20/general-flash-and-red-flash-thresholds.html
 *
 * - Flash geral: par de mudanças opostas de 10% ou mais na luminância relativa,
 *   com o lado escuro abaixo de 0,80.
 * - Flash vermelho: par de transições opostas em que um dos lados tem
 *   R/(R+G+B) >= 0,8 e a distância entre eles passa de 0,2 no diagrama CIE 1976.
 *
 * Roda dentro da página, por isso não usa nada de fora da função. Devolve a pior
 * fração de um campo de visão (um terço da tela em cada lado) em que os pixels
 * passaram de três flashes em um segundo. O limite da norma é 0,25.
 */
export interface FlashRun {
  seconds: number;
  /** Mexe na cena com mais força do que uma pessoa mexeria. */
  stress: boolean;
  /** Toca sinos fortes sem parar e um acorde que muda mais rápido do que o de verdade. */
  sound?: boolean;
}

export function measureFlashes({ seconds, stress, sound = false }: FlashRun): { general: number; red: number } {
  const stage = window.__palco;
  if (!stage) throw new Error('palco');
  stage.halt();
  const gl = stage.renderer.getContext();
  const { width, height } = stage.renderer.domElement;
  const count = width * height;
  const fps = 30;
  const pixels = new Uint8Array(count * 4);
  const linear = Float32Array.from({ length: 256 }, (_, i) => {
    const c = i / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

  // Quatro direções no plano de cor: a pior delas vê ao menos 92% de qualquer distância.
  const directions = [0, 1, 2, 3].map((i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);
  const RED_DISTANCE = 0.2 * Math.cos(Math.PI / 8);

  /** Acompanha picos e vales de um sinal por pixel e conta as transições do último segundo. */
  class Track {
    readonly extreme = new Float32Array(count);
    readonly extremeRed = new Uint8Array(count);
    readonly heading = new Int8Array(count);
    readonly events: number[][] = Array.from({ length: count }, () => []);

    /** Verdadeiro quando o pixel passou de três flashes, ou seja, seis transições. */
    push(i: number, value: number, red: number, frame: number, threshold: number, valid: (a: number, b: number, red: boolean) => boolean) {
      const events = this.events[i] ?? [];
      if (frame === 0) {
        this.extreme[i] = value;
        this.extremeRed[i] = red;
        return false;
      }
      const from = this.extreme[i] ?? 0;
      const change = value - from;
      const heading = Math.sign(change);
      if (heading !== 0 && heading === this.heading[i]) {
        this.extreme[i] = value;
        this.extremeRed[i] = red;
      } else if (Math.abs(change) >= threshold && valid(value, from, red + (this.extremeRed[i] ?? 0) > 0)) {
        this.heading[i] = heading;
        this.extreme[i] = value;
        this.extremeRed[i] = red;
        events.push(frame);
      }
      while (events.length > 0 && (events[0] ?? 0) <= frame - fps) events.shift();
      return events.length > 6;
    }
  }

  const fieldWidth = Math.round(width / 3);
  const fieldHeight = Math.round(height / 3);
  const flagged = new Uint8Array(count);
  const worstField = () => {
    let worst = 0;
    for (let y = 0; y + fieldHeight <= height; y += 6) {
      for (let x = 0; x + fieldWidth <= width; x += 6) {
        let sum = 0;
        for (let row = y; row < y + fieldHeight; row++) {
          for (let i = row * width + x; i < row * width + x + fieldWidth; i++) sum += flagged[i] ?? 0;
        }
        worst = Math.max(worst, sum / (fieldWidth * fieldHeight));
      }
    }
    return worst;
  };

  const luminance = new Track();
  const colors = directions.map(() => new Track());
  let general = 0;
  let red = 0;

  for (let frame = 0; frame < seconds * fps; frame++) {
    if (stress) {
      // Scroll forte que inverte de sentido, giro, ponteiro varrendo a tela e peças embaralhadas.
      const second = frame / fps;
      stage.input.push(Math.floor(second / 2.5) % 2 ? -3 : 3, Math.sin(second * 3));
      if (frame % 45 === 20) stage.input.requestShake();
    }
    if (sound && window.__som) {
      const strikes = frame % 4 === 0 ? [{ at: 0, note: (frame * 7) % 23, strength: 1 }] : [];
      const chord = Math.floor(frame / 5) % 2;
      window.__som.ambience.listen = () => ({ chord, strikes });
    }
    stage.step(1 / fps);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    let any = 0;
    for (let i = 0; i < count; i++) {
      const r = linear[pixels[i * 4] ?? 0] ?? 0;
      const g = linear[pixels[i * 4 + 1] ?? 0] ?? 0;
      const b = linear[pixels[i * 4 + 2] ?? 0] ?? 0;
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      flagged[i] = Number(luminance.push(i, y, 0, frame, 0.1, (to, from) => Math.min(to, from) < 0.8));
      any += flagged[i] ?? 0;
    }
    if (any > 0) general = Math.max(general, worstField());

    any = 0;
    for (let i = 0; i < count; i++) {
      const r = linear[pixels[i * 4] ?? 0] ?? 0;
      const g = linear[pixels[i * 4 + 1] ?? 0] ?? 0;
      const b = linear[pixels[i * 4 + 2] ?? 0] ?? 0;
      const sum = r + g + b;
      // Quase preto não tem cor visível: a cromaticidade ali é só arredondamento.
      const dark = sum < 0.01;
      const x = 0.4124 * r + 0.3576 * g + 0.1805 * b;
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const z = 0.0193 * r + 0.1192 * g + 0.9505 * b;
      const d = x + 15 * y + 3 * z;
      const u = dark ? 0.1978 : (4 * x) / d;
      const v = dark ? 0.4683 : (9 * y) / d;
      const saturated = !dark && r / sum >= 0.8 ? 1 : 0;
      let hit = false;
      directions.forEach(([dx, dy], n) => {
        if (colors[n]?.push(i, u * dx + v * dy, saturated, frame, RED_DISTANCE, (_to, _from, isRed) => isRed)) hit = true;
      });
      flagged[i] = Number(hit);
      any += flagged[i] ?? 0;
    }
    if (any > 0) red = Math.max(red, worstField());
  }
  return { general, red };
}
