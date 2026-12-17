/* THE SEVEN TOWERS. The citadel in front of you is the front tower: its rotunda no longer stops at a dome, its drum goes on up,
   through the sea of cloud at 1920 m, to a crown at 2720 m. Three more stand on each side of it, on a shallow crescent that opens
   toward you, each a little lower than the last (by 1/phi^(1/3) of its height above the cloud), so all seven crowns stand clear of the cloud.
   Their walls are worked as the Colosseum's are: storeys of 12 m, an arcade of round arches between engaged half-columns on three
   storeys, then an attic of small square windows between pilasters, and so on, again and again, all the way up (one order of four
   storeys is 48 m). Every eighth order is a deep gallery under a gilded cornice. Each stone course is 0.6 m. At night a few
   openings are lit from within.
   Local frame: origin at the citadel's centre on the water, +z away from you, +x to one side. Material 100+k is tower k (0 = front),
   so the shader knows which axis to measure its arches round; 107 is gold; 108 is the plinths' stone. */
const MOD_TOWERS={
  name:"Seven towers",
  place:{rot:0,off:[0,0,0]},
  grow(){const K=Kit(),PHI=(1+Math.sqrt(5))/2,WL=-2;
    /* stand on the citadel's own axis, wherever the citadel is: its centre is 1300 m out along bearing B from the world's origin */
    {const B=typeof RFT!=="undefined"&&RFT.BC!=null?RFT.BC:.10;this.place={rot:B,off:[-Math.sin(B)*1300,0,Math.cos(B)*1300]};}
    /* [x, z, base y, base radius, top y] */
    const T=[[0,0,300,104,2720]];
    const S=[700,1450,2250],R0=[80,70,62];
    for(let i=0;i<3;i++){const top=1920+800*Math.pow(PHI,-(i+1)/3);for(const sd of [1,-1])T.push([sd*S[i],.18*S[i],WL-1,R0[i],top]);}
    /* order: 0 front, 1..3 one side (+x), 4..6 the other (-x) */
    const TT=[T[0],T[1],T[3],T[5],T[2],T[4],T[6]];
    /* laid down farthest first, so where one tower's soft limb (edgeA) lies over another the farther is already there to show through.
       Your eye is on the citadel's axis 1300 + 62 m back from its centre: (0, -1362) in this frame */
    const far=TT.map((_,k)=>k).sort((a,b)=>Math.hypot(TT[b][0],TT[b][1]+1362)-Math.hypot(TT[a][0],TT[a][1]+1362));
    far.forEach(k=>{const [x,z,y0,r0,yT]=TT[k],mat=100+k,nu=k===0?160:96,O=48,pr=[];
      const rr=y=>r0*(1-.5*(y-y0)/(yT-y0)),Q=3;   /* Q: segments on each quarter-round. A facet's sagitta is d(1-cos(pi/4Q)): 0.13 m for the largest set-back (3.8 m) and 0.9 m for the front foot's 26 m flare at Q 3, and the nearest tower is 1.3 km off, where a pixel spans ~2 m */
      /* rounded, never a ledge: a step of d is worn into a quarter-round of radius d (an ovolo where the wall steps in, a cavetto where it flares) */
      const ovolo=(r,yb,d)=>{for(let i=0;i<=Q;i++){const a=i/Q*Math.PI/2;pr.push([r+d*Math.cos(a),yb+d*Math.sin(a)]);}};
      /* the shaft: one ring per order, and a set-back of 3.5% every fourth order */
      let y=y0;
      /* its foot: the same 25% flare over the same first storey (12 m), drawn as a cavetto, flat where it meets the drum and plumb where the wall rises */
      for(let i=0;i<=Q;i++){const a=i/Q*Math.PI/2;pr.push([rr(y0)*(1+.25*(1-Math.sin(a))),y0+12*(1-Math.cos(a))]);}
      for(let j=1;y0+12+j*O<yT;j++){const yy=y0+12+j*O;if(j%4===0){const d=rr(yy)*(1/.965-1);ovolo(rr(yy),yy,d);}else pr.push([rr(yy),yy]);y=yy;}   /* d: the 3.5% set-back itself, 1.9 to 3.8 m */
      pr.push([rr(yT),yT]);
      K.rev(x,z,pr,mat,nu);
      /* the plinth for the six that stand in the water */
      if(k>0){const pl=[[r0*1.5,WL-1],[r0*1.42,8]],d1=r0*.08,arc=(cx,cy,R,a0,a1)=>{for(let i=0;i<=Q;i++){const a=a0+(a1-a0)*i/Q;pl.push([cx+R*Math.cos(a),cy+R*Math.sin(a)]);}};
        /* the plinth's two steps worn round: at 10 m the 1.38 to 1.30 step is an ovolo of its own depth (0.08 r0); at 30 m the terrace's
           outer edge is rounded by the same 0.08 r0 before it runs in, flat, to the shaft */
        arc(r0*1.3,10,d1,0,Math.PI/2);   /* from the batter's head (1.38 r0 at 10 m) over and in to the wall (1.30 r0) */
        arc(r0*1.26-d1,30-d1,d1,0,Math.PI/2);pl.push([r0*1.0,30]);
        K.rev(x,z,pl,108,nu);}
      /* the crown: a corbelled gallery, an ogee roof drawn up by phi, a gold needle */
      const rT=rr(yT),G=rT*.28;
      /* the same steps as before, worn round: the gallery's 1.16 to 1.04 step-in an ovolo of its depth (0.12 rT), the parapet's
         1.04 to 1.12 step-out a cavetto corbel of its depth (0.08 rT) */
      {const cr=[[rT,yT],[rT*1.16,yT+G*.5],[rT*1.16,yT+G]],e1=rT*.12,e2=rT*.08;
       for(let i=1;i<=Q;i++){const a=i/Q*Math.PI/2;cr.push([rT*1.04+e1*Math.cos(a),yT+G+e1*Math.sin(a)]);}
       for(let i=0;i<=Q;i++){const a=i/Q*Math.PI/2;cr.push([rT*1.04+e2*(1-Math.cos(a)),yT+G*2.2-e2+e2*Math.sin(a)]);}
       cr.push([rT*1.12,yT+G*2.45]);K.rev(x,z,cr,108,nu);}
      const yR=yT+G*2.45,HR=rT*PHI*1.4,rp=[];
      for(let i=0;i<=14;i++){const t=i/14,s=t<.45?1+.25*Math.sin(t/.45*Math.PI/2):1.25*Math.pow(Math.cos((t-.45)/.55*Math.PI/2),1.6);rp.push([rT*1.1*Math.max(s,0)+ (i===14?0:0),yR+HR*t]);}
      K.rev(x,z,rp,107,nu);
      K.tube([x,yR+HR-2,z],[x,yR+HR+rT*.8,z],Math.max(1.2,rT*.035),107,10);
    });
    return K;},
  mats:`else if(vM>99.5&&vM<106.5){   /* Colosseum walls: travertine, arcades, attics */
   {vec3 fN=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(fN,uEyeF-vP)<0.)fN=-fN;if(dot(fN,Ng)<0.)discard;}   /* the shaft's far side is never seen through its near side: without this its dark inside showed through the near side's soft limb */
   float k=floor(vM-99.5),sx=k<.5?0.:(k<3.5?1.:-1.),kk=k<.5?0.:mod(k-1.,3.);
   float s=kk<.5?700.:(kk<1.5?1450.:2250.),NB=k<.5?80.:(kk<.5?60.:(kk<1.5?52.:48.));
   vec2 C=k<.5?vec2(0.):vec2(sx*s,.18*s),q=w.xz-C;float R=length(q),th=atan(q.y,q.x),bay=th/6.2831853*NB,bi=floor(bay),bu=fract(bay)-.5,bw=6.2831853*R/NB;
   float st=floor(w.y/12.),sv=w.y-st*12.,ord=mod(st,4.),grand=step(mod(floor(st/4.),8.),.5);
   float px=length(fwidth(w))+1e-4,fa=1.-smoothstep(.3,1.2,px);
   /* THE FAR VIEW IS THE NEAR VIEW AVERAGED (mBand, the page's lattice rule): each feature is drawn only while it spans a few pixels,
      then folded into its own mean over its bay and storey, so a tower 1.3 to 2.7 km off reads as worked stone, not a field of aliased arches.
      Each band is the feature's own size: a storey 12 m, a half-column 2 x 0.9 m, a course 0.6 m, the fine grain 1/3.1 m */
   float fS=mBand(px,12.),fC=mBand(px,1.8),fT=mBand(px,.6),fN=mBand(px,1./3.1),fo=1.,dm=0.;
   vec2 p=vec2(bu*bw,sv);
   float n=noise(w.xz*.7+w.y*.31)*.6+mix(.5,noise(w.xz*3.1+w.y*2.3),fN)*.4;   /* the fine grain folds to its mean, 0.5 */
   c=mix(vec3(.80,.74,.63),vec3(.90,.86,.77),n)*mix(.96,.92+.08*hash(vec2(floor(w.y/.6),bi+k*131.)),fT);   /* travertine, tinted course by course (mean 0.96) */
   h=0.;bk=.5;spec=.15;gloss=10.;
   float op=0.,ed=1e3;
   if(ord<2.5){float aw=bw*.31,sy=7.2+grand*1.3,d=p.y<sy?abs(p.x)-aw:length(vec2(p.x,p.y-sy))-aw;if(p.y<1.2)d=max(d,1.2-p.y);
     op=1.-smoothstep(-px,px,d);ed=d;
     fo=mBand(px,2.*aw);op=mix((2.*aw*(sy-1.2)+1.5707963*aw*aw)/(bw*12.),op,fo);   /* far: the arch's share of its bay (2aw x its jambs + the half-disc, over bw x 12 m) */
     dm=.65;   /* far: the share of an arch deeper than its ~0.7 m reveal, on the front tower's 5.1 x 7.2 m arch: (5.1-1.4)(7.2-.7)/(5.1 x 7.2) */
     float col=abs(abs(bu)-.5)*bw;h+=fC*.55*sqrt(max(0.,1.-col*col/.81))*step(1.2,sv)*step(sv,10.2);   /* engaged half-column */
     h+=mBand(px,.9)*.12*smoothstep(.9,.0,abs(d-.45))*step(0.,d);}   /* the archivolt, 0.9 m deep */
   else{float win=step(mod(bi,2.),.5)*step(abs(p.x),1.1)*step(5.,sv)*step(sv,7.4);
     fo=mBand(px,2.2);op=mix(2.2*2.4/(2.*bw*12.),win,fo);   /* far: one 2.2 x 2.4 m window in every other bay */
     float pil=abs(abs(bu)-.5)*bw;h+=mBand(px,1.2)*.25*step(pil,.6);}   /* pilaster, 1.2 m */
   h+=mBand(px,1.6)*.35*smoothstep(10.2,10.4,sv)+mBand(px,.5)*.3*smoothstep(11.3,11.5,sv)*(1.-smoothstep(11.8,12.,sv));   /* entablature (1.6 m) and cornice (0.5 m) */
   h-=.03*fa*smoothstep(.02,0.,abs(fract(sv/.6)-.5)-.47);   /* stone courses */
   /* WEATHER. The towers are the citadel's, whose builders raised the nave 1618 years ago (NV.AGE): long past the 300 years crustose
      lichen takes to cover a dry wall (the rift's own rate), so every face carries its full growth; where rain runs, its biofilm */
   c*=.96+.08*hash(vec2(k,41.));   /* each tower's stone from its own bed: the same +-4% as course to course */
   float li=(noise(w.xy/48.)+noise(w.zy/48.+3.))*.5,li2=(noise(w.xy/12.+7.)+noise(w.zy/12.+9.))*.5;   /* patches the size of an order (48 m) and a storey (12 m) */
   c=mix(c,c*vec3(.92,.88,.78),.5*smoothstep(.45,.75,li*.65+li2*.35));   /* the rift's lichen tint and weight */
   float cw=ord<2.5?.9:.6,cl=abs(abs(bu)-.5)*bw,rs=(1.-smoothstep(0.,cw,cl))*smoothstep(1.2,10.2,sv)*hash(vec2(bi+k*53.,st));   /* rain off each cornice runs down the half-column (0.9 m) or pilaster (0.6 m) under it, darkest under the drip */
   rs=mix(cw/bw*.525*.5,rs,mBand(px,2.*cw));   /* far: its mean: column over bay x the ramp's mean down a storey (0.525) x a joint's mean leak (0.5) */
   c=mix(c,vec3(.06,.065,.06),.425*rs);   /* the rift's black biofilm (0.06), at half its spray weight 0.85: rain wets these faces only some of the time */
   /* the gilded cornice: 1.8 m of each 12 m storey in every eighth order; unresolved, 0.15 of a storey, then 4 x 1.8 m in 384 m */
   float gf=mix(mix(1.8/96.,grand*.15,fS),grand*step(10.2,sv),mBand(px,1.8));
   c=mix(c,GOLDC*1.1,gf);gm=mix(gm,.8,gf);spec=mix(spec,1.,gf);gloss=mix(gloss,24.,gf);
   if(op>0.){float lit=mix(.22,step(hash(vec2(bi+k*97.,st)),.22),fo)*uLight;   /* far: 22% of openings lit, on average */
     c=mix(c,vec3(.05,.045,.04)+vec3(.08,.06,.04)*mix(dm,smoothstep(0.,-1.5,ed),fo),op);h-=.6*op;spec*=1.-op;gm*=1.-op;
     Ladd+=op*lit*vec3(1.,.55,.22)*.22*mix(dm,smoothstep(-.2,-1.2,ed),fo);}
   h*=fa*.6+.4;
   /* THE SILHOUETTE. A pixel on the limb is only partly wall: a point at sin(phi) = |N.V| (in plan) from the limb lies R(1 - cos phi)
      inside it, seen across; in pixels (one pixel spans uVF/uRes.y rad) that is how much of the pixel it covers, half at the limb itself */
   {vec2 nh=normalize(Ng.xz+1e-6),vh=normalize(uEyeF.xz-vP.xz+1e-6);float sn=abs(dot(nh,vh));
    edgeA=clamp(R*(1.-sqrt(max(0.,1.-sn*sn)))/(length(uEyeF-vP)*uVF/uRes.y)+.5,0.,1.);}}
  else if(mt(107.)){   /* gold: roofs and needles, hammered */
   float n=noise(w.xz*4.+w.y*3.);c=GOLDC*(.9+.2*n);gm=1.;stl=0.;spec=1.;gloss=30.+20.*n;h=n*.02;}
  else if(mt(108.)){   /* the plinths' and crowns' stone, coursed ashlar */
   float n=noise(w.xz*.5+w.y*.4);c=mix(vec3(.70,.65,.56),vec3(.84,.79,.70),n);
   float jc=smoothstep(.03,0.,abs(fract(w.y/.9)-.5)-.46);h=-.04*jc;c*=1.-.15*jc;
   float wl=1.-smoothstep(-2.,6.,w.y);c=mix(c,c*vec3(.55,.6,.55),wl);spec=.1;gloss=8.;}`,
  /* THE AIR UNDER THE CLOUD SEA. air() lays sea-level air evenly along every line of sight. Under a deck the air is well mixed up to
     its base, but its humidity climbs to saturation there (that is what a cloud base is: CYC, 1919.6 m), and haze swells with humidity
     by the page's own law (Hanel: bM ((1-RH)/0.3)^-0.6, capped at RH 0.97); above the base it thins by the haze's scale height, 1200 m,
     and the Rayleigh air everywhere by 7994 m. Sea-level RH is read back from uBM by the same law. Six samples of height along the line,
     and only the difference from what air() takes is applied here, so the two together are exactly the integral (mirror: the reflected path) */
  light:`if(vM>99.5&&vM<108.5){vec3 pe=vP-uEyeF;float s=length(pe),y0=uEyeF.y,y1=abs(vP.y+2.)-2.,rh0=1.-.3*pow(uBM/21e-6,-1./.6),tb=0.,tr=0.;
   for(int i=0;i<6;i++){float y=mix(y0,y1,(float(i)+.5)/6.),rh=min(.97,rh0+(1.-rh0)*clamp((y+2.)/(CYC+2.),0.,1.));
    tb+=21e-6*pow((1.-rh)/.3,-.6)*(y>CYC?exp(-(y-CYC)/1200.):1.);tr+=exp(-(y+2.)/7994.);}
   vec3 Tx=exp(-(vec3(5.8e-6,13.5e-6,33.1e-6)*(tr/6.-1.)+1.1*(tb/6.-uBM))*s);
   vec3 Sx=mix(skyAt(normalize(vec3(pe.x,.03,pe.z))),uAmb*1.4+20.*uSunT*.05*.3,clamp(uFog*500.,0.,1.));   /* the same light of the air as air() */
   Lr=Lr*Tx+Sx*(1.-Tx);}
  /* a pixel the limb only partly covers keeps no depth: whatever lies behind it and is drawn later still fills it, instead of leaving a seam of sky */
  gl_FragDepth=edgeA<.999?1.:gl_FragCoord.z;`
};
HZ_ADD(MOD_TOWERS);
