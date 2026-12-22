// Passo 2: os espelhos. Atravessa os planos em profundidade, cada um dobrado em simetria.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform sampler2D glass,nrm,cosmos; uniform vec2 res,bend,light; uniform float fly,spin,mirrors,tex,t; uniform int layers;
uniform vec3 deep,glow,pal[5];
uniform bool simple;   // sem refração e com menos cristais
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
// Cristal lapidado: prisma de seis lados com pontas facetadas, cortado por pares de planos paralelos.
// Devolve a entrada e a saída do raio, as normais das duas faces e a distância até a aresta mais próxima.
bool crystal(vec3 ro,vec3 rd,float size,out float near,out float far,out vec3 nIn,out vec3 nOut,out float ridge){
  near=-1e3;far=1e3;nIn=nOut=vec3(0.);float second=-1e3;
  for(int j=0;j<6;j++){
    float a=float(j)*1.0472; bool side=j<3;
    vec3 n=side?vec3(cos(a),sin(a),0.):vec3(cos(a*2.)*.72,sin(a*2.)*.72,.694);
    float half_=side?.52*size:.80*size,den=dot(rd,n),num=dot(ro,n);
    if(abs(den)<1e-4)den=1e-4;
    float t1=(-half_*sign(den)-num)/den,t2=(half_*sign(den)-num)/den;
    if(t1>near){second=near;near=t1;nIn=-n*sign(den);}else second=max(second,t1);
    if(t2<far){far=t2;nOut=n*sign(den);}
  }
  ridge=near-second;
  return near<far;
}
mat3 turn(vec3 a){vec3 s=sin(a),c=cos(a);
  return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y);}
void main(){
  vec2 uv=(v*2.-1.)*res/mix(min(res.x,res.y),max(res.x,res.y),.3);
  float px=2./mix(min(res.x,res.y),max(res.x,res.y),.3);
  vec3 col=vec3(0); float T=1.; float N=float(layers);
  vec2 far=bend*.5; float lamp=exp(-1.5*length(uv-far));
  vec2 ray=uv; float seg=3.14159265/mirrors;
  for(int i=0;i<14;i++){
    if(i>=layers||T<.02)break;
    float k=floor(fly)+float(i)+1.,d=k-fly,m=mod(k,1024.);
    // cristal flutuando logo antes deste plano, repetido pelos espelhos
    float hc=h(m+37.),dc=d-.5;
    if(hc>(simple?.7:.42)&&dc>.12&&!mandala(k)){
      float place=mix(.33,.78,hall(k)),size=mix(.075,.15,h(m+53.))*(1.+.8*hall(k));
      vec2 wc=ray*dc*.82-bend*dc*dc*.032; float rc=length(wc);
      if(abs(rc-place)<size*1.4){
        float tc=atan(wc.y,wc.x)+t*.05*(hc>.7?1.:-1.)+hc*20.,bc=mod(tc,2.*seg)-seg,sc_=bc<0.?-1.:1.;
        vec2 qc=rc*vec2(cos(bc),sin(bc)*sc_);
        float back=atan(wc.y,wc.x)-sc_*abs(bc),cb=cos(back),sb=sin(back);
        vec2 away=ray*.82; vec2 dir=vec2(cb*away.x+sb*away.y,(-sb*away.x+cb*away.y)*sc_);
        float lean=clamp(seg*.5,0.,.5); vec2 home=place*vec2(cos(lean),sin(lean));
        mat3 M=turn(vec3(t*.21+hc*9.,t*.17+hc*31.,hc*17.));
        vec3 ro=vec3(qc-home,0.)*M,rd=normalize(vec3(dir,1.)); rd=rd*M; ro-=rd;
        float tn,tf,ridge; vec3 ni,no;
        if(crystal(ro,rd,size,tn,tf,ni,no,ridge)){
          ni=M*ni;no=M*no;
          mat2 F=mat2(cb,sb,-sb,cb); ni.y*=sc_;no.y*=sc_; ni.xy=F*ni.xy;no.xy=F*no.xy;   // volta ao espaço da tela
          float thick=(tf-tn)/size,face=abs(ni.z),fres=pow(1.-face,3.);
          vec3 tint=mix(pal[int(hc*97.)%5],glow,.12);
          // dentro da pedra aparecem as facetas de trás; na superfície, o reflexo da nebulosa
          float inner=.5+.5*dot(no.xy,normalize(vec2(.55,-.72))),front=.5+.5*dot(ni.xy,vec2(.55,.72));
          vec3 env=texture(cosmos,.5+ni.xy*.34).rgb;env=env*env*4.;
          vec3 c=tint*(.05+2.1*inner*inner*inner*min(thick,1.4)+.75*front*front)+env*(.12+1.3*fres);
          vec3 H=normalize(vec3(light-uv,.9)); vec3 up=vec3(ni.xy,abs(ni.z));
          c+=(glow*.6+.4)*(pow(max(dot(up,H),0.),40.)*1.4);
          c+=(glow*.5+.3)*smoothstep(.09*size,.02*size,ridge)*.7;
          c*=.75+.8*lamp;
          float a=clamp(.42+.22*thick+fres*.4,0.,.94)*smoothstep(0.,.22,thick)*smoothstep(.12,.55,dc)*smoothstep(N-.5,N-2.5,d);
          col+=T*a*mix(deep*(.4+2.*lamp),c,exp(-dc*.12)); T*=1.-a;
          if(!simple)ray+=(ni.xy-no.xy)*a*.045;                            // refração: o fundo se desloca em cada faceta
        }
      }
    }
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
