// The flower of life on a magnet's closed field lines, made only of moving points.
// The field has no size of its own: 3.6342 times larger (48 times the volume) it is the same field, so the journey never ends.
(()=>{'use strict';
const cv=document.getElementById('c'),gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:!!window.FILM});
const fail=t=>{const p=document.createElement('p');p.textContent=t;document.body.append(p)};
if(!gl||!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return fail('This picture needs a newer browser to draw.');
const K=Math.cbrt(48),COL=12,E=2*Math.PI/COL/(Math.sqrt(3)/2),LOOP=16.8,RUNGS=4;
// distance along a field line, measured so that circles stay circles: u(t) = integral of sqrt((1+4t^2)/(1+t^2)), t = cot(latitude from the pole)
const TM=5.2,N=1024,ut=new Float32Array(N),tab=new Float32Array(N*2);{const n=N*16,h=TM/(n-16);let u=0;for(let i=0;i<n;i++){if(i%16==0)ut[i/16]=u;const t=(i+.5)*h;u+=h*Math.sqrt((1+4*t*t)/(1+t*t))}}
const UM=ut[N-1];for(let i=0,j=0;i<N;i++){const u=UM*i/(N-1);while(j<N-2&&ut[j+1]<u)j++;const f=(u-ut[j])/(ut[j+1]-ut[j]);tab[i]=TM*(j+Math.min(1,f))/(N-1);tab[N+i]=ut[i]}
const COMMON=`#version 300 es
precision highp float;precision highp int;
#define PI 3.14159265
`;
const VS=COMMON+`uniform sampler2D T;uniform mat3 M;uniform vec4 V;/*scale,dist,focal,height*/uniform float asp,G,fade,wake;uniform int J,mode;uniform vec3 P;/*pointer,strength*/uniform vec2 side;
uniform vec3 ca,cb,cc;out vec4 col;out float soft;
uint S;uint pcg(){S=S*747796405u+2891336453u;uint w=((S>>((S>>28u)+4u))^S)*277803737u;return (w>>22u)^w;}
float U(){return float(pcg()>>8u)/16777216.;}
float lut(float x,int row){float a=clamp(x,0.,1.)*${N-1}.;int i=min(int(a),${N-2});return mix(texelFetch(T,ivec2(i,row),0).r,texelFetch(T,ivec2(i+1,row),0).r,a-float(i));}
float t_of(float u){return sign(u)*lut(abs(u)/${UM.toFixed(6)},0);}
vec3 surf(float ph,float u,out vec3 n,out float rho,out float si){float t=t_of(u);si=inversesqrt(1.+t*t);float c=t*si,r=si*si;rho=r*si;vec3 er=vec3(si*cos(ph),c,si*sin(ph)),et=vec3(c*cos(ph),-si,c*sin(ph));n=normalize(er*si-et*2.*c);return er*r;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
void main(){S=uint(gl_VertexID)*2654435769u+uint(J)*40503u+uint(mode)*7919u;pcg();pcg();
 float th=mix(.205,PI-.205,U()),t0=cos(th)/sin(th),u0=sign(t0)*lut(abs(t0)/${TM.toFixed(1)},1);int c=int(U()*${COL}.);float od=.5*float(c&1);float k=round(u0/${E.toFixed(6)}-od);int d=int(U()*3.);
 vec2 A=vec2(float(c)*2.*PI/${COL}.,(k+od)*${E.toFixed(6)}),D=d==0?vec2(0.,1.):d==1?vec2(.8660254,.5):vec2(.8660254,-.5);
 uint keep=S;S=uint(c)*7349u+uint(int(k)+64)*9151u+uint(d)*131u+uint(J)*77u;pcg();float r1=U(),r2=U(),r3=U();S=keep;/* what all the points of one petal share */
 float hand=(J&1)==0?1.:-1.,kind=U(),h1=U(),h2=U(),h3=U(),sp=float(2+int(r1*4.));float s=fract(h1+hand*sp*G),env=ss(-.02,.10,s)*ss(1.02,.90,s);
 float R=(sqrt(1.-(s-.5)*(s-.5))-.8660254),a=hand*8.*PI*(s-.5)+r2*2.*PI,br=1.,sz=1.;float star=pow(U(),420.);
 if(mode==0){float knot=.5+.5*sin(s*19.+r1*40.)*sin(s*7.3+r3*31.);if(kind<.40){/* the two arcs of the petal: parts of the great circles of the flower, a stream of points in each */float g=(.0030+.030*pow(fract(h2*7.31),5.))*sqrt(-2.*log(h2+1e-4)),q=h3*2.*PI;a=kind<.20?0.:PI;R+=g*cos(q);float o1=g*sin(q);a+=o1/max(R,.012);br=.35+1.5*knot;sz=.85;}
  else if(kind<.50){a=hand*24.*PI*(s-.5)+r2*2.*PI;br=.50;sz=.7;float b=s*8.*PI*9.+h2*.9,q=.0135*sqrt(R/.134)*(.75+.5*h3);R=max(0.,R-.008)+.35*q*cos(b);a+=.35*q*sin(b)/max(R,.02);a+=(h2-.5)*.10;}
  else if(kind<.82){R*=pow(h2,.42);a=h3*2.*PI;br=(.15+1.1*knot*knot)*.62;sz=.75;}
  else{float g=sqrt(-2.*log(h2+1e-4));R=.052*g;a=h3*2.*PI+hand*G*2.*PI*float(1+int(r1*2.));s=fract(h1+hand*G);env=ss(0.,.2,s)*ss(1.,.8,s);br=.40;sz=.7;}
 }else{float g=sqrt(-2.*log(h2+1e-4));R=.16*g;a=h3*2.*PI;}
 vec2 q=A+D*s*${E.toFixed(6)}+vec2(-D.y,D.x)*R*cos(a)*${E.toFixed(6)};q.x+=hand*G*2.*PI+float(J)*.7;
 vec3 n;float rho,si;vec3 p=surf(q.x,clamp(q.y,-${UM.toFixed(6)},${UM.toFixed(6)}),n,rho,si);p+=n*rho*R*sin(a)*${E.toFixed(6)};float lat=si;
 /* heat keeps every point trembling, most at the heart */vec3 j1=vec3(U(),U(),U())*2.*PI;float hot=exp(-dot(p,p)*9.);p+=sin(j1+G*2.*PI*floor(vec3(5.,7.,11.)+4.*h2))*rho*(.0016+.003*hot);
 if(mode==2)p.y*=.30;
 vec3 w=M*p*V.x;float dist=V.y-w.z;soft=mode==0?0.:1.;col=vec4(0);gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;if(dist<.12)return;
 if(w.z<side.x||w.z>=side.y)return;
 vec2 xy=w.xy/dist*V.z*2.;xy.x/=asp;
 /* a touch parts them, and they flow back */vec2 dv=(xy-P.xy)*vec2(asp,1.);float dl=length(dv)+1e-4,push=P.z*exp(-dl*dl*26.);xy+=dv/dl*push*.10*vec2(1./asp,1.)*(.4+1.2*h3);br*=1.+2.2*push;
 float rr=length(p),near=ss(.35,1.5,dist)*(1.-ss(.35,1.3,V.x)*ss(.52,.24,rr));/* each size hands its heart on to the next one inside */vec3 k0=mix(cb,ca,ss(.10,.85,rr+.25*(r3-.5)));k0=mix(k0,cc,ss(.80,.97,r3)*ss(.25,.6,rr));k0=mix(k0,vec3(1.,.86,.66)*1.25,exp(-rr*rr*26.));/* light at the heart, cooling outward */
 if(p.y<0.)k0*=vec3(.74,.80,.96);else k0*=vec3(1.08,1.02,.94);
 if(mode==0){float px=V.w*V.z*V.x*sz*(.0011+.0065*star)*mix(.35,1.,ss(0.,.5,rho))/dist;float al=wake*.50*env*br*(.55+.9*h3)*(1.+14.*star)*pow(si,2.2)*(1.+7.*exp(-rr*rr*30.))*(1.+3.2*ss(.75,.08,V.x));k0=mix(k0,vec3(1.),.55*ss(.2,1.,star));k0*=.55+1.0*r2*r2+.35;
  float mn=1.35;if(px<mn){al*=px*px/(mn*mn);px=mn;}gl_PointSize=min(px,V.w*.0085);col=vec4(k0*al*fade*near,1.);soft=px>1.9?1.:0.;}
 else if(mode==1){float px=V.w*V.z*V.x*(.16+.40*h3)*(.20+rho)/dist;gl_PointSize=min(px,420.);float cl=ss(.35,.9,.5+.5*sin(q.x*3.+r1*3.)*cos(q.y*2.3+float(J)));col=vec4(k0*fade*near*ss(.12,1.6,dist)*(.0007+.0062*cl)*(1.-.45*ss(.9,.2,dist/2.75))*env*pow(si,1.6),1.);soft=2.+.98*h1;}
 else{float px=V.w*V.z*V.x*(.07+.16*h3)*(.2+rho)/dist;gl_PointSize=min(px,300.);float cl=ss(.45,.95,.5+.5*sin(q.x*5.+r1*4.)*cos(rr*17.+q.x*2.));col=vec4(vec3(.50,.72,1.)*fade*near*ss(.3,2.,dist)*.34*cl*ss(.12,.4,rr),1.);soft=2.+.98*h1;}
 gl_Position=vec4(xy,0.,1.);}`;
const FS=COMMON+`in vec4 col;in float soft;out vec4 o;float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}void main(){float a=1.;if(soft>.0){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;a=(1.-r);a*=a;if(soft>1.5){float d=(soft-floor(soft))*60.,n=n2(q*1.7+d)*.5+n2(q*3.9+d*1.7)*.3+n2(q*8.3+d*2.3)*.2;a*=smoothstep(.34,.78,n)*1.9;}}o=vec4(col.rgb*a,1.);}`;
// far stars, spread evenly in the logarithm of distance so they too look the same at every size
const SV=COMMON+`uniform mat3 M;uniform vec4 V;uniform float asp,X;uniform vec3 P;out vec4 col;out float soft;uint S;uint pcg(){S=S*747796405u+2891336453u;uint w=((S>>((S>>28u)+4u))^S)*277803737u;return (w>>22u)^w;}float U(){return float(pcg()>>8u)/16777216.;}
void main(){S=uint(gl_VertexID)*2654435769u+99u;pcg();pcg();float z=U()*2.-1.,a=U()*2.*PI,l=fract(U()-X/4.)*4.-.4;float r=pow(${K.toFixed(6)},l)*1.6;vec3 p=vec3(sqrt(1.-z*z)*cos(a),z,sqrt(1.-z*z)*sin(a))*r,w=M*p;float d=V.y-w.z;soft=0.;col=vec4(0);gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;if(d<.2)return;float b=pow(U(),9.),c=U();vec2 xy=w.xy/d*V.z*2.;xy.x/=asp;gl_Position=vec4(xy,0.,1.);float px=V.w*.0011*(1.+3.6*b);gl_PointSize=max(px,1.2);soft=px>1.9?1.:0.;
 col=vec4(mix(vec3(1.,.74,.50),vec3(.66,.80,1.),smoothstep(.2,.8,c))*(.10+1.7*b)*smoothstep(.0,.35,l+.4)*smoothstep(3.6,3.0,l)*min(1.,px*px/1.44),1.);}`;
const QV=COMMON+`out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}`;
const DN=COMMON+`in vec2 v;uniform sampler2D A;uniform vec2 px;out vec4 o;void main(){vec3 s=texture(A,v).rgb*4.;s+=texture(A,v+px).rgb+texture(A,v-px).rgb+texture(A,v+px*vec2(1,-1)).rgb+texture(A,v+px*vec2(-1,1)).rgb;o=vec4(min(s/8.,vec3(24.)),1.);}`;
const UP=COMMON+`in vec2 v;uniform sampler2D A;uniform vec2 px;uniform float g;out vec4 o;void main(){vec3 s=texture(A,v).rgb*4.;s+=(texture(A,v+vec2(px.x,0)).rgb+texture(A,v-vec2(px.x,0)).rgb+texture(A,v+vec2(0,px.y)).rgb+texture(A,v-vec2(0,px.y)).rgb)*2.;s+=texture(A,v+px).rgb+texture(A,v-px).rgb+texture(A,v+px*vec2(1,-1)).rgb+texture(A,v+px*vec2(-1,1)).rgb;o=vec4(s/16.*g,1.);}`;
const FN=COMMON+`in vec2 v;uniform sampler2D A,B;uniform float ex;out vec4 o;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=v-.5;vec3 b=vec3(texture(B,.5+q*1.006).r,texture(B,v).g,texture(B,.5+q*.994).b);vec3 c=texture(A,v).rgb+b*.16;c*=ex*(1.-.55*dot(q,q)*1.6);c+=vec3(.0012,.0016,.0030);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h(gl_FragCoord.xy)-.5)/200.;o=vec4(c,1.);}`;
const prog=(a,b)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(p,i).name;u[q]=gl.getUniformLocation(p,q)}return{p,u}};
// the real sky: every point has a place in parsecs; the eye is a set number of parsecs away
const CV=COMMON+`layout(location=0)in vec3 at;layout(location=1)in vec4 tint;layout(location=2)in float host;uniform mat3 M;uniform vec4 V;uniform float asp,k,fade,SB;uniform vec2 lots;uniform vec3 P;out vec4 col;out float soft;
void main(){vec3 w=M*(at*k);float d=V.y-w.z;soft=0.;col=vec4(0);gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;if(d<.02)return;vec2 xy=w.xy/d*V.z*2.;if(abs(xy.y)>1.2||abs(xy.x)>1.2*asp)return;xy.x/=asp;
 vec2 dv=(xy-P.xy)*vec2(asp,1.);float dl=length(dv)+1e-4;xy+=dv/dl*P.z*exp(-dl*dl*26.)*.03*vec2(1./asp,1.);gl_Position=vec4(xy,0.,1.);
 float mn=1.3,a=tint.a*tint.a,f=V.w*V.z/d,q=float((gl_VertexID*7919)&1023)/1023.,px,al;
 if(host>0.){/* light spread over the points of one body so its glow stays the same however near it is */float hp=f*host*k,n=host==15000.?lots.y*300000.:lots.x*(host<1e-5?26.:clamp(24.*pow(host/length(at)*3437.75,1.42),14.,90000.));px=clamp(hp*inversesqrt(n)*(.5+2.2*q*q*q*q),mn,V.w*mix(.0032,.0055,lots.x));al=min(1.6,SB*a*hp*hp/n/(px*px)*(host==15000.?1.:.45));}
 else if(host<0.){float hp=f*-host*k;px=clamp(hp*.05,V.w*.00125,V.w*.0032);al=a*1.5*(1.-smoothstep(V.w*.02,V.w*.10,hp))*mix(.45,1.,q)*smoothstep(9.,2.2,d)*smoothstep(.02,.6,length(at*k));}
 else{px=V.w*(.0010+.0034*a)*clamp(1.6/d,.6,2.2);al=.22+1.9*a;al*=smoothstep(.02,.25,d)*clamp(2.2/d,.25,1.4);if(tint.a<.45)al*=tint.a/.45;}
 if(px<mn){al*=px*px/(mn*mn);px=mn;}px=min(px,V.w*.05);gl_PointSize=px*1.5;soft=px>1.6?1.:0.;col=vec4(tint.rgb*1.275*al*fade,1.);}`;
let pt,st,dn,up,fn,ct;try{ct=prog(CV,FS);pt=prog(VS,FS);st=prog(SV,FS);dn=prog(QV,DN);up=prog(QV,UP);fn=prog(QV,FN)}catch(e){console.error(e.message);return fail('This picture could not start on this device.')}
const none=gl.createVertexArray(),sky=gl.createVertexArray();
const tx=(w,h,i,f,t,d,m)=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,f,t,d);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,m);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return x};
const T=tx(N,2,gl.R32F,gl.RED,gl.FLOAT,tab,gl.NEAREST);
let W=0,H=0,L=[];const size=()=>{const r=window.FILM?1:Math.min(devicePixelRatio||1,Q.dpr),w=Math.round(cv.clientWidth*r),h=Math.round(cv.clientHeight*r);if(w==W&&h==H&&L.length)return;W=cv.width=w;H=cv.height=h;for(const l of L){gl.deleteTexture(l.t);gl.deleteFramebuffer(l.f)}L=[];for(let i=0,a=w,b=h;i<7&&a>4&&b>4;i++,a=Math.ceil(a/2),b=Math.ceil(b/2)){const t=tx(a,b,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,null,gl.LINEAR),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);L.push({t,f,w:a,h:b})}};
const small=Math.min(screen.width,screen.height)<600,Q={dpr:small?1.75:1.5,n:window.FILM?1:small?.26:.5};
// carbon, jade, star, galaxy: outer light, inner light, and the rare warm spark, one set a size
const PAL=[[[.42,.56,.95],[.80,.86,1.05],[.78,.42,1.0]],[[.12,.72,.40],[.66,1.0,.78],[1.0,.90,.62]],[[1.0,.42,.12],[1.05,.76,.42],[.35,.60,1.0]],[[.34,.52,1.05],[.86,.84,1.0],[1.05,.26,.46]]];
const M3=(p,y,r)=>{const cp=Math.cos(p),sp=Math.sin(p),cy=Math.cos(y),sy=Math.sin(y),cr=Math.cos(r),sr=Math.sin(r);const a=[cy,sp*sy,-cp*sy,0,cp,sp,sy,-sp*cy,cp*cy];/*columns*/const m=[];for(let c=0;c<3;c++){const x=a[c*3],yy=a[c*3+1],z=a[c*3+2];m.push(cr*x-sr*yy,sr*x+cr*yy,z)}return m};
const PC=3.0856775814913673e16,FIRST=19,SPAN=32,D=2.75,C=COSMOS(Q.n>.9?1:Q.n);
{gl.bindVertexArray(sky);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,C.data,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,20,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,20,16);gl.bindVertexArray(none);C.data=null}
// one step of the picture in parsecs at size X: the petal of size 0 is 48 mm long, and the largest petal spans E of the flower's own length
const unit=X=>.048/(E*1.55)*Math.pow(K,X-.35)/PC;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a);return a.map(t=>t/l)};
// the path of the eye, in galactic axes (x to the Galaxy's centre, z its north pole, which is also the flower's axis); it closes on itself over one round
const NP=1024,path=[];{const lx=WAY.map(w=>Math.log(w[0]/D/unit(FIRST))/Math.log(K)),dr=WAY.map(w=>{const l=w[1]*Math.PI/180,b=w[2]*Math.PI/180;return[Math.cos(b)*Math.cos(l),Math.cos(b)*Math.sin(l),Math.sin(b)]}),m=lx.length,at=i=>[lx[(i%m+m)%m]+SPAN*Math.floor(i/m),dr[(i%m+m)%m]];
 let up=[0,0,1];for(let s=0;s<=NP;s++){let x=s/NP*SPAN,i=0;while(at(i)[0]>x)i--;while(at(i+1)[0]<=x)i++;const[a,A]=at(i-1),[b,B]=at(i),[c,C1]=at(i+1),[d,D1]=at(i+2),t=(x-b)/(c-b),h=c-b,z=nrm([0,1,2].map(k=>{const m0=(C1[k]-A[k])/(c-a)*h,m1=(D1[k]-B[k])/(d-b)*h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*B[k]+(t3-2*t2+t)*m0+(3*t2-2*t3)*C1[k]+(t3-t2)*m1}));
  let u=up;u=nrm(u.map((v,k)=>v-z[k]*dot(u,z)));up=u;path.push([z,u])}
 const[z,u]=path[NP],u0=path[0][1],tw=Math.atan2(dot(crs(u,u0),z),dot(u,u0));path.forEach((p,s)=>{const a=tw*s/NP,r=crs(p[0],p[1]);p[1]=p[1].map((v,k)=>v*Math.cos(a)+r[k]*Math.sin(a))})}
const eye=X=>{const f=(((X-FIRST)/SPAN%1)+1)%1*NP,i=Math.min(NP-1,f|0),t=f-i,z=nrm([0,1,2].map(k=>path[i][0][k]*(1-t)+path[i+1][0][k]*t));let u=[0,1,2].map(k=>path[i][1][k]*(1-t)+path[i+1][1][k]*t);u=nrm(u.map((v,k)=>v-z[k]*dot(u,z)));return[crs(u,z),u,z]};/* rows: right, up, toward the eye */
const mul=(m,n)=>{const o=[];for(let c=0;c<3;c++)for(let r=0;r<3;r++)o.push(m[r]*n[c*3]+m[3+r]*n[c*3+1]+m[6+r]*n[c*3+2]);return o};
const view={yaw:0,pitch:0,zoom:0},ptr={x:9,y:9,s:0,to:0};
function draw(g,at){size();gl.bindVertexArray(none);const X=at??FIRST+view.zoom,tau=2*Math.PI,asp=W/H,foc=1.32*Math.min(1,asp/.8+.0);
 // the axis leans through a figure eight, four one way to three the other
 // the flower's axis is the axis our own galaxy turns on
 const ax=eye(X),turn=M3(view.pitch,view.yaw,0),e3=ax.flat(),galM=mul(turn,[e3[0],e3[3],e3[6],e3[1],e3[4],e3[7],e3[2],e3[5],e3[8]]);/* galactic to eye */
 const M=mul(galM,[0,1,0,0,0,1,1,0,0]),Me=mul(galM,[SKY.gx[0],SKY.gy[0],SKY.gz[0],SKY.gx[1],SKY.gy[1],SKY.gz[1],SKY.gx[2],SKY.gy[2],SKY.gz[2]]);
 gl.bindFramebuffer(gl.FRAMEBUFFER,L[0].f);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 gl.useProgram(st.p);gl.uniformMatrix3fv(st.u.M,false,M);gl.uniform4f(st.u.V,1,D,foc,H);gl.uniform1f(st.u.asp,asp);gl.uniform1f(st.u.X,X);if(window.NOSKY)gl.drawArrays(gl.POINTS,0,26000*Math.max(.5,Q.n)|0);
 gl.useProgram(pt.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T);const u=pt.u;gl.uniform1i(u.T,0);gl.uniformMatrix3fv(u.M,false,M);gl.uniform1f(u.asp,asp);gl.uniform1f(u.G,((g%1)+1)%1);gl.uniform3f(u.P,ptr.x,ptr.y,ptr.s);gl.uniform1f(u.wake,(window.FL||.22)/Q.n);
 const f=Math.floor(X),lv=[];for(let i=-3;i<=3;i++){const j=f+i,s=1.55*Math.pow(K,j-X+.35);const fd=Math.min(1,Math.max(0,(Math.log(26)-Math.log(s))/1.5))*Math.min(1,Math.max(0,(Math.log(s)-Math.log(.028))/1.2));if(fd>.01)lv.push([((j%4)+4)%4,s,fd*fd*(3-2*fd)*(s>1.9?.10+.90*Math.max(0,1-Math.log(s/1.9)/.9):1)])}
 lv.sort((a,b)=>b[1]-a[1]);
 const pass=(mode,n,l,a,b)=>{const[j,s,f0]=l,fd=b==0?f0*.38:f0;gl.uniform1i(u.J,j);gl.uniform1i(u.mode,mode);gl.uniform4f(u.V,s,D,foc,H);gl.uniform1f(u.fade,fd);gl.uniform2f(u.side,a,b);gl.uniform3fv(u.ca,PAL[j][0]);gl.uniform3fv(u.cb,PAL[j][1]);gl.uniform3fv(u.cc,PAL[j][2]);gl.drawArrays(gl.POINTS,0,n|0)};
 const cnt=s=>Q.n*Math.min(1,Math.max(.10,s*s*.55))*1300000;
 for(const l of lv){pass(1,1100,l,-99,0);pass(0,cnt(l[1]),l,-99,0)}
 gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_COLOR);for(const l of lv)if(l[1]>.2)pass(2,1100,l,-99,99);gl.blendFunc(gl.ONE,gl.ONE);
 for(const l of lv){pass(1,1100,l,0,99);pass(0,cnt(l[1]),l,0,99)}
 if(!window.NOSKY){gl.bindVertexArray(sky);gl.useProgram(ct.p);const c=ct.u,Xs=FIRST+(((X-FIRST)%SPAN)+SPAN)%SPAN,un=unit(Xs),lu=Math.log(un*D),edge=Math.min(1,(Xs-FIRST)/1.0,(FIRST+SPAN-Xs)/1.3);gl.uniformMatrix3fv(c.M,false,Me);gl.uniform4f(c.V,1,D,foc,H);gl.uniform1f(c.asp,asp);gl.uniform1f(c.k,1/un);gl.uniform2f(c.lots,C.q,C.mw);gl.uniform1f(c.SB,window.SBR||.40);gl.uniform3f(c.P,ptr.x,ptr.y,ptr.s);
  for(const l of C.layers){const f=Math.min(1,Math.max(0,(lu-l.lo)/1.4))*Math.min(1,Math.max(0,(l.hi-lu)/1.6))*edge;if(f>.004){gl.uniform1f(c.fade,(l.name=='web'?1-.68*Math.min(1,Math.max(0,(Xs-46.5)/3.2)):1)*f*f*(3-2*f)*Math.pow(1/Math.min(1,Q.n*1.0),.5));gl.drawArrays(gl.POINTS,l.a,l.n)}}gl.bindVertexArray(none)}
 gl.disable(gl.BLEND);gl.useProgram(dn.p);gl.uniform1i(dn.u.A,0);for(let i=1;i<L.length;i++){gl.bindFramebuffer(gl.FRAMEBUFFER,L[i].f);gl.viewport(0,0,L[i].w,L[i].h);gl.bindTexture(gl.TEXTURE_2D,L[i-1].t);gl.uniform2f(dn.u.px,1/L[i-1].w,1/L[i-1].h);gl.drawArrays(gl.TRIANGLES,0,3)}
 gl.enable(gl.BLEND);gl.useProgram(up.p);gl.uniform1i(up.u.A,0);for(let i=L.length-1;i>1;i--){gl.bindFramebuffer(gl.FRAMEBUFFER,L[i-1].f);gl.viewport(0,0,L[i-1].w,L[i-1].h);gl.bindTexture(gl.TEXTURE_2D,L[i].t);gl.uniform2f(up.u.px,1/L[i].w,1/L[i].h);gl.uniform1f(up.u.g,.85);gl.drawArrays(gl.TRIANGLES,0,3)}
 gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(fn.p);gl.uniform1i(fn.u.A,0);gl.uniform1i(fn.u.B,1);gl.uniform1f(fn.u.ex,window.EXP||1.3);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,L[1].t);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,L[0].t);gl.drawArrays(gl.TRIANGLES,0,3)}
if(window.FILM){window.frame=draw;window.INFO={unit,layers:C.layers,count:C.count,eye};return}
// hands: one finger turns it and parts the points; two fingers, the wheel or the plus and minus keys travel through the sizes
const on=new Map();let gap=0,vy=0,vp=0,vz=0;const at=e=>{ptr.x=e.clientX/cv.clientWidth*2-1;ptr.y=1-e.clientY/cv.clientHeight*2};
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);on.set(e.pointerId,[e.clientX,e.clientY]);gap=0;at(e);ptr.to=on.size==1?1:0});
cv.addEventListener('pointermove',e=>{const o=on.get(e.pointerId);if(!o){if(e.pointerType=='mouse'){at(e);ptr.to=.45}return}const dx=e.clientX-o[0],dy=e.clientY-o[1];on.set(e.pointerId,[e.clientX,e.clientY]);if(on.size==1){at(e);vy=dx*.005;vp=dy*.005;view.yaw+=vy;view.pitch+=vp}else{const[a,b]=[...on.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)view.zoom-=Math.log(d/gap)/Math.log(K);gap=d;ptr.to=0}});
const off=e=>{on.delete(e.pointerId);gap=0;if(!on.size)ptr.to=0};cv.addEventListener('pointerup',off);cv.addEventListener('pointercancel',off);cv.addEventListener('pointerleave',()=>{if(!on.size)ptr.to=0});
cv.addEventListener('wheel',e=>{e.preventDefault();vz+=Math.max(-60,Math.min(60,e.deltaY))*.0006},{passive:false});
addEventListener('keydown',e=>{const k=e.key;if(k=='+'||k=='=')vz-=.04;else if(k=='-')vz+=.04;else if(k=='ArrowLeft')vy-=.03;else if(k=='ArrowRight')vy+=.03;else if(k=='ArrowUp')vp-=.03;else if(k=='ArrowDown')vp+=.03;else return;e.preventDefault()});
const still=matchMedia('(prefers-reduced-motion: reduce)');let g=0;view.zoom=38.7-FIRST;let last=0,slow=0,fast=0;
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();location.reload()});
const tick=t=>{requestAnimationFrame(tick);if(document.hidden)return;const dt=Math.min(.1,(t-last)/1e3);last=t;if(dt>.036){if(++slow>20&&Q.n>.12){Q.n*=.8;if(Q.n<.3&&Q.dpr>1)Q.dpr=1;slow=0}}else slow=Math.max(0,slow-1);
 if(!still.matches){g+=dt/LOOP/2.5;if(!on.size)view.zoom+=dt*.30*PACE(FIRST+view.zoom)}if(!on.size){view.yaw+=vy;view.pitch+=vp}view.zoom+=vz;const q=Math.exp(-dt*3);vy*=q;vp*=q;vz*=q;ptr.s+=(ptr.to-ptr.s)*(1-Math.exp(-dt*5));draw(g)};requestAnimationFrame(tick);
})();
