// Passo 2: os espelhos. Atravessa os planos em profundidade, cada um dobrado em simetria.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform sampler2D glass,nrm,cosmos; uniform vec2 res,bend,light; uniform float fly,spin,mirrors,tex,t; uniform int layers;
uniform vec3 deep,glow;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
vec3 h3(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yxz+33.33);return fract((a.xxy+a.yzz)*a.zyx);}
// Salões: a cada 16 planos o corredor vira anéis soltos no espaço e termina em uma grande mandala.
float hall(float k){float p=mod(k-8.,16.);return p<7.?smoothstep(-1.,2.,p)*smoothstep(7.,5.,p):0.;}
bool mandala(float k){return mod(k-8.,16.)==7.;}
// Estrelas em grade: uma por célula, com tamanho e brilho próprios. Não piscam, por segurança.
vec3 stars(vec2 p,float cells,float px){
  vec2 g=floor(p*cells); vec3 s=h3(g); vec2 f=p*cells-g-.2-.6*s.xy;
  float size=max(.022+.05*pow(s.z,8.),px*cells*.8),d=length(f)/size;
  float mag=smoothstep(.45,1.,s.z)*s.z*min(1.,.05/size+.35);     // mais da metade das células fica vazia
  return mix(vec3(1.),glow,s.x)*mag*(exp(-d*d)*2.6+.10*exp(-d*.7));
}
vec3 space(vec2 p,float px){
  vec3 c=texture(cosmos,p/4.8+.5).rgb; c=c*c*4.;
  c+=stars(p+7.,9.,px)*1.3;
  if(layers>6)c+=stars(p*mat2(.8,.6,-.6,.8)+3.,21.,px)*.8;
  return c;
}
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
    float open=hall(k),band=0.; bool grand=mandala(k);
    // abertura central recortada em pétalas
    float s=A/seg,hole=.46+.16*h2+.10*(h1>.4?s*s:1.-s*s),z=d/N;
    hole*=1.+2.6*z*z*z;                                                  // ao longe as pétalas se abrem e mostram o cosmos
    hole=mix(hole,1.02+.12*cos(A*mirrors*2.+h1*6.),open);
    float edge=mix(2.3+.09*cos(A*mirrors*2.),hole+.46+.08*h1,open),bandEdge=9.;
    if(grand){
      // três coroas concêntricas, cada uma com recorte e desenho próprios
      hole=.30+.05*s; edge=2.1+.16*cos(A*mirrors*2.);
      float e1=.74+.13*(1.-s*s),e2=1.36+.17*s*s;
      band=step(e1,r)+step(e2,r); bandEdge=min(abs(r-e1),abs(r-e2));
    }
    float in_=smoothstep(hole,hole+.012+px*d,r);
    in_*=1.-smoothstep(edge-px*d,edge+.004,r);
    if(in_<=0.)continue;
    float sc=.42+.2*h2;
    if(grand)sc*=1.35-.3*band;
    vec2 u=q*sc+vec2(h1,h2)*2.+band*vec2(.37,.61); vec2 mu=mod(u,2.),fl=vec2(mu.x>1.?-1.:1.,mu.y>1.?-1.:1.);
    vec2 st=1.-abs(mu-1.);
    float lod=max(0.,log2(px*d*.82*sc*tex)-.35);
    vec4 g=textureLod(glass,st,lod); vec4 nn=textureLod(nrm,st,lod);
    vec3 c=g.rgb*g.rgb*4.; vec2 n=(nn.xy*2.-1.)*fl;
    // aro luminoso da abertura
    float rim=max(smoothstep(.055,.03,r-hole),max(smoothstep(.032,.018,bandEdge),smoothstep(.05,.03,edge-r))); c=mix(c,glow*1.3*(.6+.4*sin(A*mirrors*8.+t*.3)),rim*.85); float a=mix(g.a,1.,rim);
    n=mix(n,vec2(-.7,0.),rim);
    // devolve o relevo ao espaço da tela, desfazendo a dobra
    n.y*=sg; float ro=atan(w.y,w.x)-sg*A; float cs=cos(ro),sn=sin(ro); n=mat2(cs,sn,-sn,cs)*n;
    a*=in_*smoothstep(.12,1.0,d)*smoothstep(N,N-2.,d);
    float fog=exp(-d*.17);
    vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+dot(n,vec2(.5))+r*.35+h1));
    c=mix(c,c*(.45+1.3*film),.42*nn.z);
    vec2 L=light-uv; vec3 H=normalize(vec3(L,.9)); vec3 NN=normalize(vec3(n,.75));
    float sp=pow(max(dot(NN,H),0.),26.)*nn.z;
    if(grand){c*=1.25;a=min(1.,a*1.12);}
    c*=.34+1.25*lamp+.4*exp(-2.2*dot(L,L));
    c+=(glow*.6+.35)*sp*.55;
    c=mix(deep*(.4+2.*lamp),c,fog);
    col+=T*a*c; T*=1.-a;
    ray+=n*a*.035;                                                    // refração para os planos de trás
  }
  if(T>.004)col+=T*space(ray-far,px);
  o=vec4(sqrt(clamp(col/4.,0.,1.)),1.);
}
