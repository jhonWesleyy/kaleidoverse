// Passo 3: brilho difuso, em baixa resolução e em duas direções.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o; uniform sampler2D src; uniform vec2 dir; uniform float first;
vec3 s(vec2 p){vec3 c=texture(src,p).rgb;if(first>.5){c=c*c*4.;c*=smoothstep(.55,1.7,max(c.r,max(c.g,c.b)));c=sqrt(clamp(c/4.,0.,1.));}return c*c;}
void main(){vec3 c=s(v)*.227;c+=(s(v+dir*1.385)+s(v-dir*1.385))*.316;c+=(s(v+dir*3.231)+s(v-dir*3.231))*.0703;o=vec4(sqrt(c),1.);}
