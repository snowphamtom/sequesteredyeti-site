/* MOD_STAIR - THE STAIR OF HEAVEN. A straight white-marble stair, true scale (rise 0.16, tread 0.32, clear width 10 m), climbing +z from a
   rock-cut temple at its foot to a tiered palace above the cloud deck. Local frame: x across, +y up, +z up the stair; the viewer is on -z.
   THE FOOT: a forecourt (y=0) before a rock-cut pillared hall (two rows of ten carved 9 m columns, dark within); over the hall a 45-degree
     stepped face crossed by two great diagonal stairs (60 degrees in plan, so their own pitch is the true 0.5) that rise from corner
     landings, fed by side flights from the forecourt, and converge at y=43.2 where the main stair begins. The main stair then climbs
     through a gorge cut between two cliff wings carved in 8 tiers of shrine niches (real ledges and cornices, niches in the shader).
   THE STAIR: 25 flights. Major landings (19.2 m) sit where, seen from the foot, their apparent sizes step by phi (slope distance 40 phi^n);
     minor landings (9.6 m) keep every flight under ~100 m of rise. Every flight rises a multiple of 4.8 m and every landing is 9.6 or
     19.2 m long, so the shader recovers the deck line with one mod and the step phase with fract(y/0.16). Posts every 2.4 m in z
     (urn-topped near the foot), big newels with gold knobs at every flight end; panels carved panel-in-panel-in-panel over a
     60-degree (triangle/hex) lattice with cloud-dragon bosses.
   BENEATH: piers every 60 m (tapering 9.6 x 4.8 m at the slab to ~55 x 27 m at the ground), rampant arches under the slab, tiers of
     arched ties every 170 m, and on every pier face a stack of lancet niches nested three deep (arch in arch in arch, 1/phi each).
   THE TOP: a 182 x 180 m platform at y=1857.6 on stepped tiers and four great piers; on it a six-storey palace, each storey 1/phi the
     width of the one below, upturned eaves, white marble walls with glowing lattice windows at night, gold hips, ridge and finial.
   Materials 70 marble, 71 carved balustrade/columns (71.0 on flights, 71.25 on level runs, 71.4 free carving), 72 gold, 73 roof tiles,
   74 palace walls with windows. */
const MOD_STAIR={
  name:"The Stair of Heaven",
  place:{rot:0,off:[0,0,0]},
  grow(){const K=Kit(),PHI=1.6180339887,S5=Math.sqrt(5);
    /* ---- helpers: tiled quad and box (tile t metres), normal rules ---- */
    const L3=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
    const Q=(a,b,c,d,m,ctr,t)=>{const nu=Math.max(1,Math.ceil(Math.max(L3(a,b),L3(d,c))/t)),nv=Math.max(1,Math.ceil(Math.max(L3(a,d),L3(b,c))/t));
      K.grid(nu,nv,(u,v)=>[0,1,2].map(i=>a[i]*(1-u)*(1-v)+b[i]*u*(1-v)+c[i]*u*v+d[i]*(1-u)*v),false,m,(p,n)=>n[0]*(p[0]-ctr[0])+n[1]*(p[1]-ctr[1])+n[2]*(p[2]-ctr[2])<0);};
    const BX=(x0,y0,z0,x1,y1,z1,m,t)=>{const P=(i,j,k)=>[i?x1:x0,j?y1:y0,k?z1:z0],c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];
      [[P(0,0,0),P(0,1,0),P(0,1,1),P(0,0,1)],[P(1,0,0),P(1,1,0),P(1,1,1),P(1,0,1)],[P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1)],
       [P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)],[P(0,0,0),P(1,0,0),P(1,1,0),P(0,1,0)],[P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1)]].forEach(q=>Q(q[0],q[1],q[2],q[3],m,c,t));};
    const away=c=>(p,n)=>n[0]*(p[0]-c[0])+n[1]*(p[1]-c[1])+n[2]*(p[2]-c[2])<0;
    const toward=c=>(p,n)=>n[0]*(c[0]-p[0])+n[1]*(c[1]-p[1])+n[2]*(c[2]-p[2])<0;
    const tl=z=>z<300?3:40;   /* fine tiles over the first ~260 m of stair, coarse beyond */

    /* ---- the flight plan ---- */
    const Y0=43.2,Z0=40.8,RT=1814.4,MJ=[];
    for(let n=0;n<14;n++){const r=Math.round(40*Math.pow(PHI,n)/S5/4.8)*4.8;if(r>=RT-50)break;if(!MJ.length||r>MJ[MJ.length-1])MJ.push(r);}
    const LS=[];{let pr=0;for(const m of [...MJ,RT]){const g=m-pr,k=Math.ceil(g/100-1e-9);for(let j=1;j<k;j++)LS.push([pr+Math.round(g*j/k/4.8)*4.8,0]);if(m<RT)LS.push([m,1]);pr=m;}}
    const SEG=[];{let z=Z0,y=Y0;for(const [r,mj] of [...LS,[RT,-1]]){const y1=Y0+r,run=2*(y1-y);SEG.push({z0:z,z1:z+run,y0:y,y1,f:1});z+=run;y=y1;
      if(mj>=0){const L=mj?19.2:9.6;SEG.push({z0:z,z1:z+L,y0:y,y1:y,f:0,mj});z+=L;}}}
    const ZT=SEG[SEG.length-1].z1,YT=Y0+RT;   /* 3996, 1857.6 */
    const ys=z=>{if(z<=Z0)return Y0;if(z>=ZT)return YT;for(const s of SEG)if(z<=s.z1)return s.f?s.y0+(z-s.z0)*.5:s.y0;return YT;};
    const su=z=>ys(z)-2.6;

    /* ---- posts: plain box, urn-topped, or a big newel with a gold knob ---- */
    const URN=[[.25,0],[.27,.08],[.18,.16],[.24,.32],[.25,.44],[.14,.6],[.11,.68],[.001,.8]];
    const post=(x,z,yb,yt,s,urn,big)=>{if(!urn){K.box(x-s,yb,z-s,x+s,yt+.25,z+s,70);return;}
      K.box(x-s,yb,z-s,x+s,yt,z+s,70);const sc=big?1.5:1;K.lathe(x,z,URN.map(([r,y])=>[r*sc,yt+y*sc]),6,71.4);
      if(big)K.lathe(x,z,[[.001,yt+.78*sc],[.12,yt+.84*sc],[.16,yt+.95*sc],[.1,yt+1.06*sc],[.001,yt+1.12*sc]],6,72);};
    /* a straight level balustrade (axis-aligned), posts on the 2.4 m grid */
    const rail=(x0,z0,x1,z1,y,near)=>{const ax=Math.abs(x1-x0)>Math.abs(z1-z0),t=near?3:30;
      if(ax)BX(Math.min(x0,x1),y,z0-.15,Math.max(x0,x1),y+1.1,z0+.15,71.25,t);else BX(x0-.15,y,Math.min(z0,z1),x0+.15,y+1.1,Math.max(z0,z1),71.25,t);
      const a=ax?Math.min(x0,x1):Math.min(z0,z1),b=ax?Math.max(x0,x1):Math.max(z0,z1),pts=[a,b];for(let g=Math.ceil(a/2.4)*2.4;g<b;g+=2.4)if(g-a>.5&&b-g>.5)pts.push(g);
      for(const g of pts)post(ax?g:x0,ax?z0:g,y-.1,y+1.45,.21,near,false);};

    /* ================= THE FOOT: forecourt, rock-cut hall, stepped face, diagonal stairs, cliff wings ================= */
    BX(-70,-12,-60,70,0,0,70,3);   /* forecourt */
    rail(-69.7,-59.7,-8,-59.7,0,true);rail(8,-59.7,69.7,-59.7,0,true);for(const sx of [-1,1])rail(sx*69.7,-59.7,sx*69.7,-31,0,true);
    for(const sx of [-1,1]){const x=sx*12,z=-40;   /* a pair of carved columns (huabiao) at the forecourt */
      K.lathe(x,z,[[1.3,0],[1.3,.9],[.75,1.],[.62,1.4],[.55,8.6],[.9,8.8],[.95,9.2],[.5,9.4],[.45,10.4],[.001,10.9]],16,71.4);K.box(x-1.7,7.4,z-.12,x+1.7,8.2,z+.12,71.4);}
    /* the rock body: facade at z=0 with the hall opening, ledge, 45-degree stepped face, top at y=40, back at z=150 */
    const XR=60,ZB=150,ZF=2.4,YH=11.2,YF=40,ZFT=ZF+(YF-YH);   /* face from (z 2.4, y 11.2) to (z 31.2, y 40) */
    for(const sx of [-1,1])Q([sx*30,0,0],[sx*XR,0,0],[sx*XR,9,0],[sx*30,9,0],70,[sx*45,4,10],3);
    BX(-XR,9,-.8,XR,YH,0,71.4,3);   /* carved entablature over the hall */
    Q([-XR,YH,0],[XR,YH,0],[XR,YH,ZF],[-XR,YH,ZF],70,[0,0,1],3);   /* ledge */
    K.grid(Math.ceil(2*XR/3),Math.ceil((ZFT-ZF)*1.42/3),(u,v)=>{const z=ZF+(ZFT-ZF)*v;return [-XR+2*XR*u,YH+(z-ZF),z];},false,70,(p,n)=>n[1]<0);   /* stepped face */
    Q([-XR,YF,ZFT],[XR,YF,ZFT],[XR,YF,ZB],[-XR,YF,ZB],70,[0,0,90],3);
    for(const sx of [-1,1]){const x=sx*XR,fl=(p,n)=>n[0]*sx<0;
      K.grid(Math.ceil(ZB/3),14,(u,v)=>{const z=ZB*u,yt=z<ZF?YH:(z<ZFT?YH+z-ZF:YF);return [x,-12+(yt+12)*v,z];},false,70,fl);}
    Q([-XR,-12,ZB],[XR,-12,ZB],[XR,YF,ZB],[-XR,YF,ZB],70,[0,10,0],6);
    /* the hall: 60 x 24 m, 9 m high, two rows of ten carved columns */
    Q([-30,0,0],[30,0,0],[30,0,24],[-30,0,24],70,[0,9,12],3);Q([-30,9,0],[30,9,0],[30,9,24],[-30,9,24],70,[0,0,12],3);
    Q([-30,0,24],[30,0,24],[30,9,24],[-30,9,24],70,[0,4,12],3);for(const sx of [-1,1])Q([sx*30,0,0],[sx*30,0,24],[sx*30,9,24],[sx*30,9,0],70,[0,4,12],3);
    const COL=[[1.1,0],[1.1,.8],[.85,.9],[.8,1.3],[.7,1.5],[.7,3.4],[.82,3.6],[.7,3.8],[.65,6.6],[.8,6.8],[.65,7.],[.7,7.6],[1.05,8.3],[1.2,8.6],[1.2,9.]];
    for(const zc of [2.4,12])for(let i=0;i<10;i++)K.lathe(-27+6*i,zc,COL,12,71.4,(a,y)=>y>1.5&&y<7.6?1-.07*Math.abs(Math.cos(4*a)):1);
    /* side flights from the forecourt (x 61..67, z -28.8..0, y 0..14.4) and the corner landings at y=14.4 */
    for(const sx of [-1,1]){const zs=-28.8,dk=z=>(z-zs)*.5,xi=sx*61,xo=sx*67;
      K.grid(3,10,(u,v)=>{const z=zs+28.8*v;return [xi+(xo-xi)*u,dk(z),z];},false,70,(p,n)=>n[1]<0);
      for(const [x,s,y0] of [[xi-sx*.3,-1,-12],[xo+sx*.3,1,-12],[xi,1,null],[xo,-1,null]])
        K.grid(10,y0===null?1:5,(u,v)=>{const z=zs+28.8*u,b=y0===null?dk(z):y0;return [x,b+(dk(z)+1.1-b)*v,z];},false,70,(p,n)=>n[0]*sx*s<0);
      for(const x of [xi-sx*.15,xo+sx*.15])K.grid(10,1,(u,v)=>{const z=zs+28.8*u;return [x+sx*.15*(2*v-1),dk(z)+1.1,z];},false,70,(p,n)=>n[1]<0);
      BX(Math.min(sx*50,sx*67.3),-12,0,Math.max(sx*50,sx*67.3),14.4,6,70,3);}
    /* the two diagonal stairs: centre from (+-55.9, 14.4, 2.4) to (+-6, 43.2, 31.2); 60 degrees in plan, pitch 0.5; 6 m wide */
    for(const sx of [-1,1]){const dx=-sx*49.9,dz=28.8,Ln=Math.hypot(dx,dz),px=dz/Ln,pz=-dx/Ln;
      const C=t=>[sx*55.9+dx*t,14.4+28.8*t,ZF+dz*t],at=(t,v)=>{const c=C(t);return [c[0]+3*v*px,c[1],c[2]+3*v*pz];},face=p=>YH+(p[2]-ZF);
      K.grid(20,2,(u,v)=>at(u,2*v-1),false,70,(p,n)=>n[1]<0);
      for(const s of [-1,1]){const o=[px*s,0,pz*s];
        K.grid(20,1,(u,v)=>{const p=at(u,s);return [p[0],p[1]+1.1*v,p[2]];},false,70,(p,n)=>n[0]*o[0]+n[2]*o[2]>0);
        K.grid(20,2,(u,v)=>{const p=at(u,s*1.1),b=Math.min(face(p),p[1])-.3;return [p[0],b+(p[1]+1.1-b)*v,p[2]];},false,70,(p,n)=>n[0]*o[0]+n[2]*o[2]<0);
        K.grid(20,1,(u,v)=>{const p=at(u,s*(1+.1*v));return [p[0],p[1]+1.1,p[2]];},false,70,(p,n)=>n[1]<0);}}
    BX(-9,36,28.6,9,Y0,Z0,70,3);   /* where they meet: the foot landing of the main stair */
    /* the cliff wings: 8 tiers, 13 m each, fronts stepping back 7.2 m, inner faces opening 1.2 m, outer stepping in 2.4 m */
    for(const sx of [-1,1]){const T=8,zi=i=>Z0+7.2*i,yi=i=>YF+13*(i+1),xin=i=>7+1.2*i,xo=i=>XR-2.4*i,X=x=>sx*x,ctr=[X(30),90,100];
      for(let i=0;i<T;i++){const yb=i?yi(i-1):YF,yt=yi(i),z0=zi(i),a=X(xin(i)),b=X(xo(i));
        Q([a,yb,z0],[b,yb,z0],[b,yt,z0],[a,yt,z0],70,[X(30),yb+6,z0+20],3);   /* front: the shrine niches */
        Q([a,yb,z0],[a,yb,ZB],[a,yt,ZB],[a,yt,z0],70,[X(xin(i)+10),yb+6,(z0+ZB)/2],3);
        Q([b,yb,z0],[b,yb,ZB],[b,yt,ZB],[b,yt,z0],70,[X(xo(i)-10),yb+6,(z0+ZB)/2],3);
        Q([a,yb,ZB],[b,yb,ZB],[b,yt,ZB],[a,yt,ZB],70,[X(30),yb+6,ZB-20],6);
        if(i<T-1){const a1=X(xin(i+1)),b1=X(xo(i+1)),z1=zi(i+1);   /* the ledge: front strip, inner and outer strips */
          Q([a,yt,z0],[b,yt,z0],[b,yt,z1],[a,yt,z1],70,[X(30),yt-5,(z0+z1)/2],3);
          Q([a,yt,z1],[a1,yt,z1],[a1,yt,ZB],[a,yt,ZB],70,[a,yt-5,100],3);Q([b1,yt,z1],[b,yt,z1],[b,yt,ZB],[b1,yt,ZB],70,[b,yt-5,100],3);}
        else Q([a,yt,z0],[b,yt,z0],[b,yt,ZB],[a,yt,ZB],70,[X(30),yt-5,100],6);
        BX(Math.min(a,b)-sx*.0,yt-.7,z0-.9,Math.max(a,b),yt,z0,70,3);}}   /* cornice at each tier */

    /* ================= THE STAIR ================= */
    for(const s of SEG){const t=tl(s.z0),nu=Math.max(1,Math.ceil((s.z1-s.z0)/t)),nx=Math.ceil(10/t),Z=u=>s.z0+(s.z1-s.z0)*u,pm=s.f?71:71.25;
      K.grid(nu,nx,(u,v)=>{const z=Z(u);return [-5+10*v,ys(z),z];},false,70,(p,n)=>n[1]<0);
      for(const sd of [-1,1]){
        K.grid(nu,1,(u,v)=>{const z=Z(u);return [sd*5,ys(z)+1.1*v,z];},false,pm,(p,n)=>n[0]*sd>0);
        K.grid(nu,t<5?2:1,(u,v)=>{const z=Z(u),y0=su(z);return [sd*5.3,y0+(ys(z)+1.1-y0)*v,z];},false,pm,(p,n)=>n[0]*sd<0);
        K.grid(nu,1,(u,v)=>{const z=Z(u);return [sd*(5+.3*v),ys(z)+1.1,z];},false,pm,(p,n)=>n[1]<0);}
      K.grid(nu,nx,(u,v)=>{const z=Z(u);return [-5.3+10.6*v,su(z),z];},false,70,(p,n)=>n[1]>0);}
    {const BND=new Set();for(const s of SEG){BND.add(Math.round(s.z0/2.4));BND.add(Math.round(s.z1/2.4));}
     for(let g=Math.round(Z0/2.4);g<=Math.round(ZT/2.4);g++){const z=g*2.4,big=BND.has(g);
       for(const sd of [-1,1]){if(big)post(sd*5.15,z,ys(z-.32)-.4,ys(z)+1.9,.32,true,true);else post(sd*5.15,z,ys(z-.21)-.3,ys(z)+1.45,.21,z<300,false);}}}

    /* ================= BENEATH: solid under the gorge, then piers, rampant arches, tiers of arched ties ================= */
    for(const sd of [-1,1])K.grid(36,5,(u,v)=>{const z=Z0+(ZB-Z0)*u,y0=YF-.5;return [sd*4.6,y0+(su(z)-y0)*v,z];},false,70,(p,n)=>n[0]*sd<0);
    const pier=(px,pz,yTop,hx0,hz0,kx,kz)=>{const yB=-30,H=yTop-yB,t=tl(pz),nv=Math.max(1,Math.ceil(H/(t<5?3:60))),f=(y,a,k)=>a+k*(yTop-y);
      const nh=Math.max(1,Math.ceil(2*hx0/t)),nd=Math.max(1,Math.ceil(2*hz0/t));
      for(const s of [-1,1]){
        K.grid(nd,nv,(u,v)=>{const y=yB+H*v,hx=f(y,hx0,kx),hz=f(y,hz0,kz);return [px+s*hx,y,pz-hz+2*hz*u];},false,70,(p,n)=>n[0]*s<0);
        K.grid(nh,nv,(u,v)=>{const y=yB+H*v,hx=f(y,hx0,kx),hz=f(y,hz0,kz);return [px-hx+2*hx*u,y,pz+s*hz];},false,70,(p,n)=>n[2]*s<0);}};
    const band=(za,zb,yt,R)=>{const nu=12,zm=(za+zb)/2,y1=yt+R+3.5,yc=z=>{const s=(z-za)/(zb-za);return yt+R*Math.sqrt(Math.max(0,1-(2*s-1)**2));};
      for(const sd of [-1,1])K.grid(nu,1,(u,v)=>{const z=za+(zb-za)*u,y0=yc(z);return [sd*3.8,y0+(y1-y0)*v,z];},false,70,(p,n)=>n[0]*sd<0);
      K.grid(nu,1,(u,v)=>{const z=za+(zb-za)*u;return [-3.8+7.6*v,yc(z),z];},false,70,toward([0,yt,zm]));
      Q([-3.8,y1,za],[3.8,y1,za],[3.8,y1,zb],[-3.8,y1,zb],70,[0,y1-5,zm],40);};
    const PZ=[ZB];for(let z=ZB+60;z<ZT-30;z+=60)PZ.push(z);PZ.push(ZT+2.4);
    for(let i=0;i+1<PZ.length;i++){const za=PZ[i],zb=PZ[i+1],zA=i?za+2.4:za,zB=zb-2.4,t=tl(zA),nu=Math.max(10,Math.ceil((zB-zA)/t));
      const yb=z=>{const s=(z-zA)/(zB-zA);return su(z)-3-22*(1-Math.sqrt(Math.max(0,1-(2*s-1)**2)));};
      for(const sd of [-1,1])K.grid(nu,t<5?9:2,(u,v)=>{const z=zA+(zB-zA)*u,y0=yb(z);return [sd*4.6,y0+(su(z)-y0)*v,z];},false,70,(p,n)=>n[0]*sd<0);
      const zm=(zA+zB)/2;K.grid(nu,t<5?4:1,(u,v)=>{const z=zA+(zB-zA)*u;return [-4.6+9.2*v,yb(z),z];},false,70,toward([0,yb(zm)-15,zm]));
      const R=.4*(zb-za);for(let y=60;y+R+3.5<su(zA)-50;y+=170)band(za,zb,y,R);}
    for(let i=1;i<PZ.length;i++)pier(0,PZ[i],su(PZ[i]+2.4),4.8,2.4,.012,.006);

    /* ================= THE TOP: platform on stepped tiers and four great piers ================= */
    BX(-91.2,YT-14,ZT,91.2,YT,ZT+180,70,30);BX(-75,YT-34,ZT+15,75,YT-14,ZT+165,70,30);BX(-55,YT-64,ZT+35,55,YT-34,ZT+145,70,30);
    for(const x of [-38,38])for(const dz of [60,120])pier(x,ZT+dz,YT-64,10,10,.008,.008);
    rail(-90.9,ZT+.3,-5.6,ZT+.3,YT,false);rail(5.6,ZT+.3,90.9,ZT+.3,YT,false);rail(-90.9,ZT+179.7,90.9,ZT+179.7,YT,false);
    for(const sx of [-1,1])rail(sx*90.9,ZT+.3,sx*90.9,ZT+179.7,YT,false);
    /* the palace: podium, its front steps, six storeys each 1/phi the width of the one below */
    const ZC=ZT+95;BX(-66,YT,ZC-48,66,YT+8,ZC+48,70,20);
    {const zs=ZC-64;K.grid(4,4,(u,v)=>{const z=zs+16*v;return [-12+24*u,YT+(z-zs)*.5,z];},false,70,(p,n)=>n[1]<0);
     for(const sx of [-1,1])K.grid(4,1,(u,v)=>{const z=zs+16*u;return [sx*12,YT+(z-zs)*.5*v,z];},false,70,(p,n)=>n[0]*sx<0);}
    const roof=(a0,b0,y0,a1,b1,y1,lift,aw,bw,last)=>{const NU=64,NV=last?8:6,XZ=u=>{const q=u*TAU;return [Math.max(-1,Math.min(1,Math.SQRT2*Math.cos(q))),Math.max(-1,Math.min(1,Math.SQRT2*Math.sin(q)))];};
      const RP=(X,Z,v)=>{const cp=Math.pow(Math.abs(X*Z),6),e=1+.06*cp*(1-v);return [(a0+(a1-a0)*v)*X*e,y0+(y1-y0)*Math.pow(v,1.6)+lift*cp*(1-v)*(1-v),ZC+(b0+(b1-b0)*v)*Z*e];};
      K.grid(NU,NV,(u,v)=>{const [X,Z]=XZ(u);return RP(X,Z,v);},true,73,(p,n)=>n[1]<0);
      K.grid(NU,1,(u,v)=>{const [X,Z]=XZ(u),p=RP(X,Z,0);return [p[0],p[1]-.9*v,p[2]];},true,73,(p,n)=>n[0]*p[0]+n[2]*(p[2]-ZC)<0);   /* fascia */
      K.grid(NU,1,(u,v)=>{const [X,Z]=XZ(u),p=RP(X,Z,0),ya=p[1]-.9,yw=y0-1.5;return [p[0]+(aw*X-p[0])*v,ya+(yw-ya)*v,p[2]+(ZC+bw*Z-p[2])*v];},true,73,(p,n)=>n[1]>0);   /* soffit */
      for(const [X,Z] of [[1,1],[-1,1],[-1,-1],[1,-1]]){let pr=null;for(let i=0;i<=NV;i++){const p=RP(X,Z,i/NV);p[1]+=.3;if(pr)K.tube(pr,p,Math.max(.18,.012*a0),72,6);pr=p;}}   /* gold hips */
      if(last){const r=Math.max(.3,.06*a1*2);K.tube([-a1,y1+.3,ZC],[a1,y1+.3,ZC],r,72,8);
        K.lathe(0,ZC,[[1.,y1],[.7,y1+1.],[1.1,y1+1.9],[.6,y1+3.1],[.33,y1+5.],[.55,y1+5.9],[.18,y1+6.8],[.001,y1+8.]],10,72);
        for(const sx of [-1,1])K.lathe(sx*a1,ZC,[[.55,y1],[.35,y1+.7],[.6,y1+1.3],[.001,y1+2.]],8,72);}};
    let y=YT+8;
    for(let k=0;k<6;k++){const a=60/Math.pow(PHI,k),b=42/Math.pow(PHI,k),h=26/Math.pow(1.272,k),o=7/Math.pow(1.272,k),ye=y+h-1,last=k===5;
      BX(-a,y,ZC-b,a,y+h,ZC+b,74,15);
      const a1=last?a*.45:60/Math.pow(PHI,k+1),b1=last?.3:42/Math.pow(PHI,k+1),rise=last?10:.42*(a+o-a1),y1=last?ye+rise:y+h+rise;
      roof(a+o,b+o,ye,a1,b1,y1,Math.max(.6,.045*(a+o)),a,b,last);y=y+h+rise;}
    return K;},
  /* palace storey bases and heights, the same formula as grow() */
  mats:(()=>{const PHI=1.6180339887;let y=1857.6+8,s="";for(let k=0;k<6;k++){const a=60/Math.pow(PHI,k),h=26/Math.pow(1.272,k),o=7/Math.pow(1.272,k);
      s+=k?`if(w.y>${y.toFixed(3)}){b0=${y.toFixed(3)};hh=${h.toFixed(3)};}`:`float b0=${y.toFixed(3)},hh=${h.toFixed(3)};`;y+=h+.42*(a+o-60/Math.pow(PHI,k+1));}
    const MARBLE=`float n=fbm3(w*vec3(.5,.22,.5)),e1=abs(fbm3(w*.31+3.)-.5),e2=abs(fbm3(w*1.7+7.)-.5),e3=abs(noise(w.xy*9.+w.z*7.)-.5);
  float vn=(1.-smoothstep(0.,.018,e1))*.5+(1.-smoothstep(0.,.012,e2))*.3*k1+(1.-smoothstep(0.,.03,e3))*.18*k2;
  float sp=step(.988,hash(floor(w.xy*700.)+floor(w.z*700.)*1.7))*k3,gr=(hash(floor(w.xy*1500.)+floor(w.z*1500.)*3.1)-.5)*k3;
  c=mix(vec3(212,209,202),vec3(243,241,235),n)/255.*(1.+.07*gr);c=mix(c,vec3(124,128,138)/255.,vn);c+=sp*.25;spec=.35+.6*sp;gloss=40.+160.*sp;h=-.003*vn*k1;
  c*=1.-.07*k1*(1.-abs(Ng.y))*smoothstep(.5,.8,noise(vec2((w.x+w.z)*2.5,w.y*.12)));`;   /* stains run down vertical faces */
    const PX=`vec3 nL=abs(normalize(cross(dFdx(w),dFdy(w))));float px=length(vP-uEyeF)*.0015,k1=1.-smoothstep(.15,.6,px),k2=1.-smoothstep(.02,.08,px),k3=1.-smoothstep(.001,.004,px),ks=1.-smoothstep(.1,.35,px);
  float dk=(abs(w.x)<30.1&&w.z>.05&&w.z<24.1&&w.y>-.1&&w.y<9.05)?mix(.4,.07,smoothstep(0.,20.,w.z)):1.;`;   /* dk: inside the rock-cut hall */
    return `else if(mt(70.)){   /* STAIR OF HEAVEN: white marble, veined at 3 scales, mm sparkle; steps, paving, ashlar, shrine niches, nested lancets */
  ${PX}
  ${MARBLE}
  if(Ng.y>.8&&Ng.y<.97){float t=fract(w.y/.16);h+=.143*min(t/.2,(1.-t)/.8)*ks;c*=mix(.9,.74+.26*smoothstep(0.,.3,t),ks);}   /* stair: riser then tread */
  else if(Ng.y>.5&&Ng.y<=.8){float t=fract(w.y/.16);h+=.226*min(t,1.-t)*ks;c*=mix(.88,.72+.28*smoothstep(0.,.5,t),ks);}   /* the 45-degree stepped face */
  else if(Ng.y>=.97){vec2 f=fract(w.xz/vec2(1.6,1.2));float j=min(min(f.x,1.-f.x)*1.6,min(f.y,1.-f.y)*1.2),jl=(1.-smoothstep(.006,.02,j))*k1;
   c*=(1.-.28*jl)*(.95+.1*hash(floor(w.xz/vec2(1.6,1.2))));h-=.012*jl;}
  else if(Ng.y>-.5){float al=nL.x>nL.z?w.z:w.x;vec4 a=ashlar(vec2(al,w.y)*.5);float jl=(1.-smoothstep(.006,.022,a.x))*k1;c*=(.93+.12*a.y)*(1.-.3*jl);h-=.02*jl;
   if(w.z>40.&&w.z<150.5&&abs(w.x)>6.9&&w.y>40.&&w.y<145.){   /* the cliff wings: tiers of shrine niches, pilasters, little towers */
    vec2 q=vec2(mod(al,3.6)-1.8,mod(w.y-40.,13.));float d0=archD(vec2(q.x,q.y-1.3),1.,3.8),d1=archD(vec2(q.x,q.y-1.6),.7,3.6);
    float pil=step(abs(abs(q.x)-1.55),.18)*step(q.y,7.6),tw=step(7.3,q.y)*step(abs(q.x),.95*(1.-(q.y-7.3)/5.4)),bg=step(7.3,q.y)*(1.-tw);
    h=k1*(.08*sin(q.y*12.)*step(q.y,1.)-.15*step(d0,0.)-.35*step(d1,0.)+.15*pil+tw*(.25+.06*sin(q.y*9.))-.3*bg);
    c*=mix(1.,(1.-.75*step(d1,0.))*(1.-.2*step(d0,0.))*(1.+.12*tw)*(1.-.4*bg),k1*.9+.1);}
   if(w.z>180.&&(nL.x>.8||nL.z>.95)){   /* pier faces: lancet niches nested three deep, each 1/phi the last */
    float qz=w.z-150.,qx=nL.x>.8?qz-60.*floor(qz/60.+.5):w.x,qy=mod(w.y,34.);
    if(abs(qx)<1.8){float s1=step(archD(vec2(qx,qy-3.),1.6,22.),0.),s2=step(archD(vec2(qx,qy-5.),.989,16.),0.),s3=step(archD(vec2(qx,qy-7.),.611,11.),0.);
     h-=.35*(s1+s2+s3)*k1;c*=1.-(.16*s1+.2*s2+.3*s3)*(k1*.8+.2);}}}
  c*=dk*max(.3,1.+2.*min(h,0.));}
 else if(mt(71.)){   /* carved balustrade: panel in panel in panel over a 60-degree lattice, cloud-dragon bosses; columns and urns carved free */
  ${PX}
  ${MARBLE}
  float lf=vM-71.;bk=.8;
  if(lf<.33&&nL.y<.6){float r=lf<.1?mod(w.y-.5*w.z-3.6,4.8):mod(w.y,4.8),al=nL.x>nL.z?w.z:w.x;
   if(r<1.12){float pu=(fract(al/2.4)-.5)*2.4,e=min(1.-abs(pu),min(r-.12,.86-r)),rl=smoothstep(.88,.92,r),qr=(r-1.)/.1;
    float f1=step(0.,e)*(1.-step(.06,e)),f2=step(.11,e)*(1.-step(.14,e)),f3=step(.2,e),bead=1.-smoothstep(.008,.016,abs(e-.24));
    vec2 p=vec2(al,r)/.11;float l1=abs(fract(p.y)-.5),l2=abs(fract(dot(p,vec2(.866,.5)))-.5),l3=abs(fract(dot(p,vec2(.866,-.5)))-.5);
    float gv=smoothstep(.36,.46,max(l1,max(l2,l3)))*step(.3,e);   /* grooves of the triangle lattice */
    float sw=sin(9.*fbm3(vec3(al*1.3,r*1.3,floor(al/2.4)*3.1))+al*3.),bo=smoothstep(0.,.6,sw)*step(.3,e)*(1.-gv);
    float hp=.05*f1+.03*(1.-step(.06,e))*step(0.,e)-.015*f2-.03*f3+.012*bead*step(.2,e)+.035*bo-.02*gv;
    h+=(mix(hp,.07*sqrt(max(0.,1.-qr*qr)),rl)-.04*step(e,0.)*(1.-rl))*k1;c*=1.-k1*(1.-rl)*(.12*f2+.2*f3*(1.-bo)+.25*gv);}
   else{float rr=r-4.8;h+=(rr>-.6?.03*sin((rr+.6)*16.):-.02*(1.-smoothstep(.006,.022,ashlar(vec2(al,w.y)*.5).x)))*k1;}}
  else{h+=(.04*smoothstep(.3,.7,noise(vec2((w.x+w.z)*3.,w.y*2.)))+.02*noise(w.xz*5.+w.y*3.))*k1;}
  c*=dk*max(.3,1.+2.*min(h,0.));}
 else if(mt(72.)){   /* gold: hammered, worn bright on the high places */
  float px=length(vP-uEyeF)*.0015,k1=1.-smoothstep(.15,.6,px),k2=1.-smoothstep(.02,.08,px);
  float n=noise(w.xz*3.+w.y*2.)*.6+noise(w.xy*9.+w.z*5.)*.4,hm=noise(w.xy*55.+w.z*41.)*k2;
  c=mix(vec3(112,82,48),vec3(205,166,102),smoothstep(.3,.75,n))/255.;c=mix(c,vec3(236,206,150)/255.,smoothstep(.62,.8,n)*.6);
  gm=1.;h=n*.06*k1+(hm-.5)*.002;bk=.6;spec=1.3;gloss=28.+20.*hm;}
 else if(mt(73.)){   /* glazed roof tiles, rain-streaked; painted soffits with gilt rafter ends */
  float px=length(vP-uEyeF)*.0015,k1=1.-smoothstep(.1,.4,px),k2=1.-smoothstep(.02,.08,px),al=abs(w.x)*42.>abs(w.z-4091.)*60.?w.z:w.x;
  if(Ng.y<-.2){float rf=fract(al/.9);c=mix(vec3(28,60,68),vec3(176,140,82),smoothstep(.82,.88,rf)*(1.-smoothstep(.94,.99,rf)))/255.;h=.06*step(.55,rf)*k1;spec=.2;gloss=12.;}
  else{float ch=fract(al/.36),cr=fract(w.y/.3),cv=.5-.5*cos(ch*6.2832);c=mix(vec3(190,187,178),vec3(229,226,217),noise(w.xz*.3+w.y*.5))/255.;
   c*=(1.-.14*k1*cv)*(1.-.1*k2*smoothstep(.6,.9,noise(vec2(al*2.,w.y*.4))))*(1.+.05*k2*(hash(floor(vec2(al/.36,w.y/.3)))-.5));
   h=(.035*(1.-cv)-.03*smoothstep(.85,1.,cr))*k1+.0005*k2*noise(w.xz*90.);spec=.8;gloss=45.;}}
 else if(mt(74.)){   /* palace walls: marble pilasters, gilt frieze, deep lattice windows that glow at night */
  ${PX}
  ${MARBLE}
  ${s}
  float r=w.y-b0,al=nL.x>nL.z?w.z:w.x,bw=hh*.36,u=fract(al/bw),dc=min(u,1.-u)*bw,col=1.-smoothstep(.12*bw,.16*bw,dc);
  float win=(1.-col)*step(.16*hh,r)*step(r,hh*.78)*step(.5,nL.x+nL.z),fz=step(hh*.84,r)*step(r,hh*.88);
  vec2 g=fract(vec2(al,w.y)/.45);float lt=(1.-smoothstep(.05,.1,min(min(g.x,1.-g.x),min(g.y,1.-g.y))))*k1;
  c=mix(c,mix(vec3(46,34,27)/255.,c*.9,lt),win);c=mix(c,GOLDC,fz);gm=fz;
  h+=(col*.25-win*.2+win*lt*.1)*k1;spec=mix(spec,1.2,fz);gloss=mix(gloss,30.,fz);
  Ladd=vec3(1.,.62,.28)*2.2*uLight*win*(1.-.6*lt)*(.6+.4*hash(vec2(floor(al/bw),floor(w.y/4.))));}`;})(),
  light:``
};
MOD_STAIR.place={rot:0.55,off:[-2352.1,0,3774.4]};
HZ_ADD(MOD_STAIR);
