'use strict';
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
`;
// light of a glowing body at T kelvin, as linear RGB with the white of 6500 K, brightness left to the caller
const BB=`
vec3 bb(float T){T=clamp(T,900.,12000.);vec3 l=vec3(610.,549.,466.);vec3 p=pow(l,vec3(-5.))/(exp(vec3(1.4387769e7)/(l*T))-1.);
 vec3 w=pow(l,vec3(-5.))/(exp(vec3(1.4387769e7)/(l*6500.))-1.);p/=w;return p/max(p.r,max(p.g,p.b));}
// carbon cooling by its own light: T^-3 grows evenly with time
float cool(float age){return 6500.*pow(1.+170.*age,-1./3.);}
// water drops send white light back split: 42.34 deg red, 42.0 green, 40.9 blue, and a second weaker bow
vec3 bow(float a){vec3 d=(vec3(a)-vec3(.7390,.7318,.7135))/.030;vec3 e=(vec3(a)-vec3(.8800,.8930,.9200))/.042;return exp(-d*d)+.43*exp(-e*e);}
`;
const DENS=`
float n1(vec3 p){return textureLod(N,p,0.).r;}
float dens(vec3 p,float r,out float fire,out float dust,float det){
 vec3 d=p/r;float l=log(r)+z;float c=d.y,ac=abs(c);
 float up=smoothstep(.12,.95,ac+.16*sin(l*1.7+c*2.));float disc=exp(-c*c*17.);
 // twist: the arms are log spirals set at 53.13 degrees; the two halves turn the same way round but lean apart
 float tw=.75*l+.30*c;float cs=cos(tw),sn=sin(tw);vec3 q=vec3(cs*d.x+sn*d.z,c,-sn*d.x+cs*d.z);
 // hot gas leaves along the axis, cool gas comes back in between
 float f=.050*(up*1.4-disc*1.1)*time;
 vec3 a1=vec3(.131,.217,.089),a2=vec3(-.173,.061,.197);
 vec3 w=vec3(n1(q*.33+a2*l*1.1+.3),n1(q*.36+a1*l*1.0+.7),n1(q*.30-a2*l*.9+.1))-.5;
 float A=n1(q*.52+a1*(l*2.3-f)+w*.30);
 float B=n1(q*1.31+a2*(l*5.6-f*2.2)+w*.55+.41);
 float C=.5,D=.5;if(det>0.){C=n1(q*3.3+a1*(l*14.-f*4.)+w*1.1+.17);D=n1(q*8.1+a2*(l*34.-f*7.)+w*2.3+.77);}
 float fb=.5+(A*.36+B*.26+C*.21+D*.17-.5)*2.45;
 // two arms on one half, a third fainter one on the other: balanced, never mirrored
 float ph=atan(d.z,d.x)-1.333*l;float side=.5+.5*sin(2.*ph+2.6*A);side=mix(side,.5+.5*sin(3.*ph+1.),.35+.25*c);
 float open=.22+.34*up*(.75+.25*sign(c)*0.+.18*c)+.34*disc*(.35+side);
 float g=smoothstep(.74-open*.55,1.12-open*.30,fb);g*=.35+1.3*C;
 fire=g*up*(.35+1.2*B*B);
 float rib=1.-abs(2.*n1(q*.86+a2*(l*3.4-f*1.5)+w*.85+.63)-1.);float r2=1.-abs(2.*C-1.);
 dust=smoothstep(.70,.98,rib*.80+r2*.20)*(.10+disc*1.5+.22*up)*(.4+1.2*D);
 return g*(.30+.45*up+.75*disc);}
`;
const QUAD=HEAD+`out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
// The gas. Its pattern lives in the logarithm of distance, so every scale carries the same amount of detail and there is no smallest or largest.
const GAS=HEAD+BB+`
in vec2 uv;out vec4 o;uniform sampler3D N;uniform sampler2D prev;uniform vec2 res;uniform vec3 cam;uniform mat3 view;uniform float fov,z,time,frame,pulse,keep,steps;uniform mat3 lean;
`+DENS+`
void main(){
 vec2 s=(uv*2.-1.)*vec2(res.x/res.y,1.)*fov;vec3 rd=normalize(view*vec3(s,-1.));vec3 ro=cam;
 float tc=-dot(ro,rd);float b=sqrt(max(1e-6,dot(ro,ro)-tc*tc));b=max(b,.004);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+frame*.61803399);
 float s0=asinh((.02-tc)/b),s1=asinh((5.5-tc)/b);float ds=(s1-s0)/steps;
 vec3 col=vec3(0.);float T=1.;float Tc=1.;
 for(int i=0;i<64;i++){if(float(i)>=steps||T<.015)break;
  float u=s0+(float(i)+j)*ds;float t=tc+b*sinh(u);float dt=b*cosh(u)*ds;vec3 p=ro+rd*t;float r=length(p);
  vec3 pl=lean*p;float fire,dust;float g=dens(pl,r,fire,dust,1.);
  float edge=smoothstep(.92,.16,r)+.028*smoothstep(5.2,2.,r);float inv=1./(r+.02);
  float near=smoothstep(.10,.55,t);
  float ff=fire*edge,dd=dust*edge*near;float sig=(g*edge*near*.55+dd*6.)*inv;
  // one light, in the middle: a look back toward it for shade
  float f2,d2;float gs=dens(pl*.62,r*.62,f2,d2,0.);float lit=exp(-(gs*.6+d2*2.6)*1.0);
  vec3 back=-rd;float ang=acos(clamp(dot(normalize(p),rd),-1.,1.));float hg=.45+.9*pow(max(0.,dot(normalize(p),rd)*.5+.5)*1.,2.)*0.+.55*pow(1.-ang/3.14159,3.)*2.2;
  float age=clamp(r*.62,0.,1.6);vec3 hot=bb(cool(age*age*2.6+.002));
  float wave=exp(-pow((log(r)-pulse)/.20,2.));
  vec3 em=hot*ff*(9.*inv*inv/(1.+.10*inv*inv)+wave*20.*inv);
  // the smallest grains throw blue light aside, big ones keep it white
  vec3 sc=mix(vec3(.22,.45,1.),vec3(1.,.90,.80),clamp(dd*1.2+.25*fire,0.,1.))*(g*.95+dd*.30)*edge*lit*hg*(8.*inv*inv/(1.+.16*inv*inv)+.10+wave*9.);
  sc+=bow(3.14159-ang)*g*edge*lit*.42*inv/(1.+.4*inv);
  // cooled carbon taking in oxygen again glows rose where it is dense
  float knot=smoothstep(.74,.92,n1(pl/r*1.4+vec3(.31,.17,.43)*(log(r)+z)*3.1)+.22*g);sc+=vec3(1.,.20,.30)*knot*g*edge*7.*inv/(1.+.3*inv);
  vec3 S=(em+sc)*near;float a=exp(-sig*dt);
  col+=T*S*dt*(sig*dt>1e-4?(1.-a)/(sig*dt):1.);T*=a;if(t<tc)Tc=T;}
 // the middle itself, where everything meets: white, softened by whatever drifts in front of it
 float bb_=b*b;float beat=1.+.06*sin(time*.83)+.05*sin(time*1.343);col+=vec3(1.,.985,.96)*beat*mix(.35,1.,Tc)*(.0030/(bb_+.00030)*exp(-b*5.));
 vec4 n=vec4(col,Tc);n=min(n,vec4(60.));vec4 pv=texture(prev,uv);o=mix(n,pv,keep);if(any(isnan(o))||any(isinf(o)))o=vec4(0.,0.,0.,1.);}`;
const PV=HEAD+BB+`uniform sampler3D N;`+'uniform float z,time;'+DENS+`
layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform mat3 view,lean;uniform vec3 cam;uniform float fov,pulse,px,vz;uniform vec2 res;uniform sampler2D tab;out vec4 c;out float vis;out float sz;
float U(float x){x=fract(x)*255.;int i=int(x);return mix(texelFetch(tab,ivec2(i,0),0).r,texelFetch(tab,ivec2(min(i+1,255),0),0).r,fract(x));}
mat3 ry(float t){float s=sin(t),k=cos(t);return mat3(k,0,-s,0,1,0,s,0,k);}
const float W=5.6;
void main(){float lr=mod(a.x*W-z,W)-W+1.15;float R=exp(lr);float ends=smoothstep(1.15,.45,lr)*smoothstep(1.15-W,2.1-W,lr);
 vec3 p;float br;vec3 col;float ph=fract(a.y+time*(.020+.030*b.y));float kind=a.w;float w=1.;
 if(kind<.42){ // figure eight: out through one half, back, through the middle, out through the other
  float h=ph*2.;float half_=floor(h);float f=fract(h);float u=3.14159265*(U(f)+half_);
  float k=mix(.20,.80,b.x);float ax=sin(u),la=k*sin(2.*u);
  float tilt=(b.z-.5)*.9;p=vec3(la,ax*cos(tilt),ax*sin(tilt)*.6);p=ry(a.z*6.2831853+time*.03+.75*lr)*p*R;
  p+=R*.13*(vec3(b.w,fract(b.w*7.13),fract(b.w*13.7))-.5)*abs(ax);
  float age=f*mix(.5,1.,b.y);float T=cool(age*(.25+R*.8));col=bb(T);float e=pow(T/6500.,3.0);br=.18+3.2*e;w=.8;
  float wave=exp(-pow((log(length(p)+1e-4)-pulse)/.16,2.));br+=wave*7.;col=mix(col,vec3(1.),wave*.7);
 }else if(kind<.66){ // cool carbon falling back in along the middle
  float f=1.-ph;float r=pow(max(f,1e-4),2./3.);float th=a.z*6.2831853-1.333*log(r+.02)+time*.03+.75*lr;
  p=vec3(cos(th)*r,(b.x-.5)*(.05+.30*r*r)+(b.w-.5)*.12*r,sin(th)*r)*R;
  float d=length(p);col=mix(vec3(.62,.78,1.),vec3(1.,.86,.70),b.z);br=.30+.30/(1.+6.*d*d);w=smoothstep(0.,.12,ph);
 }else{ // the wide field, slowly turning
  float y=b.x*2.-1.;y=mix(y,y*y*y,.35);float q=sqrt(1.-y*y);float th=a.z*6.2831853+time*.006*(1.+b.y);p=vec3(cos(th)*q,y,sin(th)*q)*R*1.6;
  float T=mix(3000.,10500.,b.z*b.z);col=bb(T);br=.22+.9*pow(b.y,7.);}
 float rr=length(p);if(kind<.66){float fi,du;float g=dens(p/rr*rr,rr,fi,du,1.);br*=(.22+2.6*g)*(1.-.75*clamp(du,0.,1.));}else br*=.75;p=transpose(lean)*p;vec3 q=(p-cam)*view;float dz=-q.z;
 if(dz<.03){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;c=vec4(0.);vis=0.;sz=1.;return;}
 vec3 dir=normalize(p-cam);float ang=acos(clamp(dot(-normalize(p),dir),-1.,1.));
 if(b.w>.55)col+=bow(ang)*1.7*step(kind,.66); // a share of them are water drops
 gl_Position=vec4(q.x/(fov*res.x/res.y)/dz,q.y/fov/dz,0.,1.);
 float rad=.00042+.0021*pow(b.w,30.)+.00025*b.y;float s=rad/dz/fov*res.y*.9;float bok=.0016*max(0.,1./dz-2.5)*res.y*.16;
 float full=max(s,1.15*px);float tot=min(full+bok*.55,20.*px);sz=tot;gl_PointSize=tot*2.;
 float flux=(s*s+.30*px*px)/(tot*tot);float nearf=smoothstep(.03,.22,dz);
 vis=smoothstep(.0,.05,length(p-cam)-length(cam));c=vec4(col*br*ends*w*min(flux,2.4)*nearf*2.4*(rr/(rr+.16)),1.);}`;
const PF=HEAD+`in vec4 c;in float vis,sz;out vec4 o;uniform sampler2D gas;uniform vec2 res;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;float f=sz<3.?exp(-r*2.2):exp(-r*5.)+.10*(1.-r);float T=texture(gas,gl_FragCoord.xy/res).a;o=vec4(c.rgb*f*mix(1.,T,vis),1.);}`;
const TRAIL=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform float k;void main(){o=vec4(min(texture(t,uv).rgb*k,vec3(40.)),1.);}`;
const DOWN=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t,g;uniform float first;void main(){vec2 e=1./vec2(textureSize(t,0));vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=uv+vec2(x,y)*e*1.4;vec3 v=texture(t,q).rgb;if(first>.5)v=min(v+texture(g,q).rgb,vec3(14.));float w=(x==0?2.:1.)*(y==0?2.:1.);s+=v*w;}o=vec4(s/16.,1.);}`;
const UP=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform float k;void main(){vec2 e=1./vec2(textureSize(t,0));vec3 s=texture(t,uv).rgb*4.;s+=texture(t,uv+e*vec2(1,1)).rgb+texture(t,uv+e*vec2(-1,1)).rgb+texture(t,uv+e*vec2(1,-1)).rgb+texture(t,uv-e).rgb;s+=2.*(texture(t,uv+e*vec2(1,0)).rgb+texture(t,uv-e*vec2(1,0)).rgb+texture(t,uv+e*vec2(0,1)).rgb+texture(t,uv-e*vec2(0,1)).rgb);o=vec4(s/16.*k,1.);}`;
const FIN=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D gas,pts,blm;uniform vec2 res;uniform float ex,frame;
vec3 aces(vec3 x){x*=mat3(.59719,.35458,.04823,.07600,.90834,.01566,.02840,.13383,.83777);x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(x*mat3(1.60475,-.53108,-.07367,-.10208,1.10813,-.00605,-.00327,-.07276,1.07602),0.,1.);}
void main(){vec2 e=.6/vec2(textureSize(gas,0));vec3 g=(texture(gas,uv+e).rgb+texture(gas,uv-e).rgb+texture(gas,uv+vec2(e.x,-e.y)).rgb+texture(gas,uv+vec2(-e.x,e.y)).rgb)*.25;
 vec3 c=g+texture(pts,uv).rgb+texture(blm,uv).rgb*.16;vec2 v=uv-.5;c*=1.-.7*dot(v,v);c=max(vec3(0.),c-.010);float lu=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(lu),c,1.22));c=aces(c*ex);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+frame*5.588,vec2(.06711056,.00583715))));o=vec4(c+(n-.5)/255.,1.);}`;
