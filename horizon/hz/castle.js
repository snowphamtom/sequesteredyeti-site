const MOD_CASTLE={
 name:"The Castle Mountain",
 place:{rot:0,off:[0,0,0]},
 /* A conical mountain wholly built over: 16 terraces every 60 m, each a battered scarp crowned by a crenellated curtain wall with towers,
    castles and halls crowding each ledge against the next scarp; every tower carries turrets 1/phi its size, and those carry pinnacles.
    Material 95.25 = the 1 m crenel band at the head of walls and tower parapets (its top always at a whole metre): the shader cuts the crenels. */
 grow(){const K=Kit(),PH=1.6180339887,NK=16,DY=60,CR=95.25,G=rng(7741);
  const Ry=k=>60+840*Math.pow(Math.max(0,1-k/NK),1.15);                      /* ring radius of terrace k (900 m at sea level, 60 m at the summit ledge) */
  const Sb=k=>{const d=Ry(k)-Ry(k+1);return Ry(k+1)+Math.min(12,d*.35);};  /* foot of the next scarp: 12 m of batter over 60 m of rise */
  const gw=(a,y)=>1+.11*(vn(Math.cos(a)*1.4+3.1,Math.sin(a)*1.4+y*.0035)-.5);  /* the plan is not a circle: it bulges and turns slowly with height */
  const dn=a=>{const s=Math.sin(a);return s<0?1:1-.62*Math.min(1,s*1.7);};   /* full density on the face toward the viewer (-z), sparser behind */
  const P3=(cx,cz,r,a,y)=>[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r];
  const prism=(cx,cz,r0,r1,y0,y1,n,ph,m)=>{const c=[cx,(y0+y1)/2,cz];for(let i=0;i<n;i++){const a0=ph+i*TAU/n,a1=a0+TAU/n;
   K.quad(P3(cx,cz,r0,a0,y0),P3(cx,cz,r0,a1,y0),P3(cx,cz,r1,a1,y1),P3(cx,cz,r1,a0,y1),m,c);}};
  const cone=(cx,cz,r,y0,y1,n,ph,m)=>K.grid(n,1,(u,v)=>P3(cx,cz,r*(1-v),ph+u*TAU,y0+(y1-y0)*v),true,m,(p,q)=>q[1]<0);
  const pyr=(cx,cz,r,y0,y1,n,ph,m)=>{const ap=[cx,y1,cz],c=[cx,y0,cz];for(let i=0;i<n;i++){const a0=ph+i*TAU/n;K.quad(P3(cx,cz,r,a0,y0),P3(cx,cz,r,a0+TAU/n,y0),ap,ap,m,c);}};
  const disc=(cx,cz,r0,r1,y,n,ph,m,down)=>K.grid(n,1,(u,v)=>P3(cx,cz,r0+(r1-r0)*v,ph+u*TAU,y),true,m,(p,q)=>down?q[1]>0:q[1]<0);
  const corb=(cx,cz,r,ya,yb,n,ph)=>K.grid(n,1,(u,v)=>P3(cx,cz,r*v,ph+u*TAU,ya+(yb-ya)*v),true,95,(p,q)=>q[1]>0);   /* corbelled cone under a bartizan */
  /* one tower and its descendants: lv 0 tower (r 4-12 m), lv 1 turrets r/phi, lv 2 turrets r/phi^2, then pinnacles. fk: 1 force spire, 2 force crenels */
  const tower=(cx,cz,y0,r,H,lv,sd,fk)=>{const T=rng(sd|0);
   if(lv>=3||r<1.1){const rp=Math.max(r,.6);pyr(cx,cz,rp,y0,y0+rp*(4+T()*3),4,T()*TAU,96);return null;}
   const sq=lv<2&&T()<.2,ns=sq?4:(lv===0?8:lv===1?6:4),ph=sq?Math.atan2(cz,cx)+PI/4:T()*TAU,
    spire=fk===1||(fk!==2&&T()<(lv>0?.8:.6)),yb=y0+H;
   prism(cx,cz,r,r,y0,yb,ns,ph,95);
   if(spire){const e=r*(lv<2?1.16:1.08),hs=fk===1?r*2.9:r*(2.4+T()*2.6);
    if(ns<=4)pyr(cx,cz,e,yb,yb+hs,4,ph,96);else cone(cx,cz,e,yb,yb+hs,lv<1?Math.max(ns,8):ns,ph,96);
    if(lv<1)disc(cx,cz,r*.98,e,yb,ns<=4?4:8,ph,96,true);}
   else{const e=r*1.15,yc=Math.round(yb+Math.max(1.2,r*.32)),ym=yb+(yc-yb)*.45;
    prism(cx,cz,r,e,yb,ym,ns,ph,95);prism(cx,cz,e,e,ym,yc,ns,ph,95);prism(cx,cz,e,e,yc,yc+1,ns,ph,CR);disc(cx,cz,e,0,yc,ns,ph,95,false);
    if(lv===0)for(let i=0;i<4;i++){const a=ph+i*TAU/4,rp=r/(PH*PH*PH);pyr(cx+Math.cos(a)*e*.93,cz+Math.sin(a)*e*.93,rp,yc+1,yc+1+rp*(5+T()*3),4,a,96);}
    if(lv<3&&T()<.8)tower(cx,cz,yc,r/PH,H/PH*(.7+T()*.7),lv+1,sd*7+13,0);}
   if(lv<2){const nb=lv===0?1+Math.floor(T()*2.4):(T()<.3?2:0),a0=T()*TAU;
    for(let i=0;i<nb;i++){const a=a0+i*TAU/nb+(T()-.5)*.5,rc=r/PH,Hc=H/PH*(.45+T()*.35),bx=cx+Math.cos(a)*r*.95,bz=cz+Math.sin(a)*r*.95,ya=yb-Hc*.6;
     corb(bx,bz,rc,ya-rc*1.3,ya,lv===0?6:4,ph);tower(bx,bz,ya,rc,Hc,lv+1,sd*31+i*7+1,0);}}
   return {ph,ns,ap:r*Math.cos(PI/ns),yb};};
  /* lit windows (99) on the face of a tower that looks toward the viewer */
  const wins=(cx,cz,o,y0)=>{if(!o)return;const st=TAU/o.ns,i=Math.round((-PI/2-o.ph)/st-.5),af=o.ph+(i+.5)*st,rr=o.ap+.15,c=Math.cos(af),s=Math.sin(af),x=cx+c*rr,z=cz+s*rr;
   for(let j=0,yy=o.yb-5;j<4&&yy>y0+5;j++,yy-=6.5)if(G()<.55)K.quad([x+s*.7,yy-1.3,z-c*.7],[x-s*.7,yy-1.3,z+c*.7],[x-s*.7,yy+1.3,z+c*.7],[x+s*.7,yy+1.3,z-c*.7],99,[cx,yy,cz]);};
  /* a hall along the terrace: stone walls, slate gable roof */
  const hall=(a,rr,y0,L,D,Hh)=>{const c=Math.cos(a),s=Math.sin(a),hx=c*rr,hz=s*rr,P=(i,j,y)=>[hx-s*L*i/2+c*D*j/2,y,hz+c*L*i/2+s*D*j/2],ct=[hx,y0+Hh*.5,hz],yt=y0+Hh,yr=yt+D*.5,cs=[[-1,-1],[1,-1],[1,1],[-1,1]];
   for(let i=0;i<4;i++){const p=cs[i],q=cs[(i+1)%4];K.quad(P(p[0],p[1],y0),P(q[0],q[1],y0),P(q[0],q[1],yt),P(p[0],p[1],yt),95,ct);}
   K.quad(P(-1,-1,yt),P(1,-1,yt),P(1,0,yr),P(-1,0,yr),96,[hx,y0,hz]);K.quad(P(-1,1,yt),P(1,1,yt),P(1,0,yr),P(-1,0,yr),96,[hx,y0,hz]);
   K.quad(P(-1,-1,yt),P(-1,1,yt),P(-1,0,yr),P(-1,0,yr),95,ct);K.quad(P(1,-1,yt),P(1,1,yt),P(1,0,yr),P(1,0,yr),95,ct);};
  /* THE MOUNTAIN CORE: ledge (98) and battered scarp (95) for every terrace, each its own band so edges stay sharp */
  const prof=[[[Ry(0)+6,-12],[Ry(0),0],95,1]];
  for(let k=0;k<NK;k++){const y=DY*k;prof.push([[Ry(k),y],[Sb(k),y],98,1],[[Sb(k),y],[Ry(k+1),y+DY],95,3]);}
  prof.push([[Ry(NK),DY*NK],[0,DY*NK],98,2]);
  for(const [p0,p1,m,nv] of prof){const dr=p1[0]-p0[0],dy=p1[1]-p0[1];
   K.grid(160,nv,(u,v)=>{const a=u*TAU,y=p0[1]+dy*v,r=(p0[0]+dr*v)*gw(a,y);return [Math.cos(a)*r,y,Math.sin(a)*r];},true,m,
    (p,q,u)=>{const a=u*TAU;return q[0]*Math.cos(a)*dy+q[2]*Math.sin(a)*dy-q[1]*dr<0;});}
  /* THE RINGS */
  for(let k=0;k<=NK;k++){const y=DY*k,R0=Ry(k),Hw=Math.round(18-7*k/NK),yw=y+Hw-1,bat=12;
   const A=[-PI/2];for(let a=-PI/2;;){const st=(72/R0)/dn(a)*(.75+.5*G());if(a+st>-PI/2+TAU-.5*(72/R0))break;a+=st;A.push(a);}
   const V=A.map(a=>{const r=R0*gw(a,y)+1;return {a,r,x:Math.cos(a)*r,z:Math.sin(a)*r,ix:Math.cos(a)*(r-3.5),iz:Math.sin(a)*(r-3.5)};});
   /* the curtain wall: straight runs between towers; outer face, the crenel band, the wall-walk, the inner face */
   for(let i=0;i<V.length;i++){const a=V[i],b=V[(i+1)%V.length],mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
    K.quad([a.x,y-6,a.z],[b.x,y-6,b.z],[b.x,yw,b.z],[a.x,yw,a.z],95,[0,y,0]);
    K.quad([a.x,yw,a.z],[b.x,yw,b.z],[b.x,yw+1,b.z],[a.x,yw+1,a.z],CR,[0,yw,0]);
    K.quad([a.x,yw,a.z],[b.x,yw,b.z],[b.ix,yw,b.iz],[a.ix,yw,a.iz],95,[mx,yw-5,mz]);
    K.quad([a.ix,y,a.iz],[b.ix,y,b.iz],[b.ix,yw,b.iz],[a.ix,yw,a.iz],95,[2*mx,y,2*mz]);}
   /* the gate on the axis facing the viewer: pointed dark arch between two towers, one above the other all the way up */
   {const r=V[0].r,zg=-(r+.4),hw=Math.max(2.3,3.5-k*.07),gs=hw*2,ga=hw*3.1;
    K.quad([-hw,y,zg],[hw,y,zg],[hw,y+gs,zg],[-hw,y+gs,zg],97,[0,y,0]);K.quad([-hw,y+gs,zg],[hw,y+gs,zg],[0,y+ga,zg],[0,y+ga,zg],97,[0,y,0]);
    for(const sx of [-1,1]){const rt=5+G()*2,a=-PI/2+sx*(hw+rt*.9)/r,rr=R0*gw(a,y)+1+rt*.3,x=Math.cos(a)*rr,z=Math.sin(a)*rr,o=tower(x,z,y-Math.min(55,(rt*1.3+1.5)*DY/bat),rt,Hw+12+G()*10+Math.min(55,(rt*1.3+1.5)*DY/bat),0,G()*1e9,1);wins(x,z,o,y);}}
   /* towers at every angle of the wall, rooted down the scarp below so none hangs in the air */
   for(let i=1;i<V.length;i++){const v=V[i],rt=(5.5+G()*5)*(k<10?1:.85),rr=v.r+rt*.3,x=Math.cos(v.a)*rr,z=Math.sin(v.a)*rr,drop=k===0?6:Math.min(55,(rt*1.3+1.5)*DY/bat),
     o=tower(x,z,y-drop,rt,drop+Hw+6+G()*20,0,G()*1e9,0);if(Math.sin(v.a)<.2&&G()<.45)wins(x,z,o,y);}
   if(k===NK){/* the crowning keep: 16 m radius, 95 m of wall, a 46 m slate spire, its tip ~1100 m; six towers round it */
    tower(0,0,y-1,16,95,0,G()*1e9,1);
    for(let i=0;i<6;i++){const a=-PI/2+(i+.5)*TAU/6,x=Math.cos(a)*32,z=Math.sin(a)*32;tower(x,z,y-1,6.5+G()*2,40+G()*22,0,G()*1e9,i%2?1:2);}
    continue;}
   /* castles on the ledge, standing against the foot of the next scarp, some taller than the next wall */
   const Lb=Ry(k)-Sb(k),S0=Sb(k);
   for(let a=-PI/2,f=1;a<-PI/2+TAU-.02;f=0){const r=f?9+G()*2:4+G()*7,H=f?52+G()*20:16+G()*G()*60,rr=(S0+r*.5+G()*Math.max(0,Lb*.45-r))*gw(a,y),x=Math.cos(a)*rr,z=Math.sin(a)*rr;
    const o=tower(x,z,y-1,r,H,0,G()*1e9,0);if(Math.sin(a)<.2&&G()<.4)wins(x,z,o,y);
    const st=(76/S0)/dn(a)*(.6+.8*G());
    if(G()<.6){const ah=a+st*.5,L=12+G()*18,D=7+G()*5;hall(ah,(S0+D*.5+2+G()*Math.max(0,Lb*.4-D))*gw(ah,y),y-.5,L,D,7+G()*9);}
    a+=st;}}
  return K;},
 mats:`else if(mt(95.)){vec3 nl=normalize(cross(dFdx(w),dFdy(w)));vec2 tq=vec2(-nl.z,nl.x);float vt=step(abs(nl.y),.6),s=dot(w.xz,tq/max(length(tq),.001)),fs=fwidth(s)+fwidth(w.y);
  vec2 q=vt>.5?vec2(s,w.y):w.xz;vec4 A=ashlar(q*vec2(.8,1.));float fj=fwidth(A.x),j=mix(.05,1.-smoothstep(.015,.015+fj*1.5,A.x),smoothstep(.25,.06,fj));
  float px=length(vP-uEyeF)*.0015,o1=clamp(.3/px-1.,0.,1.),o2=clamp(.05/px-1.,0.,1.),o3=clamp(.004/px-1.,0.,1.);   /* octaves fade out as they shrink below a pixel */
  float hb=hash(floor(w.xz/7.3)+floor(w.y/23.)),tl=noise(q*3.1)*.5+(noise(q*17.)-.5)*.35*o1+(noise(q*90.)-.5)*.3*o2+(hash(floor(q*700.))-.5)*.25*o3;   /* tooling, grain to the millimetre */
  float vn1=1.-smoothstep(0.,.035,abs(noise(q*.7+A.y*9.)-.5)),vn2=(1.-smoothstep(0.,.03,abs(noise(q*4.3+A.y*5.)-.5)))*o1;   /* veins at two scales */
  c=mix(vec3(172,165,150),vec3(226,219,202),A.y*.45+hb*.55)/255.*(.9+.2*tl)*mix(vec3(1.),vec3(1.03,.99,.93),hash(vec2(A.y,hb)*9.));   /* per-stone tint, warm or cool */
  c*=1.-.1*vn1-.06*vn2;
  c=mix(c,vec3(105,98,88)/255.,j*.85);h=.012*tl-.07*j-.004*vn2;bk=.6;spec=.1+.5*step(.985,hash(floor(q*900.)))*o3;gloss=12.+60.*o3;   /* pale limestone, deep lime-mortar joints, calcite sparkle */
  float st=smoothstep(.3,.75,noise(vec2(s*1.6,w.y*.025))*noise(vec2(s*.35,1.7))*1.6)*smoothstep(8.,50.,mod(w.y,60.))*vt;c*=1.-.32*st;   /* rain streaks staining down from each ledge above */
  c=mix(c,vec3(176,168,118)/255.*(.85+.3*noise(q*11.)),.5*smoothstep(.64,.74,noise(q*.55+hb*7.))*(o1*.6+.4));   /* lichen rosettes */
  float yl=mod(w.y+3.,60.);c=mix(c,vec3(74,88,46)/255.,.6*(1.-smoothstep(1.,9.,yl))*smoothstep(.4,.7,noise(w.xz*.2+w.y*.05)));   /* moss creeping up from each ledge */
  c*=.62+.38*smoothstep(0.,30.,mod(w.y,60.));   /* the crowded foot of every terrace lies in shadow: depth */
  if(vt>.5){vec2 cl=vec2(s/3.6,w.y/4.8),f=(fract(cl)-.5)*vec2(3.6,4.8);float r=hash(floor(cl)+vec2(7.,3.)),bw=r>.85?.48:.12,bh=r>.85?.95:.75,d=max(abs(f.x)-bw,abs(f.y)-bh),
   wn=step(.5,r)*(1.-smoothstep(-.03,.03,d)),fd=smoothstep(1.2,.3,fs);
   c=mix(c*(1.-.06*step(.5,r)*(1.-fd)),vec3(.03,.026,.022),wn*fd);h-=.3*wn*fd;}   /* arrow loops and windows */
  if(vM>95.1&&w.y-floor(w.y+.02)>.42&&fract(s/2.3)>.58){if(fs<.7)discard;c*=.55;}}   /* crenels: 1.3 m merlons, 1 m embrasures */
 else if(mt(96.)){float px=length(vP-uEyeF)*.0015,o1=clamp(.12/px-1.,0.,1.),o2=clamp(.01/px-1.,0.,1.);
  vec3 nl=normalize(cross(dFdx(w),dFdy(w)));vec2 tq=vec2(-nl.z,nl.x);float s=dot(w.xz,tq/max(length(tq),.001)),rw=w.y*4.2,row=floor(rw),cx=s/.22+row*.5,fx=fract(cx)-.5,fy=fract(rw);
  float id=hash(vec2(floor(cx),row)),eg=fy-.22*(1.-4.*fx*fx),ln=smoothstep(0.,.12,eg)*smoothstep(.5,.42,abs(fx));   /* overlapping courses, round-butted scales, each lapping the one below */
  c=mix(vec3(48,52,62),vec3(88,92,102),id*.6+noise(w.xz*1.7+w.y*.6)*.4)/255.*mix(.9,.72+.32*ln,o1)*(1.+(noise(vec2(cx,rw)*9.)-.5)*.2*o2);
  c=mix(c,vec3(96,104,74)/255.,.3*smoothstep(.6,.9,noise(w.xz*.4+w.y*.2)));c=mix(c,vec3(150,146,130)/255.,.25*smoothstep(.7,.8,noise(vec2(s,w.y)*1.3+id))*o1);   /* moss and lichen */
  h=(.018*fy-.01*(1.-ln))*o1;bk=.6;spec=.3+.15*id;gloss=30.+20.*o2;}   /* slate spires */
 else if(mt(97.)){float px=length(vP-uEyeF)*.0015,b=clamp(step(.85,fract(w.y*1.1))+step(.85,fract((w.x+w.z)*1.1)),0.,1.);
  c=vec3(.018,.016,.015)*(.8+.4*noise(w.xy*2.+w.z))+vec3(.03,.026,.022)*b*clamp(.3/px-1.,0.,1.);h=-.4+.02*b;spec=.05+.2*b;gloss=20.;stl=1.;gm=.3*b;}   /* gate recess, the iron portcullis in it */
 else if(mt(98.)){float px=length(vP-uEyeF)*.0015,o1=clamp(.2/px-1.,0.,1.),o2=clamp(.02/px-1.,0.,1.),n=noise(w.xz*.35),n2=noise(w.xz*3.1),n3=noise(w.xz*24.),pv=smoothstep(.55,.7,noise(w.xz*.09+5.));
  c=mix(vec3(46,62,28),vec3(98,108,52),n*.6+(n2-.5)*.3*o1+.2)/255.*(1.+(n3-.5)*.35*o2);   /* moss cushions and grass at three scales */
  c=mix(c,vec3(124,112,60)/255.,.3*smoothstep(.6,.8,noise(w.xz*.8+3.)));   /* dry tufts */
  vec4 A=ashlar(w.xz*1.3);float j=1.-smoothstep(.02,.02+fwidth(A.x)*1.5,A.x);
  c=mix(c,mix(vec3(150,142,126)/255.*(.8+.3*A.y),vec3(58,74,34)/255.,j*o1),pv*.75);h=.04*n2*o1+.02*n3*o2-.03*j*pv*o1;spec=.05;}   /* old paving, moss in its joints */
 else if(mt(99.)){float px=length(vP-uEyeF)*.0015,on=step(.3,hash(floor(w.xz*.7)+vec2(floor(w.y*.3)))),
  mu=clamp(.05/px-1.,0.,1.)*(1.-smoothstep(.03,.06,min(.5-abs(fract((w.x+w.z)*2.4)-.5),.5-abs(fract(w.y*1.6)-.5))));   /* lead cames over the panes */
  c=vec3(.045,.038,.03)*(.8+.4*noise(w.xy*9.+w.z))+vec3(.03,.028,.024)*mu;h=.01*mu;Ladd=vec3(1.,.6,.28)*(1.6+.4*sin(uT*1.3+w.x))*uLight*on*(1.-.8*mu);spec=.4;gloss=60.;}`,   /* windows, warm at night */
 light:``
};
MOD_CASTLE.place={rot:-0.25,off:[2474.0,0,9627.1]};
HZ_ADD(MOD_CASTLE);
