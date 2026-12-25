// What is really around us, in parsecs, seen from where we are. Measured: planets, stars, galaxies (sky.js).
// Modelled from published sizes: the Milky Way's disc and arms, the comet clouds, and the web beyond the catalogue.
window.COSMOS=(q)=>{'use strict';
const S=window.SKY,PC=3.0856775814913673e16,AU=1.495978707e11/PC,u16=t=>{const b=atob(t),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Uint16Array(a.buffer)};
const mw=Math.min(1,q*2);let sd=48;const R=()=>{sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},N=()=>Math.sqrt(-2*Math.log(R()+1e-12))*Math.cos(2*Math.PI*R());
let cap=1<<18,F=new Float32Array(cap*5),B=new Uint8Array(F.buffer),n=0;const layers=[];
// one point: place, colour, brightness 0..1, and the size of the thing it belongs to (0 for a single star)
const add=(x,y,z,r,g,b,a,h)=>{if(n==cap){cap*=2;const o=F;F=new Float32Array(cap*5);F.set(o);B=new Uint8Array(F.buffer)}const i=n*5;F[i]=x;F[i+1]=y;F[i+2]=z;F[i+4]=h;const j=i*4+12;B[j]=Math.min(255,r*200);B[j+1]=Math.min(255,g*200);B[j+2]=Math.min(255,b*200);B[j+3]=Math.max(0,Math.min(255,Math.sqrt(a)*255));n++};
const layer=(name,lo,hi,f)=>{const a=n;f();layers.push({name,a,n:n-a,lo:Math.log(lo),hi:Math.log(hi)})};
const hue=c=>{/* blue-minus-visual colour to light */const t=4600*(1/(.92*c+1.7)+1/(.92*c+.62)),x=Math.max(0,Math.min(1,(t-3200)/7800));return x<.4?[1.12,.70+.62*x,.38+1.25*x]:[1.12-.75*(x-.4),.95-.12*(x-.4),.88+.5*(x-.4)]};
const X=S.gx,Y=S.gy,Z=S.gz,G=(x,y,z)=>[X[0]*x+Y[0]*y+Z[0]*z,X[1]*x+Y[1]*y+Z[1]*z,X[2]*x+Y[2]*y+Z[2]*z];
const EC=(x,y,z)=>{const c=Math.cos(.40909263),s=Math.sin(.40909263);return[x,y*c-z*s,y*s+z*c]};
const E=S.p[2*48];
layer('planets',1e-12,.02,()=>{const at=p=>[(p[0]-E[0])*AU,(p[1]-E[1])*AU,(p[2]-E[2])*AU];
 const col=[[.8,.72,.62],[1.1,1,.78],[.45,.72,1.25],[1.2,.5,.28],[1.1,.86,.62],[1.15,.98,.66],[.6,1.05,1.12],[.42,.6,1.25]],km=[2439.7,6051.8,6371,3389.5,69911,58232,25362,24622];
 const c=at([0,0,0]);for(let i=0;i<500*q;i++)add(...c,1.2,1.02,.78,.5,6.957e8/PC);add(...c,1.2,1.05,.85,1,0);
 for(let k=0;k<8;k++){const t=S.p.slice(k*48,k*48+48).map(at),c=col[k];for(let i=0;i<26;i++)add(...t[0],...c,.6,km[k]*1e3/PC);add(...t[0],...c,.9,0);
  for(let i=0;i<900*q;i++){const s=Math.pow(R(),1.7)*46.9,j=s|0,f=s-j,g=(1-s/47),w=.0012*Math.hypot(t[0][0]-c[0],1e-9);const l=Math.hypot(...S.p[k*48])*AU*.004;add(...[0,1,2].map(m=>t[j][m]*(1-f)+t[j+1][m]*f+N()*l),...c,.06*g*g+.003,0)}}
 const m=EC(.61,.79,.03).map(v=>v*3.844e8/PC);for(let i=0;i<20;i++)add(...m,.95,.95,1,.5,1.7374e6/PC);add(...m,.95,.95,1,.5,0);
 const belt=(cnt,a0,a1,inc,r,g,b,al)=>{for(let i=0;i<cnt*q;i++){const a=a0+(a1-a0)*R(),e=.12*Math.abs(N()),f=R()*6.2832,rr=a*(1-e*Math.cos(f*1.0+i)),p=EC(rr*Math.cos(f),rr*Math.sin(f),rr*inc*N());add(c[0]+p[0]*AU,c[1]+p[1]*AU,c[2]+p[2]*AU,r,g,b,al*R()*R(),0)}};
 belt(3500,2.1,3.3,.12,.9,.74,.6,.10);belt(7000,39,48,.10,.62,.74,1.05,.14);belt(1500,30,120,.22,.62,.74,1.05,.10)});
layer('comets',.004,3,()=>{for(let i=0;i<26000*q;i++){const l=Math.pow(R(),.8),r=2000*Math.pow(50,l)*AU,z=2*R()-1,a=6.2832*R(),s=Math.sqrt(1-z*z),f=1-l,p=EC(s*Math.cos(a),s*Math.sin(a),z*(1-.85*f*f));add(p[0]*r,p[1]*r,p[2]*r,.55,.74,1.1,.05+.25*Math.pow(R(),6),0)}});
layer('stars',.06,2600,()=>{const a=u16(S.s),m=a.length/6;for(let i=0;i<m;i++){const j=i*6,d=Math.pow(10,a[j+3]/65535*5),M=a[j+4]/65535*32-12,c=hue(a[j+5]/65535*3-.5),v=k=>(a[j+k]/65535*2-1)*d;const L=Math.pow(10,-.4*(M-4.8));add(v(0),v(1),v(2),...c,Math.min(1,.035*Math.pow(L,.36)),0)}});
// Milky Way: Sun 8178 pc from the centre and 20 pc above the plane; four arms, pitch 12.5 degrees; bar 27 degrees off our line
layer('milkyway',90,6e7,()=>{const R0=8178,tp=Math.tan(12.5*Math.PI/180),T=300000*mw|0,put=(x,y,z,c,a)=>{const p=G(R0-x,y,z-20);add(...p,...c,a,15000)};add(...G(R0,0,-20),1.05,.92,.80,.25,-3e4);
 for(let i=0;i<T;i++){const u=R();if(u<.22){const x=N()*1500,y=N()*560,z=N()*420,c=Math.cos(.471),s=Math.sin(.471);put(x*c+y*s,-x*s*-1+y*c,z,[1.15,.86,.56],.30)}
  else if(u<.47){let r=-2600*Math.log(R()*R()+1e-9);if(r>17000)r*=R();const b=6.2832*R();put(r*Math.cos(b),r*Math.sin(b),N()*300,[1.05,.88,.70],.20)}
  else if(u<.985){const k=R()*4|0;let r=0;do r=3100-4300*Math.log(R()+1e-9);while(r>17500);const b0=-Math.log(r/9100)/tp+k*Math.PI/2,w=(230+.045*r)*(1+.5*Math.sin(b0*5.3+k*1.7)),kn=R(),sp=R()<.22?1:0,/* spurs that leave the arm at a steeper angle */sq=sp*R()*R(),o=N(),b=b0+(o*w+420*Math.sin(b0*7+k*2)+240*Math.sin(b0*17+k)+160*Math.sin(b0*41+k*3))/r-sq*.55,rr=r+N()*w*.8+sq*1500*Math.sin(b0*3+k),cl=Math.pow(.5+.5*Math.sin(b0*31+k*5+o*1.3)*Math.sin(b0*13.7+k-o*2.1),3);
   const pk=kn>.975;put(rr*Math.cos(b),rr*Math.sin(b),N()*(pk?50:110),pk?[1.25,.42,.60]:[.62,.80,1.25],(pk?1.1*cl+.25:.07+.85*cl)*(o<-.35&&o>-1.5&&!pk?.12:1)*Math.min(1,(17500-r)/6000)*Math.exp(-r/16000)*1.3*(.4+1.2*kn))}
  else{const r=1500*Math.pow(28,R()),z=2*R()-1,b=6.2832*R(),s=Math.sqrt(1-z*z);put(r*s*Math.cos(b),r*s*Math.sin(b),r*z,[1.1,.9,.7],.25)}}});
// every galaxy at its own place, size, tilt and turn on the sky
layer('galaxies',9e3,7e8,()=>{const a=u16(S.g),m=a.length/8;for(let i=0;i<m;i++){const j=i*8,v=[0,1,2].map(k=>a[j+k]/65535*2-1),l=Math.hypot(...v);for(let k=0;k<3;k++)v[k]/=l;const D=Math.pow(10,3+a[j+3]/65535*7),W=Math.pow(10,1+a[j+4]/65535*5),q0=Math.max(.05,a[j+5]/65535),pa=a[j+6]/65535*2*Math.PI,ty=a[j+7]&7,bar=a[j+7]>>3,r25=W/2,am=W/D*3437.75;
  const cd=Math.hypot(v[0],v[1])||1e-9,ea=[-v[1]/cd,v[0]/cd,0],no=[-v[2]*v[0]/cd,-v[2]*v[1]/cd,cd],cp=Math.cos(pa),sp=Math.sin(pa),mj=[0,1,2].map(k=>cp*no[k]+sp*ea[k]),mn=[0,1,2].map(k=>-sp*no[k]+cp*ea[k]);
  const el=ty==0||ty==1&&q0>.75,ci=Math.sqrt(Math.max(0,Math.min(1,(q0*q0-.04)/.96))),si=Math.sqrt(1-ci*ci)*(i<8||R()<.5?1:-1)/* Andromeda's north-west side is the near one */,pl=[0,1,2].map(k=>mn[k]*ci+v[k]*si),nr=[0,1,2].map(k=>-mn[k]*si+v[k]*ci);
  const cnt=Math.min(90000,Math.max(14,24*Math.pow(am,1.42)))*q|0,o=v.map(t=>t*D),hd=(R()<.5?-1:1),ph=R()*6.28,na=ty==5?1:R()<.6?2:4,tw=am>150&&ty==3?.15:ty==2?.20:ty==3?.30:.42,bf=[1,.55,.34,.16,.1,.05][ty],w=Math.min(1,Math.pow(60/Math.max(60,cnt),.10)),t=R();
  const Lw=.35+.4*Math.min(1,W/40000);
  add(...o,...(el||ty<2?[1.12,.90,.68]:t<.5?[1,.92,.86]:[.78,.88,1.12]),.30*Lw,-W);
  const knots=[];if(ty==5)for(let k=0;k<16;k++)knots.push([N()*r25*.38,N()*r25*.3,r25*(.05+.10*R())]);
  for(let c=0;c<cnt;c++){let x,y,z,C,b;const u=R();if(el||u<bf){const g=el?.26:.10,r=r25*g*Math.pow(1/(R()*.93+.07)-1,.62)*1.1,zz=2*R()-1,aa=6.2832*R(),s=Math.sqrt(1-zz*zz);if(r>1.7*r25)continue;x=r*s*Math.cos(aa);y=r*s*Math.sin(aa)*(el?q0:.9);z=r*zz*(el?.8:.75);C=[1.12,.88,.62];b=.30}
   else{let r=-.30*r25*Math.log(R()*R()+1e-9);if(r>1.15*r25)r*=.35+.5*R();let th=6.2832*R();const arm=ty!=1&&R()<(ty==5?.30:.64)&&r>.12*r25;if(arm){th=ph+hd*Math.log(r/r25+.02)/tw+(R()*na|0)*6.2832/na+N()*(ty==5?.7:.27)+.12*Math.sin(r/r25*21)+.07*Math.sin(r/r25*53+th)}z=N()*r25*(arm?.012:.03);if(arm)r*=1+N()*.075;x=r*Math.cos(th);y=r*Math.sin(th);if(bar&&r<.28*r25&&!arm){y*=.35}
    let lump=1;if(ty==5){z*=3;if(c%3==0){const h=knots[(R()*R()*knots.length)|0];x=h[0]+N()*h[2];y=h[1]+N()*h[2];lump=1.5}else{x+=N()*r25*.1;y=y*.8+N()*r25*.12;lump=.8}}const k=arm&&R()<.03;C=k?[1.25,.45,.62]:arm?[.62,.80,1.22]:[1.02,.88,.74];b=(k?.8:arm?.08+.62*Math.pow(.5+.5*Math.sin(Math.log(r)*17+th*2+ph)*Math.sin(Math.log(r)*31-th*5),2):.2)*(.35+1.3*R())*lump}
   if(el){/* round ones: seen flattened as measured */add(o[0]+mj[0]*x+mn[0]*y+v[0]*z,o[1]+mj[1]*x+mn[1]*y+v[1]*z,o[2]+mj[2]*x+mn[2]*y+v[2]*z,...C,b*w,W)}
   else add(o[0]+mj[0]*x+pl[0]*y+nr[0]*z,o[1]+mj[1]*x+pl[1]*y+nr[1]*z,o[2]+mj[2]*x+pl[2]*y+nr[2]*z,...C,b*w,W)}}});
// past the catalogue: galaxies on the walls and threads between empty cells about 100 million parsecs wide, out to the edge of what can be seen
layer('web',2.5e7,1e12,()=>{const L=1e8,h=(x,y,z,k)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7+k*53.3)*43758.5453;return s-Math.floor(s)},T=230000*q|0,ED=14.3e9;for(let i=0;i<T;i++){const u=R();let r=u<.35?1.1e8*Math.pow(60,Math.pow(R(),.8)):ED*Math.cbrt(R());const c=2*R()-1,a=6.2832*R(),s=Math.sqrt(1-c*c);let p=[r*s*Math.cos(a),r*s*Math.sin(a),r*c];
  if(r<4e9)for(let it=0;it<2;it++){const f=p.map(t=>Math.floor(t/L));let b=[];for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){const e=[f[0]+x,f[1]+y,f[2]+z],o=e.map((t,k)=>(t+h(...e,k))*L);b.push([Math.hypot(p[0]-o[0],p[1]-o[1],p[2]-o[2]),o])}b.sort((m,n)=>m[0]-n[0]);const d=b[1][0]-b[0][0],o=b[0][1],l=b[0][0]||1,k=Math.min(d*.42,L*.3);p=p.map((t,j)=>t+(t-o[j])/l*k+N()*L*.012)}
  const ed=r/ED,g=R(),old=Math.min(1,ed*1.3);add(...p,...(g<.45?[1.1,.84-.1*old,.62-.10*old]:[.70+.2*old,.82-.04*old,1.18-.18*old]),(.05+.42*Math.pow(R(),4))*(1-.6*ed*ed*ed)*(r<4e8?.8:1),-3e4)}});
return{data:F.subarray(0,n*5),layers,count:n,q,mw}};
// the way out: directions on the sky (galactic longitude, latitude) the eye backs away toward, by its distance from us in parsecs
window.WAY=[[1e-7,70,-38],[3e-3,80,-42],[30,96,-46],[2e4,108,-40],[2.6e5,114,-26],[9e5,117.6,-18.6],[3.4e6,112,-36],[1e7,122,-56],[4e7,146,-62],[3e8,138,-56],[3e9,104,-46]];
// how fast the eye travels at each size: slower where there is most to see
window.PACE=X=>{const x=((X-19)%32+32)%32+19,b=(m,w)=>Math.exp(-Math.pow((x-m)/w,2));return 1+.9*b(28,2.2)-.45*b(39.4,1.7)-.50*b(42.15,.9)-.25*b(45,1.4)};
