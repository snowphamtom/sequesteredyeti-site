/* COAL, short for Charcoal: the hatchling, on its own pier outside your balcony.
   It is Chioni's own size. Her egg is 9.449 m across and you meet her from 20.16 m; so is Coal's, and so do you: the egg fills 26 deg of your sight.
   Nothing that size sits on a rail. The mason who cuts this balcony's stone built it a pier of the same pale limestone, up out of the lake to
   3.56 m under your eye, and laid one slab across the top, hollowed so that nothing round can roll off it. It hatched this morning.
   It stands 53.13 / phi = 32.84 deg to the right of straight ahead, in the gap between the castle and the fallen starship, looking along the shore
   to where the sun goes down.
   Your eye never leaves the middle of the balcony, only turns; so a picture that faces your eye is seen exactly as the thing itself would be.
   Files: hatchling_skin.webp (its colour with all light taken out, and its outline), hatchling_form.webp (which way each part faces: x, y;
   how much light comes through it: blue). Every light on it here is Horizon's: the sun, its shadow, the sky.
   Inside the picture stands a plain body of the same size: it throws Coal's shadow on the world and gives the lake something to mirror.
   You arrive looking at it; then your head turns back and the whole world is there.
   It sleeps from nightfall to first light. Its pupil opens as the light goes. Touch it, and you lean in; touch it again, and you sit back. */
window.HZ_ADD&&HZ_ADD({name:"Coal's pier",cast:true,place:{rot:0,off:[0,0,0]},
 grow(){const K=Kit(),PH=(1+Math.sqrt(5))/2,B=53.130102/PH*Math.PI/180,Y=119.6-3.565,R=19.842,x=-Math.sin(B)*R,z=-62+Math.cos(B)*R,
   f=[-Math.sin(B),Math.cos(B)],r=[-f[1],f[0]],at=(a,b,y)=>[x+r[0]*a+f[0]*b,y,z+r[1]*a+f[1]*b],C=[x,Y-1,z];
  /* the slab, a little inside the picture of it: 11.2 m wide, 8.6 m deep, 1.9 m thick */
  const q=(a,b,c,d)=>K.quad(at(...a),at(...b),at(...c),at(...d),26,C),X=5.6,F=-3.6,G=5,T=Y-.1,U=Y-1.9;
  q([-X,F,T],[X,F,T],[X,G,T],[-X,G,T]);q([-X,F,U],[X,F,U],[X,G,U],[-X,G,U]);q([-X,F,U],[X,F,U],[X,F,T],[-X,F,T]);q([-X,G,U],[X,G,U],[X,G,T],[-X,G,T]);q([-X,F,U],[-X,G,U],[-X,G,T],[-X,F,T]);q([X,F,U],[X,G,U],[X,G,T],[X,F,T]);
  /* the shaft: 4.236 m through at the neck, swelling as a column does, two steps at the water */
  const P=[[6.1,-3],[6.1,1.2],[5.7,1.6],[5.2,1.9],[5.2,4.4],[4.7,5]],n=26;for(let i=0;i<=n;i++){const v=i/n;P.push([4.3-1.25*Math.pow(v,1.6),5.6+(Y-1.9-4.6-5.6)*v]);}
  P.push([3.35,U-4.3],[3.35,U-3.9],[3.1,U-3.7],[3.3,U-2.6],[3.8,U-1.5],[4.5,U-.7],[4.9,U-.45],[4.9,U]);K.lathe(x,z+.0,P,72,26);
  /* the plain body: egg, neck, head */
  const ball=(a,u,rx,ry)=>{const c=at(a,0,Y+u);K.grid(40,24,(i,j)=>{const t=i*Math.PI*2,p=j*Math.PI;return [c[0]+rx*Math.sin(p)*Math.cos(t),c[1]+ry*Math.cos(p),c[2]+rx*Math.sin(p)*Math.sin(t)];},true,3,(p,m)=>m[0]*(p[0]-c[0])+m[1]*(p[1]-c[1])+m[2]*(p[2]-c[2])<0);};
  ball(0,3.7,4.1,3.6);ball(2.75,8.45,1.2,.8);ball(1.2,7,1,1.5);
  return K;}});
window.HZ_ADD_LIVE&&HZ_ADD_LIVE("Coal",kit=>{
 const {gl,prog,mesh,UN,PROJ,MLIGHT,EYEW,setU}=kit,PH=(1+Math.sqrt(5))/2,B=53.130102/PH*Math.PI/180,D=20.16,K=9.449/592,TOPY=-3.565,RR=Math.sqrt(D*D-TOPY*TOPY),G=K/(.245/592);   /* G: how many times the largest real egg */
 const P0=[-Math.sin(B)*RR,TOPY,Math.cos(B)*RR],D0=Math.hypot(...P0),F=P0.map(x=>x/D0),R=[-Math.cos(B),0,-Math.sin(B)],U=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]];
 const X0=236,Y0=52,WU=992,HU=920,CX=731,CY=731,Q=.7;   /* the picture's own units; it is held just before the egg's near side, and as much smaller */
 const at=(x,y,q)=>[0,1,2].map(i=>EYEW[i]+q*(P0[i]+R[i]*(x-CX)*K-U[i]*(y-CY)*K));
 const V=[],T=[],I=[],n=10;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=X0+WU*i/n,y=Y0+HU*j/n;V.push(...at(x,y,Q));T.push(x,y);if(i<n&&j<n){const a=j*(n+1)+i;I.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1);}}
 const [vao,nI]=mesh([V,T],[3,2],I);
 const v3=a=>"vec3("+a.map(x=>x.toFixed(6)).join(",")+")";
 const COM=`uniform float uMirror;
const vec3 HR=${v3(R)},HU_=${v3(U)},HF=${v3(F)},H0=${v3(P0.map((x,i)=>x+EYEW[i]))};
/* the sun's disc behind a round body: how much of it is hidden, its half-shadow as wide as the sun */
float hid(vec3 p,vec3 c,float r){vec3 d=c-p;float l=length(d),s=asin(clamp(r/max(l,r*1.001),0.,1.)),g=acos(clamp(dot(d/l,uS),-1.,1.));return smoothstep(s+.03,s-.09,g);}
float hidden(vec3 p){vec3 up=vec3(0.,1.,0.);return 1.-(1.-hid(p,H0+up*${(0.112*G).toFixed(3)},${(0.116*G).toFixed(3)}))*(1.-hid(p,H0+HR*${(0.062*G).toFixed(3)}+up*${(0.222*G).toFixed(3)},${(0.058*G).toFixed(3)}))*(1.-hid(p,H0+HR*${(0.03*G).toFixed(3)}+up*${(0.17*G).toFixed(3)},${(0.05*G).toFixed(3)}));}
float sunAt(){vec3 p=H0+vec3(0.,6.,0.)+uS*8.;return shadowAt(p,vec3(0.,1.,0.));}
`;
 const VS=`#version 300 es
precision highp float;in vec3 aP;in vec2 aU;out vec2 vU;out vec3 vP;
${PROJ}
void main(){vU=aU;vP=aP;float q;gl_Position=proj(aP,q);}`;
 const FS=`#version 300 es
precision highp float;in vec2 vU;in vec3 vP;out vec4 o;
${MLIGHT}
${COM}
uniform sampler2D uSkin,uForm;uniform float uBlink,uPupil,uBreath,uThroat;uniform vec2 uGaze,uTurn;
const vec2 ORG=vec2(${X0}.,${Y0}.),SZ=vec2(${WU}.,${HU}.);
vec2 swell(vec2 q,vec2 c,vec2 r,float k){vec2 e=(q-c)/r;return q-(q-c)*k*exp(-dot(e,e)*1.6);}
void main(){
 vec2 p=vU,q=p,gx=dFdx(p)/SZ,gy=dFdy(p)/SZ;
 vec2 h=(q-vec2(890.,190.))/vec2(195.,145.);float m=max(0.,1.-dot(h,h));q-=uTurn*m*m*(3.-2.*m);
 q=swell(q,vec2(790.,365.),vec2(105.,62.),.016*uBreath);q=swell(q,vec2(862.,292.),vec2(58.,40.),.035*uThroat);
 /* the eye: the rim of each lid travels whole, the folds behind it stretch; the iris turns under them */
 vec2 e=(q-vec2(820.,110.))*4.,en=vec2(0.);float x=(e.x-268.)/148.,shade=1.,wet=0.;
 if(abs(x)<1.&&e.y>-20.&&e.y<430.){
  float arc=pow(1.-x*x,.7),mid=230.+22.*x,up=mid-103.*arc,lo=mid+101.*arc,meet=mid+30.*arc,b=uBlink,u1=mix(up,meet,b),l1=mix(lo,meet,b),D=128.,B=78.;
  if(e.y<u1){float t=up-D,y=e.y,go=u1-up;if(y>t)e.y=y>u1-34.?y-go:t+(y-t)*(up-34.-t)/(u1-34.-t);shade=1.-.4*b*smoothstep(u1-70.,u1,y);}
  else if(e.y>l1){float t=lo+B,y=e.y,go=lo-l1;if(y<t)e.y=y<l1+18.?y+go:t-(t-y)*(t-lo-18.)/(t-l1-18.);shade=1.-.3*b*smoothstep(l1+12.,l1,y);}
  else{shade=smoothstep(-10.,40.,e.y-u1)*.35+.65;wet=smoothstep(0.,8.,e.y-u1)*smoothstep(0.,8.,l1-e.y);en=(e-vec2(268.,mid))/185.;
   vec2 n=(e-vec2(268.,mid))/vec2(141.,103.);e-=uGaze*smoothstep(1.,.3,length(n));
   float w0=29.*pow(max(0.,1.-pow((e.y-224.)/72.,2.)),.8),w1=w0*uPupil,d=e.x-275.,a=abs(d),R=104.;
   if(a<R&&w0>.3)e.x=275.+sign(d)*(a<w1?a*w0/w1:w0+(a-w1)*(R-w0)/(R-w1));}
  q=vec2(820.,110.)+e*.25;}
 vec4 s=textureGrad(uSkin,(q-ORG)/SZ,gx,gy);if(s.a<.02)discard;
 vec4 f=textureGrad(uForm,(q-ORG)/SZ,gx,gy);vec3 c=pow(s.rgb,vec3(2.2))*shade;
 vec3 n=vec3(f.xy*2.-1.,0.);n.xy*=min(1.,.995/max(length(n.xy),1e-4));n.z=sqrt(max(1.-dot(n.xy,n.xy),.004));
 if(wet>0.){vec3 k=vec3(en.x,-en.y,0.);k.z=sqrt(max(1.-dot(k,k),.1));n=normalize(mix(n,k,wet));}
 vec3 N=normalize(HR*n.x+HU_*n.y-HF*n.z),V=normalize(uEyeF-vP),Rr=reflect(-V,N),up=vec3(0.,1.,0.);
 vec2 g=(p-vec2(731.,478.))/vec2(294.,269.);float stone=1.-step(.5,f.a);
 float sun=sunAt(),sh=sun,ao=1.;
 float under=smoothstep(.93,1.,length((p-vec2(731.,478.))/vec2(293.,268.)))*smoothstep(690.,735.,p.y);
 if(stone>.5){vec3 w=uEyeF+normalize(vP-uEyeF)*${D0.toFixed(5)};   /* where this bit of the stone's top really is: down your line of sight to its level */
  if(N.y>.55){vec3 d=normalize(vP-uEyeF);w=uEyeF+d*((H0.y-uEyeF.y)/d.y);}sh*=1.-hidden(w+up*.002);}
 else ao=mix(1.,.45,smoothstep(560.,748.,p.y)*under+.5*smoothstep(600.,750.,p.y)*(1.-under));   /* the egg's underside sees only the stone */
 vec3 E=uSunT;float nl=max(dot(N,uS),0.),nv=max(dot(N,V),.001);
 vec3 A=mix(uAmb*1.8*(.55+.45*N.y),envAt(normalize(vec3(N.x,max(N.y,0.)+.4,N.z)))*(.62+.3*N.y),.5)*ao+(uSunT*max(uS.y,0.)*.6+uAmb*1.5)*.20*(.6-.4*N.y)*ao;   /* the last term: daylight thrown back up by the balcony's pale floor and the steel */
 float th=f.b*(1.-stone),bk=clamp(dot(HF,uS)*1.2,0.,1.);
 vec3 L=c*(A+E*nl*sh);
 L+=pow(c,vec3(.7))*vec3(1.,.66,.38)*th*(E*bk*sun*.42+envAt(HF+up*.1)*.16);            /* the sun through the shell and the horns */
 L+=c*E*sun*bk*pow(1.-nv,3.)*(1.-stone)*.9;                                                   /* and along its edges */
 float gs=wet>.5?420.:stone>.5?14.:54.,ks=wet>.5?1.:stone>.5?.10:.24,Fr=.03+.97*pow(1.-nv,5.);
 L+=ks*Fr*(envAt(wet>.5?Rr:normalize(vec3(Rr.x,max(Rr.y,.03),Rr.z)))*(wet>.5?1.5:.75*smoothstep(-.5,.35,Rr.y))+E*sun*pow(max(dot(Rr,uS),0.),gs)*(gs+2.)*.125);
 L+=wet*envAt(normalize(V+up*.55))*.055*smoothstep(.12,.0,length(en-vec2(-.24,-.27)));       /* the bright sky over you, small in its eye */
 o=vec4(tonef(air(L,vP)),s.a);}`;
 const P=prog(VS,FS,["aP","aU"]);
 /* its pictures */
 const tex=(url,unit)=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const t=gl.createTexture(),was=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
   gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
   for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
   gl.activeTexture(was);ok(t);};im.onerror=()=>no(new Error(url));im.src=url;});
 const aim=(x,y)=>{const a=at(x,y,1).map((v,i)=>v-EYEW[i]),l=Math.hypot(...a);return [Math.atan2(-a[0],a[2]),Math.asin(a[1]/l)];};
 const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
 let ready=false;Promise.all([tex("hz/hatchling_skin.webp",8),tex("hz/hatchling_form.webp",9)]).then(()=>{ready=true;window.__hatch=S;if(!calm)kit.arrive({to:aim(745,480),zoom:1.272},4200);}).catch(e=>console.error("hatchling: "+e.message));
 /* its life: springs, blinks, small darts of the eye, a throat that flutters between breaths */
 const spring=(n,k,d)=>({x:Array(n).fill(0),v:Array(n).fill(0),to:Array(n).fill(0),k,d}),
  S={gaze:spring(2,420,38),turn:spring(2,30,8.5),pupil:spring(1,16,7),sleep:0,now:0,last:0,blinkAt:-9,len:.24,next:2.6,dart:[0,0],dartAt:1.4,fl:0};S.pupil.x[0]=S.pupil.to[0]=1;
 const step=(s,dt)=>{for(let i=0;i<s.x.length;i++){s.v[i]+=((s.to[i]-s.x[i])*s.k-s.v[i]*s.d)*dt;s.x[i]+=s.v[i]*dt;}};
 const live=(pn,el,near)=>{const dt=Math.min(.05,Math.max(0,(pn-S.last)/1000));S.last=pn;S.now+=dt;const t=S.now,dark=el<-.10;
  S.sleep+=((dark?1:0)-S.sleep)*(S.sleep===0&&t<.2?1:1-Math.exp(-dt*1.1));
  if(!calm&&!dark){if(t>S.next){S.blinkAt=t;S.len=.22+Math.random()*.1;S.next=t+(Math.random()<.18?.45:3.5+Math.random()*6);}
   if(t>S.dartAt){S.dart=[(Math.random()-.5)*9,(Math.random()-.5)*4];S.dartAt=t+.7+Math.random()*2.8;}if(t>S.fl+4.2)S.fl=t+1+Math.random()*3;}
  S.gaze.to=[(near?-20:-4)+S.dart[0],2+S.dart[1]];S.turn.to=near?[-5,2]:[0,0];   /* come close and it looks at you */
  S.pupil.to[0]=el>.25?.62:el>0?.62+(.25-el)*2.2:1.17+Math.min(.6,-el*4);
  const n=Math.max(1,Math.ceil(dt/.008));for(let i=0;i<n;i++){step(S.gaze,dt/n);step(S.turn,dt/n);step(S.pupil,dt/n);}
  const b=(t-S.blinkAt)/S.len,c=b<0||b>1?0:b<.34?b/.34:b<.46?1:1-(b-.46)/.54;return Math.max(c*c*(3-2*c),S.sleep*S.sleep*(3-2*S.sleep));};
 /* touch: it blinks, and you lean in to it; touch it again and you sit back */
 kit.touch((d,zoom)=>{const k=D0/(d[0]*F[0]+d[1]*F[1]+d[2]*F[2]);if(!(k>0))return null;const v=d.map((c,i)=>c*k-P0[i]),x=CX+(v[0]*R[0]+v[1]*R[1]+v[2]*R[2])/K,y=CY-(v[0]*U[0]+v[1]*U[1]+v[2]*U[2])/K;
  const pad=0;if(!ready||x<430-pad||x>1070+pad||y<60-pad||y>800+pad)return null;S.blinkAt=S.now;S.len=.3;S.pupil.v[0]-=3;return zoom<1.9?{to:aim(800,230),zoom:2.618}:{to:aim(745,480),zoom:1};});
 return (m,q)=>{if(m!==0||!ready)return;const blink=live(q.pn,q.el,q.zoom>1.9),t=S.now,f=t-S.fl,rate=2*Math.PI/(.42*Math.pow(PH,4))/(S.sleep>.5?PH:1);   /* it breathes as Chioni does: 2.88 s, and phi times slower asleep */
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  setU(P,0);gl.uniform1i(UN(P,"uSkin"),8);gl.uniform1i(UN(P,"uForm"),9);gl.uniform1f(UN(P,"uBlink"),blink);gl.uniform1f(UN(P,"uPupil"),Math.max(.35,Math.min(1.9,S.pupil.x[0])));gl.uniform2fv(UN(P,"uGaze"),S.gaze.x);gl.uniform2fv(UN(P,"uTurn"),S.turn.x);
  S.ph=(S.ph||0)+rate*Math.min(.05,Math.max(0,(q.pn-(S.pl||q.pn))/1000));S.pl=q.pn;gl.uniform1f(UN(P,"uBreath"),calm?0:Math.sin(S.ph));gl.uniform1f(UN(P,"uThroat"),calm||S.sleep>.5||f<0||f>2.4?0:Math.sin(f*17)*Math.sin(f/2.4*Math.PI));
  gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,nI,gl.UNSIGNED_INT,0);gl.disable(gl.BLEND);};
});
