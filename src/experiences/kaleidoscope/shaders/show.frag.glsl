// Copia uma imagem de um alvo para outro.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o; uniform sampler2D src;
void main(){o=vec4(texture(src,v).rgb,1.);}
