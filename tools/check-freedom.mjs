// Browser acceptance; run after npm run build. Requires Node >=22, Chromium and
// playwright-core installed separately for QA. No requests to the public site.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { landmark } from '../src/landmarks.js'
import { ground } from '../src/geo.js'
import { stillLens } from '../src/visitSpots.js'
const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const v=JSON.parse(readFileSync('data/visit-freedom.json'))
const mobile=process.argv.includes('--mobile'), gl=process.argv.includes('--webgl')
const vp = mobile ? {width:390,height:844} : {width:1350,height:875}
const out=resolve(process.env.EVIDENCE || '/tmp/mw37-qa/evidence',vp.width+'-'+(gl?'webgl':'fallback'))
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
  window.__freedomRender=(time)=>{const work=Array.from(q.values());q.clear();const now=time??performance.now();for(const cb of work)cb(now);if(document.body.classList.contains('live'))document.getElementById('world').getContext('webgl2').finish()}
  const p=WebGL2RenderingContext.prototype,get=p.getUniformLocation,set=p.uniformMatrix4fv, view=new WeakSet()
  p.getUniformLocation=function(program,key){const loc=get.call(this,program,key);if(loc&&key==='viewMatrix')view.add(loc);return loc}
  p.uniformMatrix4fv=function(loc,t,a,...rest){if(loc&&view.has(loc)){
    // The river renders a second, reflected camera into a fixed-size texture;
    // shadow passes use their own sizes too. Match the presentation viewport,
    // including the full-size intermediate lighting target (not only the default framebuffer).
    const v=this.getParameter(this.VIEWPORT)
    if(v[0]===0&&v[1]===0&&v[2]===this.drawingBufferWidth&&v[3]===this.drawingBufferHeight)window.__freedomCamera=Array.from(a)
    else window.__freedomAuxView={viewport:Array.from(v),matrix:Array.from(a)}
  }return set.call(this,loc,t,a,...rest)}
})
const errs=[],records=[]
page.on('pageerror',e=>errs.push(e.message))
page.on('console',s=>{if(/Shader Error|VALIDATE_STATUS false/.test(s.text())) errs.push(s.text().slice(0,300))})
const $=s=>page.locator(s), click=async s=>$(s).evaluate(e=>e.click())
const cdp=await page.context().newCDPSession(page)
const tick=(time)=>gl?page.evaluate(t=>window.__freedomRender(t),time):page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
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
// Measure the complete real control and label, not only their anchor. Project all
// clock/shield mesh vertices, including their relief, into the actual host rect.
const hall = landmark('hall',38.91,25.04)
hall.position.set(-58.54,ground(-58.54,382.75),382.75)
hall.rotation.y = -2.66965
hall.updateMatrixWorld(true)
const details = ['hall-clock','hall-crest'].flatMap(name => hall.getObjectsByProperty('name',name))
async function verifyClearance(n,phase) {
 const host=await $('#vSpots').boundingBox(), button=$('[data-spot="'+(n===2?4:2)+'"]')
 const controls=await Promise.all([button.boundingBox(),button.locator('span').boundingBox()])
 assert.ok(controls.every(Boolean),'missing target or label')
 const w=gl?host.width:Math.min(host.width,host.height*1.6), h=gl?host.height:w/1.6
 let camera=stillLens(v.views[n-1].pose)
 if(gl){
   camera=new PerspectiveCamera(Math.min(97,Math.max(55,2*Math.atan(.735/(w/h))*180/Math.PI)),w/h,.18,1370)
   const matrix=await page.evaluate(()=>window.__freedomCamera)
   assert.equal(matrix?.length,16,'actual camera matrix')
   camera.matrixWorldInverse.fromArray(matrix)
   camera.matrixWorld.copy(camera.matrixWorldInverse).invert()
 }
 const local=new Vector3()
 let closest=Infinity
 for (const feature of details) {
   let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
   feature.traverse(mesh=>{
     const pos=mesh.geometry?.attributes.position
     if(!pos)return
     for(let i=0;i<pos.count;i++){
       local.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).project(camera)
       const x=host.x+host.width/2+local.x*w/2,y=host.y+host.height/2-local.y*h/2
       left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
     }
   })
   for (const r of controls) closest=Math.min(closest,Math.hypot(Math.max(0,left-r.x-r.width,r.x-right),Math.max(0,top-r.y-r.height,r.y-bottom)))
 }
 assert(closest>=8,'Clock/shield encroachment: '+closest+' px, '+n+', '+phase)
 log('PASS label AND button clearance from clock/shield: '+n+' '+phase+', '+closest.toFixed(1)+' CSS px')
}
async function pin(n,to){
 await click('[data-camera="'+(n-1)+'"]');await tick()
 const b=$('[data-spot="'+to+'"]')
 await b.waitFor({state:'visible'})
 assert(await b.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}), 'covered pin '+to)
 const r=await b.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2
 await page.evaluate(()=>{window.__freedomEvents=[];for(const t of ['pointerdown','pointerup','click'])document.addEventListener(t,e=>window.__freedomEvents.push([t,e.target.closest('[data-spot]')?.dataset.spot||e.target.id,e.isTrusted]),{once:true,capture:true})})
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.up()
 await page.waitForFunction(n=>Number(new URL(location.href).searchParams.get('angle')||'1')===n,to,{polling:80,timeout:3000}).catch(async e=>{throw new Error('pointer '+JSON.stringify(await page.evaluate(()=>window.__freedomEvents))+' expected '+to+' '+e.message)})
 await assertAngle(to); log('projected pin is visible, hit-tested and follows '+n+' -> '+to)
}
try {
  const {visitFor}=await import(pathToFileURL(resolve('src/visitData.js')));
  const {locations}=await import(pathToFileURL(resolve('src/visitSpots.js')));
  const {surface}=await import(pathToFileURL(resolve('src/geo.js')));
  const visit=visitFor('freedom'); assert.equal(v.views.length,5);
  for (const [i,s] of v.views.entries()) {
    const n=i+1;
    await go('?visit=freedom&angle='+n+'#freedom'); await assertAngle(n);
    assert.equal(await $('#vInside').count(),0);
    await take('angle-'+n+'-day');
    if(n===2||n===4)await verifyClearance(n,'day');
    if(gl&&n===3)for(const t of [31800,139500])await take('angle-3-day-'+t,false,t);
    for(let j=0;j<3&&new URL(page.url()).searchParams.get('time')!=='night';j++)await click('#vTime');
    assert.equal(new URL(page.url()).searchParams.get('time'),'night');await take('angle-'+n+'-night');
    if(n===2||n===4)await verifyClearance(n,'night');
    if(gl&&n===3)for(const t of [31800,139500])await take('angle-3-night-'+t,false,t);
    if(gl){
      const m=await page.evaluate(()=>window.__freedomCamera);
      assert(m?.length===16,'did not observe a GPU view matrix');
      const eye=[0,1,2].map(i=>-(m[4*i]*m[12]+m[4*i+1]*m[13]+m[4*i+2]*m[14]));
      const ep=eye[1]-surface(eye[0],eye[2]);
      assert(Math.abs(ep-1.77)<.02,'non pedestrian Y '+n+' '+JSON.stringify({eye,ep}));
      assert(Math.hypot(eye[0]-s.pose[0],eye[2]-s.pose[1])<.02,'unexpected camera '+eye);
      log('GPU matrix '+n+' eyeXYZ '+eye.map(x=>x.toFixed(3))+'; above surface '+ep.toFixed(3)+' m');
    }
    const f=visit.photos.find(p=>p.photo===s.match);
    assert(f,'missing comparative photo '+s.match);
    await click('#vPair');await $('#vImage').evaluate(e=>e.decode());
    const dims=await $('#vImage').evaluate(e=>[e.naturalWidth,e.naturalHeight]);
    assert(dims[0]>=150&&dims[1]>=140,'photo not usable '+dims);
    assert.equal(await $('#vCredit h3').textContent(),f.title);
    const hrefs=await $('#vCredit a').evaluateAll(xs=>xs.map(x=>x.href));
    assert.deepEqual(hrefs,[new URL(f.source).href,new URL(f.licenseUrl).href]);
    await click('#vReturn'); await assertAngle(n);
    await click('[data-page="sources"]');const urls=await $('.vLinks a').evaluateAll(xs=>xs.map(x=>x.href));
    for(const ss of visit.sources)assert(urls.includes(new URL(ss.url).href),ss.url);
    await click('[data-page="video"]');assert(await $('.vVideos a').count());
    await click('[data-page="story"]'); await assertAngle(n);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    log('PASS direct link '+n+', day/night, paired '+f.title+' '+dims+' + source + licence + return; source/video tabs restore angle.');
    for(const m of locations.freedom?.[n]??[]){await pin(n,m.to);}
  }
  assert(Object.keys(locations.freedom||{}).length,'No pins defined.');
  await go('?view=linden#town-hall'); const before=await frameState();
  await click('#shotPhotos');await click('#freedomDetour'); await assertAngle(1);
  await click('#vClose'); assert.deepEqual(await frameState(),before);log('Guided shot restored: '+JSON.stringify(before));
  await go('?walk=old-town&metres=37.4&back=1#town-hall');
  const trailState=()=>page.evaluate(()=>({url:location.search+location.hash,d:document.getElementById('trailBar').value}))
  let manualEye
  if(gl) {
    const base=await page.evaluate(()=>window.__freedomCamera)
    const x = mobile?165:610, y=mobile?255:320
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+50,y+22,{steps:3});await page.mouse.up();await tick()
    manualEye=await page.evaluate(()=>window.__freedomCamera)
    assert(manualEye?.length===16);assert.notDeepEqual(base,manualEye)
  }
  const old=await trailState(); if(gl)assert(Math.abs(Number(old.d)-37.4)<.02);else assert.equal(Number(old.d),0)
  await click('#trailPhoto');await click('#freedomDetour');await assertAngle(1);await click('#vClose');assert.deepEqual(await trailState(),old);log('same '+(gl?'arbitrary chainage':'published fallback stop')+' restored: '+JSON.stringify(old))
  if(gl){ await tick();assert.deepEqual(await page.evaluate(()=>window.__freedomCamera),manualEye);log('exact WebGL view matrix restored after manual yaw and pitch') }
  if(gl) assert(await $('#world').evaluate(e=>!e.getContext('webgl2').isContextLost()))
  assert.deepEqual(errs,[]);log('PASS '+vp.width+'x'+vp.height+' '+(gl?'WebGL2 (SwiftShader)':'WebGL disabled'))
  writeFileSync(out+'/checks.json',JSON.stringify({viewport:vp,webgl:gl,checks:records,errors:errs},null,2))
} finally {await browser.close()}
