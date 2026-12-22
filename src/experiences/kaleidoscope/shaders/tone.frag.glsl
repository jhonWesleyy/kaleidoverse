// Passo 4: tom final e limitador de flashes. Nenhum pixel muda mais que "limit" por quadro.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o; uniform sampler2D src,bloom,prev; uniform float limit;
void main(){
  vec3 c=texture(src,v).rgb;c=c*c*4.; vec3 b=texture(bloom,v).rgb;c+=b*b*4.*.45;
  c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.18),0.);
  c*=1.-.45*dot(v-.5,v-.5)*2.;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  vec3 q=texture(prev,v).rgb; o=vec4(q+clamp(c-q,-limit,limit),1.);
}
