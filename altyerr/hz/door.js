/* CHIONI'S DOOR. Where the hall ran away behind your balcony there is now one door, and Chioni's realm is on the other side of it.
   Every size comes from your eye, 1.6 m over the balcony floor (117.98 m over the sea):
   height H = 1.6 x phi^3 = 6.778 m; width W = H / phi = 4.189 m, two leaves of 2.094 m; the frame H / phi^4 = 0.989 m wide and
   that over phi deep (0.611 m); the leaves frame / phi^3 thick (0.233 m); the sill frame / phi^5 high (0.089 m).
   It stands where its lintel's underside is seen 36.87 deg above your eye (the 3:4:5 angle): 4 (H - 1.6) / 3 = 6.904 m behind you.
   The leaves: dark slate with white veins and worn gold leaf; on each, rings of gold inlaid round the knob, nested by sqrt(phi) from the
   knob out to the leaf's edge (eleven bands of three lines, every third graduated in 48ths); a gold bar through each knob; panels of
   engraved gold up and down the meeting edge. The knobs are hammered gold, radius W / phi^7 = 0.145 m.
   Touch the door and it opens: Chioni's realm (chioni/index.html) is on the other side.
   Materials: 101 the leaves, 102 gold, 103 the frame's stone. */
const MOD_DOOR={
 name:"Chioni's door",
 place:{rot:0,off:[0,0,0]},
 grow(){const K=Kit(),PH=1.6180339887,FY=117.98,H=1.6*PH*PH*PH,W=H/PH,FW=H/Math.pow(PH,4),FD=FW/PH,T=FW/Math.pow(PH,3),SL=FW/Math.pow(PH,5),
   DZ=-62-4*(H-1.6)/3,RK=W/Math.pow(PH,7),KX=RK+.02;
  /* a box with every edge rounded (a superellipsoid of exponent 0.18): nothing in the door is sharp-cornered */
  const rbox=(x0,y0,z0,x1,y1,z1,mat,nu,nv)=>{const c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],h=[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],e=.18,sp=t=>Math.sign(t)*Math.pow(Math.abs(t),e);
   K.grid(nu||40,nv||24,(u,v)=>{const t=u*TAU,f=v*PI,sx=sp(Math.sin(f)*Math.cos(t)),sy=sp(Math.cos(f)),sz=sp(Math.sin(f)*Math.sin(t));return [c[0]+h[0]*sx,c[1]+h[1]*sy,c[2]+h[2]*sz];},true,mat,
    (p,n)=>n[0]*(p[0]-c[0])/h[0]+n[1]*(p[1]-c[1])/h[1]+n[2]*(p[2]-c[2])/h[2]<0);};
  const X0=W/2,X1=W/2+FW,X2=X1+FW/PH,ZF=DZ+FD*.38,ZB=DZ-FD;
  /* the frame: jambs, lintel, an outer surround stepped back, a cornice, and the sill */
  for(const s of [-1,1]){rbox(Math.min(s*X0,s*X1),FY-.05,ZB,Math.max(s*X0,s*X1),FY+H+FW,ZF,103,40,48);
   rbox(Math.min(s*X1-s*.02,s*X2),FY-.05,ZB-.05,Math.max(s*X1-s*.02,s*X2),FY+H+FW+FW/PH,ZF-FD/PH,103,40,48);}
  rbox(-X1,FY+H,ZB,X1,FY+H+FW,ZF,103,64,24);
  rbox(-X2,FY+H+FW-.02,ZB-.05,X2,FY+H+FW+FW/PH,ZF-FD/PH,103,64,24);
  rbox(-X2-FW/PH/PH,FY+H+FW+FW/PH-.03,ZB-.12,X2+FW/PH/PH,FY+H+FW+FW/PH+FW/PH/PH,ZF-FD/PH+.12,103,64,16);   /* the cornice */
  rbox(-X2,FY-.04,ZB-.05,X2,FY+SL,ZF+FW/PH/PH,103,64,12);   /* the sill */
  /* THE ORDER: a Corinthian column each side, as the orders are drawn: shaft and capital together H + frame tall (to the lintel's top),
     ten diameters to the height; an Attic base half a diameter high (torus, scotia, torus); 24 flutes; the shaft drawn in by a sixth
     over its upper two thirds; a capital of 7/6 diameter, two tiers of eight acanthus leaves curling out, abacus in gold */
  {const CH=H+FW,D=CH/10,R=D/2,BH=D/2,KH=D*7/6,SH=CH-BH-KH,cz=ZF+R*.15;
   for(const s of [-1,1]){const cx=s*(X2+R*1.15);
    K.lathe(cx,cz,[[R*1.32,FY],[R*1.32,FY+BH*.18],[R*1.24,FY+BH*.3],[R*1.04,FY+BH*.5],[R*1.14,FY+BH*.62],[R*1.1,FY+BH*.82],[R,FY+BH]],48,103);   /* the Attic base */
    const P=[];for(let i=0;i<=24;i++){const v=i/24,y=FY+BH+SH*v,taper=v<1/3?1:1-(1/6)*(v-1/3)/(2/3)*(1/1);P.push([R*taper,y]);}
    K.lathe(cx,cz,P,96,103,(a,y)=>1-.045*Math.pow(Math.max(0,Math.cos(a*24)),.5));   /* 24 flutes */
    const y0=FY+BH+SH,leaf=(d,v)=>v<0||v>1?0:Math.max(0,1-Math.abs(d)*2.6)*Math.sin(Math.PI*Math.min(v,1)*.9);
    K.lathe(cx,cz,[[R*5/6,y0],[R*.86,y0+KH*.3],[R*.98,y0+KH*.62],[R*1.12,y0+KH*.84],[.001,y0+KH*.84]],64,102,(a,y)=>{const v=(y-y0)/(KH*.84),s8=a/TAU*8,d1=s8-Math.round(s8),d2=s8+.5-Math.round(s8+.5);
     return 1+.28*Math.max(leaf(d1,v/.6),1.1*leaf(d2,(v-.3)/.62));});   /* the acanthus bell */
    K.lathe(cx,cz,[[R*1.3,y0+KH*.84],[R*1.3,y0+KH],[.001,y0+KH]],32,102);}}   /* the abacus */
  /* the leaves, closed, a 6 mm seam between them */
  for(const s of [-1,1])rbox(Math.min(s*.003,s*(X0+.01)),FY+SL,DZ-T,Math.max(s*.003,s*(X0+.01)),FY+H,DZ,101,48,64);
  /* the knobs: a gold boss on a ringed rose, each on its own leaf at the meeting edge */
  for(const s of [-1,1]){const kx=s*KX,ky=FY+H/2,z=DZ,r=RK;
   K.grid(48,16,(u,v)=>{const a=u*TAU,ph=v*PI/2,rr=v<.25?r*(1+.18*Math.sin(v*4*PI)):r*Math.cos(ph)*1.02,d=v<.25?.012+.03*v:.02+r*.62*Math.sin(ph);
    return [kx+Math.cos(a)*rr,ky+Math.sin(a)*rr,z+d];},true,102,(p,n)=>n[0]*(p[0]-kx)+n[1]*(p[1]-ky)+n[2]*(p[2]-z+.2)<0);
   K.grid(48,6,(u,v)=>{const a=u*TAU,rr=r*(1.28+.14*v),d=.012+.016*Math.sin(v*PI);return [kx+Math.cos(a)*rr,ky+Math.sin(a)*rr,z+d];},true,102,(p,n)=>n[2]<0);}
  return K;},
 mats:`else if(mt(101.)||mt(103.)){   /* SLATE: blue-black, white veins, gold leaf worn off all but the hollows; on the leaves, the inlaid gold */
  float PH=1.6180339887,FY=117.98,H=1.6*PH*PH*PH,W=H/PH,RK=W/pow(PH,7.),KX=RK+.02,fw=length(fwidth(w))+1e-5;
  float px=length(vP-uEyeF)*.0015,o2=clamp(.02/px-1.,0.,1.);
  float n=fbm3(w*1.7),n2=fbm3(w*6.+3.),vein=1.-smoothstep(0.,.03,abs(fbm3(w*.8+5.)-.5)),vein2=1.-smoothstep(0.,.015,abs(fbm3(w*2.3+1.)-.5));
  c=mix(vec3(40,42,46),vec3(92,95,100),n)/255.;c=mix(c,vec3(190,196,204)/255.,vein*.55+vein2*.25);
  float leaf=smoothstep(.70,.86,fbm3(w*2.6+9.)+.25*(n2-.5));c=mix(c,vec3(172,132,62)/255.*(.8+.4*n2),leaf*.85);gm=leaf*.8;
  h=n*.004+n2*.0015*o2-leaf*.0008;spec=.25+.6*leaf;gloss=24.+30.*leaf;
  if(mt(101.)&&Ng.z>.6){vec2 q=vec2(w.x,w.y-FY);float sg=q.x<0.?-1.:1.;vec2 d=q-vec2(sg*KX,H*.5);float r=length(d),g=0.;
   float L=log(max(r,1e-3)/(RK*1.42))/log(sqrt(PH));   /* rings: one band each sqrt(phi) out from the knob's rose */
   if(L>0.&&L<11.){float b=floor(L),r0=RK*1.42*pow(sqrt(PH),b),dr=r0*.035;for(int k=0;k<3;k++){float e=abs(r-r0*(1.+.06)-float(k)*dr);g=max(g,1.-smoothstep(.0035,.0035+fw,e));}
    float tick=abs(fract(atan(d.y,d.x)/6.2831853*48.)-.5)*6.2831853/48.*r;if(mod(b,3.)==1.&&r>r0*1.08&&r<r0*1.2)g=max(g,1.-smoothstep(.003,.003+fw,tick));}   /* every third band graduated in 48ths */
   float bar=abs(d.y)-.022;if(abs(d.x)>RK*1.6&&abs(d.x)<RK*1.42*pow(sqrt(PH),5.)&&abs(bar)<.012)g=max(g,1.-smoothstep(.004,.004+fw,abs(abs(d.y)-.028))+1.-smoothstep(.004,.004+fw,abs(d.y)));   /* the bar through the knob */
   float ax=abs(q.x),ph_=abs(d.y)-RK*2.4;if(ax>.025&&ax<.31&&ph_>0.&&q.y>.25&&q.y<H-.25){float pv=fract((q.y)/ .412),col=abs(fract(ax/.0954)-.5);   /* the engraved panels on the meeting edge */
    g=max(g,1.-smoothstep(.004,.004+fw,min(abs(pv-.5)*.412,col*.0954)));h+=.004;c*=.85;}
   c=mix(c,vec3(205,168,110)/255.,g);gm=max(gm,g);h+=g*.002;spec=max(spec,g);gloss=mix(gloss,55.,g);}}
 else if(mt(102.)){   /* GOLD: hammered, dark in hollows, worn bright on the edges */
  float px=length(vP-uEyeF)*.0015,hm=noise(w.xy*60.+w.z*43.)*clamp(.02/px-1.,0.,1.),ed=clamp(length(fwidth(Ng))/(length(fwidth(w))+1e-5)*.15,0.,1.);
  c=mix(vec3(95,70,40),vec3(214,176,112),.35+.45*ed+.2*hm)/255.;gm=1.;h=hm*.002;spec=1.;gloss=40.+40.*ed;}`,
 light:``
};
HZ_ADD(MOD_DOOR);
