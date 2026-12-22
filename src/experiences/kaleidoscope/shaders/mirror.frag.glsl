// Passo 2: os espelhos. Atravessa os planos em profundidade, cada um dobrado em simetria.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform sampler2D glass,nrm; uniform vec2 res,bend,light; uniform float fly,spin,mirrors,tex,t; uniform int layers;
uniform vec3 deep,glow;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){
  vec2 uv=(v*2.-1.)*res/mix(min(res.x,res.y),max(res.x,res.y),.3);
  float px=2./mix(min(res.x,res.y),max(res.x,res.y),.3);
  vec3 col=vec3(0); float T=1.; float N=float(layers);
  vec2 far=bend*.5; float lamp=exp(-1.5*length(uv-far));
  vec2 ray=uv; float seg=3.14159265/mirrors;
  for(int i=0;i<14;i++){
    if(i>=layers||T<.02)break;
    float k=floor(fly)+float(i)+1.,d=k-fly,m=mod(k,1024.);
    vec2 w=ray*d*.82-bend*d*d*.032;
    float r=length(w),h1=h(m),h2=h(m+91.);
    // dobra angular: o par de espelhos
    float th=atan(w.y,w.x)+spin*(h1>.5?1.:-1.)*(.6+h2)+h1*6.2832;
    float b=mod(th,2.*seg)-seg,sg=b<0.?-1.:1.,A=abs(b);
    vec2 q=r*vec2(cos(A),sin(A));
    // abertura central recortada em pétalas
    float s=A/seg,hole=.46+.16*h2+.10*(h1>.4?s*s:1.-s*s);
    float in_=smoothstep(hole,hole+.012+px*d,r);
    if(in_<=0.)continue;
    float sc=.42+.2*h2;
    vec2 u=q*sc+vec2(h1,h2)*2.; vec2 mu=mod(u,2.),fl=vec2(mu.x>1.?-1.:1.,mu.y>1.?-1.:1.);
    vec2 st=1.-abs(mu-1.);
    float lod=max(0.,log2(px*d*.82*sc*tex)-.35);
    vec4 g=textureLod(glass,st,lod); vec4 nn=textureLod(nrm,st,lod);
    vec3 c=g.rgb*g.rgb*4.; vec2 n=(nn.xy*2.-1.)*fl;
    // aro luminoso da abertura
    float rim=smoothstep(.055,.03,r-hole); c=mix(c,glow*1.3*(.6+.4*sin(A*mirrors*8.+t*.3)),rim*.85); float a=mix(g.a,1.,rim);
    n=mix(n,vec2(-.7,0.),rim);
    // devolve o relevo ao espaço da tela, desfazendo a dobra
    n.y*=sg; float ro=atan(w.y,w.x)-sg*A; float cs=cos(ro),sn=sin(ro); n=mat2(cs,sn,-sn,cs)*n;
    a*=in_*smoothstep(.12,1.0,d)*smoothstep(N,N-2.,d);
    float fog=exp(-d*.17);
    vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+dot(n,vec2(.5))+r*.35+h1));
    c=mix(c,c*(.45+1.3*film),.42*nn.z);
    vec2 L=light-uv; vec3 H=normalize(vec3(L,.9)); vec3 NN=normalize(vec3(n,.75));
    float sp=pow(max(dot(NN,H),0.),26.)*nn.z;
    c*=.34+1.25*lamp+.4*exp(-2.2*dot(L,L));
    c+=(glow*.6+.35)*sp*.55;
    c=mix(deep*(.4+2.*lamp),c,fog);
    col+=T*a*c; T*=1.-a;
    ray+=n*a*.035;                                                    // refração para os planos de trás
  }
  float R=length(ray-far);
  col+=T*(deep+glow*(1.1*exp(-7.*R)+.35*exp(-2.*R)));
  o=vec4(sqrt(clamp(col/4.,0.,1.)),1.);
}
