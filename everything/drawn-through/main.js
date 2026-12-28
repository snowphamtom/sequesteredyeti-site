'use strict';
import * as THREE from 'three';
(()=>{
const cv=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:false,alpha:false,powerPreference:'high-performance'});
const gl=renderer.getContext();
if(!renderer.capabilities.isWebGL2)return;
renderer.autoClear=false;
renderer.toneMapping=THREE.NoToneMapping;
renderer.debug.checkShaderErrors=true;
const hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
const rtType=hdr?THREE.HalfFloatType:THREE.UnsignedByteType;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,small=Math.min(innerWidth,innerHeight)<600||navigator.maxTouchPoints>2;
const src=s=>s.replace(/^#version 300 es\n/,'');
const mat=(v,f)=>new THREE.RawShaderMaterial({
 glslVersion:THREE.GLSL3,vertexShader:src(v),fragmentShader:src(f),
 depthTest:false,depthWrite:false,toneMapped:false,
 uniforms:{
  N:{value:null},prev:{value:null},res:{value:new THREE.Vector2()},cam:{value:new THREE.Vector3()},
  view:{value:new THREE.Matrix3()},lean:{value:new THREE.Matrix3()},fov:{value:0},z:{value:0},
  time:{value:0},frame:{value:0},pulse:{value:0},keep:{value:0},steps:{value:0},
  t:{value:null},k:{value:0},tab:{value:null},gas:{value:null},px:{value:1},vz:{value:0},
  g:{value:null},first:{value:0},pts:{value:null},blm:{value:null},ex:{value:1}
 }
});
const G=mat(QUAD,GAS),P=mat(PV,PF),TR=mat(QUAD,TRAIL),DN=mat(QUAD,DOWN),UPP=mat(QUAD,UP),F=mat(QUAD,FIN);
P.blending=DN.blending=THREE.NoBlending;
const add=m=>{m.blending=THREE.CustomBlending;m.blendSrc=THREE.OneFactor;m.blendDst=THREE.OneFactor;m.blendEquation=THREE.AddEquation;m.transparent=true};
const tri=new THREE.BufferGeometry();
tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,1,0,0,0,1,0]),3));
const mesh=new THREE.Mesh(tri,G);mesh.frustumCulled=false;
const fs=new THREE.Scene();fs.add(mesh);
const eye=new THREE.Camera();
let sd=48271;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
const NS=64,nd=new Uint8Array(NS**3);{const acc=new Float32Array(NS**3);let amp=.5;for(const L of[4,8,16,32]){const g=new Float32Array(L**3);for(let i=0;i<g.length;i++)g[i]=rnd();const ix=[],fx=[];for(let i=0;i<NS;i++){const x=i*L/NS,k=Math.floor(x),f=x-k;ix.push([k%L,(k+1)%L]);fx.push(f*f*(3-2*f))}
for(let z=0,o=0;z<NS;z++)for(let y=0;y<NS;y++){const z0=ix[z][0]*L*L,z1=ix[z][1]*L*L,y0=ix[y][0]*L,y1=ix[y][1]*L,fz=fx[z],fy=fx[y];for(let x=0;x<NS;x++,o++){const a=ix[x][0],b=ix[x][1],f=fx[x],m=(q)=>g[q+a]+(g[q+b]-g[q+a])*f,p=m(z0+y0),r=m(z0+y1),s=m(z1+y0),t=m(z1+y1),u=p+(r-p)*fy,v=s+(t-s)*fy;acc[o]+=amp*(u+(v-u)*fz)}}amp*=.5}
let lo=9,hi=0;for(const v of acc){lo=Math.min(lo,v);hi=Math.max(hi,v)}for(let i=0;i<acc.length;i++)nd[i]=255*(acc[i]-lo)/(hi-lo)}
const N=new THREE.Data3DTexture(nd,NS,NS,NS);N.format=THREE.RedFormat;N.type=THREE.UnsignedByteType;N.minFilter=N.magFilter=THREE.LinearFilter;N.wrapS=N.wrapT=N.wrapR=THREE.RepeatWrapping;N.unpackAlignment=1;N.needsUpdate=true;N.colorSpace=THREE.NoColorSpace;
const tb=new Float32Array(256);{const n=8192,t=[0];let s=0,px=0,py=0;for(let i=1;i<=n;i++){const u=Math.PI*i/n,x=.5*Math.sin(2*u),y=Math.sin(u),d=Math.hypot(x-px,y-py),r=Math.hypot(x,y);s+=d*Math.sqrt(r+.03);t.push(s);px=x;py=y}let j=0;for(let i=0;i<256;i++){const w=s*i/255;while(j<n-1&&t[j+1]<w)j++;tb[i]=(j+(w-t[j])/(t[j+1]-t[j]))/n}}
const tab=new THREE.DataTexture(tb,256,1,THREE.RedFormat,THREE.FloatType);tab.minFilter=tab.magFilter=THREE.NearestFilter;tab.needsUpdate=true;tab.colorSpace=THREE.NoColorSpace;
const COUNT=small?110000:230000,at=new Float32Array(COUNT*8);for(let i=0;i<at.length;i++)at[i]=rnd();
const ib=new THREE.InterleavedBuffer(at,8),ptGeo=new THREE.BufferGeometry();
ptGeo.setAttribute('a',new THREE.InterleavedBufferAttribute(ib,4,0));
ptGeo.setAttribute('b',new THREE.InterleavedBufferAttribute(ib,4,4));
const stars=new THREE.Points(ptGeo,P);stars.frustumCulled=false;
const ptScene=new THREE.Scene();ptScene.add(stars);
const rt=(w,h)=>{const t=new THREE.WebGLRenderTarget(w,h,{type:rtType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});t.texture.colorSpace=THREE.LinearSRGBColorSpace;renderer.setRenderTarget(t);renderer.setClearColor(0,1);renderer.clear(true,false,false);return t};
const drop=t=>t.dispose();
let W=0,H=0,px=1,gas=[],pts=[],bl=[],q=1,fresh=2;
const size=()=>{px=Math.min(devicePixelRatio||1,small?2:1.5)*q;const w=Math.max(2,Math.round(innerWidth*px)),h=Math.max(2,Math.round(innerHeight*px));if(w===W&&h===H)return;W=w;H=h;renderer.setSize(w,h,false);[...gas,...pts,...bl].forEach(drop);const g=Math.max(1.6,(small?2.4:1.8)*px);gas=[0,1].map(()=>rt(Math.ceil(w/g),Math.ceil(h/g)));pts=[0,1].map(()=>rt(w,h));bl=[];let a=w,b=h;for(let i=0;i<6;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);bl.push(rt(a,b))}fresh=2;renderer.setRenderTarget(null)};
let yaw=2.2,pit=.12,vy=0,vp=0,zl=3.1,vz=0,time=40,pulse=3,idle=99,frame=0;
const cam=new THREE.Vector3(),view=new THREE.Matrix3(),lean=new THREE.Matrix3(),viewA=new Float32Array(9),leanA=new Float32Array(9);
const step=dt=>{time+=dt*(calm?.25:1);idle+=dt;const rest=calm?0:Math.min(1,Math.max(0,(idle-1.5)/3));yaw+=vy*dt+rest*dt*.045;pit+=vp*dt+rest*dt*.05*(.34*Math.sin(time*.043)+.12-pit);const f=Math.exp(-dt*2.6);vy*=f;vp*=f;pit=Math.max(-1.45,Math.min(1.45,pit));
 const want=rest*(.10+.07*Math.sin(time*.11));zl+=(vz+want)*dt;vz*=Math.exp(-dt*2.2);if(pulse<3)pulse+=dt*1.55;
 const om=.028,A=.20,s=time*om*4/3,e=[Math.sin(A)*Math.cos(s),Math.cos(A),Math.sin(A)*Math.sin(s)];let x=[e[1],-e[0],0],l=Math.hypot(...x);x=x.map(v=>v/l);const y=[x[1]*e[2]-x[2]*e[1],x[2]*e[0]-x[0]*e[2],x[0]*e[1]-x[1]*e[0]];for(let i=0;i<3;i++){leanA[i*3]=x[i];leanA[i*3+1]=e[i];leanA[i*3+2]=y[i]}
 const cp=Math.cos(pit),sp=Math.sin(pit),cy=Math.cos(yaw),sy=Math.sin(yaw);cam.set(cp*sy,sp,cp*cy);viewA.set([cy,0,-sy,-sp*sy,cp,-sp*cy,cp*sy,sp,cp*cy]);view.fromArray(viewA);lean.fromArray(leanA)};
const fill=(m,o)=>{const u=m.uniforms;for(const k in o){if(!u[k])continue;const v=o[k];if(v&&v.isVector3)u[k].value.copy(v);else if(v&&v.isMatrix3)u[k].value.copy(v);else if(Array.isArray(v))u[k].value.set(v[0],v[1]);else u[k].value=v}};
const pass=(m,target,o,blend)=>{mesh.material=m;m.blending=blend?THREE.CustomBlending:THREE.NoBlending;if(blend)add(m);fill(m,o);renderer.setRenderTarget(target);renderer.render(fs,eye)};
const draw=()=>{frame++;const fov=W<H?.62:.50,speed=Math.abs(vz)+.4*Math.hypot(vy,vp);
 gas.reverse();pass(G,gas[0],{N,prev:gas[1].texture,res:[gas[0].width,gas[0].height],cam,view,lean,fov,z:zl%1e4,time,frame:frame%64,pulse,keep:fresh>0?0:Math.max(.25,.80-speed*1.1),steps:small?34:46},false);
 pts.reverse();pass(TR,pts[0],{t:pts[1].texture,k:fresh>0?0:Math.min(.86,speed*.9)},false);
 stars.visible=!CLOUD.gasOnly;if(stars.visible){fill(P,{N,tab,gas:gas[0].texture,view,lean,cam,fov,z:zl,time,pulse,px,vz,res:[W,H]});add(P);renderer.setRenderTarget(pts[0]);renderer.render(ptScene,eye)}
 let s=pts[0].texture;bl.forEach((b,i)=>{pass(DN,b,{t:s,g:gas[0].texture,first:i?0:1},false);s=b.texture});
 for(let i=bl.length-1;i>0;i--)pass(UPP,bl[i-1],{t:bl[i].texture,k:.85},true);
 pass(F,null,{gas:gas[0].texture,pts:pts[0].texture,blm:bl[0].texture,res:[W,H],ex:1,frame:frame%64},false);
 if(fresh>0)fresh--};
const ptr=new Map();let moved=0,pd=0;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);idle=0;if(ptr.size===1)moved=0;if(ptr.size===2){const[a,b]=[...ptr.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1]);moved=99}});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);idle=0;if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd>0&&d>0){const k=Math.log(d/pd);zl+=k;vz=Math.max(-3,Math.min(3,vz*.6+k*12))}pd=d;return}moved+=Math.abs(dx)+Math.abs(dy);const s=3/Math.min(innerWidth,innerHeight);yaw-=dx*s*.6;pit+=dy*s*.6;const k=x=>Math.max(-1.3,Math.min(1.3,x));vy=k(-dx*s*9);vp=k(dy*s*9)});
const end=e=>{if(ptr.delete(e.pointerId)&&!ptr.size&&moved<8&&e.type==='pointerup')pulse=-3.6;pd=0};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
cv.addEventListener('wheel',e=>{e.preventDefault();idle=0;vz=Math.max(-3.2,Math.min(3.2,vz-e.deltaY*(e.deltaMode?.05:.0022)))},{passive:false});
addEventListener('keydown',e=>{const k={ArrowLeft:()=>vy=.9,ArrowRight:()=>vy=-.9,ArrowUp:()=>vp=.7,ArrowDown:()=>vp=-.7,'+':()=>vz=1.2,'=':()=>vz=1.2,'-':()=>vz=-1.2,' ':()=>pulse=-3.6}[e.key];if(k){k();idle=0;e.preventDefault()}});
let last=0,slow=0,n=0;const loop=t=>{requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1e3||.016);if(last&&t-last<400){slow+=t-last;if(++n===50){if(slow/n>27&&q>.5)q*=.82;slow=n=0}}last=t;size();step(dt);draw()};
addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
const CLOUD={gasOnly:false,run(s,fps=30){size();for(let i=0;i<s*fps;i++)step(1/fps);for(let i=0;i<14;i++){step(1/60);draw()}gl.finish()},set(o){if('z'in o)zl=o.z;if('yaw'in o)yaw=o.yaw;if('pit'in o)pit=o.pit;if('vz'in o)vz=o.vz;if('q'in o)q=o.q;if('pulse'in o)pulse=o.pulse;idle=o.idle??0},get s(){return{zl,yaw,pit,W,H,q,time,err:gl.getError(),hdr}},time(){const a=performance.now();for(let i=0;i<20;i++)draw();const b=new Uint8Array(4);renderer.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);return(performance.now()-a)/20}};
window.CLOUD=CLOUD;
requestAnimationFrame(loop)})();
