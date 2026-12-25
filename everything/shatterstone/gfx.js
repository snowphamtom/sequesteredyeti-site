/* Our own small 3D engine: rounded blocks and shards, lit by one window, shaded by what they are made of. */
"use strict";
const GFX=(()=>{
const cv=document.getElementById("c"), gl=cv.getContext("webgl2",{antialias:false,alpha:false,powerPreference:"high-performance"});
if(!gl) return null;
const hdr=gl.getExtension("EXT_color_buffer_float")||gl.getExtension("EXT_color_buffer_half_float"); gl.getExtension("OES_texture_float_linear");
const V=`#version 300 es
precision highp float;
layout(location=0) in vec3 aC; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC; layout(location=5) in vec4 iD;
uniform mat4 uVP; out vec3 vP,vN,vO; flat out vec4 vA,vC,vD; flat out vec4 vB;
vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
void main(){ vec3 h=iC.xyz*.5; vec3 o=aC*(h-iD.w)+aN*iD.w; vO=o; vP=iA.xyz+rot(iB,o); vN=rot(iB,aN); vA=iA; vB=iB; vC=iC; vD=iD; gl_Position=uVP*vec4(vP,1.); }`;
const F=`#version 300 es
precision highp float; precision highp sampler3D; precision highp sampler2DShadow;
in vec3 vP,vN,vO; flat in vec4 vA,vC,vD,vB; out vec4 oC;
uniform sampler3D uN3; uniform sampler2DShadow uSh; uniform sampler2D uCell,uGlow; uniform mat4 uLVP;
uniform vec3 uEye,uL,uKey,uSky,uGround,uRim; uniform float uT,uFlash; uniform vec3 uWs;
vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
vec4 N(vec3 p){ return texture(uN3,p); }
float fbm(vec3 p){ return N(p).r*.5+N(p*2.07+.3).r*.27+N(p*4.3+.7).r*.15+N(p*8.9).r*.08; }
vec3 spec(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); return c*c*(3.-2.*c); } // red to violet
// the room the blocks reflect: a tall window with bars, a warm strip behind, a cool card on the right
vec3 env(vec3 d, float r){
  vec3 c=mix(uGround,uSky,smoothstep(-.35-r,.75+r,d.y));
  vec3 z=normalize(vec3(-.30,.80,-.52)), x=normalize(cross(vec3(0,0,1),z)), y=cross(z,x);
  vec2 q=vec2(dot(d,x),dot(d,y))/max(dot(d,z),.02); float e=.012+r*.8;
  vec2 w=smoothstep(vec2(.36,.27)+e,vec2(.36,.27)-e,abs(q));
  vec2 b=smoothstep(.0,.016+r*.3,abs(vec2(abs(q.x)-.12,q.y))-.010); float bars=mix(b.x*b.y,1.,min(1.,r*4.));
  c+=step(0.,dot(d,z))*w.x*w.y*bars*uKey*2.6/(1.+r*5.);
  float s=smoothstep(.12+r*.6,.0,abs(d.y-.33))*smoothstep(-.1-r,.5,-d.z); c+=uRim*s*1.5/(1.+r*2.);
  float k=smoothstep(.22+r*.6,.05,length(vec2(d.y-.45,d.z-.1)))*step(0.,d.x); c+=uSky*k*4./(1.+r*3.);
  return c; }
float shadow(vec3 p, vec3 n){ vec4 h=uLVP*vec4(p+n*.035,1.); vec3 s=h.xyz*.5+.5; if(any(greaterThan(abs(s-.5),vec3(.499)))) return 1.;
  float a=6.283*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))), o=0.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<8;i++){ float f=float(i)+.5, g=f*2.4; o+=texture(uSh,vec3(s.xy+R*vec2(cos(g),sin(g))*sqrt(f/8.)*.0052,s.z-.0012)); } return o/8.; }
vec3 bump(vec3 n, vec3 p, float k, float f){ float e=.012; float a=N(p*f).r; vec3 g=vec3(N((p+vec3(e,0,0))*f).r-a,N((p+vec3(0,e,0))*f).r-a,N((p+vec3(0,0,e))*f).r-a)/e; return normalize(n-k*(g-n*dot(g,n))); }
float ggx(vec3 n, vec3 v, vec3 l, float r){ vec3 h=normalize(v+l); float a=r*r, d=dot(n,h); d=d*d*(a*a-1.)+1.; return a*a/(3.14*d*d)*.25/max(.1,dot(l,h)); }
// fractals, one for each stone
vec2 face(vec3 q, vec3 n){ vec3 a=abs(n); return a.y>a.x&&a.y>a.z?q.xz:a.x>a.z?q.zy:q.xy; }
vec3 carpet(vec2 u){ u=u*.5+.5; vec3 r=vec3(0); float k=1.; for(int i=0;i<4;i++){ vec2 t=fract(u*k)-.5,a=abs(t); float e=.1667-max(a.x,a.y), w=.012*k; if(e>-w){ float in_=smoothstep(-w*.2,w,e); if(in_>r.z) r=vec3((a.x>a.y?vec2(sign(t.x),0.):vec2(0.,sign(t.y)))*smoothstep(w*1.6,0.,abs(e-w*.4))*(1.-float(i)*.18),in_*(1.-float(i)*.2)); if(e>0.) break; } k*=3.; } return r; } // Sierpinski's carpet: slope, slope, depth
float flake(vec2 p, float s){ p*=mat2(cos(s),sin(s),-sin(s),cos(s)); p=abs(p); p-=2.*max(0.,dot(p,vec2(-.5,.866)))*vec2(-.5,.866); p.y=abs(p.y); vec2 a=vec2(.5,.866); float d=length(vec2(p.x-clamp(p.x,0.,.92),p.y))-.006; // a frost star: arms, arms on the arms, and arms on those
  for(int i=0;i<5;i++){ float f=float(i); vec2 q=p-vec2(.16+.155*f,0.); float l=.30-.050*f, t=dot(q,a); d=min(d,length(q-a*clamp(t,0.,l))-.003); vec2 r=vec2(t,abs(q.x*a.y-q.y*a.x)); for(int j=0;j<3;j++){ vec2 e=r-vec2(l*(.28+.24*float(j)),0.); d=min(d,length(e-a*clamp(dot(e,a),0.,l*(.30-.07*float(j))))-.001); } } return d; }
float julia(vec2 z, vec2 c){ float n=0.,t=9.; for(int i=0;i<14;i++){ z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c; float r=dot(z,z); t=min(t,abs(length(z-vec2(.2,.1))-.32)); if(r>30.){ n+=1.-log2(log2(r)*.5); return n+t*.6; } n+=1.; } return n*.55+t*7.; }
float folds(vec3 p){ float t=9.,k=1.; for(int i=0;i<6;i++){ p=abs(p)-vec3(.52,.40,.46); p.xy=mat2(.80,.60,-.60,.80)*p.xy; p.yz=mat2(.92,.39,-.39,.92)*p.yz; p*=1.55; k*=1.55; t=min(t,length(p.xz)/k); } return t; }
void main(){
  int m=int(vA.w+.5); vec3 n=normalize(vN), v=normalize(uEye-vP), o=vO/max(max(vC.x,vC.y),vC.z); float seed=vC.w;
  if(m<10) o=vO; vec3 p=o*.5+vec3(seed*7.13,seed*3.7,seed*5.31); vec3 on=rot(vec4(-vB.xyz,vB.w),n), ov=rot(vec4(-vB.xyz,vB.w),v);
  vec3 q1=vO/(vC.xyz*.5); vec2 uv=face(q1,on); vec3 on0=on;
  vec3 al=vec3(.5), f0=vec3(.04), em=vec3(0), inner=vec3(0); float ro=.4, coat=0., thru=0., ao=1.;
  vec3 half3=vC.xyz*.5; float edge=max(max(min(abs(vO.x)-half3.x,abs(vO.y)-half3.y),min(abs(vO.y)-half3.y,abs(vO.z)-half3.z)),min(abs(vO.x)-half3.x,abs(vO.z)-half3.z));
  float rim=smoothstep(-.11,-.02,edge)*step(.01,vD.w);
  if(m==0){ // ice: frozen bubbles and fracture planes hang inside it
    on=bump(on,p,.035,1.7); n=rot(vB,on); vec3 r=refract(-ov,on,.76); float a=0.,w=1.; vec3 q=vO; vec3 deep=vec3(0);
    for(int i=0;i<7;i++){ q+=r*.115; vec3 u=q*.42+seed*3.1; vec4 t=N(u); float cr=smoothstep(.055,.0,abs(N(u*.55+.2).a-.5))*smoothstep(.45,.65,t.r), bb=smoothstep(.76,.86,N(u*3.3).g); a=cr*.75+bb*.9+.015; deep+=w*a*vec3(.62,.86,1.); w*=1.-min(a,.9)*.55; }
    al=vec3(.10,.50,.85); inner=(deep*vec3(.28,.78,1.)*.46*(uKey*.22+uSky*.8)+env(rot(vB,r)*vec3(1,-1,1),.35)*vec3(.02,.30,.72)*w*.85); thru=.88; ro=.07+.25*smoothstep(.55,.75,N(p*1.3).r); inner+=rim*vec3(.35,.5,.6)*uKey*.25; float fk=flake(uv*.95,seed*6.); inner+=(smoothstep(.016,.002,fk)*1.0+smoothstep(.10,.0,fk)*.10)*vec3(.75,.93,1.)*(uKey*.30+uSky*.8); }
  else if(m==1){ // gold: cast, hammered, worn bright on the edges
    float h=N(p*1.1).r; on=bump(on,p,.030,1.3); on=bump(on,p*vec3(1.,1.,6.),.006,2.6); vec3 cp=carpet(uv); { vec3 a=abs(on0); vec2 g=cp.xy*.85; on=normalize(on+(a.y>a.x&&a.y>a.z?vec3(g.x,0,g.y):a.x>a.z?vec3(0,g.y,g.x):vec3(g,0))); } n=rot(vB,on); f0=mix(vec3(.95,.60,.17),vec3(1.,.76,.34),rim); al=vec3(0); ro=mix(.17+.22*smoothstep(.4,.7,fbm(p*1.3)),.10,rim); ao=mix(.80,1.,smoothstep(.35,.60,h))*(1.-.62*cp.z); }
  else if(m==2){ // lava: basalt crust over something that is still moving
    vec4 t=N(p*.62); float c=min(t.b,min(N(p*1.55+.3).b*1.7+.045,N(p*3.9+.6).b*2.6+.085)), fl=N(p*1.1+vec3(0,uT*.035,uT*.02)).r; float cr=smoothstep(.17,.02,c+.10*(N(p*4.).r-.5)); on=bump(on,p,.11,2.1); n=rot(vB,on); al=mix(vec3(.055,.045,.042),vec3(.12,.09,.08),t.r)*(1.-cr); ro=.62; em=mix(vec3(1.,.10,.01),vec3(1.,.62,.16),smoothstep(.3,1.,cr*fl*1.7))*cr*(1.6+3.6*fl)*(.86+.22*pow(.5+.5*cos(uT*14.96),2.)); em+=vec3(.5,.05,.0)*smoothstep(.34,.05,c)*.35; }
  else if(m==3){ // ruby: light goes in, crosses the stone and comes back red
    vec3 r=refract(-ov,on,.57); vec3 k=(sign(r)*half3-vO)/r; float d=min(k.x,min(k.y,k.z)); vec3 q=vO+r*d; vec3 bn=-sign(r)*step(k.xyz,min(k.yzx,k.zxy)); bn=normalize(bn+.55*sign(fract(q*3.2+seed)-.5)*(1.-abs(bn))*.6);
    vec3 r2=reflect(r,bn), r3=reflect(r2,normalize(bn.yzx+.3)); float sil=smoothstep(.55,.8,N(p*.8+.4).a); vec3 ab=vec3(.35,3.6,2.9);
    inner=(env(rot(vB,r2),.10)*exp(-ab*(d+.35))*1.25+env(rot(vB,r3),.16)*exp(-ab*(d+.9))*1.1+vec3(.22,.004,.012)*(uKey*.35+uSky))+vec3(.35,.03,.05)*sil*.18*uKey; al=vec3(.3,.01,.02); thru=.93; ro=.035; f0=vec3(.035); inner+=rim*vec3(.8,.06,.08)*uKey*.22; inner*=.62; vec3 fq=q1; float fw=1.; for(int i=0;i<7;i++){ fq+=r*.17; float f=folds(fq*.80+vec3(seed*.4,.1,seed*.2)); inner+=fw*mix(vec3(1.,.05,.10),vec3(1.,.42,.30),smoothstep(.02,.0,f))*smoothstep(.022,.002,f)*(uKey*.16+uSky*.25); fw*=.72; } }
  else if(m==4){ // malachite: rings grown over ten thousand years, cut and polished
    float jn=N(p*.5).r-.5; vec2 jc=vec2(-.62,.43)+.14*vec2(cos(seed*17.),sin(seed*23.)); float g=julia((q1.xz+q1.y*vec2(.45,-.38))*.80+jn*.35,jc); float s=sin(g*2.7), s2=sin(g*8.1+2.); al=mix(vec3(.001,.055,.026),vec3(.02,.46,.20),smoothstep(-.7,.9,s+.35*s2)); al*=.75+.5*N(p*5.).r; ro=.30; coat=.45; }
  else if(m==5){ // storm glass: a cloud with weather in it
    vec3 r=refract(-ov,on,.68), q=vO, c=vec3(0); float w=1., tk=floor(uT/.42)+floor(seed*9.), fr=fract(uT/.42), h=fract(sin(tk*12.9+seed*78.)*4375.5), bolt=step(.80,h)*exp(-fr*5.)*(1.+.8*sin(fr*70.)); vec3 lp=half3*(vec3(fract(h*7.),fract(h*13.),fract(h*29.))*1.2-.6);
    for(int i=0;i<9;i++){ q+=r*.095; if(any(greaterThan(abs(q),half3))) break; vec3 u=q*.55+vec3(seed*4.+uT*.02,uT*.011,seed*2.); float a=smoothstep(.47,.62,N(u).r*.62+N(u*2.6).r*.38)*.72; float lit=.16+.84*smoothstep(-.25,.45,q.y+(N(u+vec3(-.03,.06,-.04)).r-N(u).r)*-2.5); float gl=exp(-9.*length(q-lp))*2.+exp(-3.*length(q-lp))*.5; c+=w*a*(vec3(.40,.20,.95)*lit*(uKey*.30+uSky*.9)+vec3(.62,.58,1.)*bolt*gl*4.)*vec3(.62,.60,.85); w*=1.-a; }
    inner=c+w*vec3(.05,.008,.16)*(uKey*.4+uSky)*1.6; em=vec3(.5,.45,1.)*bolt*.10; al=vec3(.12,.08,.25); thru=.95; ro=.03; f0=vec3(.03); inner+=rim*vec3(.4,.34,.8)*uKey*.20; vec3 fq=q1+r*.25; float f=folds(fq*.70+vec3(.2,seed*.5,.0)); inner+=vec3(.62,.50,1.)*(smoothstep(.030,.0,f)*(.16+bolt*1.7)+smoothstep(.12,.0,f)*bolt*.5)*(uKey*.3+uSky); }
  else if(m==6){ al=vec3(.16,.15,.145)*(.6+.8*fbm(p*1.2)); on=bump(on,p,.08,2.); n=rot(vB,on); ro=.8; } // spent stone
  else if(m==10){ // the table: old oak, oiled
    vec3 q=vP*vec3(.035,.4,.42); float pl=floor(vP.x/3.1+.5); q=vec3(vP.z*.022+pl*.37,pl*.21,vP.x*.33); float g=fbm(q+vec3(0,0,.05*N(vec3(vP.z*.05,pl*.3,vP.x*.05)).r)), l=N(q*vec3(3.,1.,9.)).r; float gap=smoothstep(.03,.0,abs(fract(vP.x/3.1+.5)-.5)-.49+.0);
    al=mix(vec3(.030,.012,.005),vec3(.150,.066,.026),smoothstep(.3,.7,g))*(.65+.6*l); al*=1.-.8*smoothstep(.485,.497,abs(fract(vP.x/3.1)-.5)); al*=1.-.75*smoothstep(uWs.z*1.25,uWs.z*.25,length(vP.xz-uWs.xy)); ro=.36+.3*l; n=normalize(n+vec3((l-.5)*.10,0.,(g-.5)*.05)); coat=.35; }
  else if(m==11){ // the board: slate with a cut socket for every block
    vec2 c=vP.xz+4., f=fract(c)-.5; float d=length(max(abs(f)-.36,0.))-.085; float cut=smoothstep(.012,-.012,d), wall=smoothstep(.035,.0,abs(d)); float g=fbm(vP*.16+.2); al=mix(vec3(.050,.052,.060),vec3(.016,.017,.021),cut)*(.6+.9*g); ro=mix(.38,.62,cut)+.15*(g-.5); n=bump(n,vP*.5,.035,1.6); n=normalize(n+vec3(f.x,0.,f.y)*-wall*1.5);
    ivec2 ic=ivec2(clamp(floor(c),0.,7.)); vec4 cl=texelFetch(uCell,ic,0); ao=mix(1.,.55,cut*smoothstep(-.2,.0,d)); float ring=smoothstep(.055,.0,abs(d+.03)); em+=cl.rgb*cl.a*(cut*.18+ring*1.5);
    vec2 u=c/8.; float oc=0.; for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; oc+=texture(uGlow,(c+1.+k*.45)/10.).a; } ao*=1.-.62*oc*.25; }
  else if(m==12){ // the frame: brass, handled for years
    float g=fbm(vP*.21); on=bump(on,vP*vec3(.12,1.,1.2),.02,2.4); n=rot(vB,on); f0=mix(vec3(.42,.25,.09),vec3(.80,.55,.24),smoothstep(.35,.62,g)+rim*.7); f0*=mix(1.,.45,smoothstep(.50,.72,fbm(vP*.33+.4))); al=vec3(.02); ro=.20+.38*smoothstep(.35,.7,g)-rim*.08; }
  else { em=vec3(3.,1.1,.25)*(.6+N(p+uT*.2).r); al=vec3(.1,.04,.02); } // fire
  if(m==10||m==11||m==12){ // the glass splits the light: one real rainbow, thrown away from the window
    vec2 dl=normalize(vec2(.70,.71)), e=vP.xz-uWs.xy; float a=dot(e,dl)/uWs.z, b=(e.x*dl.y-e.y*dl.x)/uWs.z, t=(a-1.02-.10*b*b)/.62; float k=smoothstep(0.,.12,t)*smoothstep(1.,.85,t)*smoothstep(.95,.45,abs(b))*(.75+.5*N(vP*.05+vec3(0,uT*.01,0)).r); em+=spec(t*.8)*k*(m==10?.16:.10)*uKey*.6; }
  float nv=max(dot(n,v),.001); vec3 R=reflect(-v,n); float sh=shadow(vP,normalize(vN)), nl=max(dot(n,uL),0.);
  vec3 bounce=vec3(0); if(abs(vP.x)<5.&&abs(vP.z)<5.){ vec4 g=texture(uGlow,(vP.xz+n.xz*.55+5.)/10.); bounce=g.rgb*(m==11?1.:mix(1.2,.35,clamp(n.y,0.,1.))); if(m<10) ao*=1.-.45*clamp(1.-(vP.y+.1)*1.3,0.,1.)*(1.-abs(n.y)); }
  vec3 fr=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);
  vec3 dif=al*(uKey*nl*sh*.62+mix(uGround*1.2,uSky*.85,n.y*.5+.5)*ao+bounce);
  float so=mix(1.,sh,.45)*ao; vec3 spe=env(R,ro)*fr*so*(m==3||m==5?.55:1.)+uKey*fr*ggx(n,v,uL,max(ro,.07))*nl*sh*.5;
  vec3 c=mix(dif,inner*(mix(.62,1.,sh))*mix(.8,1.,ao)+bounce*al*.9,thru)+spe+em;
  if(coat>0.){ float fc=.04+.96*pow(1.-nv,5.); c=c*(1.-fc*coat)+env(reflect(-v,normalize(vN)),.05)*fc*coat*so*1.3; }
  c+=vD.x*(m<10?mix(vec3(1.,.72,.30),vec3(1.,.95,.8),rim)*(.10+rim*1.7):vec3(0)); // about to break
  c+=vD.y*vec3(5.,2.2,.7)*(.25+pow(1.-nv,2.)); // hot
  c+=uFlash*al*vec3(1.2,1.1,1.4);
  if(m==10) c*=smoothstep(17.,5.,length(vP.xz-vec3(0,0,1.).xz));
  oC=vec4(min(c,vec3(24.)),1.); }`;
const FS=`#version 300 es
void main(){}`;
const Q=`#version 300 es
out vec2 u; void main(){ u=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(u*2.-1.,0.,1.); }`;
const D=`#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uA; uniform vec2 uP; uniform float uK;
void main(){ vec3 c=vec3(0); float w=0.; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec3 s=texture(uA,u+(vec2(x,y)-.5)*uP).rgb; float k=1./(1.+uK*max(s.r,max(s.g,s.b))); c+=s*k; w+=k; } c/=w; if(uK>0.) c*=smoothstep(.9,2.4,max(c.r,max(c.g,c.b))); o=vec4(c,1.); }`;
const U=`#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uA; uniform vec2 uP; uniform float uK;
void main(){ vec3 c=texture(uA,u).rgb*4.; for(int i=0;i<8;i++){ float a=float(i)*.7854; c+=texture(uA,u+vec2(cos(a),sin(a))*uP*1.5).rgb*(i%2==0?2.:1.); } o=vec4(c/16.*uK,1.); }`;
const T=`#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uA,uB; uniform vec2 uP; uniform float uK,uE;
vec3 aces(vec3 x){ x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
void main(){ vec2 d=u-.5; float r=dot(d,d); vec3 c=vec3(texture(uA,u+d*r*.006).r,texture(uA,u).g,texture(uA,u-d*r*.006).b); c+=texture(uB,u).rgb*.10; c*=uE*(1.-r*.75); c=max(mix(vec3(dot(c,vec3(.25,.65,.10))),c,1.22),0.); c=pow(aces(c),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.42); float g=fract(52.98*fract(dot(gl_FragCoord.xy+uK*61.,vec2(.0671,.00584)))); o=vec4(c+(g-.5)*.018,1.); }`;
const prog=(v,f)=>{ const p=gl.createProgram(); const S=[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].map(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);return h;}); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(S.map(h=>gl.getShaderInfoLog(h)).join("\n")+gl.getProgramInfoLog(p)); const u={}; for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);} return {p,u}; };
const main=prog(V,F), depth=prog(V,FS), down=prog(Q,D), up=prog(Q,U), tone=prog(Q,T);
// a small cube of noise that repeats: r soft, g cells, b distance to the crack between cells, a soft again
{ const n=48, a=new Uint8Array(n*n*n*4), rnd=(s=>()=>(s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^s>>>14)>>>0)/4294967296))(77);
  const lat=k=>{const g=new Float32Array(k*k*k).map(rnd);const sm=t=>t*t*(3-2*t);return(x,y,z)=>{x*=k;y*=k;z*=k;const i=x|0,j=y|0,l=z|0,f=sm(x-i),h=sm(y-j),m=sm(z-l),G=(a,b,c)=>g[((c%k)*k+b%k)*k+a%k];const L=(p,q,t)=>p+(q-p)*t;return L(L(L(G(i,j,l),G(i+1,j,l),f),L(G(i,j+1,l),G(i+1,j+1,l),f),h),L(L(G(i,j,l+1),G(i+1,j,l+1),f),L(G(i,j+1,l+1),G(i+1,j+1,l+1),f),h),m);};};
  const A=lat(4),B=lat(8),C=lat(16),A2=lat(5),B2=lat(10),K=4,pt=Array.from({length:K*K*K},()=>[rnd(),rnd(),rnd()]);
  for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i+=4){ const X=x/n,Y=y/n,Z=z/n; let d1=9,d2=9; const px=X*K,py=Y*K,pz=Z*K,I=px|0,J=py|0,L=pz|0;
    for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let e=-1;e<2;e++){ const q=pt[(((L+c+K)%K)*K+(J+b+K)%K)*K+(I+e+K)%K], r=Math.hypot(I+e+q[0]-px,J+b+q[1]-py,L+c+q[2]-pz); if(r<d1){d2=d1;d1=r;}else if(r<d2)d2=r; }
    a[i]=255*(A(X,Y,Z)*.5+B(X,Y,Z)*.32+C(X,Y,Z)*.18); a[i+1]=255*Math.min(1,Math.max(0,1-d1)); a[i+2]=255*Math.min(1,d2-d1); a[i+3]=255*(A2(X,Y,Z)*.65+B2(X,Y,Z)*.35); }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D,gl.createTexture()); gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,n,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,a); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); }
const tex=(unit,min,wrap=gl.CLAMP_TO_EDGE)=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,min); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap); return t; };
const SZ=1536, shT=tex(1,gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SZ,SZ,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
const shF=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,shF); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shT,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
const cellT=tex(2,gl.NEAREST), glowT=tex(3,gl.LINEAR);
// shapes
const mesh=(P,Nn)=>{ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); [[P,0],[Nn,1]].forEach(([d,l])=>{gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,0,0);}); const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(2+i,1);} gl.bindVertexArray(null); return {vao,b,n:P.length/3,data:new Float32Array(16*1400),k:0}; };
const cube=(()=>{ const P=[],Nn=[],k=.2,s=[-1,-1+k*.12,-1+k*.42,-1+k,1-k,1-k*.42,1-k*.12,1]; for(let f=0;f<6;f++){ const ax=f>>1,sg=f&1?1:-1; const at=(u,v)=>{ const p=[0,0,0]; p[ax]=sg; p[(ax+1)%3]=u; p[(ax+2)%3]=v; const c=p.map(a=>Math.max(-(1-k),Math.min(1-k,a))), n=p.map((a,i)=>a-c[i]), l=Math.hypot(...n); return [c.map(a=>a/(1-k)),n.map(a=>a/l)]; };
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){ const q=[at(s[i],s[j]),at(s[i+1],s[j]),at(s[i+1],s[j+1]),at(s[i],s[j+1])]; for(const t of sg>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){P.push(...q[t][0]);Nn.push(...q[t][1]);} } } return mesh(P,Nn); })();
const shard=(()=>{ const v=[[1,.1,.2],[-.9,.25,-.1],[.1,1,-.2],[-.15,-1,.1],[.2,-.1,1],[-.1,.2,-1]],P=[],Nn=[]; for(const [a,b,c] of [[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]]){ const A=v[a],B=v[b],C=v[c],e=B.map((x,i)=>x-A[i]),f=C.map((x,i)=>x-A[i]),n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n); P.push(...A,...B,...C); for(let i=0;i<3;i++)Nn.push(...n.map(x=>x/l)); } return mesh(P,Nn); })();
const put=(m,x,y,z,mat,q,sx,sy,sz,seed,glow=0,heat=0,bev=0)=>{ if(m.k>=1400)return; m.data.set([x,y,z,mat,q[0],q[1],q[2],q[3],sx,sy,sz,seed,glow,heat,0,bev],m.k++*16); };
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
const look=(e,t,u)=>{ const n=v=>{const l=Math.hypot(...v);return v.map(a=>a/l);},X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; const z=n(e.map((a,i)=>a-t[i])),x=n(X(u,z)),y=X(z,x); return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-d(x,e),-d(y,e),-d(z,e),1]); };
let W=0,H=0,ms,msC,msD,scF,scT,chain=[],q=1;
const target=(w,h,unit)=>{ const t=tex(unit,gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D,0,hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null); const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return {t,f,w,h}; };
const size=()=>{ const d=Math.min(devicePixelRatio||1,2)*q, w=Math.round(innerWidth*d), h=Math.round(innerHeight*d); if(w===W&&h===H)return; W=cv.width=w; H=cv.height=h;
  if(ms){gl.deleteFramebuffer(ms);gl.deleteRenderbuffer(msC);gl.deleteRenderbuffer(msD);for(const c of chain){gl.deleteFramebuffer(c.f);gl.deleteTexture(c.t);}}
  const fmt=hdr?gl.RGBA16F:gl.RGBA8, s=Math.min(4,gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)?.[0]||0); ms=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,ms);
  msC=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,fmt,W,H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,msC);
  msD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,W,H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,msD);
  chain=[target(W,H,4)]; for(let i=1;i<6;i++)chain.push(target(Math.max(2,W>>i),Math.max(2,H>>i),4)); };
const LD=[-.30,.80,-.52] /* the middle of the window the stones reflect */, LL=Math.hypot(...LD), Ldir=LD.map(a=>a/LL);
const lvp=(()=>{ const v=look([Ldir[0]*20,Ldir[1]*20,Ldir[2]*20+1.6],[0,0,1.6],[0,0,-1]); const s=8.2,n=4,f=34; return mul(new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]),v); })();
const all=(p)=>{ for(const m of [cube,shard]) if(m.k){ gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,m.k); } };
const pass=(P,src,dst,k,w,h,add)=>{ gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f); gl.viewport(0,0,dst.w,dst.h); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,src.t); gl.uniform1i(P.u.uA,4); gl.uniform2f(P.u.uP,1/src.w,1/src.h); gl.uniform1f(P.u.uK,k); if(add){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);} gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.BLEND); };
const draw=s=>{ for(const m of [cube,shard]) if(m.k){ gl.bindBuffer(gl.ARRAY_BUFFER,m.b); gl.bufferData(gl.ARRAY_BUFFER,m.data.subarray(0,m.k*16),gl.DYNAMIC_DRAW); }
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true);
  gl.useProgram(depth.p); gl.bindFramebuffer(gl.FRAMEBUFFER,shF); gl.viewport(0,0,SZ,SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(depth.u.uVP,false,lvp); all();
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,cellT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,8,8,0,gl.RGBA,gl.UNSIGNED_BYTE,s.cells); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,glowT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,10,10,0,gl.RGBA,gl.UNSIGNED_BYTE,s.glow);
  gl.useProgram(main.p); const u=main.u; gl.bindFramebuffer(gl.FRAMEBUFFER,ms); gl.viewport(0,0,W,H); gl.clearColor(.01,.007,.005,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(u.uVP,false,s.vp); gl.uniformMatrix4fv(u.uLVP,false,lvp); gl.uniform1i(u.uN3,0); gl.uniform1i(u.uSh,1); gl.uniform1i(u.uCell,2); gl.uniform1i(u.uGlow,3); gl.uniform3fv(u.uEye,s.eye); gl.uniform3fv(u.uL,Ldir); gl.uniform3fv(u.uKey,s.key); gl.uniform3fv(u.uSky,s.sky); gl.uniform3fv(u.uGround,s.ground); gl.uniform3fv(u.uRim,s.rim); gl.uniform1f(u.uT,s.t); gl.uniform1f(u.uFlash,s.flash); gl.uniform3fv(u.uWs,s.ws||[0,99,1]); all();
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); if(s.over)s.over(Ldir,W,H);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,chain[0].f); gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  for(let i=1;i<6;i++) pass(down,chain[i-1],chain[i],i===1?1:0); for(let i=5;i>1;i--) pass(up,chain[i],chain[i-1],1,0,0,true);
  gl.useProgram(tone.p); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,W,H); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,chain[0].t); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D,chain[1].t); gl.uniform1i(tone.u.uA,4); gl.uniform1i(tone.u.uB,5); gl.uniform1f(tone.u.uK,s.t%1); gl.uniform1f(tone.u.uE,s.exposure); gl.drawArrays(gl.TRIANGLES,0,3); cube.k=shard.k=0; };
return {gl,prog,cv,cube,shard,put,mul,look,size,draw,get q(){return q;},get H(){return H;},setQ:v=>{q=v;W=0;size();}};
})();
