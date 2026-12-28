// Browser acceptance; run after npm run build. Requires Node >=22, Chromium and
// playwright-core installed separately for QA. No requests to the public site.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const v=JSON.parse(readFileSync('data/visit-vankovich.json'))
const mobile=process.argv.includes('--mobile'), gl=process.argv.includes('--webgl')
const vp = mobile ? {width:390,height:844} : {width:1350,height:875}
const out=resolve(process.env.EVIDENCE || 'dist/manor-evidence',vp.width+'-'+(gl?'webgl':'fallback'))
mkdirSync(out,{recursive:true})
const origin=process.env.TEST_ORIGIN || pathToFileURL(resolve(process.env.VANKOVICH_HTML || 'dist/index.html')).href
const browser=await chromium.launch({executablePath:process.env.CHROME, headless:true, args:gl ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']})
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
  window.__manorRender=()=>{const work=Array.from(q.values());q.clear();const now=performance.now();for(const cb of work)cb(now);if(document.body.classList.contains('live'))document.getElementById('world').getContext('webgl2').finish()}
  const p=WebGL2RenderingContext.prototype,get=p.getUniformLocation,set=p.uniformMatrix4fv, view=new WeakSet()
  p.getUniformLocation=function(program,key){const loc=get.call(this,program,key);if(loc&&key==='viewMatrix')view.add(loc);return loc}
  p.uniformMatrix4fv=function(loc,t,a,...rest){if(loc&&view.has(loc))window.__manorCamera=Array.from(a);return set.call(this,loc,t,a,...rest)}
})
const errs=[],records=[]
page.on('pageerror',e=>errs.push(e.message))
page.on('console',s=>{if(/Shader Error|VALIDATE_STATUS false/.test(s.text())) errs.push(s.text().slice(0,300))})
const $=s=>page.locator(s), click=async s=>$(s).evaluate(e=>e.click())
const cdp=await page.context().newCDPSession(page)
const tick=()=>gl?page.evaluate(()=>window.__manorRender()):page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
async function go(query) {
  await page.goto(origin+query,{waitUntil:'load',timeout:240000})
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
async function take(name,whole=false) {
 await tick()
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
 await page.evaluate(()=>{window.__manorEvents=[];for(const t of ['pointerdown','pointerup','click'])document.addEventListener(t,e=>window.__manorEvents.push([t,e.target.closest('[data-spot]')?.dataset.spot||e.target.id,e.isTrusted]),{once:true,capture:true})})
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.up()
 await page.waitForFunction(n=>Number(new URL(location.href).searchParams.get('angle')||'1')===n,to,{polling:80,timeout:3000}).catch(async e=>{throw new Error('pointer '+JSON.stringify(await page.evaluate(()=>window.__manorEvents))+' expected '+to+' '+e.message)})
 await assertAngle(to); log('projected pin is visible, hit-tested and follows '+n+' -> '+to)
}
try {
  await go('?view=linden#town-hall');const before=await frameState()
  assert(before.url.includes('view=linden'));await click('#shotPhotos');await click('#manorDetour')
  await assertAngle(1)
  const href=new URL(page.url());assert.equal(href.hash,'#vankovich'); log('Town Hall street-camera entry: '+JSON.stringify(before))
  assert.equal(await $('#vInside').count(),0)
  for (const [i,s] of v.views.entries()) {
    await click('[data-camera="'+i+'"]'); await assertAngle(i+1)
    await take('angle-'+(i+1)+'-day',false)
    if(i===1)await take('whole-day',true)
    for(let j=0;j<3&&!new URL(page.url()).searchParams.has('time');j++)await click('#vTime')
    for(let j=0;j<3&&new URL(page.url()).searchParams.get('time')!=='night';j++)await click('#vTime')
    assert.equal(new URL(page.url()).searchParams.get('time'),'night');await take('angle-'+(i+1)+'-night')
    if(i===1)await take('whole-night',true)
    await click('[data-page="sources"]'); assert(await $('#vBody a[href*="knihi-online.com"]').count());await click('[data-page="story"]');await assertAngle(i+1);await click('#vPair');await $('#vImage').evaluate(e=>e.decode())
    const [w,h]=await $('#vImage').evaluate(e=>[e.naturalWidth,e.naturalHeight]);assert(w>150&&h>140)
    assert(await $('#vCredit a[href*="commons.wikimedia.org"]').count());assert(await $('#vCredit a[href*="creativecommons.org"]').count())
    await click('#vReturn');await assertAngle(i+1);await click('#vTime')
    assert.equal(new URL(page.url()).searchParams.get('time'),null)
    log('angle '+(i+1)+' '+s.title+': day/night rendered, source credit + license, same comparison returned')
  }
  await pin(1,2);await pin(2,3);await pin(3,4);await pin(5,3)
  await click('[data-page="sources"]'); assert(await $('#vBody a[href*="knihi-online.com"]').count())
  await click('[data-page="video"]'); assert(await $('.vVideos a').count())
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await click('#vClose');assert.deepEqual(await frameState(),before);log('same excursion shot + position '+JSON.stringify(before))
  await go('?walk=old-town&metres=37.4&back=1#town-hall')
  const trailState=()=>page.evaluate(()=>({url:location.search+location.hash,d:document.getElementById('trailBar').value}))
  let manualEye
  if(gl) {
    const base=await page.evaluate(()=>window.__manorCamera)
    const x = mobile?165:610, y=mobile?255:320
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+50,y+22,{steps:3});await page.mouse.up();await tick()
    manualEye=await page.evaluate(()=>window.__manorCamera)
    assert(manualEye?.length===16);assert.notDeepEqual(base,manualEye)
  }
  const old=await trailState(); if(gl)assert(Math.abs(Number(old.d)-37.4)<.02);else assert.equal(Number(old.d),0)
  await click('#trailPhoto');await click('#manorDetour');await assertAngle(1);await click('#vClose');assert.deepEqual(await trailState(),old);log('same '+(gl?'arbitrary chainage':'published fallback stop')+' restored: '+JSON.stringify(old))
  if(gl){ await tick();assert.deepEqual(await page.evaluate(()=>window.__manorCamera),manualEye);log('exact WebGL view matrix restored after manual yaw and pitch') }
  if(gl) assert(await $('#world').evaluate(e=>!e.getContext('webgl2').isContextLost()))
  assert.deepEqual(errs,[]);log('PASS '+vp.width+'x'+vp.height+' '+(gl?'WebGL2 (SwiftShader)':'WebGL disabled'))
  writeFileSync(out+'/checks.json',JSON.stringify({viewport:vp,webgl:gl,checks:records,errors:errs},null,2))
} finally {await browser.close()}
