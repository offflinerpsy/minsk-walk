/* Real UI inputs and HTTP-fault interception on loopback. CHROME=... MODE=gl|fallback SIZE=mobile|desktop PORT=... */
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),fs=require('node:fs'),
 {createHash}=require('node:crypto'),A=require('node:assert/strict');
const gl=process.env.MODE==='gl',mobile=process.env.SIZE==='mobile',size=mobile?{width:390,height:844}:{width:1350,height:875},
 id=size.width+'-'+(gl?'webgl':'fallback'),port=process.env.PORT||'8238',host='http://127.0.0.1:'+port,
 dir='docs/minsk-tiles/evidence/r2',sha=b=>createHash('sha256').update(b).digest('hex'),local=(s='')=>host+'/minsk-tiles/index.html?'+(gl?'':'nogl=1&')+s,
 seams=[{x:2400,s:311.721875},{x:2680,s:643.874180}];
fs.mkdirSync(dir,{recursive:true});
async function run(){
 const srv=spawn(process.execPath,['tools/minsk-tiles/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
 const out={id,viewport:size,app:sha(fs.readFileSync('dist/minsk-tiles/app.js')),baseline:sha(fs.readFileSync('dist/index.html')),
  utc:new Date().toISOString(),pairs:[],frames:[],faults:[],errors:[],external:[],passed:false};
 let b;try{
 await new Promise((ok,no)=>{srv.stdout.once('data',ok);srv.once('exit',code=>no(Error('Local server '+code)));});
 b=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:gl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']});
 out.chromium=b.version();
 const c=await b.newContext({viewport:size,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile}),
 p=await c.newPage();p.setDefaultTimeout(100000);p.on('pageerror',e=>out.errors.push(String(e)));
 let fault=null;
 await c.route('**/*',async route=>{
  const u=route.request().url();if(!u.startsWith(host+'/')){out.external.push(u);return route.abort();}
  const f=fault;if(!f||!u.endsWith(f.asset))return route.continue();
  f.observed++;f.arrived();if(f.kind==='404')return route.fulfill({status:404,body:'Not present'});
  if(f.kind==='delay'){await f.gate;return route.continue();}
  const r=await route.fetch(),buf=await r.body();buf[buf.length-2]^=1;return route.fulfill({response:r,body:buf});
 });
 const read=()=>p.evaluate(()=>{const {w,view}=tileDemo;const pose=w.pose();return {pose,day:w.day,canvas2d:view.canvas2d,tiles:[...w.residentTiles()].map(t=>t.id),features:[...w.features().keys()],triangles:view.tri?.length??0,barrier:w.barrier||'',time:performance.now()};});
 const move=async function({s,yaw,side=0}){
  await p.evaluate(async({s,yaw,side})=>{
   const d=tileDemo,w=d.w;w.yaw=yaw;
   while(Math.abs(w.s-s)>1e-6){if(!w.step(Math.sign(s-w.s)*Math.min(2,Math.abs(s-w.s))))throw Error(w.barrier);await w.settle();}
   if(side&&!w.step(0,side))throw Error(w.barrier);
   w.schedule();await w.settle();d.render();
  },{s,yaw,side});
 };
 const pause=()=>p.evaluate(()=>new Promise(ok=>{requestAnimationFrame(()=>{tileDemo.render();ok(performance.now());});}));
 const open=async address=>{await p.goto(address,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.tileDemo);await p.evaluate(()=>tileDemo.stop());await pause();};
 const snap=async (name)=>{await p.mouse.move(4,Math.round(size.height*.54));const f=id+'-'+name+'.jpg',data=await p.screenshot({path:dir+'/'+f,type:'jpeg',quality:75,timeout:120000});return {file:f,sha:sha(data)};};
 const {width,height}=size,X=Math.round(width*.53),Y=Math.round(height*.64),cdp=await c.newCDPSession(p);
 const down=(y)=>mobile?cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:X,y}]}):p.mouse.move(X,y).then(()=>p.mouse.down());
 const drag=(y)=>mobile?cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:X,y}]}):p.mouse.move(X,y);
 const up=()=>mobile?cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):p.mouse.up();
 async function swipe(distance=120){await down(Y);await drag(Y-distance);await up();await pause();return read();}
 const brief=v=>({pose:v.pose,day:v.day,canvas2d:v.canvas2d,tiles:v.tiles,features:v.features.length,featureIds:sha(JSON.stringify(v.features)),triangles:v.triangles,barrier:v.barrier,time:v.time});
 // A verbatim old deep link and real approaches from opposite sides of both seams, using signed movement.
 for(const scene of [{name:'academy650',s:650,seed:575,yaw:110,side:0,offsetCase:false},
 ...seams.flatMap(e=>[-1,1].map(side=>({name:e.x+(side<0?'-west':'-east'),s:e.s+side*5,seed:e.s+side*110,yaw:side<0?0:180,side:side*.7,offsetCase:true})))]) {
  for(const light of ['day','night']){
   await open(local('s='+scene.seed+'&light='+light));await move(scene);
   const approach=await read();A.equal(approach.canvas2d,!gl);A.equal(approach.tiles.length,2);
   const before=await snap(scene.name+'-'+light+'-approach');
   let href;
   if(scene.offsetCase){
    await p.locator('#help').click();href=await p.locator('#same').getAttribute('href');
    A.equal(Number(new URL(href,host).searchParams.get('offset')),approach.pose.offset);
    await p.locator('#close').click();
   }else href='?s=650.000&yaw=110.000&light='+light+(gl?'':'&nogl=1');
   await open(new URL(href,local()).href);const direct=await read();
   // Compare pose, exact loaded/rendered record set and its deterministic bake.
   A.deepEqual(direct.pose,approach.pose);A.equal(direct.day,approach.day);
   A.deepEqual(direct.tiles,approach.tiles);A.deepEqual(direct.features,approach.features);A.equal(direct.triangles,approach.triangles);
   if(!scene.offsetCase)A.equal(direct.features.length,1031);
   const after=await snap(scene.name+'-'+light+'-direct');
   await p.locator('#turn').click();await pause();const reversed=await read();
   A.deepEqual(reversed.features,direct.features);A.deepEqual(reversed.tiles,direct.tiles);
   A.equal((reversed.pose.heading-direct.pose.heading+360)%360,180);
   await p.locator('#turn').click();await pause();const same=await read();A.deepEqual(same.pose,direct.pose);
   out.pairs.push({scene:scene.name,light,href,approach:brief(approach),direct:brief(direct),before,after,sameImageBytes:before.sha===after.sha});
  }
 }
 // Actual keyboard lateral movement, then reload the UI's share link and preserve illuminated pose.
 for(const key of ['a','d']){
  await open(local('s=454.882&light=night'));await p.evaluate(()=>tileDemo.resume());
  const keyStart=await read(),sign=key==='a'?-1:1;await p.keyboard.down(key);
  await p.waitForFunction(({off,sign})=>(tileDemo.w.offset-off)*sign>.085,{off:keyStart.pose.offset,sign},{timeout:15000});
  await p.keyboard.up(key);await p.evaluate(()=>tileDemo.stop());await pause();
  const a=await read();await p.locator('#help').click();const href=await p.locator('#same').getAttribute('href');
  await open(new URL(href,local()).href);const d=await read();A.deepEqual(d.pose,a.pose);A.equal(d.day,false);
  out.pairs.push({scene:'keyboard-'+key,href,approach:brief(a),direct:brief(d)});
 }
 // Each reported frame contains one actual input increment, one rAF, then the sampled camera.
 for(const seam of seams)for(const sign of [1,-1]){
  await open(local('s='+(seam.s-sign*1.8)+(sign<0?'&yaw=180':'')));
  const steps=[],start=await read();let at=Y,prev=start;await down(at);
  for(let n=0;n<15;n++){
   at-=8;await drag(at);const time=await pause(),next=await read(),jump=Math.abs(next.pose.s-prev.pose.s);
   A(jump>0&&jump<=.241);A((next.pose.s-prev.pose.s)*sign>0);steps.push({ev:'advance',time,s:next.pose.s,x:next.pose.x,y:next.pose.y,z:next.pose.z,heading:next.pose.heading,tile:next.tiles,step:jump});prev=next;
  }
  await up();A((start.pose.x-seam.x)*(prev.pose.x-seam.x)<0);
  const paused=[await pause(),await pause(),await pause()];A.deepEqual((await read()).pose,prev.pose);
  await p.locator('#turn').click();await pause();const turn=await read();A.equal(turn.pose.s,prev.pose.s);
  A.equal((turn.pose.heading-prev.pose.heading+360)%360,180);const back=await swipe(8);
  A((back.pose.s-turn.pose.s)*sign<0);
  out.frames.push({seam:seam.x,sign,device:mobile?'CDP touch':'mouse pointer',start:brief(start),steps,paused,turn:brief(turn),back:brief(back)});
 }
 // Faults hit actual HTTP resources; no query string flags or speculative requested access.
 for(const [i,seam] of seams.entries())for(const sign of [1,-1])for(const kind of ['404','json-bytes','surface-bytes','delay']){
  const bad=sign>0?i+1:i;let release,arrived;const observed=new Promise(r=>arrived=r);
  fault={kind,asset:kind==='surface-bytes'?'/surface-'+bad+'.png':'/tile-'+bad+'.json',observed:0,arrived,gate:new Promise(r=>release=r)};
  await open(local('s='+(seam.s-sign*125)+(sign<0?'&yaw=180':'')));
  const stopped=await p.evaluate(async ({bound,isDelay})=>{
   const d=tileDemo,w=d.w;
   for(let i=0;i<800;i++){if(!w.move(.25))break;if(Math.abs(w.pose().x-bound)<.05)break;}
   if(!isDelay)await w.settle();d.render();return {events:w.events.slice(),p:w.pose()};
  },{bound:seam.x,isDelay:kind==='delay'});
  let timer;try{await Promise.race([observed,new Promise((_,no)=>{timer=setTimeout(()=>no(Error('Not requested: '+fault.asset)),25000);})]);}finally{clearTimeout(timer);}
  A(fault.observed>=1);A((seam.x-stopped.p.x)*sign>0);
  const entry=await read(),blocked=await swipe();
  A.deepEqual(blocked.pose,entry.pose);A.match(blocked.barrier,/участ(?:ок|ка)/);
  await p.locator('#turn').click();await pause();const turned=await read(),retreat=await swipe();
  A((retreat.pose.s-turned.pose.s)*sign<0);A(Math.abs(retreat.pose.s-turned.pose.s)>=1.99);
  if(kind==='delay'){
   // Leave the prefetch band before allowing response; the old read may not reinsert its tile.
   await p.evaluate(()=>{const w=tileDemo.w;for(let i=0;i<65;i++){if(!w.move(2))throw Error(w.barrier);}});
  }
  release();const final=await p.evaluate(async()=>{const w=tileDemo.w;await w.settle();return {pose:w.pose(),events:w.events.slice(),tiles:[...w.loaded.keys()],errors:[...w.errors.values()]};});
  A(!final.tiles.includes(bad));if(kind==='delay')A(final.events.some(e=>e[0]==='discard'&&e[1]===bad));
  else A(final.errors.some(e=>(kind==='404'?/HTTP 404/:kind==='json-bytes'?/Контрольная сумма/:/Повреждено покрытие/).test(e)));
  out.faults.push({seam:seam.x,sign,kind,asset:fault.asset,observed:fault.observed,entry:brief(entry),blocked:brief(blocked),retreat:brief(retreat),final});fault=null;
 }
 A.deepEqual(out.errors,[]);A.deepEqual(out.external,[]);out.passed=true;
 }catch(e){out.error=e.stack;throw e;}finally{fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify(out,null,2)+'\n');if(b)await b.close();srv.kill();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
