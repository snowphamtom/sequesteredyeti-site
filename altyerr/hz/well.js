const MOD_WELL={
  name:"The Well of Books",
  place:{rot:0,off:[0,0,0]},
  /* A round tower 260 m tall. Outside: nine turns of a helical arcaded gallery, three storeys of round arches per turn, the tower
     narrowing by phi^-0.1 each turn. Inside: a hollow well, a gallery every 5.5 m, every wall a row of travertine niches full of books,
     gilt balustrades, and an oculus at the top. Lamps, balconies and the windows from the outer gallery into the well are set by the
     golden angle, each storey turned 137.5 deg on the one below. Local frame: origin = centre of the base, +y up, front (stair) at -z. */
  grow(){const K=Kit(),R0=45,P=27.5,Yb=6,NT=9,YT=Yb+NT*P,ST=5.5,LQ=-.1*Math.log((1+Math.sqrt(5))/2),GA=.381966,RP=54;
    const frac=x=>x-Math.floor(x);
    const Ro=t=>R0*Math.exp(LQ*Math.max(t,0));                       /* outer face of the arcade, t = turns along the helix */
    const Rc=y=>R0*Math.exp(LQ*Math.max((y-Yb)/P,0));                /* the same taper as a smooth cone */
    const Rb=y=>Rc(y)-7,Rw=y=>Rc(y)-8.2,Rk=y=>Rw(y)+.7;               /* core's gallery face; niche front in the well; book wall at the niche back */
    const NB=k=>Math.floor(TAU*R0*Math.exp(LQ*(k+.5))/4.1+.5);         /* arcade bays in turn k */
    const NM=j=>Math.floor(TAU*(R0*Math.exp(LQ*j*.2)-8.2)/4.3+.5);    /* niches in well storey j */
    const pt=(a,r,y)=>[r*Math.cos(a*TAU),y,r*Math.sin(a*TAU)];
    const OUT=(p,n)=>n[0]*p[0]+n[2]*p[2]<0,IN=(p,n)=>n[0]*p[0]+n[2]*p[2]>0,UP=(p,n)=>n[1]<0,DN=(p,n)=>n[1]>0;
    const Q=(a,b,c,d,m,ctr,t)=>{const L=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]),nu=Math.max(1,Math.ceil(Math.max(L(a,b),L(d,c))/t)),nv=Math.max(1,Math.ceil(Math.max(L(a,d),L(b,c))/t));
      K.grid(nu,nv,(u,v)=>[0,1,2].map(i=>a[i]*(1-u)*(1-v)+b[i]*u*(1-v)+c[i]*u*v+d[i]*(1-u)*v),false,m,(p,n)=>n[0]*(p[0]-ctr[0])+n[1]*(p[1]-ctr[1])+n[2]*(p[2]-ctr[2])<0);};
    /* a round-arch outline [x along the wall, y up]: jamb, semicircle, jamb */
    const arch=(hw,spr,nj,na)=>{const A=[];for(let i=0;i<=nj;i++)A.push([-hw,spr*i/nj]);for(let i=1;i<=na;i++){const q=Math.PI*(1-i/na);A.push([hw*Math.cos(q),spr+hw*Math.sin(q)]);}
      for(let i=nj-1;i>=0;i--)A.push([hw,spr*i/nj]);return A;};
    /* the reveal of an arch cut through a wall, from radius rO(a,y) to rI(a,y); faces turned into the opening */
    const reveal=(ac,Rref,y0,A,spr,rO,rI,mat)=>{const n=A.length-1;
      K.grid(n,1,(u,v)=>{const [x,yy]=A[Math.round(u*n)],a=ac+x/(TAU*Rref),y=y0+yy,r0=rO(a,y);return pt(a,r0+(rI(a,y)-r0)*v,y);},false,mat||75,
        (p,nn,u)=>{const [x,yy]=A[Math.round(u*n)],a=Math.atan2(p[2],p[0]),dy=yy>spr?spr-yy:0;return -nn[0]*Math.sin(a)*(-x)+nn[2]*Math.cos(a)*(-x)+nn[1]*dy<0;});};

    /* ---- THE FOOT: a podium 6 m high, a balustraded terrace round the tower, a stair of 35 steps down at the front ---- */
    K.lathe(0,0,[[RP,0],[RP,2.5],[RP,Yb-1],[RP-.6,Yb-.5],[RP-1,Yb]],Math.ceil(TAU*RP/3),75);
    {const nu=Math.ceil(TAU*RP/3);K.grid(nu,6,(u,v)=>pt(u,RP-1-(RP-1-Rb(Yb)+.05)*v,Yb),true,75,UP);}
    {const rB=RP-1.3,d=4.8/(TAU*rB),nu=Math.ceil(TAU*rB/3);   /* terrace balustrade (pierced in the shader), open at the stair */
      for(const [dr,fl] of [[0,OUT],[-.3,IN]])K.grid(nu,1,(u,v)=>pt(.75+d+(1-2*d)*u,rB+dr,Yb+1.05*v),false,75,fl);
      K.grid(nu,1,(u,v)=>pt(.75+d+(1-2*d)*u,rB-.35+.4*v,Yb+1.05),false,77,UP);}
    {const n=35,rs=Yb/n,tr=.32,z0=-(RP-1);
      for(let i=0;i<n;i++){const yt=Yb-i*rs-.004,zb=i===0?-(RP-1.25):-(RP-3),zf=-(RP+tr*(i+1)),zp=i===0?z0:-(RP+tr*i);
        Q([-4.5,yt,zb],[4.5,yt,zb],[4.5,yt,zf],[-4.5,yt,zf],75,[0,yt-5,(zb+zf)/2],3);
        Q([-4.5,yt-rs,zf],[4.5,yt-rs,zf],[4.5,yt,zf],[-4.5,yt,zf],75,[0,yt,zf+2],3);
        for(const sx of [-1,1])Q([sx*4.5,0,zp],[sx*4.5,0,zf],[sx*4.5,yt,zf],[sx*4.5,yt,zp],75,[0,yt/2,(zp+zf)/2],3);}
      for(const sx of [-1,1]){const x=sx*4.75,zt=-(RP-1.3),zl=-(RP+tr*n),a=[x,Yb,zt],b=[x,0,zl];   /* the stair's balustrades, a sloping parapet with a gilt rail */
        for(const dx of [-.15,.15])Q([a[0]+dx,a[1],a[2]],[b[0]+dx,b[1],b[2]],[b[0]+dx,b[1]+1.05,b[2]],[a[0]+dx,a[1]+1.05,a[2]],75,[x-dx*9,3,(zt+zl)/2],3);
        Q([x-.2,Yb+1.05,zt],[x-.2,1.05,zl],[x+.2,1.05,zl],[x+.2,Yb+1.05,zt],77,[x,-10,(zt+zl)/2],3);
        K.lathe(x,zl-.3,[[.35,0],[.35,1.2],[.25,1.3],[.3,1.5],[.001,1.6]],8,75);K.lathe(x,zl-.3,[[.001,1.6],[.18,1.7],[.22,1.9],[.16,2.1],[.001,2.2]],8,79);}}

    /* ---- THE OUTER ARCADE: a helical facade per turn, outer face and gallery face 0.9 m apart; arches are cut in the shader ---- */
    for(let k=-1;k<NT;k++){const nu=Math.ceil(TAU*Ro(k)/3);
      for(const [d,fl] of [[0,OUT],[.9,IN]])K.grid(nu,9,(u,v)=>{const t=k+u,yb=Yb+P*t,lo=Math.max(Yb,yb),hi=Math.max(lo,Math.min(YT,yb+P-.8));return pt(u,Ro(t)-d,lo+(hi-lo)*v);},false,75,fl);}
    {const AF=arch(1.5,4.5,2,3);   /* reveals of every open arch: three storeys a turn, each bay level, stepping up the helix */
      for(let k=0;k<NT;k++){const N=NB(k);for(let b=0;b<N;b++){const ac=(b+.5)/N,tc=k+ac,ybc=Yb+P*tc;
        for(let s=0;s<3;s++){const base=ybc+8.9*s;if(base+8.9>YT+1e-6)continue;reveal(ac,Ro(tc),base+1.2,AF,4.5,a=>Ro(k+a),a=>Ro(k+a)-.9);}}}}
    reveal(.75,R0,Yb,arch(2.5,6,2,6),6,()=>R0,()=>R0-.9);                       /* the great door, front, in the solid first half-turn */
    reveal(.75,Rw(Yb),Yb,arch(1.5,3,2,4),3,(a,y)=>Rb(y),(a,y)=>Rk(y));          /* and the door from the gallery into the well */

    /* the gallery floors: a helical ramp, walnut inside, a stone ledge outside with a gilt edge; coffered soffit beneath */
    for(let k=0;k<NT;k++){const am=k===NT-1?.96:1,nu=Math.ceil(TAU*Ro(k)*am/3),T=u=>k+u*am,Y=u=>Yb+P*T(u),Re=u=>Ro(T(u)-1)+.6;
      K.grid(nu,3,(u,v)=>{const y=Y(u),a=Rb(y)-.05;return pt(u*am,a+(Ro(T(u))-a)*v,y);},false,78,UP);
      K.grid(nu,1,(u,v)=>{const r=Ro(T(u));return pt(u*am,r+(Re(u)-r)*v,Y(u));},false,75,UP);
      K.grid(nu,1,(u,v)=>pt(u*am,Re(u),Y(u)-.8+.8*v),false,77,OUT);
      K.grid(nu,4,(u,v)=>{const y=Y(u)-.8,a=Rb(y)-.05;return pt(u*am,a+(Re(u)-a)*v,y);},false,78,DN);
      if(k===NT-1){const a=am*TAU;K.grid(4,1,(u,v)=>{const y=Y(1)-.8+.8*v,r=Rb(y);return pt(am,r+(Re(1)-r)*u,y);},false,75,(p,n)=>-n[0]*Math.sin(a)+n[2]*Math.cos(a)<0);}}
    /* gilt cornices between the arcade storeys */
    {const CP=[[0,-.35],[.35,0],[0,.25]];
      for(let k=-1;k<NT;k++)for(const hc of [8.9,17.8]){const u0=Math.max(0,(.4-hc)/P-k),u1=Math.min(1,(YT-.5-hc-Yb)/P-k);
        const segs=(k<0&&hc<9)?[[u0,.735],[.765,u1]]:[[u0,u1]];   /* the first cornice breaks for the great door */
        for(const [s0,s1] of segs){if(s1-s0<=.002)continue;const nu=Math.ceil(TAU*Ro(k)*(s1-s0)/3);
          K.grid(nu,2,(u,v)=>{const t=k+s0+(s1-s0)*u,q=CP[Math.round(v*2)];return pt(t-k,Ro(t)+q[0],Yb+P*t+hc+q[1]);},false,77,
            (p,n,u)=>{const t=k+s0+(s1-s0)*u,c=pt(t-k,Ro(t)-.3,Yb+P*t+hc);return n[0]*(p[0]-c[0])+n[1]*(p[1]-c[1])+n[2]*(p[2]-c[2])<0;});}}}
    /* balconies on the arcade sills, three a turn, set by the golden angle */
    for(let k=0;k<NT;k++){const N=NB(k);for(let i=0;i<3;i++){const b=Math.floor(frac((3*k+i)*GA+.13)*N),ac=(b+.5)/N,tc=k+ac,ybc=Yb+P*tc;if(ybc+8.9>YT)continue;
      const R=Ro(tc),ys=ybc+1.2,a=ac*TAU,cx=Math.cos(a),sz=Math.sin(a),B=(al,rr,y)=>[cx*(R+Math.sin(al)*rr)-sz*Math.cos(al)*rr,y,sz*(R+Math.sin(al)*rr)+cx*Math.cos(al)*rr];
      K.grid(8,1,(u,v)=>B(u*PI,1.3*v,ys),false,75,UP);K.grid(8,1,(u,v)=>B(u*PI,1.3*v,ys-.22),false,78,DN);
      K.grid(8,1,(u,v)=>B(u*PI,1.3,ys-.22+.22*v),false,77,(p,n)=>n[0]*(p[0]-cx*R)+n[2]*(p[2]-sz*R)<0);
      for(let m=0;m<6;m++)K.tube(B(m*PI/6,1.25,ys+1),B((m+1)*PI/6,1.25,ys+1),.04,77,5);
      for(let m=1;m<6;m+=2)K.tube(B(m*PI/6,1.25,ys),B(m*PI/6,1.25,ys+1),.03,77,4);}}
    /* lanterns on the ledges, seven a turn, golden angle */
    for(let k=1;k<NT;k++)for(let i=0;i<7;i++){const a=frac((7*k+i)*GA),t=k+a;if(k===NT-1&&a>.9)continue;const y=Yb+P*t,[x,,z]=pt(a,(Ro(t)+Ro(t-1)+.6)/2,0);
      K.lathe(x,z,[[.12,y],[.12,y+.25],[.05,y+.35],[.05,y+1.7]],6,77);K.lathe(x,z,[[.001,y+1.7],[.16,y+1.76],[.2,y+1.95],[.16,y+2.14],[.001,y+2.2]],6,79);}

    /* ---- THE CORE: its gallery face is shelved; windows into the well (cut in the shader) are snapped to niches ---- */
    for(let k=0;k<NT;k++){const y0=Yb+P*k;K.grid(Math.ceil(TAU*Rb(y0)/3),10,(u,v)=>{const y=y0+P*v;return pt(u,Rb(y),y);},true,76,OUT);}
    const AC=arch(1.4,3.0,2,4),AN=arch(1.6,3.0,2,3),nO=j=>j===0?.75-.5/NM(0):frac(j*GA);
    for(let j=1;j<=43;j++){const yj=Yb+ST*j,Rj=Rw(yj),M=NM(j),o=nO(j);
      for(let i=0;i<3;i++){const ac=frac(o+(Math.floor(i*M/3)+.5)/M),kk=Math.floor(j*.2-ac+.001),dy=ST*j-P*(kk+ac);
        if(kk>=0&&dy>.6&&dy<21.5)reveal(ac,Rj,yj,AC,3.0,(a,y)=>Rb(y),(a,y)=>Rk(y));}}

    /* ---- THE WELL: per storey, the book wall, a skin of travertine niches before it, the gallery with its gilt balustrade and lamps ---- */
    for(let j=0;j<45;j++){const y0=Yb+ST*j,Rj=Rw(y0),M=NM(j),o=nO(j),top=y0+(j<44?5:ST),dA=1.6/(TAU*Rj);
      K.grid(Math.ceil(TAU*Rk(y0)/1.5),3,(u,v)=>{const y=y0+4.6*v;return pt(u,Rk(y),y);},true,76,IN);   /* the book wall, seen only in the niches */
      for(let m=0;m<M;m++){const ac=frac(o+(m+.5)/M);
        reveal(ac,Rj,y0,AN,3.0,(a,y)=>Rw(y),(a,y)=>Rk(y));
        K.grid(1,4,(u,v)=>{const a=ac+dA+(1/M-2*dA)*u,y=y0+(top-y0)*v;return pt(a,Rw(y),y);},false,75,IN);   /* the pilaster */
        K.grid(3,1,(u,v)=>{const q=PI*(1-u),x=1.6*Math.cos(q),y=y0+3+1.6*Math.sin(q),yy=y+(top-y)*v;return pt(ac+x/(TAU*Rj),Rw(yy),yy);},false,75,IN);}   /* the spandrel */
      if(j===0)continue;
      const nu=Math.ceil(TAU*Rj/1.5);
      K.grid(nu,2,(u,v)=>pt(u,Rj+.75-3.55*v,y0),true,78,UP);
      K.grid(nu,2,(u,v)=>pt(u,Rj-2.8*v,y0-.5),true,78,DN);
      K.grid(nu,1,(u,v)=>pt(u,Rj-2.8,y0-.5+1.55*v),true,77,IN);   /* gilt fascia and, above the floor, the balustrade */
      for(let i=0;i<3;i++){const [x,,z]=pt(frac(j*GA+i/3),Rj-2.8,0);
        K.lathe(x,z,[[.035,y0+1.05],[.035,y0+1.6]],4,77);K.lathe(x,z,[[.001,y0+1.6],[.14,y0+1.7],[.14,y0+1.86],[.001,y0+1.96]],5,79);}}
    {const r0=Rk(Yb)+.05,nu=Math.ceil(TAU*r0/1.5);   /* the well's floor, and the pool of light under the oculus */
      K.grid(nu,12,(u,v)=>pt(u,r0-(r0-20)*v,Yb),true,78,UP);K.grid(84,9,(u,v)=>pt(u,20-13*v,Yb),true,78,UP);K.grid(32,5,(u,v)=>pt(u,7*(1-v)+.001,Yb+.003),true,79,UP);}

    /* ---- THE CROWN: a roof terrace with a parapet, a saucer dome coffered inside, and the oculus ---- */
    {const r0=Rw(YT),r1=Ro(NT-1)+.6,nu=Math.ceil(TAU*r1/3);
      K.grid(nu,4,(u,v)=>pt(u,r0+(r1-r0)*v,YT),true,75,UP);
      K.grid(nu,4,(u,v)=>pt(u,Rb(YT-.8)+(r1-Rb(YT-.8))*v,YT-.8),true,78,DN);
      K.grid(nu,1,(u,v)=>pt(u,r1,YT-.8+.8*v),true,77,OUT);
      K.grid(nu,1,(u,v)=>pt(u,r1-.3,YT+1.3*v),true,75,OUT);K.grid(nu,1,(u,v)=>pt(u,r1-.7,YT+1.3*v),true,75,IN);
      K.grid(nu,1,(u,v)=>pt(u,r1-.72+.44*v,YT+1.3),true,77,UP);
      const dome=(R1,y0,nu,nv,inner,m)=>K.grid(nu,nv,(u,v)=>{const q=v*PI/2;return pt(u,7.6+(R1-7.6)*Math.cos(q),y0+7.6*Math.sin(q));},true,m,
        (p,n)=>{const rr=Math.hypot(p[0],p[2])||1,k=(rr-7.6)/rr,d=n[0]*p[0]*k+n[1]*(p[1]-y0)+n[2]*p[2]*k;return inner?d>0:d<0;});
      dome(21,YT,Math.ceil(TAU*21/3),8,false,75);dome(20.4,YT-.6,Math.ceil(TAU*20.4/1.5),12,true,78);
      K.lathe(0,0,[[8.2,YT+7.6],[7.9,YT+7.95],[7.0,YT+7.75],[7.0,YT+6.9]],32,77);   /* the oculus, rimmed in gilt bronze */
      K.lathe(0,0,[[21.1,YT-.4],[20.1,YT-.5],[20.1,YT-.9],[21.1,YT-1.2]],Math.ceil(TAU*21/1.5),77);}   /* the cornice at the top of the well */
    return K;},
  mats:`else if(mt(75.)){   /* WELL OF BOOKS: pale stone carved like lace; helical arcades of round arches in three nested orders, the upper ones with
                      tracery arch-in-arch-in-arch; inside the well, layered porous travertine; a pierced balustrade round the terrace */
  float r=length(w.xz),an=atan(w.z,w.x),a01=fract(an/6.2831853+1.),u=(w.y-6.)/27.5-a01,k=floor(u),Ro=45.*exp(-.0481212*max(k+a01,0.)),hh=(u-k)*27.5;
  float N=floor(282.743*exp(-.0481212*(k+.5))/4.1+.5),s=a01*N,bw=6.2831853*Ro/N,x=(fract(s)-.5)*bw,hc=w.y-6.-27.5*(k+(floor(s)+.5)/N),sy=floor(hc/8.9),hs=hc-sy*8.9;
  bool fac=abs(Ng.y)<.3&&w.y>6.&&w.y<253.5&&(abs(r-Ro)<.15||abs(r-Ro+.9)<.15),inn=r<Ro-.45,op=fac&&k>-.5&&sy<2.5&&w.y-hs+8.9<=253.51,tr=op&&sy>.5&&!inn;
  vec2 p=vec2(x,hs-1.2);float A=op?max(p.y<4.5?abs(p.x)-1.5:length(vec2(x,p.y-4.5))-1.5,-p.y):1e3;
  if(fac&&k<-.5){vec2 q=vec2((a01-.75)*282.743,w.y-6.);A=max(q.y<6.?abs(q.x)-2.5:length(vec2(q.x,q.y-6.))-2.5,-q.y);}
  if(A<-.02&&!tr)discard;
  float pe=length(vP-uEyeF)*.0015,f1=1.-smoothstep(.004,.02,pe),f2=1.-smoothstep(.0006,.003,pe),Rc=45.*exp(-.0481212*max((w.y-6.)/27.5,0.));
  vec2 lq=fac?vec2(x,hh):(abs(Ng.y)>.6?w.xz:vec2(an*r,w.y));vec2 f=fract(lq*1.6)-.5;vec4 S=ashlar(lq*.8);
  float lace=(1.-smoothstep(.025,.06,min(abs(length(f)-.3),abs(length(abs(f)-.5)-.2))))*(1.-smoothstep(.003,.01,pe)),jt=1.-smoothstep(.01,.01+fwidth(S.x)*1.5,S.x);
  c=vec3(.87,.84,.77)*(.93+.1*S.y)*(.9+.12*noise(w.xy*1.3+w.z*.7));h=.06*lace-.02*jt;bk=.9;spec=.08;gloss=12.;
  if(w.y<6.05){c=vec3(.80,.77,.70)*(.9+.15*S.y);h=-jt*.05;}
  else if(!fac&&r<Rc-6.9&&w.y<253.4){   /* travertine: bedding in layers, long pores, a warm cream */
   vec2 t=vec2(an*r,w.y);float bed=noise(vec2(t.x*.25,t.y*7.))+.5*noise(vec2(t.x*.9,t.y*26.)),pit=smoothstep(.72,.8,noise(vec2(t.x*9.,t.y*38.)))*f1;
   c=vec3(.86,.80,.68)*(.82+.22*bed)*(1.-.45*pit);h=-.012*pit+.004*bed;lace=0.;}
  else if(abs(r-52.55)<.2&&w.y<7.1&&Ng.y<.5){float hy=w.y-6.,bx=abs(fract(an*r/.3)-.5)*.3,t=(hy-.45)/.16;if(hy>.14&&hy<.9&&bx>.04+.045*exp(-t*t))discard;h=.02;}
  else if(fac){
   if(tr&&A<0.){vec2 q=vec2(abs(x)-.75,p.y),q3=vec2(abs(q.x)-.31,q.y);
    float a2=max(q.y<3.9?abs(q.x)-.62:length(vec2(q.x,q.y-3.9))-.62,-q.y),a3=max(q3.y<3.6?abs(q3.x)-.26:length(vec2(q3.x,q3.y-3.6))-.26,-q3.y);
    float ho=min(min(a3,length(vec2(x,p.y-5.2))-.42),length(vec2(q.x,q.y-4.12))-.15);if(ho<0.)discard;
    float m=min(abs(a2),ho);h=.07*smoothstep(0.,.08,m)+.03*lace;c*=.6+.4*smoothstep(0.,.06,m);}
   else if(!inn&&A<.46){float o1=step(A,.2);h=-.09*o1-.045*(1.-o1);if(A>.4){gm=1.;h=0.;}}
   else{float xe=.5*bw-abs(x);
    if(xe<.32&&hs>1.2&&hs<5.7){float cs=xe/.32;h=.08*sqrt(max(1.-cs*cs,0.));c*=.95+.1*cos(xe*70.);if(hs>5.42)gm=1.;if(hs<1.45)h=.09;}
    else if(hs>7.56&&hs<7.68&&!inn)gm=1.;
    else c*=.7+.35*lace;
    if(inn)c*=.5;}
   c*=1.-.25*smoothstep(.3,.9,noise(vec2(lq.x*2.,w.y*.15)))*(1.-smoothstep(1.,4.,hs));}   /* rain streaks under each storey's sill */
  else c*=.75+.3*lace;
  c*=1.+min(h,0.)*5.;   /* weathering: what is cut back is darker */
  c*=.94+.12*noise(w.xz*60.+w.y*47.)*f1;c+=vec3(.25)*step(.985,hash(floor((w.xz+w.y*.7)*900.)))*f2;
  c=mix(c,GOLDC,gm);}
 else if(mt(76.)){   /* WELL OF BOOKS: shelves of books, cloth and leather spines of every colour and height, gilt titles and shelf edges;
                      the windows from the outer gallery into the well, snapped to niches, each storey turned by the golden angle */
  float r=length(w.xz),an=atan(w.z,w.x),a01=fract(an/6.2831853+1.),yy=w.y-6.,j=floor(yy/5.5),hj=yy-5.5*j,Rc=45.*exp(-.0481212*max(yy/27.5,0.)),Rj=45.*exp(-.0481212*j*.2)-8.2;
  float M=floor(6.2831853*Rj/4.3+.5),oj=fract(j*.381966),A=1e3;
  if(j>.5&&j<43.5)for(int i=0;i<3;i++){float ac=fract(oj+(floor(float(i)*M/3.)+.5)/M),kk=floor(j*.2-ac+.001),dy=5.5*j-27.5*(kk+ac);
   vec2 p=vec2((fract(a01-ac+.5)-.5)*6.2831853*Rj,hj);if(kk>-.5&&dy>.6&&dy<21.5)A=min(A,max(p.y<3.?abs(p.x)-1.4:length(vec2(p.x,p.y-3.))-1.4,-p.y));}
  if(j<.5){vec2 q=vec2((a01-.75)*231.22,yy);A=max(q.y<3.?abs(q.x)-1.5:length(vec2(q.x,q.y-3.))-1.5,-q.y);}
  if(A<-.02)discard;
  float U=an*r,V=yy/.4583333,row=floor(V),fy=fract(V),px=max(fwidth(U),fwidth(w.y))+1e-4,pe=length(vP-uEyeF)*.0015,bi=floor(U/.038+row*3.7),hb=hash(vec2(bi,row)),hp=hash(vec2(row*1.31,bi)),bx=fract(U/.038),tp=.7+.22*hb;
  vec3 pal=hp<.3?vec3(.78,.71,.56):(hp<.45?vec3(.33,.05,.04):(hp<.57?vec3(.07,.17,.09):(hp<.67?vec3(.05,.07,.2):(hp<.84?vec3(.42,.27,.12):vec3(.2,.1,.05)))));
  c=vec3(.03,.02,.015);h=-.04;
  if(fy<.1){c=vec3(.2,.1,.045)*(.85+.3*noise(vec2(U*3.,fy*40.)));h=0.;gm=step(.07,fy);}
  else if(fy<tp){float gr=noise(vec2(U*400.,w.y*90.))*(1.-smoothstep(.0008,.003,pe));
   c=pal*(.75+.5*hb)*(.72+.28*sin(bx*3.14159))*(.9+.2*gr);h=-.012+.003*gr;
   if(hb>.4&&abs(fy-tp+.06)<.012)gm=1.;
   if(hb>.25&&abs(fy-.5*tp-.05)<.08&&abs(bx-.5)<.22)gm=max(gm,step(.45,hash(floor(vec2(bx*5.,fy*60.)+bi)))*(1.-smoothstep(.0015,.005,pe)));}   /* gilt titles */
  float up=abs(fract(U/1.2)-.5)*1.2;if(up>.555){c=vec3(.16,.08,.035);h=0.;gm=0.;}
  float fd=smoothstep(.006,.03,px);c=mix(c,vec3(.2,.13,.08),fd);gm*=1.-fd;h*=1.-fd;
  if(A<.16){c=vec3(1.);gm=1.;h=.02;}
  c=mix(c,GOLDC,gm)*(r<Rc-7.?.4+.6*smoothstep(6.,250.,w.y):.6);
  Ladd=c*vec3(1.,.55,.25)*(.06+.8*uLight)*(1.-gm);spec=.15;gloss=12.;bk=.6;}
 else if(mt(77.)){   /* WELL OF BOOKS: gilt bronze, hammered, worn bright where hands go; the gallery balustrades pierced into balusters */
  float pe=length(vP-uEyeF)*.0015,hm=noise(w.xz*55.+w.y*41.)*(1.-smoothstep(.002,.01,pe));
  c=GOLDC*(.82+.3*hm)*(.9+.2*noise(w.xy*3.+w.z*2.));gm=1.;spec=1.;gloss=40.+50.*hm;h=.004*hm;
  float r=length(w.xz),yy=w.y-6.,j=floor(yy/5.5),hj=yy-5.5*j;
  if(j>.5&&hj<1.1&&abs(r-45.*exp(-.0481212*j*.2)+11.)<.06){float bx=abs(fract(atan(w.z,w.x)*r/.24)-.5)*.24,t=(hj-.42)/.14,rad=.026+.03*exp(-t*t)+.015*step(.8,hj);
   if(hj>.1&&hj<.97&&bx>rad)discard;h=.015*(1.-bx/.12);c*=1.+.25*step(.97,hj);}}
 else if(mt(78.)){   /* WELL OF BOOKS: walnut floors, ring-figured and pored; soffits coffered on a 60-degree lattice, a coffer inside each coffer, ribs gilt */
  vec2 q=w.xz;float px=length(fwidth(q))+1e-4,pe=length(vP-uEyeF)*.0015,fn=1.-smoothstep(.001,.005,pe);
  if(Ng.y>.5){float pl=floor(q.x/.16),fx=fract(q.x/.16),of=hash(vec2(pl,3.)),fz=fract(q.y/2.4+of);
   float ring=sin((fx*.16+.3*noise(vec2(pl,q.y*.8))+q.y*.02)*90.)*.5+.5,pore=step(.8,noise(vec2(q.x*300.,q.y*12.)))*fn;
   c=vec3(.2,.1,.05)*(.7+.5*hash(vec2(pl,floor(q.y/2.4+of))))*(.85+.2*ring*(1.-smoothstep(.003,.012,pe)))*(1.-.35*pore);
   c*=1.-.6*(1.-smoothstep(0.,max(px*1.5,.01),min(min(fx,1.-fx)*.16,min(fz,1.-fz)*2.4)))*(1.-smoothstep(.02,.1,px));h=-.002*pore;spec=.5;gloss=40.;}
  else if(Ng.y<-.3){float d0=abs(fract(q.y/1.2+.5)-.5),d1=abs(fract(dot(q,vec2(.8660254,.5))/1.2+.5)-.5),d2=abs(fract(dot(q,vec2(.8660254,-.5))/1.2+.5)-.5),e=min(d0,min(d1,d2))*1.2,aa=px*1.5;
   float r1=1.-smoothstep(.04,.04+aa,e),r2=1.-smoothstep(.012,.012+aa,abs(e-.19)),c1=smoothstep(.07,.07+aa,e),c2=smoothstep(.205,.205+aa,e),ro=smoothstep(.33,.33+aa,e);
   c=vec3(.15,.075,.035)*(1.-.45*c1)*(1.-.5*c2)*(.85+.3*noise(q*vec2(3.,40.))*fn);h=-.06*c1-.06*c2+.03*ro;gm=max(max(r1,r2),ro);
   float fd=smoothstep(.05,.25,px);c=mix(c,vec3(.08,.045,.02),fd);gm*=1.-.6*fd;h*=1.-fd;spec=.3;gloss=20.;}
  else{c=vec3(.15,.075,.035)*(.8+.25*noise(w.xy*2.+w.z))*(.88+.2*noise(vec2(w.x*2.+w.z*2.,w.y*60.))*fn);spec=.2;gloss=16.;}
  c=mix(c,GOLDC,gm);bk=.7;}
 else if(mt(79.)){   /* WELL OF BOOKS: light, the pool where the oculus' shaft lands (a sun inlaid in gold), and the lamps' globes */
  c=vec3(1.,.86,.62);spec=.6;gloss=60.;
  if(w.y<6.5){float r=length(w.xz),fa=abs(fract(atan(w.z,w.x)*2.546479)-.5),ray=1.-smoothstep(0.,.04,fa*.3927*r-.35*(1.-r/7.));
   c=mix(vec3(.9,.86,.76)*(.9+.1*noise(w.xz*20.)),GOLDC,ray);gm=ray;Ladd=vec3(1.,.9,.72)*(max(uS.y,0.)*1.6+.3*uLight)*(1.-smoothstep(4.,7.,r));}
  else Ladd=vec3(1.,.62,.3)*(.35+2.6*uLight);}`,
  light:``
};
MOD_WELL.place={rot:0.95,off:[-976.1,0,636.0]};
HZ_ADD(MOD_WELL);
