/* Loopback only. CHROME=... MODE=gl|fallback SIZE=mobile|desktop PORT=... node tools/minsk-tiles/check-current-r3.cjs */
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),fs=require('node:fs'),
 {createHash}=require('node:crypto'),A=require('node:assert/strict');
const gl=process.env.MODE==='gl',mobile=process.env.SIZE==='mobile',size=mobile?{width:390,height:844}:{width:1350,height:875},
 id=size.width+'-'+(gl?'webgl':'fallback'),port=process.env.PORT||'8281',host='http://127.0.0.1:'+port,
 dir='docs/minsk-tiles/evidence/r3',sha=b=>createHash('sha256').update(b).digest('hex'),local=q=>host+'/minsk-tiles/index.html?'+(gl?'':'nogl=1&')+q;
const cases=[
 {s:306,tile:0,neighbor:1,dir:1,offset:.65,yaw:23,light:'day'},
 {s:324,tile:1,neighbor:0,dir:-1,offset:-.6,yaw:248,light:'night'},
 {s:630,tile:1,neighbor:2,dir:1,offset:.68,yaw:71,light:'day'},
 {s:650,tile:2,neighbor:1,dir:-1,offset:-.7,yaw:110,light:'night'},
];
fs.mkdirSync(dir,{recursive:true});
async function run(){
 const srv=spawn(process.execPath,['tools/minsk-tiles/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
 const out={id,viewport:size,app:sha(fs.readFileSync('dist/minsk-tiles/app.js')),standalone:sha(fs.readFileSync('dist/index.html')),
  utc:new Date().toISOString(),healthy:null,demo:null,cases:[],pageErrors:[],external:[],passed:false};
 let b;
 try{
  await new Promise((ok,no)=>{srv.stdout.once('data',ok);srv.once('exit',n=>no(Error('Local server '+n)));});
  b=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:gl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']});
  out.chromium=b.version();
  const c=await b.newContext({viewport:size,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
  let f=null;
  await c.route('**/*',async r=>{
   const u=r.request().url();if(!u.startsWith(host+'/')){out.external.push(u);return r.abort();}
   const active=f;if(!active||!active.assets.includes(new URL(u).pathname.split('/').at(-1)))return r.continue();
   active.requests.push(new URL(u).pathname);
   if(active.kind==='404')return r.fulfill({status:404,body:'File missing in local preview'});
   if(active.kind==='json'||active.kind==='png'){
    const hit=await r.fetch(),buf=await hit.body();buf[buf.length-2]^=1;return r.fulfill({response:hit,body:buf});
   }
   return r.continue();
  });
  const p=await c.newPage();p.setDefaultTimeout(100000);p.on('pageerror',e=>out.pageErrors.push(String(e)));
  const el=q=>p.locator(q);
  const draw=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>{tileDemo.render();ok();})));
  const open=async q=>{await p.goto(local(q),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.tileDemo);await p.evaluate(()=>tileDemo.stop());await draw();};
  const snap=async n=>{await p.mouse.move(4,Math.round(size.height*.53));const file=id+'-'+n+'.jpg',buf=await p.screenshot({path:dir+'/'+file,type:'jpeg',quality:77,timeout:120000});return {file,sha:sha(buf)};};
  const state=()=>p.evaluate(()=>{
   const {w,view}=tileDemo,pose=w.pose();
   return {pose,day:w.day,yaw:w.yaw,usable:w.usable(),recovering:w.restoring,saved:w.savedFailure,boundary:w.availableBoundary(),
    tiles:[...w.residentTiles()].map(t=>t.id),features:[...w.features().keys()],
    errors:[...w.errors.values()],canvas2d:view.canvas2d,visual:getComputedStyle(document.querySelector('#scene')).visibility,
    status:document.querySelector('#status').textContent,reason:document.querySelector('#recovery-reason').textContent,
    savedLabel:document.querySelector('#recovery-saved').textContent,borderLabel:document.querySelector('#recovery-boundary').textContent};
  });
  const compact=x=>({...x,featureSHA:sha(JSON.stringify(x.features)),features:x.features.length});
  const same=(x,y)=>{A.deepEqual(x.pose,y.pose);A.deepEqual(x.tiles,y.tiles);A.deepEqual(x.features,y.features);A.equal(x.day,y.day);A.equal(x.yaw,y.yaw);};
  const cdp=await c.newCDPSession(p),X=Math.round(size.width*.65),Y=Math.round(size.height*.65);
  async function realGesture(){
   if(mobile){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:X,y:Y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:X,y:Y-95}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{await p.mouse.move(X,Y);await p.mouse.down();await p.mouse.move(X,Y-95);await p.mouse.up();}
   await draw();return state();
  }
  const retry=async count=>{
   const fcount=f.requests.length;await el('#retry').click();
   await p.waitForFunction(()=>!!tileDemo&&!tileDemo.w.restoring);
   await draw();A(f.requests.length>=fcount+count);return state();
  };
  // Exact R3 demonstration flag plus independently controlled transport below.
  await open('s=650&fault=missing&tile=2');
  const demo=await state();A.equal(demo.canvas2d,!gl);A.equal(demo.usable,false);A.equal(demo.pose.y,null);
  A.deepEqual(demo.tiles,[1]);A.equal(demo.features.length,486);A.equal(demo.visual,'hidden');
  A.match(demo.status,/Камера не установлена/);A.match(demo.reason,/не найден/);A.match(demo.borderLabel,/X=2680/);
  A(await el('#available').isVisible());out.demo={...compact(demo),frame:await snap('demo-650-missing')};
  // The pre-existing 650 m R2 camera must still match a normal approach down to rendered pixels.
  f=null;await open('s=575');
  await p.evaluate(async()=>{const {w}=tileDemo;while(w.s<650-1e-6){if(!w.step(Math.min(2,650-w.s)))throw Error(w.barrier);await w.settle();}w.yaw=110;});
  await draw();const walked=await state(),walkFrame=await snap('academy650-approach');
  await open('s=650.000&yaw=110.000');const direct=await state();
  same(direct,walked);A.equal(direct.features.length,1031);A.deepEqual(direct.tiles,[1,2]);
  out.healthy={walked:compact(walked),direct:compact(direct),walkFrame,linkFrame:await snap('academy650-direct')};
  // Fail the current file on each side of both seams. Real HTTP, no simulation query flags.
  for(const a of cases){
   const query=new URLSearchParams({s:a.s,yaw:a.yaw,offset:a.offset,light:a.light}).toString();
   f=null;await open(query);const ref=await state();A(ref.usable);A.equal(ref.pose.offset,a.offset);
   const good=await snap(a.s+'-healthy');
   for(const kind of ['404','json',...(a.s===650||a.s===630?['png']:[])]){
    f={kind,assets:[(kind==='png'?'surface-':'tile-')+a.tile+(kind==='png'?'.png':'.json')],requests:[]};
    await open(query);const blocked=await state(),tag=a.s+'-'+kind;
    A.deepEqual(blocked.tiles,[a.neighbor]);A.equal(blocked.saved.tile,a.tile);A.equal(blocked.pose.y,null);
    A.equal(blocked.usable,false);A.equal(blocked.visual,'hidden');A.equal(blocked.pose.s,a.s);
    A.match(blocked.reason,kind==='404'?/HTTP 404/:/повреждён/);
    A.match(blocked.savedLabel,new RegExp(String(a.s)));A.match(blocked.borderLabel,/границы/);
    await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowLeft');const idle=await realGesture();
    A.deepEqual(idle.pose,blocked.pose);A.deepEqual(idle.saved,blocked.saved);
    const missingFrame=await snap(tag+'-blocked');
    // Nearest boundary is an explicit choice; only then may the avatar walk on real ground.
    if(mobile)await el('#available').tap();else await el('#available').click();
    await draw();const park=await state();A(park.usable);A.equal(park.visual,'visible');A.equal(park.pose.s,blocked.boundary.s);
    A.equal(park.pose.x,blocked.boundary.x);A.equal(park.pose.z,blocked.boundary.z);A.equal(park.boundary.dir,a.dir);A.equal(park.day,blocked.day);
    A.deepEqual(park.saved,blocked.saved);
    const backed=await realGesture();A((backed.pose.s-park.pose.s)*a.dir>1.9);A(backed.usable);
    const stillBad=await retry(1);A.deepEqual(stillBad.pose,backed.pose);A.deepEqual(stillBad.saved,blocked.saved);A(stillBad.usable);
    const parkedFrame=await snap(tag+'-returned-to-boundary');
    f.kind='healthy';const restored=await retry(1);
    same(restored,ref);A.equal(restored.saved,null);A.equal(restored.usable,true);A(await el('#recovery').isHidden());
    const recoveredFrame=await snap(tag+'-restored');
    out.cases.push({...a,kind,events:f.requests.slice(),blocked:compact(blocked),park:compact(park),
      backed:compact(backed),stillBad:compact(stillBad),restored:compact(restored),frames:{good,missingFrame,parkedFrame,recoveredFrame}});
   }
  }
  // Retry directly from a blocked link, without any relocation.
  f={kind:'404',assets:['tile-1.json','tile-2.json'],requests:[]};await open('s=650&offset=-0.7&yaw=110&light=night');
  const nowhere=await state();A.equal(nowhere.usable,false);A.equal(nowhere.boundary,null);A(await el('#available').isHidden());
  A.match(nowhere.borderLabel,/соседней части пока нет/);
  const noWayBad=await retry(2);A.deepEqual(noWayBad.pose,nowhere.pose);
  f.kind='healthy';const directRecovered=await retry(2);A(directRecovered.usable);A.equal(directRecovered.pose.offset,-.7);
  A.equal(directRecovered.pose.s,650);A.equal(directRecovered.yaw,110);A.equal(directRecovered.day,false);A.equal(directRecovered.features.length,1031);
  out.noNeighbor={before:compact(nowhere),directRecovered:compact(directRecovered),requests:f.requests};
  A.deepEqual(out.pageErrors,[]);A.deepEqual(out.external,[]);out.passed=true;
 }catch(e){out.error=e.stack;throw e;}finally{
  fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify(out,null,2)+'\n');if(b)await b.close();srv.kill();
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
