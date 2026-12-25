// Passo 3b: fachos. A luz do fundo se espalha no ar do corredor e risca a poeira entre os planos.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform sampler2D src;
uniform vec2 core;   // ponto de onde vem a luz
void main() {
  vec2 stride = (core - v) * .055;
  // o início varia por pixel para trocar degraus por um grão fino
  float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 own = texture(src, v).rgb, shafts = vec3(0);
  own *= own;
  float weight = 1.;
  for (int i = 0; i < 12; i++) {
    vec3 s = texture(src, v + stride * (float(i) + start)).rgb;
    shafts += s * s * weight;
    weight *= .9;
  }
  o = vec4(sqrt(min(own + shafts * .085, 1.)), 1.);
}
