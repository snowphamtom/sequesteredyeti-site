// The renderer. WebGL2, nothing outside this folder.
(function () {
  const G = globalThis.G, L = G.level;
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;
`;
  const NOISE = `
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float pn(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,w),b=mod(i+1.,w);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fb(vec2 p,float w){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*pn(p,w);p*=2.;w*=2.;p+=0.;a*=.5;}return s/.97;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
`;
  // ---- surfaces, painted once at start. 2 m repeat. rgb = colour around 0.6, a = height; second pass makes normals.
  const TEX_FS = HEAD + `in vec2 uv;layout(location=0)out vec4 o;layout(location=1)out vec4 o2;uniform int k;` + NOISE + `
float leaf(vec2 p,float a,float l,float w){float c=cos(a),s=sin(a);p=mat2(c,-s,s,c)*p;float t=clamp(p.y/l,0.,1.);return w*sin(3.1416*pow(t,.75))-abs(p.x)-max(0.,-p.y)-max(0.,p.y-l);}
void main(){vec2 p=uv;vec3 c=vec3(.6);float h=.5,r=.7;
if(k==0){float n=10.,row=floor(p.y*n),f=fract(p.y*n),off=h1(vec2(row,3.));float x=fract(p.x+off),pl=floor(x*2.);float id=h1(vec2(row,pl+7.));
 float g=fb(vec2(p.x*4.+floor(id*8.),p.y*64.),64.),g2=fb(vec2(p.x*16.,p.y*256.),256.);float ring=sin((p.y*60.+fb(vec2(p.x*4.,p.y*8.+floor(id*8.)),8.)*9.)*6.28);
 float e=min(min(f,1.-f)*.2,min(fract(x*2.),1.-fract(x*2.))*1.)*1.;float gap=smoothstep(.0,.0045,e);c=vec3(.62,.60,.58)*(.62+.5*id)*(.72+.32*g+.18*g2)*(1.+.05*ring);c*=mix(.12,1.,gap);
 float wear=fb(p*8.,8.);c*=.82+.36*wear;h=gap*(.55+.2*id+.12*g+.06*g2);r=mix(.62,.34,smoothstep(.35,.7,wear))+.12*(1.-g2);}
else if(k==1){float a=fb(p*8.,8.),b=fb(p*64.,64.);float cr=abs(fb(p*6.+3.,6.)-.5);c=vec3(.62)*(.80+.24*a+.12*b);float ck=smoothstep(.006,.0,cr)*smoothstep(.5,.65,a);c*=1.-.5*ck;h=.5+.25*a+.2*b-.3*ck;r=.86;}
else if(k==2){float R=26.,C=8.;float row=floor(p.y*R);vec2 q=vec2(p.x*C+.5*mod(row,2.)+.12*(h1(vec2(row,1.))-.5),p.y*R);vec2 i=vec2(mod(floor(q.x),C),row),f=fract(q);float id=h1(i+2.);
 vec2 e=min(f,1.-f)*vec2(2./C,2./R);float d=min(e.x,e.y)+.004*(fb(p*64.,64.)-.5)*2.;float b=smoothstep(.004,.013,d);float g=fb(p*32.,32.),g2=fb(p*128.,128.);
 vec3 bc=mix(vec3(.62,.50,.44),vec3(.70,.62,.56),id)*(.65+.5*h1(i+9.))*(.7+.5*g);if(id>.88)bc*=.55;c=mix(vec3(.66,.64,.60)*(.6+.4*g2),bc,b);h=mix(.18+.1*g2,.6+.2*id+.25*g,b);r=.9;}
else if(k==3){float g=fb(vec2(p.x*128.,p.y*4.),128.),w=fb(vec2(p.x*8.,p.y*2.),8.);float v=.5+.5*sin((p.x*36.+w*7.)*6.28);float po=pn(vec2(p.x*256.,p.y*16.),256.);c=vec3(.64,.60,.57)*(.70+.22*v+.28*g);c*=1.-.3*smoothstep(.72,.9,po);h=.5+.2*g+.12*v-.25*smoothstep(.72,.9,po);r=.42+.2*g;}
else if(k==4){float n=10.;vec2 q=p*n,i=floor(q),f=fract(q)-.5;float ch=mod(i.x+i.y,2.);vec2 e=.5-abs(f);float b=smoothstep(.012,.035,min(e.x,e.y));float g=fb(p*16.,16.),id=h1(i);
 float a=atan(f.y,f.x),R=length(f);float fl=smoothstep(.02,-.02,R-.30-.09*cos(a*4.))-smoothstep(.02,-.02,R-.20-.08*cos(a*4.+3.14));fl+=smoothstep(.02,-.02,R-.07);float cn=smoothstep(.02,-.02,length(abs(f)-.5)-.16);
 c=mix(vec3(.80,.78,.72),vec3(.34,.44,.42),clamp(fl+cn,0.,1.));c*=(.8+.25*id)*(.8+.3*g);c=mix(vec3(.30,.28,.25),c,b);h=b*(.7+.12*id);r=mix(.9,.20+.35*g,b);}
else if(k==5){vec2 q=p*vec2(6.,4.);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 f=fract(q)-.5;f.x=abs(f.x);f.y*=1.5;float og=abs(length(vec2(f.x*1.05,f.y*.62))-.40+.035*cos(f.y*9.));float m=smoothstep(.022,.008,og);
 float d=-1.;for(int i=0;i<4;i++){float t=float(i);d=max(d,leaf(f-vec2(0,-.30+t*.13),.95-.17*t,.25-.03*t,.036));}d=max(d,leaf(f-vec2(0,.12),0.,.26,.055));d=max(d,.012-abs(f.x)-max(0.,abs(f.y)-.3));m=max(m,smoothstep(-.004,.006,d));
 float g=fb(p*256.,256.),a=fb(p*6.,6.);c=mix(vec3(.55),vec3(.92,.82,.62),m*.55)*(.82+.2*a)*(.9+.16*g);h=.4+.22*m+.1*g;r=mix(.85,.5,m);}
else if(k==6){vec2 q=p*8.;vec2 f=abs(fract(q)-.5);float dm=f.x+f.y;float a=step(abs(dm-.32),.05),b=step(dm,.16);float w=.5+.5*sin(p.x*6.28*160.)*sin(p.y*6.28*160.);float g=fb(p*32.,32.);c=mix(vec3(.56,.52,.50),vec3(.95,.84,.62),a);c=mix(c,vec3(.32,.30,.38),b);c*=(.72+.3*w)*(.75+.4*g);h=.3+.5*w+.2*g;r=.97;}
else if(k==7){float a=fb(p*6.,6.),b=fb(p*48.,48.),d=pn(p*vec2(256.,96.),256.);float path=smoothstep(.42,.62,a);c=mix(vec3(.50,.56,.36)*(.45+.8*d),vec3(.86,.74,.58)*(.6+.5*b),path);h=.3+.5*mix(d,b*.6,path);r=.95;}
else if(k==8){float w=.5+.25*sin(p.x*6.28*128.)+.25*sin(p.y*6.28*128.);float g=fb(p*16.,16.);c=vec3(.62)*(.78+.2*w)*(.75+.42*g);h=.3+.4*w+.2*g;r=.88;}
else{float a=pn(p*40.,40.),b=pn(p*96.,96.);c=vec3(.5,.56,.42)*(.35+.9*a*b+.35*b);h=a*.6+b*.4;r=.8;}
o=vec4(c,h);o2=vec4(0,0,r,1);}`;
  const NRM_FS = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D A,B;uniform float s;void main(){ivec2 z=textureSize(A,0),p=ivec2(gl_FragCoord.xy);
#define H(x,y) texelFetch(A,(p+ivec2(x,y)+z)%z,0).a
float dx=(H(1,0)-H(-1,0)),dy=(H(0,1)-H(0,-1));float c=(H(3,0)+H(-3,0)+H(0,3)+H(0,-3))*.25;o=vec4(clamp(vec2(-dx,-dy)*s*.5+.5,0.,1.),texelFetch(B,p,0).b,clamp(1.-(c-H(0,0))*1.6,.35,1.));}`;

  const COMMON = `
uniform vec3 uEye,uSun,uSunC;uniform mat4 uSM;uniform sampler2DShadow sSh;uniform sampler3D sP0,sP1,sP2;uniform vec3 uPmin,uPsz;uniform sampler2DArray sA,sN;
uniform vec4 uL[9];uniform vec3 uLc[9],uLa[9],uLb[9];uniform vec4 uD[6];uniform vec3 uDc[6];uniform float uT;
vec3 irr(vec3 p,vec3 n){vec3 q=((p+n*.27-uPmin)*2.+.5)/uPsz;vec4 b=vec4(1,n);return max(vec3(dot(texture(sP0,q),b),dot(texture(sP1,q),b),dot(texture(sP2,q),b)),vec3(.004));}
float sun(vec3 p,vec3 n){vec4 s=uSM*vec4(p+n*.035,1);vec3 q=s.xyz*.5+.5;if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;float a=0.,t=1./float(textureSize(sSh,0).x);q.z-=.0007;
 float r=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));mat2 m=mat2(cos(r),-sin(r),sin(r),cos(r))*t*1.5;a+=texture(sSh,q+vec3(m*vec2(.35,.0),0));a+=texture(sSh,q+vec3(m*vec2(-.4,.65),0));a+=texture(sSh,q+vec3(m*vec2(-.5,-.75),0));a+=texture(sSh,q+vec3(m*vec2(.85,-.5),0));a+=texture(sSh,q+vec3(m*vec2(.7,.8),0));return a*.2;}
float ggx(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.03);float d=nh*nh*(a2-1.)+1.;float k=(r+1.)*(r+1.)/8.;return a2/(3.1416*d*d)/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec3 skyc(vec3 d){float h=max(d.y,0.),s=max(dot(d,uSun),0.);float g=pow(1.-h,3.);return vec3(.34,.66,1.45)+vec3(1.1,.62,.0)*g+vec3(1.6,.9,.3)*pow(s,6.);}
vec3 lit(vec3 p,vec3 gn,vec3 n,vec3 alb,float r,vec3 F0,float ao,float sss){vec3 v=normalize(uEye-p);float nv=max(dot(n,v),0.);vec3 fr=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.);
 vec3 c=alb*.3183*irr(p,normalize(n+gn))*ao*(1.-fr*.5);
 vec3 R=reflect(-v,n);vec3 env=irr(p,mix(R,n,r*r))*.3183*1.15;float up=smoothstep(-.1,.5,R.y);c+=env*fr*ao*mix(1.,.72,r);
 float nl=dot(n,uSun);float w=max((nl+sss)/(1.+sss),0.);if(w>0.&&dot(gn,uSun)>-sss){float s=sun(p,gn);if(s>0.)c+=uSunC*s*(alb*.3183*w+(nl>0.?fr*min(ggx(n,v,uSun,r),24.)*nl:vec3(0)));}
 for(int i=0;i<9;i++){vec3 a=step(uLa[i]-.14,p)*step(p,uLb[i]+.14);if(a.x*a.y*a.z<.5)continue;vec3 l=uL[i].xyz-p;float d2=dot(l,l),d=sqrt(d2);l/=d;float f=1.-pow(min(d/uL[i].w,1.),4.);f=f*f/(d2+.06);float q=max((dot(n,l)+sss*.5)/(1.+sss*.5),0.);if(q>0.)c+=uLc[i]*f*(alb*.3183*q+fr*min(ggx(n,v,l,max(r,.2)),12.)*q*.5);}
 for(int i=0;i<6;i++){if(uD[i].w<=0.)continue;vec3 l=uD[i].xyz-p;float d2=dot(l,l),d=sqrt(d2);l/=d;float f=1.-pow(min(d/uD[i].w,1.),4.);f=f*f/(d2+.05);float q=max(dot(n,l),0.);c+=uDc[i]*f*(alb*.3183*q+fr*min(ggx(n,v,l,max(r,.2)),12.)*q);}
 return c;}
void tex(float L,vec3 op,vec3 gn,float sc,out vec3 a,out vec3 n,out float r,out float ao){vec3 an=abs(gn);vec2 uv;vec3 tx,ty;if(an.y>an.x&&an.y>an.z){uv=op.xz;tx=vec3(1,0,0);ty=vec3(0,0,1);}else if(an.x>an.z){uv=op.zy;tx=vec3(0,0,1);ty=vec3(0,1,0);}else{uv=op.xy;tx=vec3(1,0,0);ty=vec3(0,1,0);}
 uv*=.5*sc;vec4 q=texture(sN,vec3(uv,L));a=texture(sA,vec3(uv,L)).rgb*1.62;vec2 b=(q.xy*2.-1.);n=normalize(gn+tx*b.x+ty*b.y);r=q.z;ao=q.w;}
`;
  const VS = HEAD + `layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec4 C;layout(location=3)in vec4 r0;layout(location=4)in vec4 r1;layout(location=5)in vec4 r2;layout(location=6)in vec4 fx;
uniform mat4 uVP;out vec3 wp,wn,op,on;flat out float mat;out vec3 tint;flat out vec4 vfx;
void main(){vec4 p=vec4(P,1);wp=vec3(dot(r0,p),dot(r1,p),dot(r2,p));wn=vec3(dot(r0.xyz,N),dot(r1.xyz,N),dot(r2.xyz,N));op=P;on=N;mat=floor(C.a*255.+.5);tint=C.rgb*C.rgb;vfx=fx;gl_Position=uVP*vec4(wp,1);}`;
  const FS = HEAD + `in vec3 wp,wn,op,on;flat in float mat;in vec3 tint;flat in vec4 vfx;out vec4 o;` + NOISE + COMMON + `
uniform float uOut;
vec2 vor(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),q=i+g;vec3 r=g+vec3(h3(q),h3(q+7.7),h3(q+15.1))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
float brush(vec3 q,float s){float a=n3(q*s),b=n3(q*s*2.3+4.),z=n3(q*s*.35+9.);float v=abs(a-.5);return (smoothstep(.045,.015,v)*(.35+.65*smoothstep(.3,.6,b))+smoothstep(.74,.80,b)*.7)*smoothstep(.42,.60,z);}
vec3 skin(float k,vec3 q,out float r,out float me){r=.16;me=0.;vec3 w=vec3(.90,.87,.83);
 if(k<1.5){vec2 v=vor(q*26.);float pet=smoothstep(.42,.34,v.x)*step(.45,h3(floor(q*26.+.5)));float b=smoothstep(.05,.02,abs(n3(q*17.)-.5));vec3 c=mix(w,vec3(.93,.36,.50),pet*.85);c=mix(c,vec3(.98,.80,.32),smoothstep(.13,.09,v.x)*pet);return mix(c,vec3(.30,.16,.14),b*.55*(1.-pet));}
 if(k<2.5){float s=n3(q*30.)*.6+n3(q*90.)*.4;r=.07;me=.35;return mix(vec3(.24,.005,.012),vec3(.86,.03,.035),smoothstep(.3,.72,s));}
 if(k<3.5){float s=abs(sin(q.z*30.+n3(q*22.)*9.));r=.1;return mix(vec3(.02,.24,.16),vec3(.38,.80,.60),pow(s,2.)*.9);}
 if(k<4.5){return mix(w,vec3(.05,.13,.48),clamp(brush(q,34.),0.,1.));}
 vec2 v=vor(q*19.);float c=smoothstep(.055,.02,v.y-v.x);r=mix(.12,.24,c);me=c;return mix(vec3(.035,.035,.045),vec3(1.,.68,.24),c);}
void main(){vec3 gn=normalize(wn),n=gn,a=tint;float r=.6,ao=1.,ss=0.;vec3 F=vec3(.04);vec3 em=vec3(0);vec3 v=normalize(uEye-wp);int m=int(mat);
 if(m==13){vec3 e=tint*8.*(1.+.12*sin(uT*7.+wp.x*9.)*sin(uT*4.3))*vfx.w;float nv=max(dot(gn,v),0.);o=vec4(e*(.45+.75*nv),1);return;}
 bool sta=vfx.z<.5;vec3 q=sta?wp:op;vec3 qn=sta?gn:normalize(on);
 if(m<=7||m==10||m==11){float Ly=m==10?8.:m==11?9.:float(m);float sc=m==3?1.6:m==6?1.:m==7?.6:m==11?.7:m==10?(sta?2.:7.):1.;vec3 tn;tex(Ly,q,qn,sc,a,tn,r,ao);n=sta?normalize(tn):normalize(gn+(tn-qn));a*=tint;if(m==7){vec3 t2,n2;float r2,a2;tex(7.,q*.13,qn,1.,t2,n2,r2,a2);a*=.5+t2*.8;}
  if(m==11){ss=.4;a*=.7+.6*n3(wp*3.);}if(m==10){float e=pow(1.-max(dot(n,v),0.),3.);a+=a*e*1.2;}
  if(sta&&m==2&&wp.y<.5)a*=.72+.56*wp.y;}
 else if(m==8){float s=n3(q*40.);r=.22+.2*s;F=tint;a=vec3(.0);a+=tint*.04;}
 else if(m==15){float s=n3(q*vec3(300.,300.,40.));r=.3+.12*s;F=mix(vec3(.05),tint,.75);a=tint*.3;}
 else if(m==14){if(vfx.y>.5){float me;a=skin(vfx.y,q,r,me);F=mix(vec3(.06),a,me);a*=1.-me*.8;}else{float s=n3(q*7.);a=tint*(.7+.6*n3(q*3.));a=mix(a,a*2.2+.03,smoothstep(.45,.75,s));r=.16;F=vec3(.05);}}
 else if(m==9){a=tint;r=.13;F=vec3(.05);ss=.32;vec3 z=q*(vfx.z>.5?1.:1.);float b=brush(z+vfx.y*3.7,vfx.z>1.5?24.:19.);float rg=smoothstep(.0035,.0015,abs(fract(q.y*9.+.37)-.5)/9.-.004)*.9;vec3 ink=vfx.y<.5?vec3(.05,.17,.62):vfx.y<1.5?vec3(.05,.17,.62):vfx.y<2.5?vec3(.62,.06,.05):vec3(.04,.40,.27);float amt=vfx.z>2.5?0.:1.;if(vfx.z>3.5){float R=length(q.xy),t=atan(q.y,q.x);float pt=smoothstep(.012,-.012,abs(R-.30)-.045-.035*cos(t*12.));float ps=smoothstep(.012,-.012,R-.10-.05*cos(t*8.));float ln=smoothstep(.004,.0,abs(R-.205)-.004)+smoothstep(.004,0.,abs(R-.395)-.008)+smoothstep(.004,0.,abs(R-.375)-.002);float hol=smoothstep(.01,-.01,R-.03);a=mix(a,vec3(.05,.17,.62),clamp(pt*.85+ps*.9+ln-hol,0.,1.)*.9);}a=mix(a,ink,clamp(b+rg,0.,1.)*.88*amt);float cz=smoothstep(.02,.0,abs(n3(q*60.)-.5));a*=1.-.10*cz;
  if(vfx.x>0.){vec2 w=vor(q*13.+vfx.y);float c=w.y-w.x;float k=smoothstep(.03+.05*vfx.x,.0,c)*smoothstep(1.,.2,n3(q*5.+3.)/max(vfx.x,.01)*.55);em=vec3(8.,3.,.75)*k*vfx.x;a*=1.-k*.6;}}
 vec3 c=lit(wp,gn,n,a,r,F,ao,ss)+em;
 if(m==9){float nv=max(dot(n,v),0.);vec3 R=reflect(-v,n);float w=smoothstep(.80,.96,max(dot(R,uSun),0.));c+=irr(wp,R)*.10*pow(1.-nv,2.);}
 o=vec4(c,1);}`;

  // soft walls: a flat box whose damage picture is marched through its thickness
  const PVS = HEAD + `layout(location=0)in vec3 P;layout(location=1)in vec3 N;uniform mat4 uVP;out vec3 wp;flat out vec3 fn;void main(){wp=P;fn=N;gl_Position=uVP*vec4(P,1);}`;
  const PCOM = `uniform sampler2D sM;uniform vec4 uR;uniform vec4 uAt;uniform vec4 uQ;// uR: a,y0,w,h  uAt: axis,at,t,px/m  uQ: atlas x,y
float dmg(vec2 q){if(q.x<0.||q.y<0.||q.x>uR.z||q.y>uR.w)return 0.;return texture(sM,(uQ.xy+clamp(q*uAt.w,vec2(.6),uR.zw*uAt.w-.6))/vec2(textureSize(sM,0))).r;}
vec2 pc(vec3 p){return vec2((uAt.x<.5?p.z:p.x)-uR.x,p.y-uR.y);}`;
  const PFS = HEAD + `in vec3 wp;flat in vec3 fn;out vec4 o;` + NOISE + COMMON + PCOM + `
uniform vec3 uT0,uT1;uniform float uBoard;
float D(vec2 q){float d=dmg(q);return d+(d<.97?(n3(vec3(q*vec2(uBoard>.5?9.:60.,60.),1.))-.5)*.16:0.);}
void main(){vec3 d=normalize(wp-uEye);float dw=abs(uAt.x<.5?d.x:d.z);vec3 p=wp;float T=uAt.z,L=min(T/max(dw,.02),1.6);const int N=14;float hit=-1.;vec2 q=pc(wp);float v=D(q);bool side=(uAt.x<.5?abs(fn.x):abs(fn.z))<.5;
 if(v>=.5)hit=0.;else for(int i=1;i<=N;i++){float t=L*float(i)/float(N);q=pc(wp+d*t);v=D(q);if(v>=.5){float a=t-L/float(N),b=t;for(int j=0;j<4;j++){float m=(a+b)*.5;if(D(pc(wp+d*m))>=.5)b=m;else a=m;}hit=b;break;}}
 if(hit<0.)discard;p=wp+d*hit;q=pc(p);vec3 gn,n,a;float r,ao=1.;vec3 F=vec3(.04);
 float cw=(uAt.x<.5?p.x:p.z)-uAt.y;float s=(uAt.x<.5?fn.x:fn.z);
 if(hit==0.&&!side){gn=fn;bool pos=s>0.;vec3 tc=pos?uT1:uT0;float vv=dmg(q);
  if(uBoard>.5){tex(3.,vec3(p.y*1.0,(uAt.x<.5?p.z:p.x)*.9+floor(p.y/.21)*.37,p.y),vec3(0,1,0),1.7,a,n,r,ao);n=gn;float pl=h1(vec2(floor(p.y/.205+.1),uR.x));a*=tc*(.7+.6*pl);vec2 nl=fract(vec2(q.x/uR.z,q.y/.205+.1))-vec2(.0,.5);float nail=min(length((vec2(q.x-.07,(nl.y)*.205))),length(vec2(uR.z-q.x-.07,nl.y*.205)));a*=mix(.25,1.,smoothstep(.007,.011,nail));}
  else{ float w=smoothstep(1.02,1.0,p.y);float u=uAt.x<.5?p.z:p.x;
   if(p.y<1.){ // panelled dado
    float pw=.62;float fx=abs(fract(u/pw)-.5)*pw,fy=abs(p.y-.52);float ex=.31-fx-.075,ey=.32-fy;float e=min(ex,ey);tex(3.,vec3(u,p.y,u),vec3(0,0,1),1.5,a,n,r,ao);a*=vec3(.30,.175,.11);vec2 gr=ex<ey?vec2(sign(fract(u/pw)-.5),0.):vec2(0.,sign(p.y-.52));float bv=smoothstep(-.004,.004,e)*smoothstep(.034,.022,e);vec3 ta=uAt.x<.5?vec3(0,0,1):vec3(1,0,0);n=normalize(gn+(ta*gr.x+vec3(0,1,0)*gr.y)*bv*.75);ao*=1.-.5*smoothstep(.006,.0,abs(e))-.25*bv;if(p.y>.93){n=normalize(gn+vec3(0,1,0)*(p.y-.965)*22.);}if(p.y<.12){a*=.8;ao*=.6+.4*smoothstep(.0,.03,p.y)*smoothstep(.12,.113,p.y);}r=.38;}
   else{tex(5.,p,gn,1.,a,n,r,ao);a*=tc;float cor=smoothstep(3.06,3.08,p.y);if(cor>0.){a=vec3(.34,.21,.14);n=normalize(gn+vec3(0,1,0)*sin((p.y-3.06)*60.)*.7);r=.4;}ao*=.75+.25*smoothstep(1.,1.05,p.y);F*=1.;}
   float chip=smoothstep(.80,.74,vv+(n3(vec3(q*40.,3.))-.5)*.14);if(chip>0.){vec3 b,m;float r2,a2;float lath=fract(p.y/.045);tex(3.,vec3(u,p.y*3.,u),vec3(0,0,1),2.,b,m,r2,a2);b*=mix(vec3(.12,.08,.05),vec3(.62,.47,.31),smoothstep(.0,.1,lath)*smoothstep(1.,.85,lath));vec3 pl=vec3(.74,.69,.60);float lp=smoothstep(.70,.64,vv+(n3(vec3(q*70.,9.))-.5)*.16);a=mix(a,mix(pl,b,lp),chip);r=mix(r,.9,chip);n=normalize(mix(n,gn,chip));ao*=mix(1.,.8,chip);}
   if(vv<.98)a*=.55+.45*smoothstep(.70,.98,vv);}}
 else{vec2 e=vec2(.02,0);vec2 g=vec2(D(q+e.xy)-D(q-e.xy),D(q+e.yx)-D(q-e.yx));g=-normalize(g+1e-5);if(side&&hit==0.)gn=fn;else gn=uAt.x<.5?vec3(-s*.12,g.y,g.x):vec3(g.x,g.y,-s*.12);gn=normalize(gn);n=gn;float w=cw/T+.5;vec3 b,m;float r2,a2;tex(3.,vec3(cw*3.,q.x*2.+q.y*2.,cw),vec3(0,1,0),2.4,b,m,r2,a2);a=b*vec3(.70,.50,.31);if(uBoard<.5){float ed=min(w,1.-w);float ln=.5+.5*sin(q.y*140.);a=ed<.16?vec3(.72,.67,.58):ed<.3?a*(.45+.7*ln):a*.55;}r=.9;ao=.8;}
 o=vec4(lit(p,gn,n,a,r,F,ao,0.),1);}`;
  const PSFS = HEAD + `in vec3 wp;flat in vec3 fn;uniform vec3 uSun;` + PCOM + `void main(){float w=abs(uAt.x<.5?uSun.x:uSun.z);vec3 d=-uSun*(uAt.z*.5/max(w,.05));if(dmg(pc(wp+d*step(.5,abs(uAt.x<.5?fn.x:fn.z))))<.5)discard;}`;
  const SVS = HEAD + `layout(location=0)in vec3 P;layout(location=3)in vec4 r0;layout(location=4)in vec4 r1;layout(location=5)in vec4 r2;uniform mat4 uVP;void main(){vec4 p=vec4(P,1);gl_Position=uVP*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1);}`;
  const QVS = HEAD + `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
  const SKY_FS = HEAD + `in vec2 uv;out vec4 o;uniform mat4 uIVP;` + NOISE + COMMON + `
void main(){vec4 a=uIVP*vec4(uv*2.-1.,1,1);vec3 d=normalize(a.xyz/a.w-uEye);vec3 c=skyc(d);float az=atan(d.z,d.x);
 if(d.y>.0){vec2 q=d.xz/(d.y+.12);float n=0.,w=.5;vec2 z=q*1.1+uT*.004;for(int i=0;i<5;i++){n+=w*n3(vec3(z,float(i)));z=z*2.1+3.;w*=.5;}float s=max(dot(d,uSun),0.);float cl=smoothstep(.48,.78,n)*smoothstep(0.,.12,d.y);c=mix(c,vec3(1.5,1.15,.95)+vec3(3.,1.7,.8)*pow(s,8.)*(1.-cl*.5),cl*.75);}
 for(int i=2;i>=0;i--){float f=float(i);float h=.028+.036*f+(.03+.02*f)*(n3(vec3(cos(az)*(2.5+f),sin(az)*(2.5+f),f*7.))+.3*n3(vec3(cos(az)*11.,sin(az)*11.,f)))-.02;float m=smoothstep(h+.0015,h-.0015,d.y);vec3 hc=mix(vec3(.16,.19,.12),skyc(vec3(d.x,.05,d.z)),.38+.24*f);c=mix(c,hc,m);}
 float s=dot(d,uSun);c+=vec3(60.,38.,20.)*smoothstep(.99985,.99996,s)+vec3(2.6,1.4,.6)*pow(max(s,0.),420.);o=vec4(c,1);}`;
  const VOL_FS = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D sD;uniform mat4 uIVP;uniform float uF;` + NOISE + COMMON + `
vec3 W(vec2 u,float z){vec4 a=uIVP*vec4(vec3(u,z)*2.-1.,1);return a.xyz/a.w;}
void main(){float z=texture(sD,uv).r;vec3 p=W(uv,z);vec3 r=p-uEye;float L=length(r);vec3 d=r/L;float gun=step(z,.0499);
 float ao=1.;if(z<1.&&gun<.5){vec2 px=1./vec2(textureSize(sD,0));vec3 a=W(uv+vec2(px.x,0),texture(sD,uv+vec2(px.x,0)).r)-p,a2=p-W(uv-vec2(px.x,0),texture(sD,uv-vec2(px.x,0)).r),b=W(uv+vec2(0,px.y),texture(sD,uv+vec2(0,px.y)).r)-p,b2=p-W(uv-vec2(0,px.y),texture(sD,uv-vec2(0,px.y)).r);if(dot(a2,a2)<dot(a,a))a=a2;if(dot(b2,b2)<dot(b,b))b=b2;vec3 n=normalize(cross(a,b));if(dot(n,d)>0.)n=-n;float s=0.;float ph=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float R=.42;for(int i=0;i<10;i++){float t=(float(i)+.5)/10.,g=ph+float(i)*2.4;vec2 u=uv+vec2(cos(g),sin(g)*1.7)*R*t*.55/max(L,.6);float zz=texture(sD,u).r;if(zz<.05)continue;vec3 q=W(u,zz)-p;float l=length(q);s+=max(dot(q/l,n)-.12,0.)*smoothstep(R*1.6,R*.3,l);}ao=clamp(1.-s*.17,.0,1.);}
 float M=min(L,26.);const int N=26;float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uF*.618);vec3 acc=vec3(0);float mu=dot(d,uSun);float ph=.35+1.9*pow(max(.5+.5*mu,0.),7.);float ts=float(textureSize(sSh,0).x);
 for(int i=0;i<N;i++){float t=(float(i)+j)/float(N);t=t*t*M;float dt=2.*sqrt(t/M)*M/float(N);vec3 q=uEye+d*t;bool in_=q.x>-.2&&q.x<21.2&&q.z>-.2&&q.z<13.2&&q.y<3.25;float den=in_?.075*(.65+.7*n3(q*1.7+vec3(uT*.05,-uT*.03,uT*.04))):.0035;vec3 s=(uSM*vec4(q,1)).xyz*.5+.5;float sh=texture(sSh,vec3(s.xy,s.z-.0007));acc+=(uSunC*sh*ph*.24+irr(q,vec3(0,1,0))*.06)*den*dt;}
 for(int i=0;i<9;i++){vec3 q=uL[i].xyz-uEye;float b=dot(q,d),h=sqrt(max(dot(q,q)-b*b,1e-4));float g=(atan((L-b)/h)-atan(-b/h))/h;acc+=uLc[i]*g*.0011*step(b-.4,L);}
 for(int i=0;i<6;i++){if(uD[i].w<=0.)continue;vec3 q=uD[i].xyz-uEye;float b=dot(q,d),h=sqrt(max(dot(q,q)-b*b,2e-3));acc+=uDc[i]*(atan((L-b)/h)-atan(-b/h))/h*.00022;}
 o=vec4(acc,ao);}`;
  const DOWN_FS = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D A;uniform float uK;void main(){vec2 p=1./vec2(textureSize(A,0));vec3 c=texture(A,uv).rgb*4.;for(int i=0;i<4;i++){vec2 s=vec2(i&1,i>>1)*2.-1.;vec3 q=texture(A,uv+s*p).rgb;c+=q;}c/=8.;if(uK>0.){c=min(c,vec3(30.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.0,4.5,l);}o=vec4(c,1);}`;
  const UP_FS = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D A;void main(){vec2 p=1./vec2(textureSize(A,0));vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 s=vec2(i&1,i>>1)*2.-1.;c+=texture(A,uv+s*p*.5).rgb*2.;c+=texture(A,uv+(i<2?vec2(s.x,0):vec2(0,s.x==0.?1.:float(i*2-5)))*p).rgb;}o=vec4(c/12.,1);}`;
  const COMP_FS = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D A,V,B,sD;uniform float uExp,uT,uHurt,uSat,uFl,uWB;` + NOISE + `
float ln(float z){return .06/(1.0003-z);}
vec3 tm(vec3 x){x=mat3(.842,.0424,.0424,.0784,.878,.0784,.0792,.0792,.879)*x;x=clamp((log2(max(x,1e-6))+12.47)/16.5,0.,1.);vec3 a=x*x,b=a*a;x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;x=pow(max(x,0.),vec3(1.38))*1.09;float l=dot(x,vec3(.2126,.7152,.0722));x=l+(x-l)*1.22;x=mat3(1.1968,-.0528,-.0529,-.098,1.1519,-.098,-.099,-.0989,1.1511)*x;return clamp(x,0.,1.);}
void main(){vec3 c=texture(A,uv).rgb;vec2 p=1./vec2(textureSize(V,0));float z=ln(texture(sD,uv).r);vec4 s=vec4(0);float w=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 u=uv+(vec2(x,y)-.5)*p;float q=ln(texture(sD,u).r);float k=1./(1e-3+abs(q-z)/(z*.05+.01));k=min(k,4.);s+=texture(V,u)*k;w+=k;}s/=w;
 float l=dot(c,vec3(.3,.6,.1));c*=mix(mix(s.a,s.a*s.a,.5),1.,clamp(l*.18,0.,.75));c+=s.rgb;c+=texture(B,uv).rgb*.085;vec2 q=uv-.5;c*=1.-dot(q,q)*.62;c*=uExp*mix(vec3(1),vec3(.86,1.,1.30),uWB);c+=uFl;c=tm(c);
 float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,uSat);c=mix(c,c*vec3(1.25,.55,.42),uHurt*smoothstep(.15,.75,length(q)));c+=(h1(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018;o=vec4(c,dot(c,vec3(.299,.587,.114)));}`;
  const FX_FS = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D A;void main(){vec2 p=1./vec2(textureSize(A,0));vec4 m=texture(A,uv);float a=texture(A,uv+vec2(-.5,-.5)*p).a,b=texture(A,uv+vec2(.5,-.5)*p).a,c=texture(A,uv+vec2(-.5,.5)*p).a,d=texture(A,uv+vec2(.5,.5)*p).a;float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
 vec3 sh=m.rgb*1.6-(texture(A,uv+vec2(p.x,0)).rgb+texture(A,uv-vec2(p.x,0)).rgb+texture(A,uv+vec2(0,p.y)).rgb+texture(A,uv-vec2(0,p.y)).rgb)*.15;if(hi-lo<max(.04,hi*.12)){o=vec4(sh,1);return;}vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.0078));g=clamp(g*k,-8.,8.)*p;vec3 A1=.5*(texture(A,uv-g/6.).rgb+texture(A,uv+g/6.).rgb),B1=A1*.5+.25*(texture(A,uv-g*.5).rgb+texture(A,uv+g*.5).rgb);float l=dot(B1,vec3(.299,.587,.114));o=vec4(l<lo||l>hi?A1:B1,1);}`;
  const PAR_VS = HEAD + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec2 c;uniform mat4 uVP;uniform vec3 uX,uY;out vec2 q;out vec4 col;flat out float k;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float s=sin(c.x),t=cos(c.x);vec2 r=vec2(q.x*t-q.y*s,q.x*s+q.y*t)*a.w;col=b;k=c.y;gl_Position=uVP*vec4(a.xyz+uX*r.x+uY*r.y,1);}`;
  const PAR_FS = HEAD + `in vec2 q;in vec4 col;flat in float k;out vec4 o;` + NOISE + `void main(){float d=length(q);if(d>1.)discard;float a;if(k<.5)a=pow(1.-d,2.);else if(k<1.5)a=(1.-d*d)*smoothstep(.25,.75,n3(vec3(q*1.8+col.a*9.,k*7.+col.r*5.))*(1.3-d));else{float t=atan(q.y,q.x);a=pow(max(1.-d,0.),1.4)*(.35+.9*pow(abs(sin(t*3.+1.)),6.));}o=k>.5&&k<1.5?vec4(col.rgb*a*col.a,a*col.a):vec4(col.rgb*a*col.a,0.);}`;

  // ---- small matrix kit, column major
  const m4 = G.m4 = {
    persp(f, a, n, r) { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    view(e, x, y, z) { const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, e), -d(y, e), -d(z, e), 1]; },
    inv(m) { const a = m, o = []; const b = [a[0] * a[5] - a[1] * a[4], a[0] * a[6] - a[2] * a[4], a[0] * a[7] - a[3] * a[4], a[1] * a[6] - a[2] * a[5], a[1] * a[7] - a[3] * a[5], a[2] * a[7] - a[3] * a[6], a[8] * a[13] - a[9] * a[12], a[8] * a[14] - a[10] * a[12], a[8] * a[15] - a[11] * a[12], a[9] * a[14] - a[10] * a[13], a[9] * a[15] - a[11] * a[13], a[10] * a[15] - a[11] * a[14]]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]); return [(a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d, (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d, (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d, (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d, (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d, (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d, (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d, (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d, (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d, (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d, (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d, (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d, (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d, (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d, (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d, (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d]; }
  };

  G.Renderer = class {
    constructor(cv, meshes) {
      const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This browser has no WebGL2.');
      this.cv = cv; gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); this.an = gl.getExtension('EXT_texture_filter_anisotropic');
      const P = (v, f) => { const p = gl.createProgram(), sh = []; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); sh.push(q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + sh.map(q => gl.getShaderInfoLog(q)).join('') + gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); } return { p, u }; };
      this.pr = { main: P(VS, FS), wall: P(PVS, PFS), wallS: P(PVS, PSFS), shadow: P(SVS, HEAD + 'void main(){}'), sky: P(QVS, SKY_FS), vol: P(QVS, VOL_FS), down: P(QVS, DOWN_FS), up: P(QVS, UP_FS), comp: P(QVS, COMP_FS), fx: P(QVS, FX_FS), par: P(PAR_VS, PAR_FS) };
      this.empty = gl.createVertexArray();
      this.textures(P); this.light(); this.shadowMap(); this.meshes = {};
      for (const k in meshes) this.meshes[k] = this.mesh(meshes[k]);
      this.setInst('world', [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 1);
      this.walls(); this.parts(); this.w = 0; this.frame = 0;
    }
    textures(P) {
      const gl = this.gl, S = this.small() ? 512 : 1024, N = 10, a = P(QVS, TEX_FS), b = P(QVS, NRM_FS);
      const arr = f => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, f, S, S, N); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
      this.tA = arr(gl.RGBA8); this.tN = arr(gl.RGBA8); const t0 = this.tex2(S, S, gl.RGBA8), t1 = this.tex2(S, S, gl.RGBA8); const f = gl.createFramebuffer(), g = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t0, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t1, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, S, S); gl.bindVertexArray(this.empty); gl.disable(gl.DEPTH_TEST);
      const ns = [2.2, 1.6, 3.2, 1.2, 2.2, 1.3, 1.2, 3, 1.4, 3];
      for (let k = 0; k < N; k++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.useProgram(a.p); gl.uniform1i(a.u.k, k); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tA); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, 0, 0, S, S);
        gl.bindFramebuffer(gl.FRAMEBUFFER, g); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tN, 0, k); gl.useProgram(b.p); this.bind(0, gl.TEXTURE_2D, t0, b.u.A); this.bind(1, gl.TEXTURE_2D, t1, b.u.B); gl.uniform1f(b.u.s, ns[k] * S / 1024); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      for (const t of [this.tA, this.tN]) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
      gl.deleteTexture(t0); gl.deleteTexture(t1); gl.deleteFramebuffer(f); gl.deleteFramebuffer(g);
    }
    small() { return /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent); }
    tex2(w, h, f, near) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); const q = near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, q); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, q); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    bind(i, k, t, u) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); if (u !== undefined) gl.uniform1i(u, i); }
    light() {
      const gl = this.gl, b = Uint8Array.from(atob(G.light.data), c => c.charCodeAt(0)), [x, y, z] = L.probe.size, n = x * y * z; this.probe = [];
      for (let k = 0; k < 3; k++) { const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const j = i * 12 + k * 4, c = (b[j] / 255) ** 2 * G.light.max; d[i * 4] = c; for (let m = 1; m < 4; m++) d[i * 4 + m] = (b[j + m] - 127.5) / 127.5 * 2 * c * .8; } const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, x, y, z, 0, gl.RGBA, gl.FLOAT, d); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, a, v); this.probe.push(t); }
    }
    shadowMap() {
      const gl = this.gl, S = this.ss = this.small() ? 2048 : 3072, t = this.tS = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
      this.fS = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]);
      const z = L.sun, c = [10.5, 1.2, 6.5], x = [z[2], 0, -z[0]], l = Math.hypot(...x); x[0] /= l; x[2] /= l; const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], e = c.map((v, i) => v + z[i] * 30), R = 14.5, Ry = 9; this.sm = m4.mul([1 / R, 0, 0, 0, 0, 1 / Ry, 0, 0, 0, 0, -1 / 30, 0, 0, 0, -1, 1], m4.view(e, x, y, z));
    }
    mesh(m) {
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const v = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); const I = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, I); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(3 + k, 1); } return { vao, I, n: m.n, c: 0, cap: 0 };
    }
    // each instance: three rows of the transform, then fx (crack, ink or skin, pattern space, glow)
    setInst(k, data, n) { const gl = this.gl, m = this.meshes[k]; m.c = n; if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, m.I); const d = data instanceof Float32Array ? data : new Float32Array(data); if (n > m.cap) { m.cap = Math.ceil(n * 1.5); gl.bufferData(gl.ARRAY_BUFFER, m.cap * 64, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 16); }
    walls() {
      const gl = this.gl, W = 2048, H = 1024; this.mask = new Uint8Array(W * H); this.mw = W; const v = [], ps = L.panels; let x = 2, y = 2, rh = 0;
      for (const p of ps) { p.ppm = p.board ? 112 : 64; p.w = p.b - p.a; p.h = p.y1 - p.y0; p.pw = Math.ceil(p.w * p.ppm); p.ph = Math.ceil(p.h * p.ppm); }
      for (const p of [...ps].sort((a, b) => b.ph - a.ph)) { if (x + p.pw + 2 > W) { x = 2; y += rh + 3; rh = 0; } p.x = x; p.y = y; x += p.pw + 3; rh = Math.max(rh, p.ph); if (y + p.ph > H) throw new Error('wall atlas full'); }
      for (const p of ps) { p.first = v.length / 6; const t = p.t / 2, q = (a, b, c, d, n) => { for (const s of [a, b, c, a, c, d]) v.push(...s, ...n); }; const X = p.ax === 'x', f = (w, u, y) => X ? [p.at + w, y, u] : [u, y, p.at + w], n = (w, u, y) => X ? [w, y, u] : [u, y, w];
        for (const s of [-1, 1]) q(f(s * t, p.a, p.y0), f(s * t, p.b, p.y0), f(s * t, p.b, p.y1), f(s * t, p.a, p.y1), n(s, 0, 0)); }
      this.wv = gl.createVertexArray(); gl.bindVertexArray(this.wv); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      this.tM = this.tex2(W, H, gl.R8); this.resetWalls();
    }
    resetWalls() {
      for (const p of L.panels) for (let j = 0; j < p.ph; j++) for (let i = 0; i < p.pw; i++) {
        const u = i / p.ppm, y = j / p.ppm; let v = 255;
        if (p.board) { const k = Math.floor(y / .205 + .1), s = Math.sin(k * 5.3 + p.a * 7) * .012; const f = ((y + s * (u / p.w - .5) * 2) / .205 + .1); const e = Math.min(f - Math.floor(f), Math.ceil(f) - f) * .205; if (e < .007 + .006 * Math.abs(Math.sin(k * 3.1 + p.at))) v = 0; }
        for (const h of p.holes) if (u + p.a > h.a && u + p.a < h.b && y + p.y0 < h.y1) v = 0;
        this.mask[(p.y + j) * this.mw + p.x + i] = v;
      }
      this.pushMask(0, 0, this.mw, this.mask.length / this.mw);
    }
    pushMask(x, y, w, h) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tM); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, this.mw); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, this.mask); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); }
    solid(p, u, y) { const i = (u - p.a) * p.ppm | 0, j = (y - p.y0) * p.ppm | 0; return i >= 0 && j >= 0 && i < p.pw && j < p.ph && this.mask[(p.y + j) * this.mw + p.x + i] >= 128; }
    // open a hole of radius r; returns how many cells it cleared
    punch(p, u, y, r) {
      const cx = (u - p.a) * p.ppm, cy = (y - p.y0) * p.ppm, R = r * p.ppm, E = Math.ceil(R * 1.75) + 1, sx = p.board ? .5 : 1; let x0 = Math.max(0, Math.floor(cx - E / sx)), x1 = Math.min(p.pw - 1, Math.ceil(cx + E / sx)), y0 = Math.max(0, Math.floor(cy - E)), y1 = Math.min(p.ph - 1, Math.ceil(cy + E)), n = 0; if (x1 < x0 || y1 < y0) return 0; const s = Math.random() * 9;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = (i - cx) * sx, dy = j - cy, a = Math.atan2(dy, dx); let d = Math.hypot(dx, dy) / R; d += .16 * Math.sin(a * 5 + s) + .10 * Math.sin(a * 11 + s * 3) + (Math.random() - .5) * .08; const v = d < 1 ? Math.max(0, d * d) * 127 : Math.min(255, 128 + (d - 1) * 190), k = (p.y + j) * this.mw + p.x + i; if (v < this.mask[k]) { if (this.mask[k] >= 128 && v < 128) n++; this.mask[k] = v; } }
      this.pushMask(p.x + x0, p.y + y0, x1 - x0 + 1, y1 - y0 + 1); return n;
    }
    parts() { const gl = this.gl; this.pmax = 700; this.pd = new Float32Array(this.pmax * 10); this.pv = gl.createVertexArray(); gl.bindVertexArray(this.pv); this.pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, this.pd.byteLength, gl.DYNAMIC_DRAW); [[4, 0], [4, 16], [2, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); }); this.pn = 0; }
    size(w, h) {
      if (this.w === w && this.h === h) return; const gl = this.gl; this.w = w; this.h = h; for (const t of this.rt || []) gl.deleteTexture(t); for (const f of this.rf || []) gl.deleteFramebuffer(f); this.rt = []; this.rf = [];
      const mk = (w, h, f, d) => { const t = this.tex2(w, h, f); this.rt.push(t); const b = gl.createFramebuffer(); this.rf.push(b); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return { t, b, w, h }; };
      this.dep = this.tex2(w, h, gl.DEPTH_COMPONENT24, true); this.rt.push(this.dep); this.hdr = mk(w, h, gl.RGBA16F, this.dep); this.vol = mk(Math.ceil(w / 2), Math.ceil(h / 2), gl.RGBA16F); this.ldr = mk(w, h, gl.RGBA8); this.bl = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bl.push(mk(a, b, gl.RGBA16F)); }
    }
    common(pr, S) {
      const gl = this.gl, u = pr.u; gl.useProgram(pr.p); gl.uniform3fv(u.uEye, S.eye); gl.uniform3fv(u.uSun, L.sun); gl.uniform3fv(u.uSunC, [24, 16.6, 9.6]); gl.uniformMatrix4fv(u.uSM, false, this.sm); gl.uniform1f(u.uT, S.t);
      this.bind(0, gl.TEXTURE_2D, this.tS, u.sSh); this.bind(1, gl.TEXTURE_3D, this.probe[0], u.sP0); this.bind(2, gl.TEXTURE_3D, this.probe[1], u.sP1); this.bind(3, gl.TEXTURE_3D, this.probe[2], u.sP2); this.bind(4, gl.TEXTURE_2D_ARRAY, this.tA, u.sA); this.bind(5, gl.TEXTURE_2D_ARRAY, this.tN, u.sN); gl.uniform3fv(u.uPmin, L.probe.min); gl.uniform3fv(u.uPsz, L.probe.size);
      const fl = i => 1 + .07 * Math.sin(S.t * 9 + i * 2.1) * Math.sin(S.t * 5.7 + i); if (!this.la) { this.la = { p: L.lamps.flatMap(l => [...l.p, l.r]), a: L.lamps.flatMap(l => l.lo), b: L.lamps.flatMap(l => l.hi) }; }
      gl.uniform4fv(u.uL, this.la.p); gl.uniform3fv(u.uLa, this.la.a); gl.uniform3fv(u.uLb, this.la.b); gl.uniform3fv(u.uLc, L.lamps.flatMap((l, i) => l.c.map(v => v * fl(i) * (l.kind === 'ember' ? S.ember : 1))));
      const d = new Float32Array(24), c = new Float32Array(18); S.lights.slice(0, 6).forEach((l, i) => { d.set([...l.p, l.r], i * 4); c.set(l.c, i * 3); }); gl.uniform4fv(u.uD, d); gl.uniform3fv(u.uDc, c); return u;
    }
    wallU(u, p) { const gl = this.gl; gl.uniform4f(u.uR, p.a, p.y0, p.w, p.h); gl.uniform4f(u.uAt, p.ax === 'x' ? 0 : 1, p.at, p.t, p.ppm); gl.uniform4f(u.uQ, p.x, p.y, 0, 0); }
    // S: eye, vp, gunVP, t, lights, ember, order (dynamic mesh names), gun (viewmodel names), hurt, sat, exposure
    render(S) {
      const gl = this.gl, pr = this.pr; this.frame++; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.depthRange(0, 1);
      const draw = k => { const m = this.meshes[k]; if (!m.c) return; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, m.c); };
      // sun depth
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS); gl.viewport(0, 0, this.ss, this.ss); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pr.shadow.p); gl.uniformMatrix4fv(pr.shadow.u.uVP, false, this.sm); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); draw('world'); for (const k of S.order) if (k !== 'mark' && k !== 'shell') draw(k);
      gl.disable(gl.CULL_FACE); let u = pr.wallS.u; gl.useProgram(pr.wallS.p); gl.uniformMatrix4fv(u.uVP, false, this.sm); gl.uniform3fv(u.uSun, L.sun); this.bind(6, gl.TEXTURE_2D, this.tM, u.sM); gl.bindVertexArray(this.wv); for (const p of L.panels) { this.wallU(u, p); gl.drawArrays(gl.TRIANGLES, p.first, 12); } gl.disable(gl.POLYGON_OFFSET_FILL);
      // scene
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.b); gl.viewport(0, 0, this.w, this.h); gl.clear(gl.DEPTH_BUFFER_BIT); const ivp = m4.inv(S.vp);
      gl.depthRange(.05, 1);
      u = this.common(pr.wall, S); gl.uniformMatrix4fv(u.uVP, false, S.vp); this.bind(6, gl.TEXTURE_2D, this.tM, u.sM); gl.bindVertexArray(this.wv);
      for (const p of L.panels) { this.wallU(u, p); gl.uniform3fv(u.uT0, p.tint[0]); gl.uniform3fv(u.uT1, p.tint[1]); gl.uniform1f(u.uBoard, p.board ? 1 : 0); const s = (p.ax === 'x' ? S.eye[0] : S.eye[2]) > p.at ? 6 : 0; gl.drawArrays(gl.TRIANGLES, p.first + s, 6); }
      gl.enable(gl.CULL_FACE); u = this.common(pr.main, S); gl.uniformMatrix4fv(u.uVP, false, S.vp); draw('world'); gl.disable(gl.CULL_FACE); for (const k of S.order) draw(k); gl.enable(gl.CULL_FACE);
      gl.depthRange(0, .045); gl.uniformMatrix4fv(u.uVP, false, S.gunVP); for (const k of S.gun) draw(k);
      gl.depthRange(1, 1); u = this.common(pr.sky, S); gl.uniformMatrix4fv(u.uIVP, false, ivp); gl.bindVertexArray(this.empty); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthRange(.05, 1);
      if (this.pn) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.useProgram(pr.par.p); u = pr.par.u; gl.uniformMatrix4fv(u.uVP, false, S.vp); gl.uniform3fv(u.uX, S.right); gl.uniform3fv(u.uY, S.up); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pd, 0, this.pn * 10); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.pn); gl.disable(gl.BLEND); }
      gl.depthRange(0, 1); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      const pass = (t, p, f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.b : null); gl.viewport(0, 0, t ? t.w : this.cv.width, t ? t.h : this.cv.height); gl.useProgram(p.p); f(p.u); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      // the depth buffer uses .05..1 for the world; undo that in the inverse
      const fixZ = m4.mul(ivp, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 / .95, 0, 0, 0, -.05 / .95, 1]);
      this.common(pr.vol, S); pass(this.vol, pr.vol, u => { this.bind(7, gl.TEXTURE_2D, this.dep, u.sD); gl.uniformMatrix4fv(u.uIVP, false, fixZ); gl.uniform1f(u.uF, S.still ? 0 : this.frame % 8); });
      let src = this.hdr; this.bl.forEach((t, i) => { pass(t, pr.down, u => { this.bind(0, gl.TEXTURE_2D, src.t, u.A); gl.uniform1f(u.uK, i ? 0 : 1); }); src = t; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = this.bl.length - 1; i > 0; i--) pass(this.bl[i - 1], pr.up, u => this.bind(0, gl.TEXTURE_2D, this.bl[i].t, u.A)); gl.disable(gl.BLEND);
      pass(this.ldr, pr.comp, u => { this.bind(0, gl.TEXTURE_2D, this.hdr.t, u.A); this.bind(1, gl.TEXTURE_2D, this.vol.t, u.V); this.bind(2, gl.TEXTURE_2D, this.bl[0].t, u.B); this.bind(3, gl.TEXTURE_2D, this.dep, u.sD); gl.uniform1f(u.uExp, S.exp); gl.uniform1f(u.uWB, S.wb); gl.uniform1f(u.uT, S.t); gl.uniform1f(u.uHurt, S.hurt); gl.uniform1f(u.uSat, S.sat); gl.uniform1f(u.uFl, S.flash || 0); });
      pass(null, pr.fx, u => this.bind(0, gl.TEXTURE_2D, this.ldr.t, u.A));
    }
  };
})();
