/* THE GATE OF WINGS: a free-standing portal cut from a black-grey outcrop, drawn here at ~67 m wide x ~72 m tall (front faces -z)
   and stood in the sea at 48 times that: 3.2 km wide, 3.5 km high, its terrace 190 m out of the water.
   A deep splayed portal of six receding orders (widths and depths in phi ratios) leads back to bronze doors 9 x 18 m;
   above it a vortex roundel sinks in six stepped rings into darkness; around both, mirrored wings of real feather blades
   in three ranks (each 1/phi the length of the last, ranks staggered by the golden angle); sinuous tendrils between;
   two forged-steel columns of faceted plates with gold labyrinth panels; a broken black-rock terrace and stair.
   Materials 85 carved stone (feathers carry their direction in the fractional part of the material number),
   86 vortex, 87 forged steel, 88 gold inlay and bronze doors, 89 broken black rock. */
const MOD_GATE={
 name:"Gate of Wings",
 place:{rot:0,off:[0,0,0]},
 grow(){const K=Kit(),PHI=1.6180339887,GA=.381966,R=rng(4848);
  const SS=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
  const L3=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]),LP=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  /* a quad cut into tiles of at most T metres, normal turned away from ctr */
  const Q=(a,b,c,d,m,ctr,T)=>{T=T||1.5;const nu=Math.max(1,Math.ceil(Math.max(L3(a,b),L3(d,c))/T)),nv=Math.max(1,Math.ceil(Math.max(L3(a,d),L3(b,c))/T));
   K.grid(nu,nv,(u,v)=>[0,1,2].map(i=>a[i]*(1-u)*(1-v)+b[i]*u*(1-v)+c[i]*u*v+d[i]*(1-u)*v),false,m,(p,n)=>n[0]*(p[0]-ctr[0])+n[1]*(p[1]-ctr[1])+n[2]*(p[2]-ctr[2])<0);};
  /* an oriented box: centre, axes [X,Y,Z], half sizes */
  const OB=(c,A,hx,hy,hz,m)=>{const [X,Y,Z]=A,P=(i,j,k)=>[0,1,2].map(q=>c[q]+X[q]*hx*i+Y[q]*hy*j+Z[q]*hz*k);
   [[P(-1,-1,-1),P(-1,1,-1),P(-1,1,1),P(-1,-1,1)],[P(1,-1,-1),P(1,1,-1),P(1,1,1),P(1,-1,1)],[P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1)],
    [P(-1,1,-1),P(1,1,-1),P(1,1,1),P(-1,1,1)],[P(-1,-1,-1),P(1,-1,-1),P(1,1,-1),P(-1,1,-1)],[P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1)]].forEach(q=>Q(q[0],q[1],q[2],q[3],m,c));};
  const BX=(x0,y0,z0,x1,y1,z1,m)=>OB([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[[1,0,0],[0,1,0],[0,0,1]],Math.abs(x1-x0)/2,Math.abs(y1-y0)/2,Math.abs(z1-z0)/2,m);
  /* a swept tube through points, radius rad(0..1) */
  const SW=(pts,rad,ns,m)=>{const n=pts.length-1;if(n<1)return;
   const fr=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)],t=nz([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),e1=nz(cr(t,Math.abs(t[2])<.9?[0,0,1]:[1,0,0]));return [e1,cr(t,e1)];});
   K.grid(ns,n,(u,v)=>{const i=Math.round(v*n),q=u*TAU,r=rad(i/n),e1=fr[i][0],e2=fr[i][1],p=pts[i],c=Math.cos(q)*r,s=Math.sin(q)*r;
    return [p[0]+e1[0]*c+e2[0]*s,p[1]+e1[1]*c+e2[1]*s,p[2]+e1[2]*c+e2[2]*s];},true,m,
    (p,nn,u,v)=>{const c=pts[Math.round(v*n)];return nn[0]*(p[0]-c[0])+nn[1]*(p[1]-c[1])+nn[2]*(p[2]-c[2])<0;});};
  const DEN=(cs,st)=>{const o=[cs[0]];for(let i=1;i<cs.length;i++){const n=Math.max(1,Math.ceil(L3(cs[i-1],cs[i])/st));for(let j=1;j<=n;j++)o.push(LP(cs[i-1],cs[i],j/n));}return o;};
  const CR=(P,t)=>{t=Math.min(1,Math.max(0,t));const n=P.length-1,k=Math.min(n-1,Math.floor(t*n)),f=t*n-k,p0=P[Math.max(0,k-1)],p1=P[k],p2=P[k+1],p3=P[Math.min(n,k+2)];
   return [0,1].map(i=>.5*(2*p1[i]+(-p0[i]+p2[i])*f+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*f*f+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*f*f*f));};
  const RIV=(c,N3,T3,z)=>{const P=(a,b)=>[c[0]+T3[0]*a*z,c[1]+b*z,c[2]+T3[2]*a*z],ap=[c[0]+N3[0]*z*.7,c[1],c[2]+N3[2]*z*.7],q=[P(-1,-1),P(1,-1),P(1,1),P(-1,1)],bk=[c[0]-N3[0],c[1],c[2]-N3[2]];
   for(let i=0;i<4;i++)K.quad(q[i],q[(i+1)%4],ap,ap,87,bk);};
  /* an octagonal prism (faces normal at k*45 deg), optional top / bottom caps */
  const OCT=(cx,cz,ap,y0,y1,m,top,bot)=>{const rc=ap/Math.cos(PI/8),V=k=>[cx+rc*Math.cos((k+.5)*PI/4),cz+rc*Math.sin((k+.5)*PI/4)];
   for(let k=0;k<8;k++){const a=V(k-1),b=V(k);Q([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],m,[cx,(y0+y1)/2,cz]);}
   for(const [on,y,dn] of [[top,y1,0],[bot,y0,1]])if(on)K.grid(8,2,(u,v)=>{const p=V(Math.round(u*8)-1);return [cx+(p[0]-cx)*v,y,cz+(p[1]-cz)*v];},true,m,(p,n)=>dn?n[1]>0:n[1]<0);};

  /* ---- the outcrop: front face (carved, 85) with holes for the portal and the roundel; top, back, sides (89) ---- */
  const XR=33.5,ZB=18,CW=14,CY=46,SP=22,FL=4;
  const TOP=x=>{const a=Math.abs(x)/32;return 72-9*a**4-2*a*a+2.2*(vn(x*.13+4,1.7)-.5);};
  const FZ=(x,y)=>{const ax=Math.abs(x);return -.7*(fb(x*.06+1,y*.06+2)-.5)*SS(13,17,ax)*SS(XR,XR-2,ax)*SS(0,3,TOP(x)-y);};
  const RECT=(d,cx,y0,hx,H)=>{if(d<=H)return [cx+hx,y0+d];d-=H;if(d<=2*hx)return [cx+hx-d,y0+H];d-=2*hx;if(d<=H)return [cx-hx,y0+H-d];d-=H;return [cx-hx+d,y0];};
  for(const s of [-1,1])K.grid(14,48,(u,v)=>{const x=s*(CW+(XR-CW)*u),y=2+(TOP(x)-2)*v;return [x,y,FZ(x,y)];},false,85,(p,n)=>n[2]>0);
  K.grid(20,12,(u,v)=>{const x=-CW+2*CW*u,y=55+(TOP(x)-55)*v;return [x,y,0];},false,85,(p,n)=>n[2]>0);
  K.grid(92,6,(u,v)=>{const p=RECT(u*92,0,37,CW,18),a=Math.atan2(p[1]-CY,p[0]),q=[7.8*Math.cos(a),CY+7.8*Math.sin(a)];return [q[0]+(p[0]-q[0])*v,q[1]+(p[1]-q[1])*v,0];},true,85,(p,n)=>n[2]>0);
  /* the portal: six orders, each stepping in and back; steps in phi ratio, widest outside */
  const ws=[],ds=[],hw=[],zs=[0];for(let k=0;k<6;k++){ws[k]=.27*PHI**(5-k);ds[k]=.3*PHI**(5-k);}
  hw[6]=4.5;for(let k=5;k>=0;k--)hw[k]=hw[k+1]+ws[k];for(let k=0;k<6;k++)zs[k+1]=zs[k]+ds[k];const ZD=zs[6],HW0=hw[0];
  K.grid(58,6,(u,v)=>{const p=RECT(u*58,0,SP,CW,15),a=Math.atan2(p[1]-SP,p[0]),q=[HW0*Math.cos(a),SP+HW0*Math.sin(a)];return [q[0]+(p[0]-q[0])*v,q[1]+(p[1]-q[1])*v,0];},false,85,(p,n)=>n[2]>0);
  for(const s of [-1,1])Q([s*HW0,2,0],[s*CW,2,0],[s*CW,SP,0],[s*HW0,SP,0],85,[s*13,12,3]);
  for(let k=0;k<6;k++){const a=hw[k],b=hw[k+1],z0=zs[k],z1=zs[k+1];
   for(const s of [-1,1]){Q([s*a,FL,z0],[s*b,FL,z0],[s*b,SP,z0],[s*a,SP,z0],85,[s*(a+b)/2,13,z0+3]);
    Q([s*b,FL,z0],[s*b,FL,z1],[s*b,SP,z1],[s*b,SP,z0],85,[s*(b+3),13,(z0+z1)/2]);}
   K.grid(Math.ceil(PI*a/1.2),Math.max(1,Math.ceil((a-b)/1.4)),(u,v)=>{const t=PI*u,r=a+(b-a)*v;return [r*Math.cos(t),SP+r*Math.sin(t),z0];},false,85,(p,n)=>n[2]>0);
   K.grid(Math.ceil(PI*b/1.2),Math.max(1,Math.ceil((z1-z0)/1.4)),(u,v)=>{const t=PI*u;return [b*Math.cos(t),SP+b*Math.sin(t),z0+(z1-z0)*v];},false,85,(p,n)=>n[0]*p[0]+n[1]*(p[1]-SP)>0);
   const rk=Math.min(.35,.3*ws[k]),pts=[[-b,FL,z0],[-b,SP,z0]];for(let i=1;i<24;i++){const t=PI*(1-i/24);pts.push([b*Math.cos(t),SP+b*Math.sin(t),z0]);}pts.push([b,SP,z0],[b,FL,z0]);
   SW(DEN(pts,.9),()=>rk,8,85);}
  K.grid(24,4,(u,v)=>{const t=PI*u,r=4.5*v;return [r*Math.cos(t),SP+r*Math.sin(t),ZD];},false,85,(p,n)=>n[2]>0);   /* the tympanum */
  /* the bronze doors: two leaves, eight sunk-and-raised panels each, ring knockers, a rolled meeting stile */
  for(const s of [-1,1]){BX(s<0?-4.5:.01,FL,ZD,s<0?-.01:4.5,SP,ZD+.4,88);
   for(let c=0;c<2;c++)for(let r=0;r<4;r++){const l0=.45+c*2.025,l1=l0+1.575,y0=4.45+r*4.3875,y1=y0+3.9375,xa=Math.min(s*l0,s*l1),xb=Math.max(s*l0,s*l1);
    BX(xa,y0,ZD-.18,xb,y1,ZD+.01,88);BX(xa+.28,y0+.28,ZD-.26,xb-.28,y1-.28,ZD-.17,88);}
   const kx=s*.95,rp=[];BX(kx-.2,12.85,ZD-.4,kx+.2,13.25,ZD+.01,88);for(let i=0;i<=24;i++){const t=i/24*TAU;rp.push([kx+.5*Math.cos(t),12.4+.5*Math.sin(t),ZD-.36]);}SW(rp,()=>.08,6,88);}
  SW(DEN([[0,FL,ZD-.05],[0,SP,ZD-.05]],1),()=>.16,8,88);
  /* the vortex roundel: six rings, radii falling by phi, each a sloping spiral tread then a riser, deeper and darker inward */
  const RO=7.8,prof=[];let zz=0;
  for(let j=0;j<6;j++){const r0=RO/PHI**j,r1=RO/PHI**(j+1),tz=.25,rz=.5*PHI**(j*.5);
   for(let i=0;i<6;i++)prof.push([r0+(r1-r0)*i/6,zz+tz*i/6,Math.sin(PI*i/6)]);
   prof.push([r1,zz+tz,0],[r1,zz+tz+rz/2,0]);zz+=tz+rz;}
  const r6=RO/PHI**6;prof.push([r6,zz,0]);
  K.grid(120,prof.length-1,(u,v)=>{const pr=prof[Math.round(v*(prof.length-1))],r=pr[0],th=u*TAU-PI,Y=Math.log(r)/.449+th/TAU*3,fy=Y-Math.floor(Y),rid=Math.abs(2*fy-1)**4;
   return [r*Math.cos(th),CY+r*Math.sin(th),pr[1]-.22*rid*pr[2]];},true,86,(p,n)=>-n[0]*p[0]+n[1]*(CY-p[1])-n[2]<0);
  K.grid(24,2,(u,v)=>{const t=u*TAU,r=r6*(1-v);return [r*Math.cos(t),CY+r*Math.sin(t),zz+.15*v];},true,86,(p,n)=>n[2]>0);
  {const rp=[];for(let i=0;i<=96;i++){const t=i/96*TAU;rp.push([7.6*Math.cos(t),CY+7.6*Math.sin(t),-.25]);}SW(rp,()=>.5,8,86);}

  /* ---- the wings: arm (leading edge), and three ranks of feathers hanging from it to the wing's outline ---- */
  const ARM=[[12.5,46.5],[15,50],[18,52.5],[20.5,54],[22,56.5],[22.6,59.5]],
   ENV=[[14.2,6.5],[18,7],[22.5,8.5],[26.5,11.5],[29.8,17],[31.6,27],[32,38],[31,50],[28.5,59.5],[24,65.5]];
  const tOf=t=>t<.4?t/.4*.62:.62+(t-.4)/.6*.38,RT=t=>CR(ARM,tOf(t)),TT=t=>CR(ENV,t);
  const FEA=(R0,T0,W,D,tf,ord,s,nx)=>{const dx=T0[0]-R0[0],dy=T0[1]-R0[1],L=Math.hypot(dx,dy)||1e-3,d=[dx/L,dy/L];let e=[-d[1],d[0]];if(e[0]*nx[0]+e[1]*nx[1]<0)e=[-e[0],-e[1]];
   const NU=12,nv=Math.max(3,Math.ceil(L/1.4)),dM=[s*d[0],d[1]],eM=[s*e[0],e[1]],sg=(-eM[0]*dM[1]+eM[1]*dM[0])>0?1:-1,a01=Math.min(.999,(Math.atan2(dM[1],dM[0])+PI)/TAU);
   const wid=v=>W*(.5+.5*Math.min(1,v/.22))*(v>.62?Math.sqrt(Math.max(0,1-((v-.62)/.38)**2)):1);
   K.grid(NU,nv,(u,v)=>{const i=Math.round(u*NU),xh=i<2?-1:i>10?1:-1+2*(i-2)/8,f=i<2?i/2:i>10?(NU-i)/2:1,w=wid(v),
     top=D*(1-tf*v)+ord+(w/W)*(.06*W*Math.pow(1-Math.abs(xh),.8)+.35*(1-xh)/2),dep=-.4+(top+.4)*f,o=xh*w-.05*L*v*v;
     return [s*(R0[0]+d[0]*L*v+e[0]*o),R0[1]+d[1]*L*v+e[1]*o,-dep];},false,
    (p,u)=>85.02+.18*a01+((Math.round(u*NU)<=6?-1:1)*sg>0?.2:0),
    (p,n,u)=>{const i=Math.round(u*NU);if(i>=2&&i<=10)return n[2]>0;return (n[0]*eM[0]+n[1]*eM[1])*(i<6?-1:1)<0;});};
  [[44,1,.8,.35],[40,1/PHI,2.1,.2],[34,1/(PHI*PHI),3.4,.15]].forEach(([N,fr,D,tf],rk)=>{const ph=(rk*GA)%1,dt=1/N,
   tau=i=>Math.min(1,Math.max(0,rk?(i+ph)/N:i/(N-1))),TP=t=>{t=Math.min(1,Math.max(0,t));const r=RT(t),q=TT(t);return [r[0]+(q[0]-r[0])*fr,r[1]+(q[1]-r[1])*fr];};
   for(let i=0;i<N;i++){const t=tau(i),R0=RT(t),T0=TP(t),ta=Math.max(0,t-dt),tb=Math.min(1,t+dt),A=TP(ta),B=TP(tb),
     sp=Math.hypot(B[0]-A[0],B[1]-A[1])/Math.max(1e-3,(tb-ta)/dt),Lf=Math.hypot(TT(t)[0]-R0[0],TT(t)[1]-R0[1]),
     W=Math.min(3.4,Math.max(.8,(2.2+.02*Lf)/PHI**rk,1.4*sp));
    for(const s of [-1,1])FEA(R0,T0,W,D,tf,.005*i,s,[B[0]-A[0],B[1]-A[1]]);}});
  for(const s of [-1,1]){const ap=[[s*11.6,45.6,-3.9]];for(let i=0;i<=30;i++){const p=CR(ARM,i/30);ap.push([s*p[0],p[1],-3.9]);}
   SW(ap,v=>1.15*(1-.45*v)*Math.sin(Math.min(1,v*8)*PI/2)*Math.sin(Math.min(1,(1-v)*10)*PI/2),10,85);}
  /* tendrils: sinuous carved forms winding through the free stone, curling at their ends, mirrored */
  const PG=[];for(let i=0;i<=20;i++)PG.push(CR(ARM,i/20));for(let i=20;i>=0;i--)PG.push(CR(ENV,i/20));
  const inP=(x,y)=>{let c=false;for(let i=0,j=PG.length-1;i<PG.length;j=i++){const a=PG[i],b=PG[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
  const free=(x,y)=>{const ax=Math.abs(x);if(ax>31.5||y<5.5||y>TOP(x)-1.8)return false;if(Math.hypot(x,y-CY)<9.2)return false;if(ax<14.5&&y<36)return false;
   for(const o of [[0,0],[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]])if(inP(ax+o[0],y+o[1]))return false;return true;};
  for(let n=0,tr=0;n<16&&tr<800;tr++){let x=R()*31,y=5.5+R()*66;if(!free(x,y))continue;let h=R()*TAU;const cv=(R()-.5)*.3,ph=R()*TAU,r0=.35+R()*.3,pts=[];
   for(let i=0;i<55;i++){if(!free(x,y))break;pts.push([x,y]);const k=i/55;h+=cv+.3*Math.sin(i*.4+ph)+k*k*.6*(cv>0?1:-1);x+=Math.cos(h)*.9;y+=Math.sin(h)*.9;}
   if(pts.length<10)continue;n++;
   for(const s of [-1,1])SW(pts.map(p=>[s*p[0],p[1],-r0*.5+FZ(s*p[0],p[1])]),v=>r0*Math.min(1,v*6)*Math.sqrt(Math.max(0,1-v)),6,85);}
  /* top, back and sides of the outcrop */
  K.grid(45,10,(u,v)=>{const x=-XR+2*XR*u,z=ZB*v;return [x,TOP(x)+2.5*Math.sin(PI*v)*(fb(x*.1,z*.1+5)-.25),z];},false,89,(p,n)=>n[1]<0);
  K.grid(34,24,(u,v)=>{const x=-XR+2*XR*u;return [x,TOP(x)*v,ZB];},false,89,(p,n)=>n[2]<0);
  for(const s of [-1,1])K.grid(10,24,(u,v)=>{const x=s*XR;return [x,TOP(x)*v,ZB*u];},false,89,(p,n)=>n[0]*s<0);

  /* ---- the columns: forged steel, octagonal core under offset plates, gold labyrinth panels in riveted frames ---- */
  for(const s of [-1,1]){const cx=s*37.5,cz=-2,AP=2,fw=2*AP*Math.tan(PI/8);
   OCT(cx,cz,3.3,3,5,87,1,0);OCT(cx,cz,2.7,5,6.2,87,1,0);OCT(cx,cz,AP,6,42,87,0,0);
   for(let r=0;r<12;r++){const yb=6.3+r*2.95;
    for(let k=0;k<8;k++){const an=k*PI/4,N3=[Math.cos(an),0,Math.sin(an)],T3=[-Math.sin(an),0,Math.cos(an)],A=[T3,[0,1,0],N3],
      at=(dp,lt,y)=>[cx+N3[0]*dp+T3[0]*lt,y,cz+N3[2]*dp+T3[2]*lt];
     if(r%3===1){OB(at(AP+.05,0,yb+1.475),A,fw*.4,1.3,.07,88);
      OB(at(AP+.15,0,yb+.08),A,fw*.48,.11,.16,87);OB(at(AP+.15,0,yb+2.87),A,fw*.48,.11,.16,87);
      for(const sd of [-1,1]){OB(at(AP+.15,sd*fw*.44,yb+1.475),A,.08,1.3,.16,87);for(const yy of [yb+.08,yb+2.87])RIV(at(AP+.31,sd*fw*.44,yy),N3,T3,.09);}}
     else{const t=.22+.25*R(),hh=2.3+.5*R(),ww=fw*(.72+.2*R()),dy=(R()-.5)*.4,dl=(R()-.5)*.25;
      OB(at(AP+t/2-.02,dl,yb+1.475+dy),A,ww/2,hh/2,t/2,87);
      if(R()<.5)OB(at(AP+t+.04,dl+(R()-.5)*.5,yb+1.475+dy+(R()-.5)*.6),A,ww*.28,hh*.3,.08,87);}
     const ac=an+PI/8,N4=[Math.cos(ac),0,Math.sin(ac)],T4=[-Math.sin(ac),0,Math.cos(ac)],rc=AP/Math.cos(PI/8);
     OB([cx+N4[0]*(rc+.05),yb+1.475,cz+N4[2]*(rc+.05)],[T4,[0,1,0],N4],.32,1.25,.3,87);}}
   OCT(cx,cz,2.5,42,43,87,0,0);OCT(cx,cz,3,43,44.2,87,1,1);
   for(let k=0;k<8;k++){const an=k*PI/4+PI/8,N3=[Math.cos(an),0,Math.sin(an)],T3=[-Math.sin(an),0,Math.cos(an)];OB([cx+N3[0]*2.4,45.6,cz+N3[2]*2.4],[T3,[0,1,0],N3],.14,1.4,.7,87);}
   OCT(cx,cz,1.1,44.2,46.2,88,1,0);K.lathe(cx,cz,[[1.25,46.2],[.9,46.6],[.5,48],[.02,50]],16,88);
   for(let i=0;i<5;i++){const a=i*TAU/5+R();K.rock(cx+Math.cos(a)*3.8,3.4,cz+Math.sin(a)*3.8,1.3+R(),89,i+s*7);}}

  /* ---- the terrace of broken black rock, the stair of 25 risers (0.16 / 0.32), its cheeks, fallen blocks ---- */
  const PH=(x,z)=>{const ax=Math.abs(x);let y;if(ax<6.2&&z<-4)y=0;else if(ax<12.5&&z>-4)y=4;
   else{const eZ=-11.6-8*SS(9,18,ax)+3*(vn(x*.09+2,.7)-.5)*SS(8,14,ax);y=4*SS(eZ-5,eZ,z)+.5*(fb(x*.22+7,z*.22)-.5);}
   return y*SS(48,44,ax)*SS(20,16,z);};
  K.grid(64,30,(u,v)=>{const x=-48+96*u,z=-25+45*v;return [x,PH(x,z),z];},false,89,(p,n)=>n[1]<0);
  for(let k=0;k<25;k++)BX(-6,0,-12+.32*k,6,.16*(k+1),-12+.32*(k+1)+.02,89);
  for(const s of [-1,1])BX(s*6,0,-12.3,s*7.8,4.5,-4,89);
  for(let i=0;i<14;i++){const s=i%2?1:-1,ax=10+R()*34,z=(ax<18?-13:-20)-R()*2.5;K.rock(s*ax,.8+R()*.8,z,1.4+R()*2,89,i);}
  for(const s of [-1,1])for(const p of [[34.5,3],[34,11],[34.8,16]])K.rock(s*p[0],2.5,p[1],2.2+R(),89,p[0]+p[1]);
  /* NOTHING MIRRORS: the left wing rises 1/phi^5 (9%) higher than the right and leans back, the whole outcrop settles a little
     towards its front-left; growth continuous in x, so no seam. Then the whole of it at 48 times its measure: 3.2 km wide, 3.5 km high. */
  const V=K.V,GS=48;for(let i=0;i<V.length;i+=3){const x=V[i],y=V[i+1],z=V[i+2],l=SS(-34,34,-x),up=Math.max(0,y)/72;
   let Y=GS*(y*(1+.0902*l)+1.3*up*Math.sin(x*.11+2.1));if(Y>-1.6&&Y<1)Y=-1.6;   /* where the terrace runs out flat, it runs under the sea, never along it */
   V[i]=GS*(x+.9*up*up*(1-.6*l));V[i+1]=Y;V[i+2]=GS*(z+2.4*l*up*up);}
  return K;},
 mats:`else if(mt(85.)){float f=vM-85.,px=length(vP-uEyeF)*.0015;vec3 nl=abs(normalize(cross(dFdx(w),dFdy(w))+vec3(0.,0.,1e-9)));
  vec2 q=nl.x>.7?w.zy:(nl.y>.7?w.xz:w.xy);float n=fbm3(w*.35),g=noise(q*7.),fg=1.-smoothstep(.0008,.003,px),
  gr=(noise(q*530.)*.6+noise(q*1270.)*.4)*fg,sk=step(.985,hash(floor(q*700.)))*fg,
  v1=1.-smoothstep(0.,.02,abs(fbm3(w*.6+4.)-.5)),v2=(1.-smoothstep(0.,.01,abs(noise(q*2.3+9.)-.5)))*(1.-smoothstep(.01,.04,px)),
  ch=sin(dot(q,vec2(.8,.6))*260.+noise(q*3.)*6.)*(1.-smoothstep(.002,.008,px));
  c=mix(vec3(26,26,29),vec3(84,82,80),n)/255.*(.85+.3*noise(floor(q*.4)+.5))*(.9+.2*gr);c=mix(c,vec3(125,122,118)/255.,v1*.4+v2*.25);c+=sk*.25;
  spec=.25+.4*sk;gloss=18.+40.*sk;bk=.7;
  if(f>.01){float sP=f>.21?1.:-1.,a=(f-.02-(sP>0.?.2:0.))/.18*6.2831853-3.1415927;vec2 d=vec2(cos(a),sin(a));
   float al=dot(w.xy,d),ac=dot(w.xy,vec2(-d.y,d.x)),bb=abs(fract((al-sP*ac*.75)*5.+noise(vec2(al*.6,ac*2.))*2.)-.5),fd=1.-smoothstep(.02,.06,px),
   sp=smoothstep(.72,.8,noise(vec2(al*.5,ac*3.)));
   h=.035*(1.-smoothstep(.1,.35,bb))*fd-.06*sp+.02*g+.004*ch+.003*gr;c*=(1.2+.2*fd*(1.-smoothstep(0.,.3,bb)))*(1.-.5*sp);}
  else{vec2 p=q*.28;p+=vec2(noise(p*.5),noise(p*.5+5.3))*2.4;
   float t1=1.-smoothstep(.25,.5,abs(sin(p.x*2.1+sin(p.y*1.6)*1.8))),t2=1.-smoothstep(.25,.5,abs(sin(p.y*1.9+sin(p.x*1.4+1.)*1.7)));
   vec2 cc=fract(p*.5)-.5+vec2(1e-4,0.);float rr=length(cc),cu=(1.-smoothstep(.06,.16,abs(fract(rr*7.-atan(cc.y,cc.x)/6.2831853)-.5)))*(1.-smoothstep(.3,.45,rr)),
   tg=max(max(t1,t2*.85),cu*.9);h=.15*tg+.02*g+.004*ch*tg+.003*gr;c*=mix(.4,1.2,tg);}
  c*=mix(.3,1.,exp(-max(w.z,0.)*.14));}
 else if(mt(86.)){vec2 pc=w.xy-vec2(0.,46.);float r=length(pc)+1e-4,th=atan(pc.y,pc.x+1e-5),lr=log(r),px=length(vP-uEyeF)*.0015,fg=1.-smoothstep(.0008,.003,px),
  gr=(noise(pc*530.)*.6+noise(pc*1270.)*.4)*fg;
  c=vec3(60,57,54)/255.*(.8+.4*noise(w.xy*3.))*(.9+.2*gr)+step(.985,hash(floor(pc*700.)))*fg*.2;spec=.3;gloss=20.;bk=.8;
  if(r>7.){float tw=fract(th*30./6.2831853+r*2.);h=.08*smoothstep(0.,.5,tw)*smoothstep(1.,.5,tw)+.003*gr;}
  else{vec2 X=vec2(th*14./6.2831853,lr/.449+th*3./6.2831853),id=floor(X),f=fract(X)-.5;id-=floor(id.x/14.)*vec2(14.,3.);
   float an=hash(id)*6.2831853+X.y*.8,b=hash(id+7.)-.5,e=hash(id+9.)-.5;f=mat2(cos(an),-sin(an),sin(an),cos(an))*f*(1.15+.3*hash(id+3.));
   float dd=min(sdS(f,vec2(0.,-.1),vec2(0.,.08))-.07,length(f-vec2(0.,.2))-.065);
   dd=min(dd,min(sdS(f,vec2(0.,.06),vec2(.2,.06+.3*b)),sdS(f,vec2(0.,.06),vec2(-.2,.12-.3*e)))-.03);
   dd=min(dd,min(sdS(f,vec2(0.,-.1),vec2(.13+.1*e,-.34)),sdS(f,vec2(0.,-.1),vec2(-.12,-.33+.1*b)))-.035);
   float fz=1.-smoothstep(0.,.04,dd);h=min(.15,r*.05)*fz+.03*smoothstep(.42,.5,abs(fract(X.y)-.5))+.003*gr;c*=.55+.75*fz;}
  c*=mix(.03,1.,smoothstep(.5,4.5,r)*exp(-max(w.z,0.)*.35));h*=smoothstep(.4,1.5,r);}
 else if(mt(87.)){vec2 pc=w.xz-vec2(sign(w.x)*37.5,-2.);float a=atan(pc.y,pc.x+1e-5),k=floor(a/.7853982+.5)*.7853982,s=dot(pc,vec2(-sin(k),cos(k))),px=length(vP-uEyeF)*.0015;
  vec2 q=vec2(s,w.y),hf=fract(q*7.)-.5;float hm=noise(q*9.)*.6+noise(q*23.)*.4,br=noise(vec2(s*4.,w.y*260.))*(1.-smoothstep(.001,.004,px)),ry=fract((w.y-6.3)/2.95),
  rd=length(vec2((fract(s/.4+.5)-.5)*.4,min(abs(ry-.12),abs(ry-.88))*2.95)),riv=1.-smoothstep(.04,.055,rd),fs=smoothstep(.55,.75,noise(q*1.7+3.)),
  ru=(1.-smoothstep(.05,.12,rd))*(1.-riv)*smoothstep(.4,.7,noise(q*30.));
  c=vec3(44,47,52)/255.*(.75+.4*hm)*(.85+.3*br);c=mix(c,vec3(22,20,20)/255.,fs*.7);c=mix(c,vec3(110,52,24)/255.,ru);
  gm=1.-.8*max(ru,fs*.6);stl=1.;h=.006*hm-.004*dot(hf,hf)*(1.-smoothstep(.003,.01,px))+.03*riv*sqrt(max(0.,1.-rd/.055))+.002*br;bk=1.2;spec=1.;
  gloss=mix(mix(30.,75.,br),10.,max(fs,ru))+40.*riv;}
 else if(mt(88.)){float px=length(vP-uEyeF)*.0015,ed=clamp(length(fwidth(Ng))*2.5,0.,1.),hm=noise(w.xy*40.+w.z*17.)*(1.-smoothstep(.002,.008,px));
  if(abs(w.x)<4.7&&w.z>7.7&&w.y<22.3){vec2 q=w.xy;float n=noise(q*4.)*.5+noise(q*11.)*.5,pan=step(w.z,8.15);
   vec2 g=vec2(q.x*2.2,q.y*1.6);g.x+=.5*floor(g.y);vec2 fs=fract(g)-vec2(.5,0.);float sl=length(fs*vec2(1.,1.3)),fc=smoothstep(.42,.5,sl)*(1.-smoothstep(.5,.6,sl)),
   st=1.-smoothstep(.1,.16,length(fract(q/.45)-.5)),rc=pan*(1.-fc)*smoothstep(.2,.5,sl)+(1.-pan)*(1.-st);
   c=mix(vec3(70,45,26),vec3(125,88,50),n)/255.;c=mix(c,vec3(38,72,60)/255.,rc*smoothstep(.35,.7,noise(q*1.3)+.2*n)*.8);c=mix(c,vec3(190,150,95)/255.,max(ed*.6,.35*fc*pan));
   gm=.85-.3*rc;stl=0.;h=pan*(.05*fc+.02*n)+(1.-pan)*.04*st+.002*hm;spec=.9;gloss=28.+30.*ed;}
  else{vec2 pc=w.xz-vec2(sign(w.x)*37.5,-2.);float a=atan(pc.y,pc.x+1e-5),k=floor(a/.7853982+.5)*.7853982;
   vec2 q=vec2(dot(pc,vec2(-sin(k),cos(k))),w.y)/.16,id=floor(q),f=fract(q);float lw=.2,fd=1.-smoothstep(.006,.02,px),
   e=max(max(step(f.y,lw)*step(.5,hash(id)),step(1.-lw,f.y)*step(.5,hash(id+vec2(0.,1.)))),max(step(f.x,lw)*step(.5,hash(id+17.3)),step(1.-lw,f.x)*step(.5,hash(id+vec2(18.3,17.3)))))*fd;
   c=GOLDC*(1.-.55*e)*(.9+.2*hm);c=mix(c,GOLDC*1.4,ed*.7);gm=1.;stl=0.;h=-.02*e+.003*hm;bk=1.5;spec=1.;gloss=55.+30.*ed;}}
 else if(mt(89.)){float px=length(vP-uEyeF)*.0015,fg=1.-smoothstep(.0008,.003,px),n=fbm3(w*.45),c1=abs(fbm3(w*.8+3.)-.5),cr=1.-smoothstep(0.,.02+fwidth(c1),c1),
  c2=abs(noise(w.xz*3.1+w.y*1.7)-.5),cr2=(1.-smoothstep(0.,.01+fwidth(c2),c2))*(1.-smoothstep(.005,.02,px)),gr=(noise(w.xy*530.+w.z*300.)*.6+noise(w.zy*1270.)*.4)*fg;
  c=mix(vec3(14,14,16),vec3(58,56,56),n)/255.*(.8+.4*noise(floor(w.xz*.5)+.5))*(.9+.2*gr)*(1.-.6*max(cr,cr2*.6));c+=step(.985,hash(floor(w.xy*700.+w.z*411.)))*fg*.2;
  h=n*.25+.08*noise(w.xy*6.+w.z*4.)-.1*cr-.03*cr2+.003*gr;bk=.8;spec=.35;gloss=24.;}`,
 light:``
};
/* At 48 times: every carving is read in the gate's own measure (w / 48) and cut 48 times deeper, so each relief keeps its exact
   proportion; the screen-size fades go with it. The world's woven lattice then runs over it at true metres, so a 100 m feather carries
   the strings and clumps of a 1 m one: two scales, nested, 48 apart. */
MOD_GATE.mats="else if(vM>84.5&&vM<89.5){vec3 w=vW/48.;if(false){}"+MOD_GATE.mats.replace(/length\(vP-uEyeF\)\*\.0015/g,"length(vP-uEyeF)*.0015/48.")+"\n h*=48.;}";
/* out on the sea's own bearing (0.95), 48 x 100 x phi m away (7.77 km), where the horizon is open water: 24 degrees high, turned
   1/phi^4 rad off square so the portal shows its depth */
MOD_GATE.place={rot:0.95-0.1459,off:[-6317.5,0,4455.7]};
HZ_ADD(MOD_GATE);
