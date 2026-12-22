// Copia o resultado para a tela com um ruído mínimo, que evita faixas nos degradês.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o; uniform sampler2D src;
void main(){vec3 c=texture(src,v).rgb;float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));o=vec4(c+(g-.5)/255.,1.);}
