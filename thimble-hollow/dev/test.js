// Plays the built game in a real browser.  npm test  (add "balance" to also simulate three kinds of player)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const D=path.resolve(__dirname,'..'),shots=path.join(__dirname,'shots');fs.mkdirSync(shots,{recursive:true});let bad=0;
const ok=(n,v,x='')=>{console.log(v?'ok  ':'FAIL',n,x);if(!v)bad++};
(async()=>{
const s=http.createServer((q,r)=>{let f=q.url.split(/[?#]/)[0].replace(/^\//,'')||'index.html';try{r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('webmanifest')?'application/json':'application/octet-stream');r.end(fs.readFileSync(path.join(D,f)))}catch(e){r.statusCode=404;r.end()}}).listen(8123);
const b=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME,args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const errs=[],open=async(u,o={})=>{const c=await b.newContext({viewport:{width:400,height:780},...o}),p=await c.newPage();p.on('pageerror',e=>errs.push(u+' '+e.message));p.on('request',r=>/^https/.test(r.url())&&errs.push('outside request '+r.url()));await p.goto(u);await p.waitForSelector('#go:not([disabled])');return[p,c]};
const shot=(p,n)=>p.screenshot({path:path.join(shots,n+'.png')}),U='http://localhost:8123/';

// 1. site page, offline copy and one-file download all start
const go=async p=>{await p.click('#go');await p.keyboard.down('w');await p.waitForTimeout(3500);await p.keyboard.up('w');return p.evaluate(()=>document.getElementById('clock').textContent)};
let [p,c]=await open(U);await p.waitForTimeout(1200);await shot(p,'title');ok('site plays',/1:1/.test(await go(p)));await p.waitForTimeout(1500);await c.setOffline(true);await p.reload();await p.waitForSelector('#go:not([disabled])');ok('plays offline',/1:1/.test(await go(p)));await c.close();
[p,c]=await open('file://'+D+'/thimble-hollow.html');ok('download plays alone',/1:1/.test(await go(p)));await c.close();

// a browser with no 3D graphics gets a clear message, not an endless "Loading"
c=await b.newContext();p=await c.newPage();await p.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null});await p.goto(U);await p.waitForTimeout(1500);ok('explains when 3D is missing',/could not start/.test(await p.textContent('#start')));await c.close();
ok('scripts carry one build number',new Set([...fs.readFileSync(path.join(D,'index.html'),'utf8').matchAll(/\.js\?v=(\w+)/g)].map(m=>m[1])).size===1);

// 2. touch: drag, turn, stop, double-tap dash
[p,c]=await open(U+'#test',{hasTouch:true,isMobile:true});await p.evaluate(()=>{T.s.round=1;T.build();T.start();T.L.grabs.forEach(g=>g.stun=99)});
const cd=await c.newCDPSession(p),E=async(type,x,y)=>{await cd.send('Input.dispatchTouchEvent',{type,touchPoints:type=='touchEnd'?[]:[{x,y}]});await p.waitForTimeout(250)},fast=(type,x,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type=='touchEnd'?[]:[{x,y}]});
const pos=n=>p.evaluate(n=>{T.step(n);return[T.P.x,T.P.z]},n||12);let a=await pos(1);await E('touchStart',120,500);await E('touchMove',120,440);let q=await pos();ok('drag up walks up',q[1]<a[1]-1);await E('touchMove',240,440);a=q;q=await pos(8);ok('drag right turns right',q[0]>a[0]+.4);await E('touchEnd');a=await pos(2);q=await pos();ok('release stops',Math.hypot(q[0]-a[0],q[1]-a[1])<.1);
await p.waitForTimeout(400);for(let i=0;i<2;i++){await fast('touchStart',200,560);await fast('touchEnd')}a=q;q=await pos(8);ok('double tap dashes',Math.hypot(q[0]-a[0],q[1]-a[1])>.8);

// 3. shop, packs, pets
await p.evaluate(()=>{T.s.coins=1000;T.build();T.step(3)});await p.click('#bshop');await p.click('[data-t=up]');await shot(p,'shop');await p.click('[data-a="up:heart"]');ok('upgrade bought',await p.evaluate(()=>T.s.coins===850&&T.st.hp===4));
await p.click('[data-t=wear]');await shot(p,'outfits');await p.click('[data-a="wear:berry"]');ok('outfit worn',await p.evaluate(()=>T.s.wear==='berry'));
await p.click('[data-t=pack]');await shot(p,'packs');const before=await p.evaluate(()=>T.s.coins);await p.click('[data-a="pack:standard"]');
const r=await p.evaluate(b=>({paid:b-T.s.coins+T.rv.items.filter(i=>i.dup).reduce((s,i)=>s+T.E.DUP[i.tier],0),n:T.rv.items.length,best:T.rv.items[2].tier,kept:JSON.parse(localStorage.getItem('thimble-hollow-1')).owned[T.rv.items[2].id]!==undefined}),before);ok('pack opens',r.n===3&&r.best>=1&&r.kept,JSON.stringify(r));
for(let i=0;i<3;i++){await p.evaluate(()=>{T.advance();for(let i=0;i<120;i++)T.reveal(1/30)});await shot(p,'reveal'+i)}await p.click('#requip').catch(()=>{});ok('pet equipped',await p.evaluate(()=>T.s.pet===T.rv.items[2].id));await p.click('#rnext');ok('back to shop',await p.isVisible('#shop'));await p.click('[data-t=pet]');await shot(p,'pets');await p.click('#shopx');

// 4. every pet: model loads, gadget works; round endings
ok('all pets work',await p.evaluate(()=>{for(const id in T.E.PETS){T.s.owned[id]=2000;T.s.pet=id;T.build();T.P.x=T.L.entry.x;T.P.z=-1;T.step(3);T.gadget();T.step(40)}return Object.keys(T.E.PETS).length}));
ok('knockout loses part of the pouch',await p.evaluate(()=>{T.build();T.P.x=T.L.entry.x;T.P.z=-1;T.step(3);T.L.coins.length=0;let k=0;const n=T.log.length;for(let i=0;i<30;i++)T.L.coins.push({x:T.P.x,z:T.P.z,v:1,y:.5,vx:0,vz:0,vy:0,air:false,hold:0,i:-1});T.step(20);while(T.log.length===n&&k++<4000){const g=T.L.grabs[0];if(g&&T.st.hp>0){g.x=T.P.x;g.z=T.P.z+.8;g.state='chase';g.stun=0;g.path=[];T.L.jam=[]}T.step(1)}const e=T.log.at(-1);return e.end==='out'&&e.lost>0&&e.banked>0}));
ok('odds match the tier chart',await p.evaluate(()=>{const n=T.E.TIERS.map(()=>0),N=60000,sum=T.E.TIERS.reduce((s,t)=>s+t.n,0);for(let i=0;i<N;i++){T.s.dry=0;n[T.pull(0).tier]++}return T.E.TIERS.every((t,i)=>Math.abs(n[i]/N-t.n/sum)<.006)}));
ok('lucky guarantee holds',await p.evaluate(()=>{T.s.dry=0;let run=0,w=0;for(let i=0;i<20000;i++){run=T.pull(0).tier>=T.E.PITY_TIER?0:run+1;w=Math.max(w,run)}return w<=T.E.PITY}));
await p.evaluate(()=>{T.s.round=5;T.build();T.P.x=T.L.entry.x;T.P.z=-1;T.step(3);T.P.z=-4;T.step(14);T.draw(1)});await shot(p,'play');

// 5. balance: 0 beginner, 1 average, 2 cautious
if(process.argv[2]==='balance'){
const play=(seed,skillLvl,rounds)=>p.evaluate(([seed,sk,rounds])=>{let a=seed;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const s=T.s;Object.assign(s,{coins:0,owned:{mossfox:0},pet:'mossfox',decor:0,round:1,best:0,score:0,up:{},bag:{},wear:'classic',closet:['classic'],life:{},goal:{}});T.clear();T.build();const rows=[];let path=[],key='',f=0,ends=0,sim=0;
 while(ends<rounds&&f++<30*60*40){const L=T.L,P=T.P,st=T.st,me=T.cellOf(P.x,P.z);let g;
  if(st.phase=='home'){// spend: cheapest affordable upgrade
   const o=T.E.UPS.filter(u=>(s.up[u.id]||0)<u.max).map(u=>[u.id,u.cost[s.up[u.id]||0]]).sort((a,b)=>a[1]-b[1])[0];if(o&&s.coins>=o[1])T.buy('up',o[0]);
   g=Math.abs(P.x-L.entry.x)>.3?{x:L.entry.x,z:1.5}:{x:L.entry.x,z:-3}}
  else{const seen=L.roofs.map(r=>r.open),D=o=>Math.hypot(o.x-P.x,o.z-P.z);let tgt=null;
   const items=[...L.caps.filter(c=>c.state=='hide'&&seen[c.i]),...L.coins.filter(c=>c.i>=0&&seen[c.i]),...(!L.chest.done&&seen[L.chest.i]?[{x:L.chest.x,z:L.chest.z+1.2}]:[])].sort((a,b)=>D(a)-D(b));
   const leave=st.phase=='open'&&(sk>1||st.hp==1);if(leave)tgt=null;else if(st.need)tgt=st.need;else if(items[0]&&D(items[0])<9)tgt=items[0];
   let cell;if(tgt)cell=T.cellOf(tgt.x,tgt.z);else if(leave)cell=L.end;else{const un=seen.map((v,i)=>v?-1:i).filter(i=>i>=0).sort((a,b)=>T.route(me,a).length-T.route(me,b).length);cell=un.length?un[0]:items[0]?T.cellOf(items[0].x,items[0].z):L.end}
   if(cell==me&&(tgt||cell!=L.end))g=tgt||items[0]||{x:P.x,z:P.z};else if(cell==me)g=Math.abs(P.x-L.exit.x)>.3&&P.z>L.exit.z+.8?{x:L.exit.x,z:L.exit.z+1.5}:{x:L.exit.x,z:L.exit.z-4};
   else{const k=me+'_'+cell;if(key!=k){key=k;path=T.route(me,cell)}if(path.length>1&&Math.hypot(path[0].x-P.x,path[0].z-P.z)<.5)path.shift();g=path[0]}
   const gr=L.grabs.filter(q=>q.state=='chase'&&D(q)<5)[0];if(gr&&sk>0&&f%30<12)g={x:P.x*2-gr.x,z:P.z*2-gr.z};
   if(sk>0&&f%120==0)T.gadget();if(f%140==0)T.doDash();}
  // human slowness: pauses part of the time
  for(const k of 'udlr')T.keys[k]=0;if((f%100)<(sk?88:68)){const dx=g.x-P.x,dz=g.z-P.z;if(dx>.15)T.keys.r=1;if(dx<-.15)T.keys.l=1;if(dz>.15)T.keys.d=1;if(dz<-.15)T.keys.u=1}
  const n=T.log.length;T.step(1);if(T.log.length>n){const e=T.log[T.log.length-1];rows.push([e.round,e.end,Math.round(e.run),e.coins,e.lost,e.banked,e.caught,e.tagged]);ends++;key=''}}
 return{rows,coins:s.coins,up:s.up,spent:T.log.reduce((a,r)=>a+r.spent,0),goal:s.goal,f}},[seed,skillLvl,rounds]);

for(const sk of [0,1,2])for(const seed of [11,57]){const o=await play(seed,sk,14),n=k=>o.rows.filter(r=>r[1]===k).length,av=i=>(o.rows.reduce((s,r)=>s+r[i],0)/o.rows.length).toFixed(0);console.log(['beginner','average ','cautious'][sk],`knocked out ${n('out')}/14, bell ${n('bell')}, door ${n('won')}, banked ${av(5)} a round, spent ${o.spent}`)}}
ok('no page errors',!errs.length,errs.slice(0,4).join(' | '));await b.close();s.close();process.exit(bad?1:0)})()
