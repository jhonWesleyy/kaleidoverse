// Passo final: leva o quadro à tela. Antes de entrar, ele é visto pela abertura de um caleidoscópio:
// um aro de metal torneado na penumbra. Ao entrar, a abertura cresce até passar das bordas da tela.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform sampler2D src;
uniform vec2 res, center, light;   // em pixels
uniform float radius, zoom;        // raio da abertura em pixels e redução da imagem dentro dela
uniform float plain;               // 1: só a imagem, em tela cheia
uniform float detail;              // 1: aro parado, com todo o relevo; 0: aro em movimento, liso
uniform vec3 deep, glow, wire;

const float BEZEL = .13;           // largura do aro, em raios

vec3 encode(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec3 seen(vec2 d) { vec3 c = texture(src, .5 + d * zoom / res).rgb; return c * c; }

vec3 gateway(vec2 p) {
  vec2 d = p - center;
  float r = length(d), q = r / radius, px = 1.5 / radius;
  vec2 dir = d / max(r, 1.);
  vec3 image = texture(src, .5 + d * zoom / res).rgb;
  if (q > 1. - px) image = texture(src, .5 + dir * radius * zoom / res * .995).rgb;
  image *= mix(1., .30, smoothstep(.86, 1., q));                      // sombra do tubo

  // Luz que escapa pela abertura e colore o aro e a parede em volta
  vec3 leak = (seen(dir * radius * .90) + seen(dir * radius * .72) + seen(dir * radius * .5) + seen(dir * radius * .25)) * .25;

  // Perfil do aro: chanfro interno, faixa polida, cordão torcido e chanfro externo
  float x = (q - 1.) / BEZEL;
  float slope = x < .20 ? -.95 : x < .56 ? .0 : x < .88 ? (x - .72) / .16 : 1.1;
  slope = mix((x - .45) * 2.2, slope, detail);                        // em movimento sobra só o volume, arredondado
  float turn = atan(d.y, d.x), cord = step(.56, x) * step(x, .88);
  float groove = smoothstep(.035, .0, abs(x - .20)) + smoothstep(.035, .0, abs(x - .56)) + smoothstep(.035, .0, abs(x - .88));
  vec2 tangent = vec2(-dir.y, dir.x);
  vec3 n = normalize(vec3(dir * slope + tangent * cord * detail * .55 * sin(turn * 96. + slope * 1.7), .75));
  vec2 to = (light - p) / radius;
  vec3 l = normalize(vec3(to, .9)), half_ = normalize(l + vec3(0, 0, 1));
  float falloff = .30 + .70 * exp(-.35 * dot(to, to)), nh = max(dot(n, half_), 0.);
  float spun = pow(abs(dot(dir, normalize(light - center + 1e-3))), 10.) * (1. - cord);   // risco de luz do metal torneado
  float scratch = .85 + .15 * sin(r * 2.7) * sin(r * 1.13 + 2.);
  vec3 alloy = mix(vec3(dot(wire, vec3(.3, .6, .1))) * vec3(1., .88, .72), wire, .3);
  vec3 metal = alloy * (.05 + .22 * falloff * max(dot(n, l), 0.) + .08 * max(n.y, 0.)) * (.55 + .45 * scratch);
  metal += alloy * falloff * (pow(nh, 60.) * 1.3 * detail + pow(nh, 10.) * mix(.45, .10, detail) + detail * spun * .34 * scratch * step(.2, x) * step(x, .56));
  metal += alloy * leak * mix(.6, x < .20 ? 2.2 : .35, detail);
  metal *= 1. - .8 * detail * clamp(groove, 0., 1.);

  // Parede escura: recebe só a luz que vaza, borrada pela distância, e a sombra do aro
  float out_ = max(q - 1. - BEZEL, 0.);
  vec3 haze = vec3(0);
  if (out_ > 0.) for (int i = 0; i < 9; i++) {
    float turned = turn + (float(i) - 4.) * .17;
    haze += seen(vec2(cos(turned), sin(turned)) * radius * (i % 2 == 0 ? .8 : .5)) / 9.;
  }
  vec3 wall = deep * .55 + (haze * .8 + glow * .03) * .20 * exp(-out_ * 3.);
  wall *= 1. - .75 * exp(-out_ * 26.);

  vec3 c = mix(image, encode(metal), smoothstep(1. - px, 1. + px, q));
  return mix(c, encode(wall), smoothstep(1. + BEZEL - px, 1. + BEZEL + px, q));
}

void main() {
  vec3 c = plain < 1. ? gateway(gl_FragCoord.xy) : vec3(0);
  if (plain > 0.) c = mix(c, texture(src, v).rgb, plain);
  // ruído mínimo, que evita faixas nos degradês
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  o = vec4(c + (g - .5) / 255., 1.);
}
