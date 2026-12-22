// Passo 1: as peças de vidro. Desenha um ladrilho com cor, cobertura e relevo.
precision highp float;
precision highp int;
in vec2 v;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oNrm;
uniform float t; uniform vec2 seed; uniform vec3 pal[5]; uniform vec3 wire;
vec2 h22(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
void main(){
  vec2 p=v*3.4+seed;
  p+=.16*vec2(sin(p.y*1.7+t*.31),cos(p.x*1.9-t*.23));
  // Voronoi com distância exata até a borda: cada célula é um caco de vidro
  vec2 g=floor(p),f=p-g,mg=vec2(0),mr=vec2(0); float md=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 o=vec2(i,j),r=o+.5+.4*sin(t*.33+6.283*h22(g+o))-f; float d=dot(r,r);
    if(d<md){md=d;mr=r;mg=o;}
  }
  float e=9.; vec2 en=vec2(0);
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 o=mg+vec2(i,j);vec2 r=o+.5+.4*sin(t*.33+6.283*h22(g+o))-f,k=r-mr;
    if(dot(k,k)>1e-4){k=normalize(k);float d=dot(.5*(mr+r),k);if(d<e){e=d;en=k;}}
  }
  vec2 id=h22(g+mg+17.),id2=h22(g+mg+71.); float rad=length(mr);
  int ci=int(id.x*4.999);
  vec3 c=pal[ci], c2=pal[(ci+1)%5];
  vec2 n=en*(1.-smoothstep(0.,.17,e))*.9; float a=.74,gl=.5;
  if(id.y<.2){a=.10;c*=.6;gl=.9;}                                   // vidro quase vazio
  else if(id.y<.5){                                                   // anéis gravados
    float s=sin(rad*52.-t*.5); c=mix(c,c2,smoothstep(-.2,.6,s)*.6); n+=normalize(mr+1e-4)*cos(rad*52.-t*.5)*.28; a=.8;
  }else if(id.y<.78){                                                 // gema lapidada
    float k=6.+floor(id2.x*4.),x=(atan(mr.y,mr.x)/6.2832+.5)*k,fx=fract(x)-.5,q=(floor(x)+.5)/k*6.2832-3.14159;
    vec2 fd=vec2(cos(q),sin(q)); float q2=q+sign(fx)*6.2832/k,aa=clamp(.004*k/max(rad,.01),.001,.5);
    float tb=smoothstep(.13,.15,dot(mr,fd));
    fd=mix(fd,vec2(cos(q2),sin(q2)),.5*smoothstep(.5-aa,.5,abs(fx)));                     // suaviza a aresta entre facetas
    n+=fd*.6*tb; c=mix(c*1.25,c2,tb*.35); gl=1.; a=.84;
  }else{                                                              // opala
    float w=sin(p.x*5.+2.*sin(p.y*4.+t*.4))*sin(p.y*6.-t*.3);
    c=mix(c,c2,.5+.5*w); n+=.3*vec2(cos(p.x*5.),cos(p.y*6.))*w; gl=.8; a=.66;
  }
  float li=.62+.75*dot(n,vec2(.55,.72)); c*=max(li,.12);
  c+=c*smoothstep(.12,.045,e)*.9;                                     // luz presa na borda do vidro
  // Filigrana: flor da vida
  vec2 q=p*.92; q.y/=.8660; float row=floor(q.y+.5),l=9.;
  for(int j=-1;j<=1;j++){float ry=row+float(j),ox=.5*mod(ry,2.);float cx=floor(q.x-ox+.5);
    for(int i=-1;i<=1;i++){vec2 k=vec2(q.x-ox-cx-float(i),(q.y-ry)*.8660);l=min(l,abs(length(k)-.5773));}}
  float mask=smoothstep(.1,.5,sin(p.x*.9+seed.y)+sin(p.y*1.1-t*.12));
  float fil=smoothstep(.017,.007,l)*mask;
  float w=max(smoothstep(.034,.022,e),fil);
  vec3 metal=wire*(.55+.7*smoothstep(-.6,.9,dot(en,vec2(.55,.72)))+.25*sin(p.x*3.+p.y*4.));
  c=mix(c,metal,w); a=mix(a,1.,w);
  oCol=vec4(sqrt(clamp(c/4.,0.,1.)),a); oNrm=vec4(clamp(n,-1.,1.)*.5+.5,gl,1.);
}
