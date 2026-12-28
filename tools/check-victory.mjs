// Browser acceptance; run after npm run build. Requires Node >=22, Chromium and
// playwright-core installed separately for QA. No requests to the public site.
import { checkWideDetail } from './check-victory-detail.mjs'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync, existsSync, createReadStream } from 'node:fs'
import { resolve, dirname, extname, sep } from 'node:path'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const v=JSON.parse(readFileSync('data/visit-victory.json'))
const mobile=process.argv.includes('--mobile'), gl=process.argv.includes('--webgl')
const vp = mobile ? {width:390,height:844} : {width:1350,height:875}
const out=resolve(process.env.EVIDENCE || 'dist/victory-evidence',vp.width+'-'+(gl?'webgl':'fallback'))
mkdirSync(out,{recursive:true})
// Serve from loopback: local file:// blocks WebGL texture upload for the
// split site's otherwise valid images and would produce black skies in proof.
const entry=resolve(process.env.VICTORY_HTML || 'dist/index.html'), dir=dirname(entry)
const mime={'.jpg':'image/jpeg','.webp':'image/webp','.html':'text/html;charset=utf-8'}
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1').pathname
 const f=u==='/' ? entry : resolve(dir,'.'+u)
 if(!(f===entry || (f.startsWith(dir+sep+'public'+sep) && ['.webp','.jpg'].includes(extname(f)))) || !existsSync(f)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':mime[extname(f)]});createReadStream(f).pipe(res)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const origin='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME, headless:true, args:gl ? ['--disable-dev-shm-usage','--disable-features=BackForwardCache','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']})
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
  window.__victoryRender=()=>{const work=Array.from(q.values());q.clear();const now=performance.now();for(const cb of work)cb(now);if(document.body.classList.contains('live'))document.getElementById('world').getContext('webgl2').finish()}
  const p=WebGL2RenderingContext.prototype,get=p.getUniformLocation,set=p.uniformMatrix4fv, view=new WeakSet()
  window.__victorySkies=new Set()
  for(const op of ['texImage2D','texSubImage2D']){
    const upload=p[op]
    p[op]=function(...args){
      const result=upload.apply(this,args),image=args.at(-1)
      if(image instanceof HTMLImageElement && image.naturalWidth>0){
        for(const name of ['sky.jpg','evening.jpg'])
          if(image.currentSrc.endsWith('/'+name) || (typeof ASSETS!=='undefined' && image.currentSrc===ASSETS[name]))
            window.__victorySkies.add(name)
      }
      return result
    }
  }
  p.getUniformLocation=function(program,key){const loc=get.call(this,program,key);if(loc&&key==='viewMatrix')view.add(loc);return loc}
  p.uniformMatrix4fv=function(loc,t,a,...rest){// The river occasionally renders a mirrored auxiliary camera with negative up.
    // Track the upright, roll-free world view, not that auxiliary draw call
    // or the origin-centred fullscreen quad. This walk never rolls/inverts the eye.
    if(loc&&view.has(loc)&&a[5]>0&&Math.abs(a[4])<1e-5&&Math.abs(a[12])+Math.abs(a[14])>20)window.__victoryCamera=Array.from(a).map(v=>+v.toFixed(5));return set.call(this,loc,t,a,...rest)}
})
const errs=[],records=[]
page.on('pageerror',e=>errs.push(e.message))
page.on('console',s=>{if(/Shader Error|VALIDATE_STATUS false/.test(s.text())) errs.push(s.text().slice(0,300))})
const $=s=>page.locator(s), click=async s=>$(s).evaluate(e=>e.click())
const cdp=await page.context().newCDPSession(page)
const tick=()=>gl?page.evaluate(()=>window.__victoryRender()):page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
async function go(query) {
  await page.goto((process.argv.includes('--detail-only') ? pathToFileURL(entry).href : origin)+query,{waitUntil:'networkidle',timeout:240000})
  if(gl) for(let i=0;i<12;i++){
    if(await page.evaluate(()=>document.getElementById('loading')?.hidden)) break
    await tick()
  }
  await $('#loading').waitFor({state:'hidden'}); if(!gl) await tick()
  assert.equal(await page.locator('body').evaluate(e=>e.classList.contains('live')),gl)
}
function log(msg){console.log(msg);records.push(msg)}
async function assertAngle(n){
 assert.equal(await page.evaluate(()=>Number(new URL(location.href).searchParams.get('angle')||'1')),n)
 assert.equal(await $('#vTitle').textContent(),v.views[n-1].title)
 assert.equal(await $('#vImage').isHidden(),gl)
}
async function take(name,whole=false) {
 await tick()
 if(!gl) await $('#vImage').evaluate(e=>e.decode())
 if(gl){
   const sky=name.includes('night')?'evening.jpg':'sky.jpg'
   let ready=false
   for(let i=0;i<6;i++){
     if(await page.evaluate(s=>window.__victorySkies.has(s),sky)){ready=true;break}
     await tick()
   }
   assert(ready,'missing GPU upload for '+sky+' before '+name)
 }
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
 await page.evaluate(()=>{window.__victoryEvents=[];for(const t of ['pointerdown','pointerup','click'])document.addEventListener(t,e=>window.__victoryEvents.push([t,e.target.closest('[data-spot]')?.dataset.spot||e.target.id,e.isTrusted]),{once:true,capture:true})})
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.up()
 await page.waitForFunction(n=>Number(new URL(location.href).searchParams.get('angle')||'1')===n,to,{polling:80,timeout:3000}).catch(async e=>{throw new Error('pointer '+JSON.stringify(await page.evaluate(()=>window.__victoryEvents))+' expected '+to+' '+e.message)})
 await assertAngle(to); log('projected pin is visible, hit-tested and follows '+n+' -> '+to)
}
try {
  if (process.argv.includes('--detail-only')) {
    await checkWideDetail({page, vp, gl, out, go, tick, click, assertAngle, errs, cdp, log, records})
  } else {
  await go('?walk=victory-rim&metres=37.4&back=1#victory')
  const trailState=()=>page.evaluate(()=>({url:location.search+location.hash,d:document.getElementById('trailBar').value}))
  let eye
  if(gl) {
    const x=mobile?160:615,y=mobile?280:320
    const initial=await page.evaluate(()=>window.__victoryCamera)
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+48,y-17,{steps:3});await page.mouse.up();await tick()
    eye=await page.evaluate(()=>window.__victoryCamera);assert(eye?.length===16);assert.notDeepEqual(initial,eye)
  }
  const before=await trailState()
  if(gl)assert(Math.abs(Number(before.d)-37.4)<.02);else assert(Math.abs(Number(before.d)-61.293)<.01)
  await click('#trailPhoto');await click('#openVisit');await assertAngle(1)
  assert.equal(await $('#vInside').count(),0)
  for (const [i,s] of v.views.entries()) {
    await click('[data-camera="'+i+'"]'); await assertAngle(i+1)
    await take('angle-'+(i+1)+'-day',false)
    if(i===1)await take('whole-day',true)
    for(let j=0;j<3&&!new URL(page.url()).searchParams.has('time');j++)await click('#vTime')
    for(let j=0;j<3&&new URL(page.url()).searchParams.get('time')!=='night';j++)await click('#vTime')
    assert.equal(new URL(page.url()).searchParams.get('time'),'night');await take('angle-'+(i+1)+'-night')
    if(i===1)await take('whole-night',true)
    if(i===3) {
      const exact=page.locator('#vExternalDetail a')
      assert(await exact.isVisible())
      assert.equal(await exact.getAttribute('href'),'https://www.nemiga.info/karta-minska/victory-square/bembel.htm')
      assert.match(await $('#vExternalDetail').innerText(),/2009.*внешний просмотр/)
      assert.match(await $('#vPair').innerText(),/Общий вид/)
    } else assert(await $('#vExternalDetail').isHidden())
    await click('#vPair');await $('#vImage').evaluate(e=>e.decode())
    const [w,h]=await $('#vImage').evaluate(e=>[e.naturalWidth,e.naturalHeight]);assert(w>150&&h>140)
    assert(await $('#vCredit a[href*="commons.wikimedia.org"]').count());assert(await $('#vCredit a[href*="creativecommons.org"]').count())
    await click('#vReturn');await assertAngle(i+1);await click('#vTime')
    assert.equal(new URL(page.url()).searchParams.get('time'),null)
    log('angle '+(i+1)+' '+s.title+': day/night rendered, source credit + license, same comparison returned')
  }
  await pin(1,3);await pin(3,4)
  await click('#vRefs');assert(await $('#vBody a[href*="minskoemetro"]').count())
  await click('[data-page="video"]');assert(await $('.vVideos a[href*="rutube.ru"]').count())
  await click('[data-page="story"]');await assertAngle(4)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await click('#vClose');await tick()
  assert.deepEqual(await trailState(),before);log('route position and direction returned: '+JSON.stringify(before))
  if(gl){assert.deepEqual(await page.evaluate(()=>window.__victoryCamera),eye);log('same 16-entry view matrix after manual yaw/pitch and return')}
  // Opening from the far end must expose two different semantic buttons
  // despite their shared city place ID. Use actual pointer and keyboard inputs.
  async function mapStop(from, to, keyboard) {
    await click('#trailMap')
    const buttons=page.locator('#labels button:visible')
    assert.equal(await buttons.count(),2)
    const names=await buttons.evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label')))
    assert.deepEqual(names,['1. Внешний тротуар','2. Перспектива проспекта'])
    const dest=page.locator('[data-stop-index="'+to+'"]')
    const rect=await dest.boundingBox()
    assert(rect && await dest.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}))
    if (from===1 && to===0 && !keyboard) await page.screenshot({path:out+'/map-both-stops.jpg',type:'jpeg',quality:85})
    if(keyboard){
      await page.keyboard.press(to===1?'Tab':'Shift+Tab')
      assert(await dest.evaluate(b=>document.activeElement===b))
      await page.keyboard.press('Enter')
    } else {
      await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
    }
    await page.waitForFunction(()=>document.getElementById('atlas').hidden,null,{polling:50})
    await tick()
    const state=await trailState(),expected=to===0?0:61.2929652258878
    assert(Math.abs(Number(state.d)-expected)<1e-6)
    log('Map '+(keyboard?'keyboard':'real pointer')+' '+from+' -> '+names[to]+': '+state.d+' m')
  }
  await click('#trailMarks button:last-child')
  for(const keys of [false,true]){
    await mapStop(1,0,keys);await mapStop(0,1,keys)
  }
  if(gl){assert(await $('#world').evaluate(e=>!e.getContext('webgl2').isContextLost()));log('HTTP same-origin: day and evening sky textures uploaded to WebGL before screenshots')}
  assert.deepEqual(errs,[]);log('PASS '+vp.width+'x'+vp.height+' '+(gl?'WebGL2 (SwiftShader)':'WebGL disabled'))
  writeFileSync(out+'/checks.json',JSON.stringify({viewport:vp,webgl:gl,checks:records,errors:errs},null,2))
  }
} finally {await browser.close();server.close()}
