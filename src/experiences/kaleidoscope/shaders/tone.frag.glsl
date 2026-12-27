// Passo 4: tom final e limitador de flashes. Nenhum pixel muda mais que "limit" por quadro.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o; uniform sampler2D src,bloom,prev; uniform float limit,chord;   // chord: força do acorde, de 0 a 1
void main(){
  vec2 e=(v-.5)*dot(v-.5,v-.5)*.007;                                 // a lente separa um pouco as cores nas bordas
  vec3 c=vec3(texture(src,v+e).r,texture(src,v).g,texture(src,v-e).b);c=c*c*4.;
  vec3 b=texture(bloom,v).rgb;c+=b*b*4.*(.34+.5*chord);
  c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.08),0.);
  c*=1.-.62*dot(v-.5,v-.5)*2.;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  vec3 q=texture(prev,v).rgb; o=vec4(q+clamp(c-q,-limit,limit),1.);
}
