/* The land inside the glass: 48 x 48 x 48 cubes, worked out in order: rock, rain, rivers, sea, warmth, wetness, then what can live there. */
"use strict";
const WORLD=(()=>{
const S=48, SEA=13, at=(x,y,z)=>(z*S+y)*S+x;
const make=seed=>{
  let a=seed*7919+13|0; const rnd=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const g=Array.from({length:4096},rnd), sm=t=>t*t*(3-2*t), n2=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=sm(x-i),h=sm(y-j),G=(p,q)=>g[((q&63)<<6)+(p&63)];return (G(i,j)*(1-f)+G(i+1,j)*f)*(1-h)+(G(i,j+1)*(1-f)+G(i+1,j+1)*f)*h;}, fb=(x,y)=>n2(x,y)*.56+n2(x*2.1+9,y*2.1)*.29+n2(x*4.3,y*4.3+5)*.15;
  const vx=15+rnd()*7, vz=15+rnd()*6, H=new Float32Array(S*S), I=(x,z)=>z*S+x, ang=rnd()*6.28;
  // rock: folded ridges, one volcano, land that falls away to the sea on one side
  for(let z=0;z<S;z++)for(let x=0;x<S;x++){ const u=x/S*4+seed,v=z/S*4, w=fb(u*.7+3,v*.7)*1.6, r=1-Math.abs(2*fb(u+w,v+w*.6)-1), slope=((x-24)*Math.cos(ang)+(z-24)*Math.sin(ang))/30, dv=Math.hypot(x-vx,z-vz); let h=5+r*r*15+fb(u*1.4,v*1.4)*8+slope*10-3; const cone=35-dv*1.75-(fb(u*3,v*3)-.5)*5; h=Math.max(h,cone); if(dv<3.1)h=Math.min(h,26.5); H[I(x,z)]=h; }
  // rain: four thousand drops, each carrying a little rock downhill
  for(let d=0;d<4200;d++){ let x=rnd()*(S-2)|0,z=rnd()*(S-2)|0,c=0; for(let k=0;k<40;k++){ let b=I(x,z),bh=H[b],nx=x,nz=z; for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){ const X=x+i,Z=z+j; if(X<0||Z<0||X>=S||Z>=S)continue; if(H[I(X,Z)]<bh){bh=H[I(X,Z)];nx=X;nz=Z;} } const drop=H[b]-bh; if(drop<=0){H[b]+=c;break;} const e=Math.min(drop*.28,.09); if(Math.hypot(x-vx,z-vz)>5){H[b]-=e;c+=e;} if(c>.6){H[b]+=c*.3;c*=.7;} x=nx;z=nz; } }
  // rivers: add up everything uphill that drains through each place
  const ord=[...H.keys()].sort((p,q)=>H[q]-H[p]), flow=new Float32Array(S*S).fill(1), to=new Int32Array(S*S).fill(-1);
  for(const b of ord){ const x=b%S,z=b/S|0; let bh=H[b],t=-1; for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){ const X=x+i,Z=z+j; if(X<0||Z<0||X>=S||Z>=S)continue; if(H[I(X,Z)]<bh){bh=H[I(X,Z)];t=I(X,Z);} } to[b]=t; if(t>=0)flow[t]+=flow[b]; }
  const river=new Uint8Array(S*S); for(let b=0;b<S*S;b++)if(flow[b]>42&&H[b]>SEA&&Math.hypot(b%S-vx,(b/S|0)-vz)>6)river[b]=1;
  // wetness: how far the nearest water is; warmth: how high you stand
  const wet=new Float32Array(S*S).fill(99), q=[]; for(let b=0;b<S*S;b++)if(river[b]||H[b]<=SEA){wet[b]=0;q.push(b);} for(let i=0;i<q.length;i++){const b=q[i],x=b%S,z=b/S|0;for(const [k,j] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+k,Z=z+j;if(X<0||Z<0||X>=S||Z>=S)continue;const c=I(X,Z);if(wet[c]>wet[b]+1){wet[c]=wet[b]+1;q.push(c);}}}
  // cells: 0 air, 1 ice 2 gold 3 lava 4 ruby 5 malachite 6 water, 7 cloud, 8 leaves, 9 trunk
  const V=new Uint8Array(S*S*S), top=new Int16Array(S*S);
  for(let z=0;z<S;z++)for(let x=0;x<S;x++){ const b=I(x,z); let h=Math.max(1,Math.min(S-3,Math.round(H[b]))); const dv=Math.hypot(x-vx,z-vz), fold=fb(x*.09+2,z*.09)*9; if(river[b])h--; top[b]=h; const st=Math.max(...[[1,0],[-1,0],[0,1],[0,-1]].map(([i,j])=>{const X=x+i,Z=z+j;return X<0||Z<0||X>=S||Z>=S?0:Math.abs(H[I(X,Z)]-H[b]);})), cold=H[b]+fb(x*.2,z*.2)*5;
    for(let y=0;y<=h;y++){ const band=Math.sin((y+fold)*1.15); let m=band>.55?12:band<-.55?15:14; if(y<2+fb(x*.2,z*.2)*4||dv<1.9+Math.max(0,8-y)*.5)m=3; if(y>h-2){ m=cold>29&&dv>4?1:H[b]<=SEA+1.3?2:st>3.2||wet[b]>13?4:5; if(dv<3.2)m=3; else if(dv<13&&fb(x*.5+7,z*.5)>.60&&H[b]>18)m=3; } V[at(x,y,z)]=m; }
    if(h<SEA)for(let y=h+1;y<=SEA;y++)V[at(x,y,z)]=6; else if(river[b])V[at(x,h+1,z)]=6; }
  for(let k=0;k<420;k++){ const x=2+rnd()*(S-4)|0,z=2+rnd()*(S-4)|0,b=I(x,z),h=top[b]; if(V[at(x,h,z)]!==5||river[b]||h<=SEA||wet[b]>8||h>30)continue; let ok=true; for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(V[at(x+i,h+2,z+j)]>=8&&V[at(x+i,h+2,z+j)]<10)ok=false; if(!ok)continue; const t=2+(rnd()*2|0); for(let y=1;y<=t;y++)V[at(x,h+y,z)]=9; for(let y=0;y<3;y++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(Math.abs(i)+Math.abs(j)<=(y===2?0:y===1?1:2)&&h+t+y<S)if(i||j||y)if(!V[at(x+i,h+t+y,z+j)])V[at(x+i,h+t+y,z+j)]=8; V[at(x,h+t,z)]=8; }
  for(let z=0;z<S;z++)for(let x=0;x<S;x++){ const c=fb(x*.11+20,z*.11+seed*3); if(c>.63)for(let y=0;y<1+(c-.63)*30&&y<3;y++){ const p=at(x,41+y,z); if(!V[p])V[p]=7; } }
  // the order it is given to you in: outward from the volcano, ground before what stands on it
  const MAT=[0,0,1,2,3,4,5,5,4,3,0,0,1,0,3,4], cost=p=>{const x=p%S,y=(p/S|0)%S,z=p/(S*S)|0;return Math.hypot(x-vx,z-vz)*1.1+y*.55+n2(x*.3,z*.3)*9+(V[p]>=7&&V[p]<10?7:0);};
  const list=[[],[],[],[],[],[]], start=[]; for(let p=0;p<V.length;p++)if(V[p])(((p/S|0)%S)<4+n2((p%S)*.2,(p/(S*S)|0)*.2)*4||cost(p)<17?start:list[MAT[V[p]]]).push(p); for(const l of list){const k=new Map(l.map(p=>[p,cost(p)]));l.sort((p,q)=>k.get(p)-k.get(q));}
  return {V,list,start,total:list.reduce((n,l)=>n+l.length,0),peak:[vx,30,vz]};
};
const gl=GFX.gl, P=GFX.prog(`#version 300 es
void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`,`#version 300 es
precision highp float; precision highp sampler3D; precision highp int; out vec4 oC;
uniform sampler3D uV,uO,uN3; uniform vec3 uE,uX,uY,uZ,uL,uKey,uSky,uGround,uNew; uniform vec2 uC; uniform float uF,uT,uDim,uGlass,uPulse,uClear; uniform sampler2D uCell;
const float S=48.; const float INF=1e9;
int vox(ivec3 c){ return int(texelFetch(uV,c,0).r*255.+.5); }
vec4 N(vec3 p){ return texture(uN3,p); }
vec3 air(vec3 d){ return mix(uGround*1.6,mix(uSky*1.5,uSky*.8,smoothstep(.1,.9,d.y)),smoothstep(-.2,.12,d.y))+uKey*.35*pow(max(dot(d,uL),0.),24.); }
vec3 sky(vec3 d){ return air(d)+uKey*step(.9985,dot(d,uL))*6.; }
vec3 spec(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); return c*c*(3.-2.*c); } // red to violet
// walk from cube to cube; wet: 0 stop at water, 1 see through it
float part=0.; // clouds nearer than this draw apart, so the place being built is always in sight
struct Hit{ float t; int m; vec3 n; ivec3 c; };
Hit walk(vec3 o, vec3 d, int wet, int lim){ Hit h; h.t=INF; h.m=0; h.n=vec3(0,1,0); vec3 i=1./(d+vec3(equal(d,vec3(0)))*1e-6); vec3 t0=-o*i,t1=(S-o)*i,lo=min(t0,t1),hi=max(t0,t1); float a=max(max(lo.x,lo.y),max(lo.z,0.)),b=min(hi.x,min(hi.y,hi.z)); if(a>=b) return h;
  vec3 n=a<=0.?vec3(0):-sign(d)*vec3(equal(lo,vec3(a))); vec3 p=o+d*(a+1e-4); ivec3 c=ivec3(clamp(floor(p),0.,S-1.)), s=ivec3(sign(d)); vec3 k=abs(i), e=(vec3(c)+max(sign(d),0.)-o)*i; float t=a;
  for(int j=0;j<lim;j++){ int m=vox(c); if(m>0&&!(wet==1&&m==6)&&!(m==7&&t<part)&&!(t<=0.)){ h.t=t; h.m=m; h.n=n; h.c=c; return h; } if(e.x<e.y&&e.x<e.z){ t=e.x; e.x+=k.x; c.x+=s.x; n=vec3(-s.x,0,0); } else if(e.y<e.z){ t=e.y; e.y+=k.y; c.y+=s.y; n=vec3(0,-s.y,0); } else { t=e.z; e.z+=k.z; c.z+=s.z; n=vec3(0,0,-s.z); } if(any(lessThan(c,ivec3(0)))||any(greaterThan(c,ivec3(47)))) break; }
  return h; }
float occ(vec3 p, float l){ return any(lessThan(p,vec3(0)))||any(greaterThan(p,vec3(S)))?0.:textureLod(uO,p/S,l).r; }
vec3 shade(vec3 p, Hit h, vec3 d, float px){
  vec3 n=h.n, f=fract(p-n*.001)-.5; float near=smoothstep(.22,.03,px); // round the edges once a cube is big enough to see
  vec3 b=smoothstep(.36,.5,abs(f))*sign(f)*(1.-abs(n)); vec3 g=normalize(n+b*.85*near); vec4 a=N(p*.31), c=N(p*1.7), w=N(p*.045); float id=fract(sin(dot(vec3(h.c),vec3(12.98,78.2,37.7)))*4375.5); vec3 al; float ro=.8, sp=.04, em=0.; int m=h.m; float grain=mix(1.,.62+.76*mix(a.r,c.r,.5),near);
  if(m==1){ al=mix(vec3(.80,.88,.96),vec3(.50,.72,.88),smoothstep(.45,.62,a.a)*.7); ro=.35; }
  else if(m==2){ al=mix(vec3(.60,.36,.12),vec3(.86,.60,.24),a.r+.25*(id-.5)); ro=.42; sp=.25; vec3 e=abs(n); vec2 u=e.y>.5?f.xz:e.x>.5?f.zy:f.xy; float k=1.,z=0.; for(int j=0;j<3;j++){ vec2 t=abs(fract((u+.5)*k)-.5); if(max(t.x,t.y)<.1667){ z=1.-float(j)*.25; break; } k*=3.; } al*=1.-.55*z*near; }
  else if(m==3){ float k=smoothstep(.20,.03,a.b+.08*(c.r-.5)); al=vec3(.05,.035,.03); em=(k*.95+.10)*(.7+.6*N(p*.12+vec3(0,uT*.02,0)).r*(1.+.3*cos(uT*14.96))); if(px>.25)em=.55*(.7+.6*id); }
  else if(m==4){ float s=sin((p.y+w.r*9.)*2.6); al=mix(vec3(.30,.075,.045),vec3(.52,.20,.11),smoothstep(-.4,.7,s)); al*=.8+.4*id; }
  else if(m==5){ al=n.y>.5?mix(vec3(.055,.17,.035),vec3(.17,.30,.07),w.r*1.4-.2+.3*id):mix(vec3(.03,.14,.09),vec3(.06,.26,.17),.5+.5*sin(length(a.rga)*30.)); }
  else if(m==7){ al=vec3(.92); ro=1.; sp=0.; grain=1.; g=normalize(g+.5*(vec3(a.r,a.a,c.r)-.45)); }
  else if(m==8){ al=mix(vec3(.03,.13,.03),vec3(.11,.25,.05),id)*(.7+.6*c.g); ro=.6; }
  else if(m>9){ // rock, laid down a colour at a time: the whole spectrum from the deep to the top
    float y=p.y-.5*n.y+(w.r-.5)*13.+(w.a-.5)*5.; float t=clamp(y/29.,0.,1.); al=pow(spec(t*.84),vec3(1.25))*mix(.50,.72,smoothstep(.3,.7,fract(y*.5)))+vec3(.012,.010,.016); al*=mix(.45,1.,smoothstep(.02,.16,abs(fract(y*.25)-.5)))*(.82+.36*id); ro=.30; sp=.06; }
  else al=vec3(.15,.085,.05);
  al*=grain; float nl=max(dot(g,uL),0.), sh=1.; if(nl>0.){ Hit q=walk(p+n*.012,uL,1,64); sh=q.m>0?(q.m==7?.35:0.):1.; }
  float ao=1.-clamp(occ(p+n*.9,0.)*.38+occ(p+n*2.2,1.)*.45+occ(p+n*5.,2.3)*.35,0.,.92); vec3 gl=vec3(1.,.27,.05)*textureLod(uO,(p+n*1.4)/S,1.6).g*3.2;
  vec3 r=reflect(d,g); float fr=sp+(1.-sp)*pow(1.-max(dot(-d,g),0.),5.)*(1.-ro);
  vec3 col=al*(uKey*nl*sh*.62+mix(uGround*1.6,uSky*1.25,g.y*.5+.5)*ao+uKey*al*.10*ao+gl)+fr*sky(r)*ao*(1.-ro*.6); vec3 hh=normalize(uL-d); col+=uKey*sp*pow(max(dot(g,hh),0.),mix(120.,14.,ro))*sh*nl*2.; if(m==1)col+=uKey*step(.985,c.g)*sh*near*.8;
  if(m==3)col+=mix(vec3(1.,.12,.01),vec3(1.,.55,.13),em)*em*4.5;
  return col; }
void main(){
  vec2 q=(gl_FragCoord.xy-uC)/uF; vec3 d=normalize(uX*q.x+uY*q.y-uZ); vec3 i=1./d, t0=-uE*i,t1=(S-uE)*i,lo=min(t0,t1),hi=max(t0,t1); float a=max(lo.x,max(lo.y,lo.z)), b=min(hi.x,min(hi.y,hi.z)); bool in_=a<b&&b>0.;
  if(!in_){ if(uDim<.002) discard; oC=vec4(vec3(.004,.005,.008)*uDim,uDim*.9); return; }
  float px=1./uF; vec3 col=vec3(0); float al=0.; part=uClear; Hit h=walk(uE,d,0,150); part=0.;
  if(h.m>0){ al=1.; vec3 p=uE+d*h.t; float w=h.t*px;
    if(h.m==6){ // water: a mirror on top, a colour by depth below
      vec3 n=h.n; if(n.y>.5){ vec2 z=p.xz*.11; float k=.55; n=normalize(vec3((N(vec3(z,uT*.03)).r-.5)*k+(N(vec3(z*3.7+.4,uT*.06)).r-.5)*k*.6,1.,(N(vec3(z.yx,uT*.028+.5)).r-.5)*k+(N(vec3(z.yx*3.3,uT*.05)).a-.5)*k*.6)); }
      Hit u=walk(p,d,1,90); vec3 bed=vec3(0); float dep=0.; if(u.m>0){ bed=shade(p+d*u.t,u,d,(h.t+u.t)*px); dep=u.t; } else { dep=max(0.,b-h.t); al=.80; }
      vec3 tr=exp(-dep*vec3(.42,.13,.085)); vec3 body=vec3(.012,.085,.115)*(uKey*.22+uSky); col=bed*tr+body*(1.-tr);
      if(h.n.y>.5&&d.y<0.){ vec3 r=reflect(d,n); r.y=abs(r.y); Hit s=walk(p+vec3(0,.01,0),r,1,44); vec3 rc=s.m>0?mix(vec3(.10,.09,.07),s.m==5||s.m==8?vec3(.05,.12,.03):s.m==1||s.m==7?vec3(.55,.6,.66):s.m==3?vec3(.9,.25,.05):vec3(.22,.10,.06),.8)*(uKey*.35+uSky*.6):air(r)+uKey*step(.9985,dot(r,uL))*2.5*smoothstep(.30,.05,w); float fr=.02+.98*pow(1.-max(dot(-d,n),0.),5.); col=mix(col,rc,fr); col+=uKey*pow(max(dot(n,normalize(uL-d)),0.),420.)*mix(.12,2.,smoothstep(.12,.03,w)); vec4 o=textureLod(uO,(p+vec3(0,-.6,0))/S,.6); col+=vec3(.5,.55,.55)*uKey*.13*smoothstep(.55,.95,o.r)*smoothstep(.45,.65,N(vec3(p.xz*.35,uT*.05)).r); }
    } else col=shade(p,h,d,w);
    { vec4 cl=texelFetch(uCell,ivec2(clamp(floor((uE+d*h.t).xz/6.),0.,7.)),0); col+=cl.rgb*cl.a*(.22+.5*dot(col,vec3(.33))); }
    float fresh=exp(-length(p-uNew)*.35)*uPulse; col+=vec3(1.,.75,.35)*fresh*1.6; col=mix(col,uSky*1.1,1.-exp(-max(0.,h.t-max(a,0.))*.0035)); }
  // the glass it is kept in
  if(uGlass>0.&&a>0.){ vec3 p=uE+d*a, n=-sign(d)*vec3(equal(lo,vec3(a))), f=abs(p/S-.5); f=mix(f,vec3(0),abs(n)); float e=max(f.x,max(f.y,f.z)), fr=.03+.6*pow(1.-max(dot(-d,n),0.),4.), ed=smoothstep(.4915,.4965,e); vec3 r=reflect(d,n); vec3 g=min(air(r),vec3(1.1))*fr+ed*(uKey*.35+uSky*.5)*mix(vec3(.8),spec(fract((p.x+p.y+p.z)/S*.55))*1.7,.65)+uKey*.25*smoothstep(.012,.0,abs(fract((p.x+p.y*.6+p.z)/S*.7)-.34))*.25; col=col*(1.-uGlass*(fr*.6+ed*.4))+g*uGlass; al=max(al,uGlass*(fr+ed*.6+.07)); }
  oC=vec4(col+vec3(.004,.005,.008)*uDim*(1.-al),max(al,uDim*.9)); }`);
const tex=unit=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_3D,t); for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE); return t; };
gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
const tv=tex(6); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); gl.texStorage3D(gl.TEXTURE_3D,1,gl.R8,S,S,S);
const to=tex(7); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texStorage3D(gl.TEXTURE_3D,5,gl.RG8,S,S,S);
let w,now=new Uint8Array(S*S*S),left,placed=0,seed=1,dirty=true; const fresh=[24,20,24];
const pack=()=>{ let o=""; for(let i=0;i<now.length;i+=8){ let b=0; for(let k=0;k<8;k++)if(now[i+k])b|=1<<k; o+=String.fromCharCode(b); } return btoa(o); };
const load=(sd,b,cells)=>{ seed=sd; w=make(seed); now.fill(0); for(const p of w.start)now[p]=w.V[p]; if(cells){ const o=atob(cells); for(let i=0;i<now.length;i++)if(o.charCodeAt(i>>3)>>(i&7)&1)now[i]=w.V[i]; } else w.list.forEach((l,m)=>{for(let i=0;i<Math.min(b[m],l.length);i++)now[l[i]]=w.V[l[i]];}); left=w.list.map(l=>l.filter(p=>!now[p])); placed=w.total-left.reduce((n,l)=>n+l.length,0); dirty=true; };
// 48 / 8 = 6: every square of the board owns a 6 x 6 column of the land. A shattered block gives forty-eight cubes of its own stone, in its own column first, then as near to it as that stone is still missing
const give=(m,c,r,n=48)=>{ const X=c*6+2.5,Z=r*6+2.5; let last=-1; while(n>0){ if(!left[m].length){ m=left.reduce((b,l,i)=>l.length>left[b].length?i:b,0); if(!left[m].length)break; } const L=left[m], cost=new Float32Array(L.length); for(let i=0;i<L.length;i++){ const p=L[i],x=p%S,y=(p/S|0)%S,z=p/(S*S)|0; cost[i]=Math.max(0,Math.max(Math.abs(x-X),Math.abs(z-Z))-2.5)*3+y+(w.V[p]>=7&&w.V[p]<10?3:0)+(x*7+z*13)%5*.2; }
    const ids=[...cost.keys()].sort((a,b)=>cost[a]-cost[b]).slice(0,n); for(const i of ids){ now[L[i]]=w.V[L[i]]; last=L[i]; placed++; } n-=ids.length; const gone=new Set(ids); left[m]=L.filter((_,i)=>!gone.has(i)); }
  if(last>=0){ fresh[0]=last%S+.5; fresh[1]=(last/S|0)%S+.5; fresh[2]=(last/(S*S)|0)+.5; } dirty=true; };
const upload=()=>{ dirty=false; gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_3D,tv); gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,S,S,S,gl.RED,gl.UNSIGNED_BYTE,now); const o=new Uint8Array(S*S*S*2); for(let i=0;i<now.length;i++){ if(now[i]&&now[i]!==6)o[i*2]=255; if(now[i]===3)o[i*2+1]=255; } gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D,to); gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,S,S,S,gl.RG,gl.UNSIGNED_BYTE,o); gl.generateMipmap(gl.TEXTURE_3D); };
// drawn over the board, inside the same picture and under the same light
const draw=(c,s,L)=>{ if(dirty)upload(); const u=P.u; gl.useProgram(P.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); const k=48/c.edge, d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], e=c.eye.map((v,i)=>v-c.mid[i]);
  const cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.tip),sp=Math.sin(c.tip), into=v=>{ const y=v[1]*cp+v[2]*sp,z=-v[1]*sp+v[2]*cp; return [v[0]*cy-z*sy,y,v[0]*sy+z*cy]; }; // from the table into the glass
  if(c.dim<.002){ const z=d(e,c.Z), r=c.f*c.edge*.98/z, x=c.x-c.f*d(e,c.X)/z, y=c.y-c.f*d(e,c.Y)/z; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0,x-r|0),Math.max(0,y-r|0),2*r|0,2*r|0); }
  gl.uniform1i(u.uV,6); gl.uniform1i(u.uO,7); gl.uniform1i(u.uN3,0); gl.uniform1i(u.uCell,2); gl.uniform3fv(u.uE,into(e).map((v,i)=>v*k+c.at[i])); gl.uniform3fv(u.uX,into(c.X)); gl.uniform3fv(u.uY,into(c.Y)); gl.uniform3fv(u.uZ,into(c.Z)); gl.uniform2f(u.uC,c.x,c.y); gl.uniform1f(u.uF,c.f);
  gl.uniform3fv(u.uL,into(L)); gl.uniform3fv(u.uKey,s.key); gl.uniform3fv(u.uSky,s.sky); gl.uniform3fv(u.uGround,s.ground); gl.uniform1f(u.uT,s.t); gl.uniform1f(u.uDim,c.dim); gl.uniform1f(u.uClear,(1-c.glass)*Math.hypot(...e)*k*.85); gl.uniform1f(u.uGlass,c.glass); gl.uniform3fv(u.uNew,fresh); gl.uniform1f(u.uPulse,c.pulse); gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); };
return {load,give,draw,fresh,get cells(){return pack();},get placed(){return placed;},get seed(){return seed;},get part(){return placed/w.total;},get total(){return w.total;},get w(){return w;}};
})();
