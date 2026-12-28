// Browser acceptance; run after npm run build. Requires Node >=22, Chromium and
// playwright-core installed separately for QA. No requests to the public site.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const v=JSON.parse(readFileSync('data/visit-gostiny-dvor.json'))
const mobile=process.argv.includes('--mobile'), gl=process.argv.includes('--webgl')
const vp = mobile ? {width:390,height:844} : {width:1350,height:875}
const out=resolve(process.env.EVIDENCE || '/tmp/mw39QA/evidence',vp.width+'-'+(gl?'webgl':'fallback'))
mkdirSync(out,{recursive:true})
const origin=process.env.TEST_ORIGIN || pathToFileURL(resolve(process.env.MW_HTML || 'dist/index.html')).href
const browser=await chromium.launch({executablePath:process.env.CHROME, headless:true, args:gl ? ['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--no-sandbox','--no-zygote','--disable-webgl']})
const page=await browser.newPage({viewport:vp,reducedMotion:'reduce',deviceScaleFactor:1})
page.setDefaultTimeout(120000)
// Observe the matrix sent to WebGL, without adding any test hook to the app.
if(gl) await page.addInitScript(() => {
  // Step the unmodified app's own RAF callbacks for each tested state. This
  // avoids queuing hundreds of unrelated animated frames on software GPUs.
  // CSS layout, the original renderer, camera, framebuffer and UI stay live.
  let serial=0;const q=new Map()
  window.requestAnimationFrame=f=>{const id=++serial;q.set(id,f);return id}
  window.cancelAnimationFrame=id=>q.delete(id)
  window.__gostinyRender=(time)=>{const work=Array.from(q.values());q.clear();const now=time??performance.now();for(const cb of work)cb(now);if(document.body.classList.contains('live'))document.getElementById('world').getContext('webgl2').finish()}
  const p=WebGL2RenderingContext.prototype,get=p.getUniformLocation,set=p.uniformMatrix4fv, view=new WeakSet(), proj=new WeakSet()
  p.getUniformLocation=function(program,key){const loc=get.call(this,program,key);if(loc&&key==='viewMatrix')view.add(loc);if(loc&&key==='projectionMatrix')proj.add(loc);return loc}
  p.uniformMatrix4fv=function(loc,t,a,...rest){if(loc&&(view.has(loc)||proj.has(loc))){
    // The river renders a second, reflected camera into a fixed-size texture;
    // shadow passes use their own sizes too. Match the presentation viewport,
    // including the full-size intermediate lighting target (not only the default framebuffer).
    const v=this.getParameter(this.VIEWPORT)
    if(v[0]===0&&v[1]===0&&v[2]===this.drawingBufferWidth&&v[3]===this.drawingBufferHeight){if(view.has(loc))window.__gostinyCamera=Array.from(a);else window.__gostinyProjection=Array.from(a)}
    else window.__gostinyAuxView={viewport:Array.from(v),matrix:Array.from(a)}
  }return set.call(this,loc,t,a,...rest)}
})
const errs=[],records=[],geometry=[],external=[]; page.on("request",r=>{const u=new URL(r.url());if(/^https?:$/.test(u.protocol)&&!["localhost","127.0.0.1"].includes(u.hostname))external.push(r.url())})
page.on('pageerror',e=>errs.push(e.message))
page.on('console',s=>{if(/Shader Error|VALIDATE_STATUS false/.test(s.text())) errs.push(s.text().slice(0,300))})
const $=s=>page.locator(s)
async function click(s){
  const handle=$(s);await handle.waitFor({state:'visible'});
  const box=await handle.evaluate(e=>{e.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();const l=Math.max(0,r.x),t=Math.max(0,r.y),rr=Math.min(innerWidth,r.right),bb=Math.min(innerHeight,r.bottom);for(const k of [[.5,.5],[.3,.5],[.7,.5],[.5,.3],[.5,.7],[.2,.2],[.8,.8]]){const x=l+(rr-l)*k[0],y=t+(bb-t)*k[1];if(rr>l&&bb>t&&e.contains(document.elementFromPoint(x,y)))return{x,y}}return{html:e.outerHTML.slice(0,160),box:[r.x,r.y,r.width,r.height],occluding:document.elementFromPoint((l+rr)/2,(t+bb)/2)?.outerHTML.slice(0,100)}})
  assert(Number.isFinite(box.x),'cannot physically click '+s+' '+JSON.stringify(box));await page.mouse.click(box.x,box.y)
}
const cdp=await page.context().newCDPSession(page)
const tick=(time)=>gl?page.evaluate(t=>window.__gostinyRender(t),time):page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
async function go(query) {
  console.log('OPEN',query);await page.goto(origin+query,{waitUntil:'load',timeout:240000})
  if(gl) for(let i=0;i<12;i++){
    if(await page.evaluate(()=>document.getElementById('loading')?.hidden)) break
    await tick()
  }
  await $('#loading').waitFor({state:'hidden'}); if(!gl) await tick()
  assert.equal(await page.locator('body').evaluate(e=>e.classList.contains('live')),gl)
}
function log(msg){console.log(msg);records.push(msg)}
const frameState=()=>page.evaluate(()=>({url:location.search+location.hash,shot:document.getElementById('shotTitle').textContent,progress:document.getElementById('shotProgress').style.transform,playing:document.getElementById('playShot').getAttribute('aria-label')}))
async function assertAngle(n){
 assert.equal(await page.evaluate(()=>Number(new URL(location.href).searchParams.get('angle')||'1')),n)
 assert.equal(await $('#vTitle').textContent(),v.views[n-1].title)
 assert.equal(await $('#vImage').isHidden(),gl)
}
async function take(name,whole=false,time) {
 await tick(time)
 if(!gl) await $('#vImage').evaluate(e=>e.decode())
 const opts={path:out+'/'+name+'.jpg',type:'jpeg',quality:82,timeout:100000}
 if(process.argv.includes('--verify-captured') && existsSync(opts.path)){console.log('verified previously captured '+name);return}
 if(!gl){if(whole) await page.screenshot(opts);else await $('#vStage').screenshot(opts);return}
 const clip = whole ? {x:0,y:0,width:vp.width,height:vp.height} : await $('#vStage').evaluate(e=>{const {x,y,width,height}=e.getBoundingClientRect();return{x,y,width,height}})
 const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:82,fromSurface:true,clip:{...clip,scale:1}})
 writeFileSync(opts.path,Buffer.from(data,'base64'));console.log('CAPTURE '+name)
}
async function pin(n,to){
 await click('[data-camera="'+(n-1)+'"]');await tick()
 const b=$('[data-spot="'+to+'"]')
 await b.waitFor({state:'visible'})
 assert(await b.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}), 'covered pin '+to)
 const r=await b.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2
 await page.evaluate(()=>{window.__gostinyEvents=[];for(const t of ['pointerdown','pointerup','click'])document.addEventListener(t,e=>window.__gostinyEvents.push([t,e.target.closest('[data-spot]')?.dataset.spot||e.target.id,e.isTrusted]),{once:true,capture:true})})
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.up()
 await page.waitForFunction(n=>Number(new URL(location.href).searchParams.get('angle')||'1')===n,to,{polling:80,timeout:3000}).catch(async e=>{throw new Error('pointer '+JSON.stringify(await page.evaluate(()=>window.__gostinyEvents))+' expected '+to+' '+e.message)})
 await assertAngle(to); log('projected pin is visible, hit-tested and follows '+n+' -> '+to)
}
try {
  const {visitFor}=await import(pathToFileURL(resolve('src/visitData.js')));
  const {locations,stillLens}=await import(pathToFileURL(resolve('src/visitSpots.js')));
  const {surface}=await import(pathToFileURL(resolve('src/geo.js')));
  const visit=visitFor('gostiny-dvor'); assert.equal(v.views.length,5);
  for (const [i,s] of v.views.entries()) {
    const n=i+1;
    if(process.env.SUBSET && !process.env.SUBSET.split(',').map(Number).includes(n))continue;
    await go('?visit=gostiny-dvor&angle='+n+'#gostiny-dvor'); await assertAngle(n);
    assert.equal(await $('#vInside').count(),0);
    assert.notEqual(new URL(page.url()).searchParams.get('time'),'night');assert((await $('#vTime').getAttribute('aria-label')).includes('День'));
    await take('angle-'+n+'-day',false,4200);

    if(gl&&[3,4,5].includes(n))for(const t of [31800,139500])await take('angle-'+n+'-day-'+t,false,t);
    // replaceState is synchronous in the document, while Playwright's cached
    // page.url() can lag its CDP navigation event. Observe each real click and
    // light control within the same document; never advance past night.
    for(let j=0;j<3;j++){
      const before=await $('#vTime').getAttribute('aria-label');
      if(before.includes('Ночь'))break;
      await click('#vTime');
      await page.waitForFunction(old=>document.getElementById('vTime').getAttribute('aria-label')!==old,before,{polling:50,timeout:12000});
    }
    assert.equal(await page.evaluate(()=>new URL(location.href).searchParams.get('time')),'night');assert((await $('#vTime').getAttribute('aria-label')).includes('Ночь'));await take('angle-'+n+'-night',false,4200);

    if(gl&&[3,4,5].includes(n))for(const t of [31800,139500])await take('angle-'+n+'-night-'+t,false,t);
    if(gl){
      const m=await page.evaluate(()=>window.__gostinyCamera);
      assert(m?.length===16,'did not observe a GPU view matrix');
      const eye=[0,1,2].map(i=>-(m[4*i]*m[12]+m[4*i+1]*m[13]+m[4*i+2]*m[14]));
      const ep=eye[1]-surface(eye[0],eye[2]);
      assert(Math.abs(ep-1.77)<.02,'non pedestrian Y '+n+' '+JSON.stringify({eye,ep}));
      assert(Math.hypot(eye[0]-s.pose[0],eye[2]-s.pose[1])<.02,'unexpected camera '+eye);
      const tt=s.pose.slice(3),dx=tt[0]-eye[0],dy=surface(tt[0],tt[1])+tt[2]-eye[1],dz=tt[1]-eye[2],L=Math.hypot(dx,dy,dz);
      const dot=(-m[2]*dx-m[6]*dy-m[10]*dz)/L, mismatch=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;
      assert(mismatch<.20,'camera points away from authored subject: '+mismatch);
      const ui=await page.evaluate(()=>Array.from(document.querySelectorAll('#vStage,.vSpot,.vSpot span,.vCaption,.vTop>button,.vTop div>button,.vTools')).map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return{el:el.id||el.className,text:el.classList.contains('vSpot')?el.textContent:'',x,y,width,height}}));
      geometry.push({n,eye,direction:[-m[2],-m[6],-m[10]],aimErrorDegrees:mismatch,presentationMatrix:m,projection:await page.evaluate(()=>window.__gostinyProjection),ui});
      log('GPU matrix '+n+' eyeXYZ '+eye.map(x=>x.toFixed(3))+'; above surface '+ep.toFixed(3)+' m');
    }
    if(!gl) {
      const c=stillLens(s.pose),ui=await page.evaluate(()=>Array.from(document.querySelectorAll('#vStage,.vSpot,.vSpot span,.vCaption,.vTop>button,.vTop div>button,.vTools')).map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return{el:el.id||el.className,text:el.classList.contains('vSpot')?el.textContent:'',x,y,width,height}}));
      const stage=ui.find(x=>x.el==='vStage'),w=Math.min(stage.width,stage.height*1.6),h=w/1.6;
      geometry.push({n,poster:{x:stage.x+(stage.width-w)/2,y:stage.y+(stage.height-h)/2,width:w,height:h},projection:c.projectionMatrix.toArray(),presentationMatrix:c.matrixWorldInverse.toArray(),ui});
    }
    const f=visit.photos.find(p=>p.photo===s.match);
    assert(f,'missing comparative photo '+s.match);
    await click('#vPair');await $('#vImage').evaluate(e=>e.decode());
    const dims=await $('#vImage').evaluate(e=>[e.naturalWidth,e.naturalHeight]);
    assert(dims[0]>=150&&dims[1]>=140,'photo not usable '+dims);
    assert.equal(await $('#vCredit h3').textContent(),f.title);
    const visibleCredit=await $('#vCredit').innerText();assert(visibleCredit.includes(f.credit) && visibleCredit.includes(f.license),'incomplete displayed attribution');
    const hrefs=await $('#vCredit a').evaluateAll(xs=>xs.map(x=>x.href));
    assert.deepEqual(hrefs,[new URL(f.source).href,new URL(f.licenseUrl).href]);
    await take('photo-'+n);
    await click('#vReturn'); await assertAngle(n);
    await click('[data-page="sources"]');const urls=await $('.vLinks a').evaluateAll(xs=>xs.map(x=>x.href));
    for(const ss of visit.sources)assert(urls.includes(new URL(ss.url).href),ss.url);
    await click('[data-page="video"]');assert(await $('.vVideos a').count());
    await click('[data-page="story"]'); await assertAngle(n);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    log('PASS direct link '+n+', day/night, paired '+f.title+' '+dims+' + source + licence + return; source/video tabs restore angle.');
    for(const m of locations['gostiny-dvor']?.[n]??[]){await pin(n,m.to);}
  }
  assert(Object.keys(locations['gostiny-dvor']||{}).length,'No pins defined.');
  if(process.env.SKIP_RETURN) { writeFileSync(out+'/checks.json',JSON.stringify({viewport:vp,webgl:gl,checks:records,geometry,errors:errs,external},null,2));assert.deepEqual(errs,[]);process.exitCode=0; } else {
  await go('?view=linden#town-hall'); const before=await frameState();
  await click('#shotPhotos');await click('#gostinyDetour'); await assertAngle(1);
  await click('#vClose'); assert.deepEqual(await frameState(),before);log('Guided shot restored: '+JSON.stringify(before));
  await go('?walk=old-town&metres=37.4&back=1#town-hall');
  const trailState=()=>page.evaluate(()=>({url:location.search+location.hash,d:document.getElementById('trailBar').value}))
  let manualEye
  if(gl) {
    const base=await page.evaluate(()=>window.__gostinyCamera)
    const x = mobile?165:610, y=mobile?255:320
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+50,y+22,{steps:3});await page.mouse.up();await tick()
    manualEye=await page.evaluate(()=>window.__gostinyCamera)
    assert(manualEye?.length===16);assert.notDeepEqual(base,manualEye)
  }
  const old=await trailState(); if(gl)assert(Math.abs(Number(old.d)-37.4)<.02);else assert.equal(Number(old.d),0)
  await click('#trailPhoto');await click('#gostinyDetour');await assertAngle(1);await click('#vClose');assert.deepEqual(await trailState(),old);log('same '+(gl?'arbitrary chainage':'published fallback stop')+' restored: '+JSON.stringify(old))
  if(gl){ await tick();assert.deepEqual(await page.evaluate(()=>window.__gostinyCamera),manualEye);log('exact WebGL view matrix restored after manual yaw and pitch') }
  if(!gl && !mobile) {
   const {visits}=await import(pathToFileURL(resolve('src/visitData.js')));
   for(const oldId of ['station','gates','red-church','town-hall','opera']) {
    const oldVisit=visits.find(v=>v.id===oldId);assert(oldVisit);
    const n=oldVisit.views.length;
    await go('?visit='+oldId+'&angle='+n+'#'+oldId); assert.equal(await $('#vTitle').textContent(),oldVisit.views[n-1].title);
    await $('#vImage').evaluate(e=>e.decode()); log('legacy URL and final-angle image OK: '+oldId+' '+n)
   }
  }
  if(gl) assert(await $('#world').evaluate(e=>!e.getContext('webgl2').isContextLost()))
  assert.deepEqual(errs,[]);assert.deepEqual(external,[]);log('PASS '+vp.width+'x'+vp.height+' '+(gl?'WebGL2 (SwiftShader)':'WebGL disabled'))
  writeFileSync(out+'/checks.json',JSON.stringify({viewport:vp,webgl:gl,checks:records,geometry,errors:errs,external},null,2))
  }
} catch(e) {writeFileSync(out+'/failure.json',JSON.stringify({error:e.stack,viewport:vp,webgl:gl,url:page.url(),checks:records,geometry,errors:errs,external},null,2));throw e} finally {await browser.close()}
