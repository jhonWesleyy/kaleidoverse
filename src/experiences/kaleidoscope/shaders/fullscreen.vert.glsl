// Triângulo único que cobre a tela inteira.
in vec3 position;
out vec2 v;
void main() {
  v = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}
