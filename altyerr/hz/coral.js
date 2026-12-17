/* THE CORAL PALACE: a white lace palace grown like coral along the sea, ~400 m long on local x, front to -z.
   Five sea arches (44, 58, 70, 58, 44 m) spring from piers of eroded ochre rock; each arch is three orders deep, one set inside
   the next (faces set back 1 m and 0.618 m). Deck at 45 m with a cornice on corbels, balustrades 1.1 m, and an arcaded loggia whose
   back wall glows. Seven round towers stand over the piers (and one set back over the crown): a plinth storey, then tiers of pierced
   lace in 5 m storeys, each tier narrower by sqrt(phi), ringed by round balconies on 13 corbels, with pinnacles set by the golden
   angle; small balconies on corbels spiral round by the golden angle storey by storey; ribbed domes, arcaded lanterns, spires
   with crockets, gold finials. Materials: 90 rock, 91 lace (.0 tower lace, .2 ring balustrade, .4 straight balustrade),
   92 white stone (.0 masonry, .2 domes, .4 arch stone grown over rock), 93 gold, 94 warm interior light. */
const MOD_CORAL={
 name:"The Coral Palace",
 place:{rot:0,off:[0,0,0]},
 grow(){const K=Kit(),PH=1.6180339887,GA=137.507764*D2R,DK=45,DZ=15,HY=Math.hypot,T=L=>Math.max(1,Math.ceil(L/1.9));
  const LL=(a,b)=>HY(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  /* a flat quad cut into tiles <= 1.9 m, its normal facing away from point o */
  const Q=(a,b,c,d,m,o)=>K.grid(T(Math.max(LL(a,b),LL(d,c))),T(Math.max(LL(a,d),LL(b,c))),(u,v)=>[0,1,2].map(i=>a[i]*(1-u)*(1-v)+b[i]*u*(1-v)+c[i]*u*v+d[i]*(1-u)*v),false,m,
   (p,n)=>n[0]*(p[0]-o[0])+n[1]*(p[1]-o[1])+n[2]*(p[2]-o[2])<0);
  const BX=(x0,y0,z0,x1,y1,z1,m)=>{const P=(i,j,k)=>[i?x1:x0,j?y1:y0,k?z1:z0],c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];
   [[P(0,0,0),P(0,1,0),P(0,1,1),P(0,0,1)],[P(1,0,0),P(1,1,0),P(1,1,1),P(1,0,1)],[P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1)],
    [P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)],[P(0,0,0),P(1,0,0),P(1,1,0),P(0,1,0)],[P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1)]].forEach(q=>Q(q[0],q[1],q[2],q[3],m,c));};
  /* a turned profile, bottom to top (outward = left of the path), its segments cut to <= 1.9 m */
  const turn=(cx,cz,prof,m,disp,nu)=>{const P=[prof[0]];for(let i=1;i<prof.length;i++){const a=prof[i-1],b=prof[i],k=T(HY(b[0]-a[0],b[1]-a[1]));
    for(let j=1;j<=k;j++)P.push([a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k]);}
   K.lathe(cx,cz,P,nu||Math.max(8,T(TAU*Math.max(...P.map(p=>p[0])))),m,disp);};
  const cyl=(cx,cz,r,y0,y1,m)=>turn(cx,cz,[[r,y0],[r,y1]],m);
  const ann=(cx,cz,r0,r1,y,m,up)=>turn(cx,cz,up?[[r1,y],[r0,y]]:[[r0,y],[r1,y]],m);

  /* ---- THE ARCHES: piers 16 m, spans in phi-ish steps, crowns all at 39 m ---- */
  const Wp=16,SP=[44,58,70,58,44],spans=[],piers=[];let x=-185;
  piers.push(x+Wp/2);x+=Wp;for(const S of SP){const a=S/2;spans.push({xc:x+a,a,ys:39-a});x+=S;piers.push(x+Wp/2);x+=Wp;}
  const OR=[2.4,.92,0],OZ=[0,1,1.618];   /* three orders: opening a+OR[k], its face set back OZ[k] from the wall */
  const arcPt=(s,u,rho)=>{const L=s.ys+2,f=L/(2*L+PI*s.a);if(u<f)return [s.xc-rho,-2+L*u/f];if(u>1-f)return [s.xc+rho,-2+L*(1-u)/f];
   const t=PI*(1-(u-f)/(1-2*f));return [s.xc+rho*Math.cos(t),s.ys+rho*Math.sin(t)];};
  const inw=s=>(p,n)=>n[0]*(p[0]-s.xc)+n[1]*(p[1]-Math.min(p[1],s.ys))>0;
  for(const s of spans){const nU=T(2*(s.ys+2)+PI*(s.a+2.4)),zb=DZ-OZ[2];
   K.grid(nU,T(2*zb),(u,v)=>{const [px,py]=arcPt(s,u,s.a);return [px,py,-zb+2*zb*v];},false,92.4,inw(s));   /* the barrel */
   for(const sg of [-1,1]){
    for(let k=0;k<2;k++){const z0=sg*(DZ-OZ[k]),z1=sg*(DZ-OZ[k+1]);
     K.grid(nU,1,(u,v)=>{const [px,py]=arcPt(s,u,s.a+OR[k]);return [px,py,z0+(z1-z0)*v];},false,92.4,inw(s));
     K.grid(nU,1,(u,v)=>{const A=arcPt(s,u,s.a+OR[k+1]),B=arcPt(s,u,s.a+OR[k]);return [A[0]+(B[0]-A[0])*v,A[1]+(B[1]-A[1])*v,z1];},false,92.4,(p,n)=>n[2]*sg<0);}
    /* the spandrel wall, pier centre to pier centre, in three pieces so its corners are exact */
    const z=sg*DZ,hw=s.a+Wp/2,r0=s.a+2.4,H=DK-s.ys,t1=Math.atan2(H,hw),fl=(p,n)=>n[2]*sg<0;
    const piece=(ta,tb,oa,ob)=>K.grid(T(Math.max(HY(ob[0]-oa[0],ob[1]-oa[1]),r0*(tb-ta))),T(H),(u,v)=>{const t=ta+(tb-ta)*u,ix=s.xc+r0*Math.cos(t),iy=s.ys+r0*Math.sin(t),
      ox=oa[0]+(ob[0]-oa[0])*u,oy=oa[1]+(ob[1]-oa[1])*u;return [ix+(ox-ix)*v,iy+(oy-iy)*v,z];},false,92.4,fl);
    piece(0,t1,[s.xc+hw,s.ys],[s.xc+hw,DK]);piece(t1,PI-t1,[s.xc+hw,DK],[s.xc-hw,DK]);piece(PI-t1,PI,[s.xc-hw,DK],[s.xc-hw,s.ys]);
    for(const sx of [-1,1]){const xa=s.xc+sx*r0,xb=s.xc+sx*hw;Q([xa,-2,z],[xb,-2,z],[xb,s.ys,z],[xa,s.ys,z],92.4,[(xa+xb)/2,s.ys/2,z-sg]);}}}
  for(const sg of [-1,1]){const z=sg*DZ;for(const ex of [-1,1]){const x0=ex*195,x1=ex*177;Q([x0,-2,z],[x1,-2,z],[x1,DK,z],[x0,DK,z],92.4,[(x0+x1)/2,20,z-sg]);}}
  for(const ex of [-1,1]){const xe=ex*195;Q([xe,-2,-DZ],[xe,-2,DZ],[xe,DK,DZ],[xe,DK,-DZ],92.4,[xe-ex,20,0]);}

  /* ---- THE DECK: paving, a cornice on both faces, a corbel table, balustrades ---- */
  Q([-195,DK,-DZ],[195,DK,-DZ],[195,DK,DZ],[-195,DK,DZ],92,[0,DK-1,0]);
  const CP=[[0,41.6],[.3,41.9],[.3,42.4],[.9,43.1],[1.3,43.9],[1.4,44.3],[1.4,45],[0,45]],nC=CP.length-1;
  for(const sg of [-1,1])K.grid(T(390),nC,(u,v)=>{const k=Math.min(nC-1,Math.floor(v*nC)),f=v*nC-k,o=CP[k][0]+(CP[k+1][0]-CP[k][0])*f,y=CP[k][1]+(CP[k+1][1]-CP[k][1])*f;
   return [-195+390*u,y,sg*(DZ+o)];},false,92,(p,n)=>n[1]*(p[1]-43)+n[2]*(p[2]-sg*(DZ-1))<0);
  /* towers: x, base radius, z of axis, storeys per lace tier (Fibonacci-ish, phi in the radii) */
  const TW=[[-177,8.6,-10.7,[2,1,1]],[-117,11,-9.5,[2,2,1]],[-43,14,-8,[3,1,1]],[0,10,3,[3,2,2]],[43,14,-8,[3,1,1]],[117,11,-9.5,[2,2,1]],[177,8.6,-10.7,[2,1,1]]];
  const free=(lo,hi,pad,all)=>{const out=[];let a=lo;for(const [tx,R,tz] of TW){if(!all&&tz>0)continue;const b0=tx-R-pad,b1=tx+R+pad;if(b1<a||b0>hi)continue;
   if(b0>a)out.push([a,b0]);a=Math.max(a,b1);}if(a<hi)out.push([a,hi]);return out;};
  for(let cx=-192;cx<=192;cx+=3.09){if(TW.some(([tx,R,tz])=>tz<0&&Math.abs(cx-tx)<R+1.5))continue;BX(cx-.28,39.9,-DZ-.75,cx+.28,41.6,-DZ,92);}
  for(const [a,b] of free(-195,195,1.2,false))Q([a,DK,-16.3],[b,DK,-16.3],[b,DK+1.1,-16.3],[a,DK+1.1,-16.3],91.4,[(a+b)/2,DK,-15.3]);
  Q([-195,DK,16.3],[195,DK,16.3],[195,DK+1.1,16.3],[-195,DK+1.1,16.3],91.4,[0,DK,15.3]);
  /* the loggia: columns 3.09 m apart, round arches, a roof, and behind them a warm-lit wall */
  for(const [a,b] of free(-192,192,2.5,true)){const n=Math.floor((b-a)/3.09);if(n<2)continue;const x0=(a+b)/2-n*3.09/2,xe=x0+n*3.09,hb=1.545;
   for(let i=0;i<=n;i++)turn(x0+i*3.09,-13.5,[[.36,DK],[.36,DK+.3],[.24,DK+.42],[.2,DK+.6],[.17,DK+2.9],[.26,DK+3.05],[.34,DK+3.3]],92,null,8);
   for(let i=0;i<n;i++){const xm=x0+(i+.5)*3.09;
    K.grid(8,2,(u,v)=>{const dx=-hb+2*hb*u,yb=DK+3.3+Math.sqrt(Math.max(0,hb*hb-dx*dx));return [xm+dx,yb+(DK+5.8-yb)*v,-13.9];},false,92,(p,nn)=>nn[2]>0);
    let pr=null;for(let j=0;j<=6;j++){const t=PI*j/6,pt=[xm-hb*Math.cos(t),DK+3.3+hb*Math.sin(t),-13.95];if(pr)K.tube(pr,pt,.1,92,6);pr=pt;}}
   BX(x0-.4,DK+5.8,-14.2,xe+.4,DK+6.4,-5.8,92);
   Q([x0-.4,DK,-6],[xe+.4,DK,-6],[xe+.4,DK+5.8,-6],[x0-.4,DK+5.8,-6],94,[(x0+xe)/2,DK+3,-5]);
   for(const xx of [x0-.4,xe+.4])Q([xx,DK,-13.9],[xx,DK,-6],[xx,DK+5.8,-6],[xx,DK+5.8,-13.9],92,[(x0+xe)/2,DK+3,-10]);}

  /* ---- THE TOWERS ---- */
  TW.forEach(([tx,R,tz,ST],ti)=>{const ph=ti*1.1;let y=DK+5,s=1,rw=R;
   if(tz<0)turn(tx,tz,[[R*.22,DK-R*1.55],[R*.5,DK-R*1.05],[R*.78,DK-R*.55],[R+1,DK-.9],[R+1,DK],[R,DK]],92,   /* the corbelled cone under the overhang, 13 ribs */
    (a,yy)=>yy<DK-1?1+.07*Math.pow(Math.abs(Math.cos(a*6.5+ph)),4):1,Math.ceil(TAU*(R+1)/1.9/13)*13);
   cyl(tx,tz,R,DK,DK+5,92);   /* the plinth storey */
   const terr=(y,rin,rw,k)=>{const ro=rw+1.6;ann(tx,tz,rin,ro,y,92,1);ann(tx,tz,rw,ro,y-.45,92,0);cyl(tx,tz,ro,y-.45,y,92);cyl(tx,tz,ro-.08,y,y+1.1,91.2);
    for(let i=0;i<13;i++){const a=i*TAU/13+k*GA+ph,c=Math.cos(a),sn=Math.sin(a);K.tube([tx+(rw-.2)*c,y-2.6,tz+(rw-.2)*sn],[tx+(ro-.25)*c,y-.45,tz+(ro-.25)*sn],.26,92,6);}
    for(let i=0;i<5;i++){const a=i*GA+k*.5+ph,px=tx+(ro-.08)*Math.cos(a),pz=tz+(ro-.08)*Math.sin(a);   /* pinnacles set by the golden angle */
     turn(px,pz,[[.42,y],[.42,y+1.5],[.55,y+1.7],[.3,y+1.9],[.001,y+4.6]],92,null,6);turn(px,pz,[[.001,y+4.35],[.17,y+4.55],[.12,y+4.75],[.001,y+5.3]],93,null,8);}};
   ST.forEach((n,t)=>{const rt=R*Math.pow(PH,-t/2),y1=y+5*n;terr(y,rt,rw,t);
    cyl(tx,tz,rt,y,y1,91);cyl(tx,tz,rt-2.2,y,y1,94);   /* the lace skin, and 2.2 m behind it the lit rooms */
    for(let k=0;k<=n;k++){const yk=y+5*k;if(k<n)ann(tx,tz,rt-2.2,rt,yk+.02,92,1);if(k>0)ann(tx,tz,rt-2.2,rt,yk-.3,92,0);
     if(k>0&&k<n){const a=(s+k)*GA+ph,bx=tx+(rt+.35)*Math.cos(a),bz=tz+(rt+.35)*Math.sin(a);   /* a round balcony on its corbel, turned by the golden angle each storey */
      turn(bx,bz,[[.12,yk-2.6],[.7,yk-1.5],[1.3,yk-.6],[1.55,yk-.3],[1.55,yk+1.1],[1.4,yk+1.1],[1.4,yk+.02],[.001,yk+.02]],92,null,16);}}
    s+=n;y=y1;rw=rt;});
   /* cornice, ribbed dome, arcaded lantern, spire, gold finial */
   const rT=rw;turn(tx,tz,[[rT,y],[rT+.6,y+.25],[rT+.6,y+.6],[rT-.4,y+.6]],92);
   const rd=rT-.4,rl=rT*.382,em=Math.acos(rl/rd),dp=[];for(let i=0;i<=12;i++){const e=em*i/12;dp.push([rd*Math.cos(e),y+.6+rd*1.12*Math.sin(e)]);}
   turn(tx,tz,dp,92.2,a=>1+.035*Math.pow(Math.abs(Math.cos(a*6.5)),4),52);
   const yl=dp[12][1],hl=rl*PH,cr_=rl*.085,hc=rl*.92*Math.sin(PI/8),yc=yl+hl+hc;
   turn(tx,tz,[[rl+.35,yl-.3],[rl+.35,yl],[.001,yl]],92);
   const cp=k=>{const a=k*TAU/8+ph;return [tx+rl*.92*Math.cos(a),yl+hl,tz+rl*.92*Math.sin(a)];};
   for(let k=0;k<8;k++){const A=cp(k),B=cp(k+1),M=[(A[0]+B[0])/2,A[1],(A[2]+B[2])/2];for(let j=0;j<3;j++)K.tube([A[0],yl+hl*j/3,A[2]],[A[0],yl+hl*(j+1)/3,A[2]],cr_,92,6);
    let pr=A;for(let j=1;j<=6;j++){const t=PI*j/6,pt=[M[0]+(A[0]-M[0])*Math.cos(t),M[1]+hc*Math.sin(t),M[2]+(A[2]-M[2])*Math.cos(t)];K.tube(pr,pt,cr_*.8,92,6);pr=pt;}}
   cyl(tx,tz,rl*.45,yl,yc,94);
   turn(tx,tz,[[rl*.9,yc],[rl+.3,yc],[rl+.3,yc+.45],[rl*.95,yc+.45]],92);
   const e2=Math.acos(.28/.95),sd=[];for(let i=0;i<=6;i++){const e=e2*i/6;sd.push([rl*.95*Math.cos(e),yc+.45+rl*.95*Math.sin(e)]);}
   turn(tx,tz,sd,92.2,null,24);
   const ysp=sd[6][1],Hs=rl*PH*PH;
   turn(tx,tz,[[rl*.28,ysp],[rl*.34,ysp+.5],[rl*.2,ysp+.9],[.001,ysp+Hs]],92,(a,yy)=>1+.3*Math.pow(Math.abs(Math.cos(a*4)),6)*(.5+.5*Math.sin((yy-ysp)*4)),16);
   const yF=ysp+Hs-.3;turn(tx,tz,[[.001,yF],[.2,yF+.2],[.24,yF+.45],[.12,yF+.68],[.05,yF+.8],[.001,yF+1.6]],93,null,10);});

  /* ---- THE ROCK: a mass at the foot of each pier, and sea stacks in front ---- */
  const blob=(cx,cz,rx,rz,h,open,sd)=>K.grid(T(TAU*Math.max(rx,rz)*1.5),T((h+2)*1.6),(u,v)=>{const a=u*TAU,y=-2+(h+2)*v,k=open?1-.55*v:Math.pow(Math.max(0,1-v*v),.45),c=Math.cos(a),s=Math.sin(a),
    n1=fb(c*1.7+sd,y*.11+s*1.7),cav=Math.max(0,vn(c*4.3+s*2.1+sd*3,y*.32)-.62)*2.2,f=k*(1+.4*(n1-.5)-.26*cav);return [cx+rx*f*c,y,cz+rz*f*s];},
   true,90,(p,n)=>n[0]*(p[0]-cx)+n[1]*(p[1]+2)+n[2]*(p[2]-cz)<0);
  piers.forEach((xp,i)=>{const l=spans[i-1],r=spans[i],ys=Math.min(l?l.ys:99,r?r.ys:99);blob(xp,0,14,22,ys+10,1,i*3.7);});
  [[-150,-55,9,9,14],[-20,-72,6,5,8],[62,-50,11,9,20],[135,-64,7,6,10],[205,-30,14,12,26],[-208,-26,12,14,30]].forEach(([bx,bz,a,b,h],i)=>blob(bx,bz,a,b,h,0,11+i*2.3));
  return K;},
 mats:`else if(mt(90.)||(mt(92.)&&vM>92.3)){   /* CORAL ROCK: ochre, eaten into holes and pits, salt-crusted, green-black at the tide; crusted white upward; the arches' stone grown over it */
  float px=length(vP-uEyeF)*.0015,o1=clamp(.4/px-1.,0.,1.),o2=clamp(.06/px-1.,0.,1.),o3=clamp(.003/px-1.,0.,1.);
  float n=fbm3(w*.09),n2=fbm3(w*.45+3.),hl=smoothstep(.57,.67,fbm3(w*vec3(.3,.2,.3)+7.)),hs=smoothstep(.6,.7,fbm3(w*1.5+1.))*o1,pt=smoothstep(.62,.75,noise(w.xy*9.+w.z*7.))*o2,rg=1.-abs(2.*fbm3(w*.9+4.)-1.);
  float cr=mt(90.)?smoothstep(.45,.8,n2+(w.y-12.)*.025+Ng.y*.3):smoothstep(-5.,5.,w.y-14.+16.*(n-.5)),ho=max(hl*(1.-.6*cr),hs*.7);
  c=mix(mix(vec3(118,64,30),vec3(200,142,80),smoothstep(.3,.7,n*.6+n2*.4))/255.,vec3(234,226,210)/255.*(.86+.14*n2),cr);
  c*=.88+.24*noise(vec2(w.y*2.5+n*3.,(w.x+w.z)*.1));c=mix(c,vec3(34,18,9)/255.,max(ho,pt*.6)*.9);
  float tide=1.-smoothstep(1.6,3.2,w.y+.8*noise(w.xz*.7)),salt=smoothstep(.55,.75,noise(w.xz*5.+w.y*3.))*smoothstep(.6,2.,w.y)*(1.-smoothstep(3.5,6.,w.y));
  c=mix(c,mix(vec3(14,22,16),vec3(40,58,30),noise(w.xz*4.+w.y*6.)*o1)/255.,tide*.85);c=mix(c,vec3(.86,.85,.82),salt*.6*(1.-tide*.5));
  c+=.25*step(.992,hash(floor(w.xy*500.)+floor(w.z*500.)*vec2(.37,.71)))*o3*cr;
  h=n*1.1+n2*.4+cr*rg*.35-ho*1.2-pt*.25+(noise(w.xy*40.+w.z*31.)-.5)*.06*o2;c*=.62+.38*smoothstep(-.2,.6,h-n*.8);bk=.9;spec=.08+.5*tide;gloss=18.+30.*tide;}
 else if(mt(91.)){   /* LACE: white stone pierced three deep (great arch; two lancets, an oculus of six foils; interlaced rings), and balustrades */
  float fv=vM-91.,fw=length(fwidth(w))+1e-4,px=length(vP-uEyeF)*.0015,o2=clamp(.03/px-1.,0.,1.),o3=clamp(.002/px-1.,0.,1.),ax=abs(w.x);
  vec2 C=ax<21.5?vec2(0.,3.):ax<80.?vec2(43.,-8.):ax<147.?vec2(117.,-9.5):vec2(177.,-10.7);C.x*=sign(w.x);
  vec2 d=w.xz-C;float r=length(d),az=atan(d.y,d.x),y5=w.y-45.,st=floor(y5/5.),yy=y5-st*5.,n=fbm3(w*1.3);
  c=vec3(240,234,222)/255.*(.9+.1*n)*(.97+.06*noise(w.xy*80.+w.z*60.)*o2);c+=.3*step(.993,hash(floor(w.xy*700.)+floor(w.z*700.)*vec2(.37,.71)))*o3;spec=.15;gloss=16.;
  if(fv>.1){float s=(fv>.3?w.x:az*r)/.32,x=abs(fract(s)-.5)*.32,t=clamp((yy-.16)/.8,0.,1.),hw=(yy<.16||yy>.96)?1.:.035+.05*sin(3.1416*t)*sin(3.1416*t)+.03*(1.-smoothstep(0.,.08,abs(t-.72)));
   if(x>hw){if(fw<.05)discard;c*=.55;}h=.04*min(hw-x,.1);}
  else{float bw=6.2831853*r/13.,x=(fract((az+st*2.3999632)*13./6.2831853)-.5)*bw,a=bw*.309,spr=4.35-a;   /* 13 bays, each storey turned by the golden angle */
   vec2 q=vec2(x,yy-spr);float d1=max(q.y<0.?abs(x)-a:length(q)-a,1.1-yy),a0=a*1.618,d0=max(q.y<0.?abs(x)-a0:length(q)-a0,.55-yy);
   if(d1>0.){float rec=step(d0,0.);h=.14*(1.-smoothstep(0.,.1,abs(d1-.16)))+.1*(1.-smoothstep(0.,.08,abs(d0)))-.3*rec+.25*step(4.7,yy)+.15*(1.-step(.35,yy));
    c*=1.-.35*rec*smoothstep(0.,.3,d1);}
   else if(fw>a*.22){c=vec3(70,46,28)/255.;h=0.;Ladd=vec3(1.,.56,.24)*(.06+1.5*uLight);}
   else{float xl=abs(x)-a*.5,dl=yy<spr?abs(xl)-a*.5:length(vec2(xl,yy-spr))-a*.5;vec2 oo=vec2(x,yy-spr-a*.56);float oc=length(oo)-a*.22;
    float t=min(min(abs(d1),abs(dl)),abs(oc)),sg=1.0471976,oa=mod(atan(oo.y,oo.x)+sg*.5,sg)-sg*.5;
    if(oc<0.)t=min(t,abs(length(length(oo)*vec2(cos(oa),sin(oa))-vec2(a*.12,0.))-a*.085));
    float bh=max(.06,a*.04),bh2=max(bh,fw*.6);
    if(t<bh2)h=.08*(1.-t/bh2);
    else{if(fw>.02)discard;vec2 g=vec2(x,yy)/.3;float l3=min(abs(length(fract(g)-.5)-.4),abs(length(fract(g+.5)-.5)-.4));if(l3>.07)discard;h=.02;c*=.92;}}}}
 else if(mt(92.)){   /* WHITE STONE: grain and sparkle, veins at three scales, coursed and carved deep; domes ribbed in 13 and scaled */
  float px=length(vP-uEyeF)*.0015,o1=clamp(.3/px-1.,0.,1.),o2=clamp(.03/px-1.,0.,1.),o3=clamp(.002/px-1.,0.,1.);
  float n=fbm3(w*.7),rg=1.-abs(2.*fbm3(w*2.1+4.)-1.),v1=1.-smoothstep(0.,.015,abs(fbm3(w*.3+2.)-.5)),v2=(1.-smoothstep(0.,.02,abs(fbm3(w*1.6+8.)-.5)))*o1,v3=(1.-smoothstep(0.,.03,abs(noise(w.xy*7.+w.z*5.)-.5)))*o2;
  c=vec3(238,231,218)/255.*(.88+.12*n);c=mix(c,vec3(168,160,148)/255.,max(v1*.45,max(v2*.3,v3*.18)));spec=.12+.1*o2;gloss=14.;
  c*=.97+.06*noise(w.xy*90.+w.z*70.)*o2;c+=.3*step(.993,hash(floor(w.xy*700.)+floor(w.z*700.)*vec2(.37,.71)))*o3;
  if(vM>92.1){float ax=abs(w.x);vec2 C=ax<21.5?vec2(0.,3.):ax<80.?vec2(43.,-8.):ax<147.?vec2(117.,-9.5):vec2(177.,-10.7);C.x*=sign(w.x);
   vec2 d=w.xz-C;float r=length(d),az=atan(d.y,d.x),fa=fract(az*13./6.2831853+.5)-.5,rib=1.-smoothstep(.12,.2,abs(fa)*6.2831853*r/13.);
   vec2 g=vec2(az*39./6.2831853,w.y/.75);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-vec2(.5,0.);float sc=length(f*vec2(1.,.8));
   h=.12*(1.-smoothstep(.3,.56,sc))+rib*.3;c*=1.-.4*(1.-smoothstep(0.,.07,abs(sc-.55)))*(1.-rib);}
  else{vec3 nl=abs(normalize(cross(dFdx(w),dFdy(w))+vec3(0.,1e-12,0.)));vec2 q=nl.y>.7?w.xz:(nl.x>nl.z?w.zy:w.xy);vec4 a=ashlar(q);float j=1.-smoothstep(0.,.025+fwidth(a.x),a.x);
   float b=mod(w.y-45.,5.),bd=step(4.55,b)*(.5+.5*sin(q.x*9.));h=-.5*j+.3*rg*smoothstep(.55,.8,n)+.25*bd;c*=(.92+.1*a.y)*(1.-.4*j);}
  c*=.65+.35*smoothstep(-.3,.15,h);c*=1.-.18*smoothstep(.55,.8,noise(vec2((w.x+w.z)*2.,w.y*.25)))*(1.-max(Ng.y,0.));}
 else if(mt(93.)){   /* GOLD: hammered, dark in hollows, worn bright on the edges */
  float px=length(vP-uEyeF)*.0015,hm=noise(w.xy*40.+w.z*33.)*clamp(.02/px-1.,0.,1.),ed=clamp(length(fwidth(Ng))/(length(fwidth(w))+1e-5)*.15,0.,1.);
  c=mix(vec3(95,70,40),vec3(205,168,110),.35+.45*ed+.2*hm)/255.;gm=1.;h=hm*.03;spec=1.;gloss=30.+40.*ed;}
 else if(mt(94.)){   /* the rooms behind the lace: warm plaster, lamplit at night */
  float px=length(vP-uEyeF)*.0015,n=fbm3(w*.6),g=noise(w.xy*50.+w.z*40.)*clamp(.02/px-1.,0.,1.);
  c=mix(vec3(70,46,28),vec3(118,82,50),n)/255.*(.92+.12*g);h=n*.15;Ladd=vec3(1.,.56,.24)*(.06+1.5*uLight)*(.7+.3*n);}`,
 light:``
};
MOD_CORAL.place={rot:0.3,off:[-325.1,0,988.9]};
HZ_ADD(MOD_CORAL);
