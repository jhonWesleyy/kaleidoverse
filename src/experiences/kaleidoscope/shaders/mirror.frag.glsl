// Passo 2: os espelhos. Atravessa os planos em profundidade, cada um dobrado em simetria.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 o;
uniform sampler2D glass,nrm,cosmos; uniform vec2 res,bend,light; uniform float fly,spin,mirrors,tex,t; uniform int layers;
uniform vec3 deep,glow,wire,pal[5];
uniform vec3 cam;       // deslocamento da cabeça e inclinação
uniform bool simple;   // sem refração e com menos cristais
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
vec3 h3(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yxz+33.33);return fract((a.xxy+a.yzz)*a.zyx);}
// Salões: a cada 16 planos o corredor vira anéis soltos no espaço e termina em uma grande mandala.
float hall(float k){float p=mod(k-8.,16.);return p<7.?smoothstep(-1.,2.,p)*smoothstep(7.,5.,p):0.;}
bool mandala(float k){return mod(k-8.,16.)==7.;}
// Estrelas em grade: uma por célula, com tamanho e brilho próprios. Não piscam, por segurança.
vec3 stars(vec2 p,float cells,float px){
  vec2 g=floor(p*cells); vec3 s=h3(g); vec2 f=p*cells-g-.2-.6*s.xy;
  float bright=pow(s.z,14.),size=max(.010+.022*bright,px*cells*.62),d=length(f)/size;
  float mag=smoothstep(.35,1.,s.z)*(.10+bright*1.6)*min(1.,.03/size+.3);
  vec3 heat=mix(vec3(1.,.72,.50),vec3(.66,.80,1.),s.x);              // de estrelas frias, alaranjadas, a quentes, azuis
  return heat*mag*(exp(-d*d)*4.+.05*bright*exp(-d*.35));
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
// Luz do ambiente que chega de uma direção: a nebulosa em volta e a luz que acompanha a pessoa.
vec3 around(vec3 n){vec3 c=texture(cosmos,.5+n.xy*.36).rgb;return c*c*4.*(.55+.75*n.y*n.y+.35*n.y)+deep*.5;}
void main(){
  vec2 uv=(v*2.-1.)*res/mix(min(res.x,res.y),max(res.x,res.y),.3);
  float px=2./mix(min(res.x,res.y),max(res.x,res.y),.3);
  vec3 col=vec3(0),T=vec3(1.); float N=float(layers);
  vec2 far=bend*.5; float lamp=exp(-1.5*length(uv-far));
  uv=mat2(cos(cam.z),sin(cam.z),-sin(cam.z),cos(cam.z))*uv;
  // metal envelhecido: a cor da paleta puxada para latão e prata
  vec3 alloy=mix(vec3(dot(wire,vec3(.3,.6,.1)))*vec3(1.,.90,.76),wire,.35);
  vec2 ray=uv; float seg=3.14159265/mirrors;
  float dim=mix(.075,.02,smoothstep(.0,.35,lamp));                      // longe da luz, o que sobra atrás do vidro não se vê
  for(int i=0;i<14;i++){
    if(i>=layers||max(T.r,max(T.g,T.b))<dim)break;
    float k=floor(fly)+float(i)+1.,d=k-fly,m=mod(k,1024.);
    // cristal flutuando logo antes deste plano, repetido pelos espelhos
    float hc=h(m+37.),dc=d-.5;
    if(hc>(simple?.7:.42)&&dc>.12&&!mandala(k)){
      float place=mix(.33,.78,hall(k)),size=mix(.075,.15,h(m+53.))*(1.+.8*hall(k));
      vec2 wc=ray*dc*.82-bend*dc*dc*.032+cam.xy; float rc=length(wc);
      if(abs(rc-place)<size*1.4){
        float tc=atan(wc.y,wc.x)+t*.05*(hc>.7?1.:-1.)+hc*20.,bc=mod(tc,2.*seg)-seg,sc_=bc<0.?-1.:1.;
        vec2 qc=rc*vec2(cos(bc),sin(bc)*sc_);
        float back=atan(wc.y,wc.x)-sc_*abs(bc),cb=cos(back),sb=sin(back);
        vec2 away=ray*.82; vec2 dir=vec2(cb*away.x+sb*away.y,(-sb*away.x+cb*away.y)*sc_);
        float lean=clamp(seg*.5,0.,.5); vec2 home=place*vec2(cos(lean),sin(lean));
        vec3 ro=vec3(qc-home,0.),rd=normalize(vec3(dir,1.)); float along=dot(ro,rd);
        // só quem passa pela esfera em volta da pedra paga pelo corte das facetas
        bool close=dot(ro,ro)-along*along<1.35*size*size; mat3 M; float tn,tf,ridge; vec3 ni,no;
        if(close){M=turn(vec3(t*.21+hc*9.,t*.17+hc*31.,hc*17.)); ro=ro*M;rd=rd*M;ro-=rd;}
        if(close&&crystal(ro,rd,size,tn,tf,ni,no,ridge)){
          ni=M*ni;no=M*no;
          mat2 F=mat2(cb,sb,-sb,cb); ni.y*=sc_;no.y*=sc_; ni.xy=F*ni.xy;no.xy=F*no.xy;   // volta ao espaço da tela
          float thick=(tf-tn)/size,face=abs(ni.z),fres=pow(1.-face,3.);
          vec3 tint=mix(pal[int(hc*97.)%5],glow,.12);
          // dentro da pedra aparecem as facetas de trás; na superfície, o reflexo da nebulosa
          float inner=.5+.5*dot(no.xy,normalize(vec2(.55,-.72))),front=.5+.5*dot(ni.xy,vec2(.55,.72));
          // a pedra absorve luz conforme a espessura e mostra o fundo desviado; cada faceta de trás espelha outro pedaço do lugar
          vec3 veil=.5+.5*sin((ro+rd*tn)/size*vec3(9.,7.,5.)+hc*40.+2.*sin((ro+rd*tn).zxy/size*6.));
          float cloudy=veil.x*veil.y*veil.z;
          vec3 absorb=exp(-(1.10-tint/max(max(tint.r,tint.g),max(tint.b,.05)))*(.10+1.0*thick));
          vec3 behind=around(vec3(ray-far+(no.xy-ni.xy)*.9,.6)),mirrored=around(reflect(vec3(ray*.5,1.),-no));
          float graze=pow(1.-abs(no.z),2.);
          vec3 c=absorb*(behind*(.25+.9*inner*inner)+mirrored*(.10+1.5*graze)+glow*lamp*(.15+2.4*inner*inner*inner*inner));
          c+=tint*cloudy*(.12+.5*lamp)*min(thick,1.);
          c+=around(ni)*(.06+1.4*fres)+tint*.05*front;
          vec3 H=normalize(vec3(light-uv,.9)); vec3 up=normalize(vec3(ni.xy+(veil.xy-.5)*.16,abs(ni.z)));
          c+=(glow*.5+.5)*(pow(max(dot(up,H),0.),90.)*1.7+pow(max(dot(up,H),0.),18.)*.16);
          c+=(glow*.6+.4)*smoothstep(.035*size,.0,ridge)*(.10+.9*front*front)*.8;   // quina polida: só brilha virada para a luz
          float a=clamp(.50+.20*thick+fres*.4,0.,.95)*smoothstep(0.,.06,thick)*smoothstep(.12,.55,dc)*smoothstep(N-.5,N-2.5,d);
          col+=T*a*mix(deep*(.4+2.*lamp),c,exp(-dc*.12)); T*=mix(vec3(1.),absorb*.42,a);
          if(!simple)ray+=(ni.xy-no.xy)*a*.075*smoothstep(0.,.08,rc*sin(min(abs(bc),seg-abs(bc))));                            // refração: o fundo se desloca em cada faceta
        }
      }
    }
    vec2 w=ray*d*.82-bend*d*d*.032+cam.xy;
    float r=length(w),h1=h(m),h2=h(m+91.);
    float open=hall(k),band=0.,z=d/N; bool grand=mandala(k);
    // foco: a lente mira o meio do corredor e o que passa rente ao rosto desfoca
    float defocus=.05*smoothstep(1.5,.25,d),soft=px*d+defocus;
    // a placa tem espessura: por dentro da abertura se vê a parede do recorte
    float deepWall=grand?.12:.085,rb=r*(1.+deepWall/d);
    // dentro da menor abertura possível não há nada a desenhar: pula antes das contas caras
    float least=grand?.30:mix((.46+.16*h2)*(1.+2.6*z*z*z),.90,open);
    if(rb<least-defocus)continue;
    // dobra angular: o par de espelhos
    float th=atan(w.y,w.x)+spin*(h1>.5?1.:-1.)*(.6+h2)+h1*6.2832;
    float b=mod(th,2.*seg)-seg,sg=b<0.?-1.:1.,A=abs(b);
    vec2 q=r*vec2(cos(A),sin(A));
    // abertura central recortada em pétalas
    float s=A/seg,hole=.46+.16*h2+.10*(h1>.4?s*s:1.-s*s);
    hole*=1.+2.6*z*z*z;                                                  // ao longe as pétalas se abrem e mostram o cosmos
    hole=mix(hole,1.02+.12*cos(A*mirrors*2.+h1*6.),open);
    float edge=mix(2.3+.09*cos(A*mirrors*2.),hole+.46+.08*h1,open),bandEdge=9.;
    if(grand){
      // três coroas concêntricas, cada uma com recorte e desenho próprios
      hole=.30+.05*s; edge=2.1+.16*cos(A*mirrors*2.);
      float e1=.74+.13*(1.-s*s),e2=1.36+.17*s*s;
      band=step(e1,r)+step(e2,r); bandEdge=min(abs(r-e1),abs(r-e2));
    }
    float in_=smoothstep(hole-defocus,hole+.006+soft,rb);
    in_*=1.-smoothstep(edge-soft,edge+.004+defocus,r);
    if(in_<=0.)continue;
    float wall=1.-smoothstep(hole-px*d,hole+px*d,r);
    float sc=.42+.2*h2;
    if(grand)sc*=1.35-.3*band;
    vec2 u=q*sc+vec2(h1,h2)*2.+band*vec2(.37,.61); vec2 mu=mod(u,2.),fl=vec2(mu.x>1.?-1.:1.,mu.y>1.?-1.:1.);
    vec2 st=1.-abs(mu-1.);
    float lod=max(0.,log2((px*d*.82+defocus*.5)*sc*tex)-.35);
    vec4 g=textureLod(glass,st,lod); vec4 nn=textureLod(nrm,st,lod);
    vec3 c=g.rgb*g.rgb*4.; vec2 n=(nn.xy*2.-1.)*fl;
    // aro de metal: um cordão torcido, com volume, em cada borda
    float rimW=.026,r1=(r-hole-rimW)/rimW,r2=(edge-r-.022)/.022,r3=bandEdge/.02;
    float rim=max(smoothstep(1.1,.9,abs(r1)),max(smoothstep(1.1,.9,abs(r2)),smoothstep(1.1,.9,r3)));
    rim=max(rim,wall);
    float across=abs(r1)<1.1?r1:(abs(r2)<1.1?-r2:0.);
    float twist=sin(A*mirrors*14.+across*1.6)*.32*smoothstep(9.,3.,d);
    vec2 rn=wall>.5?vec2(-.95,0.):vec2(clamp(across,-1.,1.)*.9,twist);
    float metal=max(nn.w,rim),a=mix(g.a,1.,rim);
    c=mix(c,alloy*.62,rim);
    float inward=clamp((hole/max(r,.01)-1.)*d/deepWall,0.,1.);          // 0 na frente da placa, 1 no fundo
    if(wall>.01)rn=vec2(-.80+.45*smoothstep(.10,.0,abs(inward-.3))-.45*smoothstep(.10,.0,abs(inward-.42)),0.); n=mix(n,rn,rim);
    // sombra que o aro e o chumbo deixam no vidro
    float shade=(1.-.55*smoothstep(3.6,1.,r1)*(1.-rim))*(1.-.65*wall*smoothstep(hole*.98,hole/(1.+deepWall/d),r));
    // devolve o relevo ao espaço da tela, desfazendo a dobra
    n.y*=sg*smoothstep(0.,.06,r*sin(min(A,seg-A)));                      // na linha do espelho o relevo se encontra sem degrau
    float ro=atan(w.y,w.x)-sg*A; float cs=cos(ro),sn=sin(ro); n=mat2(cs,sn,-sn,cs)*n;
    in_*=smoothstep(.12,1.0,d)*smoothstep(N,N-2.,d);
    float fog=exp(-d*.15);
    vec2 L=light-uv; vec3 H=normalize(vec3(L,.9)),NN=normalize(vec3(n,.8));
    float nh=max(dot(NN,H),0.),facing=clamp(NN.z-dot(NN.xy,ray)*.25,0.,1.),fres=.04+.96*pow(1.-facing,5.);
    float reach=.35+.65*exp(-1.6*dot(L,L));                              // a luz da pessoa cai com a distância
    vec3 env=around(NN*vec3(1.6,1.6,1.));
    // vidro: a cor nasce da luz que o atravessa por trás
    vec3 back=texture(cosmos,.5+(ray-far+n*.35)/4.8).rgb; back=back*back*4.;
    float through=dot(back,vec3(.3,.5,.2));
    vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+dot(n,vec2(.5))+r*.35+h1));
    vec3 pane=c*(.07+2.1*lamp*lamp+.5*lamp+1.25*through+.42*reach*max(dot(NN,normalize(vec3(L,.7))),0.));
    pane+=env*fres*(1.6+nn.z)*mix(vec3(1.),film*1.6,.35*nn.z);
    pane+=(glow*.4+.6)*reach*(pow(nh,220.)*3.5+pow(nh,30.)*.14)*nn.z;
    // metal: quase sem cor própria, vive do que reflete
    float toCore=dot(NN.xy,normalize(far-uv+1e-4));                      // a luz forte vem do fim do corredor
    float catchLight=smoothstep(-.25,.75,toCore);
    vec3 ore=c*(.05+.30*reach*max(dot(NN,normalize(vec3(L,.7))),0.)+.35*lamp)*catchLight+c*env*(.5+3.2*catchLight*catchLight);
    ore+=c*glow*pow(catchLight,6.)*(.35+2.4*lamp);
    ore*=1.-wall*(.45+.45*(1.-inward))*(1.-.45*lamp);
    ore+=(c*.8+.12)*reach*(pow(nh,48.)*2.2+pow(nh,9.)*.22)+(c+.05)*glow*lamp*1.3*pow(1.-facing,2.);
    vec3 lit=mix(pane,ore,metal)*shade;
    lit=mix(deep*(.4+2.*lamp)+glow*lamp*lamp*.35,lit,fog);
    // o vidro tinge o que está atrás dele; o metal tapa
    float body=mix(.30+.45*a,1.,metal)*in_;
    vec3 tintBehind=c/max(max(c.r,c.g),max(c.b,.04));
    col+=T*lit*body; T*=mix(vec3(1.),mix(mix(vec3(1.),tintBehind,.75*a)*(1.-(.30+.45*a)*.8),vec3(0.),metal),in_);
    if(!simple||i<3)ray+=n*(1.-metal)*in_*.045;                          // refração para os planos de trás
  }
  if(max(T.r,max(T.g,T.b))>.004)col+=T*(space(ray-far,px)+glow*(3.2*exp(-150.*dot(ray-far,ray-far))+.55*exp(-9.*length(ray-far))));   // a fonte de luz no fim do corredor
  o=vec4(sqrt(clamp(col/4.,0.,1.)),1.);
}
