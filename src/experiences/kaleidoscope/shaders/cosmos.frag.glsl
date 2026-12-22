// Passo 1b: a nebulosa no fim do corredor. Muda devagar e é suave, então cabe em baixa resolução.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform float t;
uniform vec3 pal[5];
uniform vec3 deep, glow;
float h(vec2 p) { vec3 a = fract(p.xyx * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; }
  return s;
}
void main() {
  vec2 p = (v * 2. - 1.) * 2.4;
  float r = length(p), turn = .35 / (r + .5) + t * .012;
  p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;            // leve espiral ao redor do centro
  vec2 q = vec2(fbm(p * 1.3 + t * .02), fbm(p * 1.3 + 5.2 - t * .016));
  float cloud = fbm(p * 1.5 + q * 2.4);
  float dust = smoothstep(.42, .62, fbm(p * 2.6 - q * 1.7 + 9.));       // faixas escuras de poeira
  float body = smoothstep(.36, .78, cloud);
  vec3 c = mix(pal[1], pal[4], smoothstep(.35, .65, q.x));
  c = mix(c, pal[0], smoothstep(.5, .72, q.y) * .7);
  c = deep * .4 + c * body * 1.15 * (1. - .72 * dust);
  c += glow * pow(body, 3.) * .55 * (1. - dust);
  c += glow * (.5 * exp(-90. * r * r) + .10 * exp(-3. * r));            // núcleo de luz no centro
  o = vec4(sqrt(clamp(c / 4., 0., 1.)), 1.);
}
