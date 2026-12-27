// Passo 1: as peças de vidro. Desenha um ladrilho com cor, cobertura e relevo.
// Três famílias dividem a mesma grade de células e se transformam umas nas outras:
// cacos (células irregulares), pétalas (folhas dentro das células) e treliças (células alinhadas).
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 oCol;
layout(location=1) out vec4 oNrm;
uniform float t;
uniform vec2 seed;
uniform vec3 pal[5];
uniform vec3 wire;
uniform vec3 lit[8];     // peças acesas pelos sinos: célula e brilho
uniform float spread;   // 0: uma família por vez; 1: as três convivem no ladrilho

vec2 h22(vec2 p) { vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }

// Ruído suave com inclinação: devolve o valor e as duas derivadas.
vec3 swell(vec2 p) {
  vec2 i = floor(p), f = p - i, u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float a = h22(i).x, b = h22(i + vec2(1, 0)).x, c = h22(i + vec2(0, 1)).x, d = h22(i + vec2(1, 1)).x, k = a - b - c + d;
  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * vec2(b - a + k * u.y, c - a + k * u.x));
}

// Peso de cacos, pétalas e treliças em uma célula. A soma é sempre 1.
vec3 family(vec2 cell) {
  float x = mod(t * .028 + spread * (sin(cell.x * .61 + 1.) + sin(cell.y * .53 + 2.3)), 3.);
  vec3 d = abs(x - vec3(0., 1., 2.));
  return smoothstep(.75, .25, min(d, 3. - d));
}

// Centro da célula. Na treliça as células param no lugar e as linhas se intercalam.
vec2 center(vec2 cell) {
  float x = mod(t * .028 + spread * (sin(cell.x * .61 + 1.) + sin(cell.y * .53 + 2.3)), 3.);
  float lattice = smoothstep(.75, .25, abs(x - 2.));                  // o mesmo peso de family().z
  vec2 loose = .4 * sin(t * .33 + 6.283 * h22(cell));
  return .5 + loose * (1. - lattice) + vec2(.5 * mod(cell.y, 2.) - .25, 0.) * lattice;
}

void main() {
  vec2 p = v * 3.4 + seed;
  p += .16 * vec2(sin(p.y * 1.7 + t * .31), cos(p.x * 1.9 - t * .23));

  // Voronoi com distância exata até a borda. Recalcular cada centro sai mais barato do que guardá-los em um vetor.
  vec2 g = floor(p), f = p - g, mg = vec2(0), mr = vec2(0);
  float md = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(i, j), r = o + center(g + o) - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = o; }
  }
  float e = 9.;
  vec2 en = vec2(0);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    if (abs(i) + abs(j) > 3) continue;                                // os cantos nunca tocam a célula
    vec2 o = mg + vec2(i, j), r = o + center(g + o) - f, k = r - mr;
    if (dot(k, k) > 1e-4) {
      k = normalize(k);
      float d = dot(.5 * (mr + r), k);
      if (d < e) { e = d; en = k; }
    }
  }

  vec2 cell = g + mg, id = h22(cell + 17.), id2 = h22(cell + 71.);
  vec3 fam = family(cell);
  float rad = length(mr);
  int ci = int(id.x * 4.999);
  vec3 c = pal[ci], c2 = pal[(ci + 1) % 5];

  // Cacos
  vec2 n = vec2(0);
  float a = .74, gl = .5, line = 0., lineSide = 0.;
  if (id.y < .2) { a = .10; c *= .6; gl = .9; }                       // vidro quase vazio
  else if (id.y < .5) {                                               // anéis gravados
    float s = sin(rad * 52. - t * .5);
    c = mix(c, c2, smoothstep(-.2, .6, s) * .35);
    n = normalize(mr + 1e-4) * cos(rad * 52. - t * .5) * .28;
    a = .8;
  } else if (id.y < .78) {                                            // gema lapidada
    float k = 6. + floor(id2.x * 4.), x = (atan(mr.y, mr.x) / 6.2832 + .5) * k, fx = fract(x) - .5;
    float q = (floor(x) + .5) / k * 6.2832 - 3.14159, q2 = q + sign(fx) * 6.2832 / k;
    float aa = clamp(.004 * k / max(rad, .01), .001, .5);
    vec2 fd = vec2(cos(q), sin(q));
    float tb = smoothstep(.13, .15, dot(mr, fd));
    fd = mix(fd, vec2(cos(q2), sin(q2)), .5 * smoothstep(.5 - aa, .5, abs(fx)));   // suaviza a aresta entre facetas
    n = fd * .6 * tb;
    c = mix(c * 1.25, c2, tb * .35);
    gl = 1.; a = .84;
  } else {                                                            // opala
    float w = sin(p.x * 5. + 2. * sin(p.y * 4. + t * .4)) * sin(p.y * 6. - t * .3);
    c = mix(c, c2, .5 + .5 * w);
    n = .3 * vec2(cos(p.x * 5.), cos(p.y * 6.)) * w;
    gl = .8; a = .66;
  }

  // Pétalas: uma folha por célula, que cresce até ocupar a célula inteira ao virar caco
  float border = e;
  if (fam.y > .001) {
    float turn = id2.y * 2.4 + .9 * sin(cell.x * 1.3 + cell.y * .7) + .12 * sin(t * .4 + id.x * 6.);
    vec2 ax = vec2(cos(turn), sin(turn)), q = vec2(dot(mr, vec2(-ax.y, ax.x)), dot(mr, ax));
    float y = q.y / .70, side = q.x + .05 * sin(q.y * 5. + id.x * 6.);
    float leaf = (.33 * (1. - y * y) * (1. + .35 * y) - abs(side)) * .85;
    leaf += (1. - fam.y) * 1.1;
    float inside = smoothstep(-.012, .012, leaf);
    float vein = sin((abs(side) * 1.5 - q.y) * 44.);
    vec2 across = vec2(-ax.y, ax.x) * sign(side);
    vec3 pc = mix(c2, pal[ci] * 1.25, smoothstep(-.8, .7, y)) * (.86 + .14 * vein);
    pc = mix(pc, pc + wire * .35, smoothstep(.05, .0, abs(side)));     // nervura central
    vec2 pn = across * (.18 + 1.5 * abs(side)) + across * vein * .10;
    // entre as folhas fica um vidro quase vazio
    pc = mix(pal[(ci + 3) % 5] * .35, pc, inside);
    pn *= inside;
    float pa = mix(.12, .86, inside);
    c = mix(c, pc, fam.y); n = mix(n, pn, fam.y); a = mix(a, pa, fam.y); gl = mix(gl, .75, fam.y);
    border = min(border, abs(leaf));
  }

  // Treliças: estrela de seis pontas entrelaçada, com uma gema no centro
  if (fam.z > .001) {
    float an = atan(mr.y, mr.x) + 1.5708, sector = 1.0472;
    float w1 = abs(mod(an, sector) - .5 * sector), far = rad * cos(1.0472 - w1), near = rad * cos(w1);
    float star = abs(far - .235);                                     // dois triângulos cruzados
    float hexa = near - .125;
    vec2 out_ = mr / max(rad, .001);
    vec3 lc = mix(c2 * 1.1, pal[(ci + 2) % 5] * .85, smoothstep(.232, .238, far));
    lc = mix(pal[ci] * 1.5, lc, smoothstep(-.004, .004, hexa));
    vec2 ln = out_ * mix(.45, .22 * sign(far - .235), smoothstep(-.004, .004, hexa));
    line = max(smoothstep(.016, .009, star), smoothstep(.012, .006, abs(hexa))) * fam.z;
    lineSide = abs(hexa) < star ? clamp(hexa / .010, -1., 1.) : clamp((far - .235) / .014, -1., 1.);
    float la = mix(.78, .34, smoothstep(.232, .238, far));
    c = mix(c, lc, fam.z); n = mix(n, ln, fam.z); a = mix(a, la, fam.z); gl = mix(gl, .95, fam.z);
  }

  n += en * (1. - smoothstep(0., .13, e)) * .8 * (1. - fam.y);

  // Matéria do vidro soprado: ondulação, veios de cor, bolhas presas e fuligem junto ao chumbo
  float grainTurn = id2.x * 6.283;
  vec2 along = mat2(cos(grainTurn), sin(grainTurn), -sin(grainTurn), cos(grainTurn)) * mr;
  vec3 wave = swell(p * 4.3 + id * 9.), streak = swell(vec2(along.x * 3.2, along.y * 17.) + id * 31. + wave.x * 1.4);
  n += wave.yz * .13 + (streak.x - .5) * vec2(-sin(grainTurn), cos(grainTurn)) * .16;
  c *= .62 + .62 * streak.x + .30 * (wave.x - .5);
  vec2 bg = along * vec2(9., 6.) + id * 7., bi = floor(bg), bh = h22(bi + id * 53.);
  vec2 bubble = (bg - bi - .25 - .5 * bh) * vec2(1., .62);
  float size = .05 + .10 * bh.x * bh.y, bd = length(bubble) / size, there = step(.62, h22(bi + 5.).y);
  n += there * bubble / size * smoothstep(1.15, .85, bd) * smoothstep(.2, .9, bd) * .9;
  c *= 1. + there * (.35 * smoothstep(.6, .0, bd) - .35 * smoothstep(.25, .0, abs(bd - 1.)));
  c *= .38 + .62 * smoothstep(.015, .15, border);

  // O sino acende a peça por dentro, mais forte no meio do que junto ao chumbo
  float shine = 0.;
  for (int i = 0; i < 8; i++) if (lit[i].xy == cell) shine += lit[i].z;
  if (shine > 0.) {
    shine *= smoothstep(.0, .22, e);
    c += (c * 2.4 + pal[ci] * .7) * shine / (1. + 1.6 * dot(c, vec3(.3, .6, .1)));   // o vidro que já é claro ganha menos
  }

  // Filigrana: flor da vida
  float mask = smoothstep(.1, .5, sin(p.x * .9 + seed.y) + sin(p.y * 1.1 - t * .12)) * (1. - .8 * fam.z);
  vec2 q = p * .92;
  q.y /= .8660;
  float row = floor(q.y + .5), l = 9.;
  vec2 arc = vec2(0);
  if (mask > 0.) for (int j = -1; j <= 1; j++) {
    float ry = row + float(j), ox = .5 * mod(ry, 2.), cx = floor(q.x - ox + .5);
    for (int i = -1; i <= 1; i++) {
      vec2 k = vec2(q.x - ox - cx - float(i), (q.y - ry) * .8660);
      float d = length(k) - .5773;
      if (abs(d) < abs(l)) { l = d; arc = k; }
    }
  }
  // Chumbo e latão: cada fio é um cordão arredondado, com relevo próprio, e não uma linha pintada
  float cellWire = smoothstep(.046, .036, e) * (1. - .85 * fam.y);
  float leafWire = smoothstep(.034, .025, border) * fam.y;
  float fine = smoothstep(.019, .011, abs(l)) * mask;
  float w = max(max(cellWire, leafWire), max(line, fine));
  vec2 cord = -en * clamp(e / .042, 0., 1.) * cellWire;
  if (leafWire > cellWire) cord = normalize(mr + 1e-4) * clamp(border / .03, 0., 1.);
  if (line > max(cellWire, leafWire)) cord = normalize(mr + 1e-4) * lineSide;
  if (fine > max(line, max(cellWire, leafWire))) cord = normalize(arc + 1e-4) * clamp(l / .015, -1., 1.);
  vec3 wear = swell(p * 21.);
  cord = cord * .92 + wear.yz * .10;
  vec3 alloy = mix(vec3(dot(wire, vec3(.3, .6, .1))) * vec3(1., .90, .76), wire, .35);
  vec3 metal = alloy * (.40 + .60 * wear.x) * mix(.55, 1., max(fine, line));
  c = mix(c, metal, w);
  n = mix(n, cord, w);
  a = mix(a, 1., w);
  oCol = vec4(sqrt(clamp(c / 4., 0., 1.)), a);
  oNrm = vec4(clamp(n, -1., 1.) * .5 + .5, gl, w);
}
