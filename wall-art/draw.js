"use strict";
// Any picture, redrawn by hand: tens of thousands of single pencil strokes, each laid along the form, only where the paper is still too light.
// Runs on the visitor's own device. The picture is never sent anywhere.
const Pencil=(()=>{
 const cl=(x,a,b)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{ const t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t); };
 let seed=9; const rnd=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; let x=seed; x=Math.imul(x^x>>>16,0x7feb352d); x=Math.imul(x^x>>>15,0x846ca68b); return ((x^x>>>16)>>>0)/4294967296; }, rr=(a,b)=>a+(b-a)*rnd();
 const hash=(x,y)=>{ let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0; h=Math.imul(h^h>>>15,0x7feb352d); h=Math.imul(h^h>>>13,0x846ca68b); return ((h^h>>>16)>>>0)/4294967296; };
 const noise=(x,y)=>{ const i=Math.floor(x),j=Math.floor(y); let u=x-i,v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); const a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1); return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1; };
 const fb=(x,y)=>noise(x,y)*.5+noise(x*2+7,y*2+3)*.25+noise(x*4+1,y*4+9)*.125;
 const blur=(a,W,H,r)=>{ r=Math.max(1,r|0); const t=new Float32Array(a.length),k=1/(2*r+1); for(let n=0;n<2;n++){ for(let y=0;y<H;y++){ const o=y*W; let s=0; for(let i=-r;i<=r;i++)s+=a[o+cl(i,0,W-1)]; for(let x=0;x<W;x++){ t[o+x]=s*k; s+=a[o+Math.min(x+r+1,W-1)]-a[o+Math.max(x-r,0)]; } } for(let x=0;x<W;x++){ let s=0; for(let i=-r;i<=r;i++)s+=t[cl(i,0,H-1)*W+x]; for(let y=0;y<H;y++){ a[y*W+x]=s*k; s+=t[Math.min(y+r+1,H-1)*W+x]-t[Math.max(y-r,0)*W+x]; } } } return a; };
 const PASS=[[.020,84,1.7,.20,.10,0],[.040,60,1.15,.30,.10,0],[.030,44,1.1,.32,.24,.72],[.075,30,.80,.42,.12,0],[.050,22,.75,.42,.22,-.62],[.10,13,.62,.50,.16,.12],[.10,6,.55,.55,.24,.9]];
 let job=0;
 return { stop(){ job++; }, async draw(img,canvas,side=1920){ const me=++job, k=side/Math.max(img.width,img.height), W=Math.max(2,Math.round(img.width*k)), H=Math.max(2,Math.round(img.height*k)), N=W*H, S=Math.sqrt(N/(1080*1920));
  canvas.width=W; canvas.height=H; const g=canvas.getContext("2d",{willReadFrequently:true}); g.fillStyle="#fff"; g.fillRect(0,0,W,H); g.imageSmoothingQuality="high"; g.drawImage(img,0,0,W,H); const px=g.getImageData(0,0,W,H),q=px.data;
  // light and dark, evened out so that the drawing uses the whole range of the pencil
  const L=new Float32Array(N), hist=new Uint32Array(256); for(let i=0;i<N;i++){ const v=.2126*q[i*4]+.7152*q[i*4+1]+.0722*q[i*4+2]; L[i]=v/255; hist[v|0]++; } let lo=0,hi=255,s=0; while((s+=hist[lo])<N*.006&&lo<254)lo++; s=0; while((s+=hist[hi])<N*.02&&hi>lo+1)hi--; lo/=255; hi=Math.max(hi/255,lo+.12);
  const far=blur(L.slice(),W,H,14*S+1), near=blur(L.slice(),W,H,1.6*S), T=new Float32Array(N), C=new Float32Array(N), G=new Float32Array(N), A=new Float32Array(N), B=new Float32Array(N), F=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const i=y*W+x; let v=(L[i]-lo)/(hi-lo)+(L[i]-far[i])*.9+(L[i]-near[i])*.8; v=.02+.98*Math.pow(cl(v,0,1),.82); const X=(x+.5)/W-.5,Y=(y+.5)/H-.5,n=.6*fb(x/(95*S),y/(95*S))+.75*fb((x+y*.35)/(9*S),(y-x*.35)/(46*S)); const m=ss(.492,.455,Math.abs(X)+n*.036)*ss(.495,.462,Math.abs(Y)+n*.034); T[i]=(1-v)*m; G[i]=.5+.4*noise(x/(1.55*S),y/(1.55*S))+.18*noise(x/(4*S)+50,y/(4*S)); }
  // the way the form runs at each point: strokes follow it
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){ const i=y*W+x,a=near[i+1]-near[i-1],b=near[i+W]-near[i-W]; A[i]=b*b-a*a; B[i]=-2*a*b; } blur(A,W,H,4*S+1); blur(B,W,H,4*S+1);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const i=y*W+x,m=Math.hypot(A[i],B[i]),w=m/(m+6e-5),h=1.85+.9*noise(x/(170*S)+9,y/(170*S)); F[i]=.5*Math.atan2(B[i]*w/(m+1e-9)+Math.sin(h)*(1-w)*.6,A[i]*w/(m+1e-9)+Math.cos(h)*(1-w)*.6); }
  const lack=(x,y)=>{ const i=(y|0)*W+(x|0); return T[i]-C[i]; };
  const dab=(x,y,w,a)=>{ const R=Math.ceil(w+.5),x0=x|0,y0=y|0; for(let Y=Math.max(0,y0-R);Y<=Math.min(H-1,y0+R);Y++)for(let X=Math.max(0,x0-R);X<=Math.min(W-1,x0+R);X++){ const dx=X+.5-x,dy=Y+.5-y,c=w+.5-Math.sqrt(dx*dx+dy*dy); if(c<=0)continue; const i=Y*W+X; C[i]+=a*(c<1?c:1)*cl((G[i]-.5)*.8+.80,.34,1.1)*(1.05-C[i]); } };
  const show=()=>{ for(let i=0,j=0;i<N;i++,j+=4){ const c=cl(C[i],0,1),ink=Math.pow(c,.85)*.96,v=255*((.945+.022*G[i])*(1-ink)+.045*ink); q[j]=v; q[j+1]=v*.988; q[j+2]=v*.962; q[j+3]=255; } g.putImageData(px,0,0); };
  show(); let t0=performance.now(),shown=t0; const breath=()=>new Promise(r=>{ const c=new MessageChannel(); c.port1.onmessage=()=>r(); c.port2.postMessage(0); });
  for(let p=0;p<PASS.length;p++){ const [den,len,wid,press,thr,turn]=PASS[p],n=N/(S*S)*den*2.2; for(let s=0;s<n;s++){
    if((s&511)===0&&performance.now()-t0>24){ if(performance.now()-shown>450){ show(); shown=performance.now(); } await breath(); if(me!==job)return false; t0=performance.now(); }
    const x=rnd()*W,y=rnd()*H,de=lack(x,y); if(de<thr*rr(.5,1.4))continue; const Ln=len*S*rr(.45,1.25)*.5,pr=press*rr(.6,1.25)*cl(.45+de*1.5,.4,1.4),off=turn+rr(-.13,.13),bend=rr(-.01,.01)/S,a0=F[(y|0)*W+(x|0)]+off,st=Math.max(.8,wid*S*.8);
    for(let d=0;d<2;d++){ let X=x,Y=y,a=a0+(d?Math.PI:0),miss=0; for(let z=0;z<Ln;z+=st){ if(X<1||Y<1||X>=W-1||Y>=H-1)break; const e=lack(X,Y); if(e<0){ if(++miss>2+(p<2?3:0))break; }else miss=0; const tp=1-z/Ln; if(e>-.04)dab(X,Y,wid*S*(.55+.45*tp),pr*(.3+.7*Math.sqrt(tp))*st/(wid*S*1.6)*cl(e*6+.25,.12,1)); let df=F[(Y|0)*W+(X|0)]+off-a; df-=Math.PI*Math.round(df/Math.PI); a+=cl(df,-.3,.3)*.35+bend*st; X+=Math.cos(a)*st; Y+=Math.sin(a)*st; } } } }
  show(); return true; } }; })();
