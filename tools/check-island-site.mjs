// Actual site-layout site build (no injected markup, no screenshot-substitute DOM).
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core')
import {createServer} from 'node:http'
import {readFileSync,existsSync,statSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const webgl=process.argv.includes('--webgl'), mob=process.argv.includes('--mobile'),
  mode=(webgl?'webgl':'fallback')+'-'+(mob?'390':'1350'),root=resolve('dist'),ev=resolve(process.env.EVIDENCE || 'dist/island-qa')
mkdirSync(ev,{recursive:true})
const port=await new Promise(res=>{const s=createServer((req,r)=>{
  const u=new URL(req.url,'http://local.test'),rel=decodeURIComponent(u.pathname).replace(/^\/minsk-walk\//,'')
  const p=join(root,rel||'index.html')
  if(!p.startsWith(root+'/')||!existsSync(p)||!statSync(p).isFile()){r.writeHead(404);return r.end()}
  const type=p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.jpg')?'image/jpeg':p.endsWith('.webp')?'image/webp':'application/octet-stream'
  r.setHeader('Content-Type',type);r.end(readFileSync(p))
});s.listen(0,'127.0.0.1',()=>res(s))})
const base='http://127.0.0.1:'+port.address().port+'/minsk-walk/'
const b=await chromium.launch({executablePath:process.env.CHROME, args:webgl?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']})
const p=await b.newPage({viewport:mob?{width:390,height:844}:{width:1350,height:875},reducedMotion:'reduce'})
p.setDefaultTimeout(120000)
const errors=[];p.on('console',m=>{if(/THREE.WebGLProgram: Shader Error|VALIDATE_STATUS false|WebGL context lost/i.test(m.text()))errors.push(m.text().slice(0,180))});p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('favicon.ico')) errors.push(r.status()+' '+r.url())})
const alive=async()=>{await p.waitForFunction(()=>document.getElementById('loading')?.hidden);assert.equal(await p.locator('body').evaluate(x=>x.classList.contains('live')),webgl)}
const log=[]
try{
  const viewport=mob?[390,844]:[1350,875]
  assert.deepEqual(await p.evaluate(()=>[innerWidth,innerHeight]),viewport)
  // Six views: a real shared deep-link entry, then visible UI cycling.
  await p.goto(base+'?visit=island&angle=4#island',{waitUntil:'domcontentloaded'});await alive()
  await p.locator('#vTitle').waitFor();assert.equal((await p.locator('#vTitle').textContent()).trim(),'Часовня у воды')
  await p.screenshot({path:ev+'/runtime-'+mode+'.png',timeout:120000})
  let labelled=null
  for(let i=0;i<6;i++){
    await p.locator('#vTitle').waitFor({state:'visible'});const tt=await p.locator('#vTitle').innerText()
    if (!webgl) await p.locator('#vImage').evaluate(im=>im.decode())
    const d=await p.locator('#vImage').getAttribute('src'),angle=new URL(p.url()).searchParams.get('angle')||'1'
    await p.locator('#vTime').evaluate(b=>{for(let i=0;i<3 && !(new URL(location.href).searchParams.get('time')==='night');i++)b.click()})
    assert.equal(new URL(p.url()).searchParams.get('time'),'night')
    if (!webgl) {await p.locator('#vImage').evaluate(im=>im.decode());assert.notEqual(await p.locator('#vImage').getAttribute('src'),d)}
    if(angle==='3'||angle==='5'){
      if(webgl)await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      await p.screenshot({path:ev+'/runtime-'+mode+'-angle'+angle+'-night.png',timeout:120000})
    }
    await p.locator('#vTime').evaluate(b=>b.click())
    if(await p.locator('#vSpots button').count())labelled=+angle
    await p.locator('#vPair').evaluate(el=>el.click()); await p.locator('#vImage').evaluate(img=>img.decode())
    const src=await p.locator('#vCredit a[href*="commons.wikimedia.org"]').getAttribute('href')
    const expected={1:'11537571143',2:'51924728013',3:'Na_ostrově_Slz_',4:'Island_of_tears_Sons_',5:'Bridge_Island_of_Tears_',6:'Bridge_Island_of_Tears_'}
    assert.ok(decodeURIComponent(src).includes(expected[angle]), angle+' '+src)
    await p.locator('#vReturn').evaluate(el=>el.click());assert.equal(await p.locator('#vTitle').innerText(),tt)
    assert.equal(await p.locator('#vPanel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
    log.push([angle,tt,src]);await p.locator('#vNext').evaluate(el=>el.click())
  }
  assert.equal(new Set(log.map(x=>x[0])).size,6)
  assert.ok(labelled)
  for(let i=0;i<6 && !(await p.locator('#vSpots button').count());i++)await p.locator('#vNext').evaluate(el=>el.click())
  const pin=p.locator('#vSpots button').first(),to=await pin.getAttribute('data-spot')
  // hit test real pointer on landmark overlay (not programmatic dispatch)
  await pin.click({timeout:60000});assert.equal(new URL(p.url()).searchParams.get('angle')||'1',to)
  for(const t of ['video','sources']){
    await p.locator('[data-page="'+t+'"]').click()
    assert.ok((await p.locator('#vBody a[href^="https"]').count())>0)
  }
  await p.locator('#vClose').click()
  // Island stop, both directions at identical metres (fallback only exposes static stops).
  await p.goto(base+'?walk=old-town&metres=1340.04&back=1#island',{waitUntil:'domcontentloaded'});await alive()
  const directions=webgl?[true,false]:[null], route=[]
  for(const wanted of directions){
    const backwards=()=>p.locator('#trailPanel').evaluate(el=>el.classList.contains('inReverse'))
    if(wanted!==null && await backwards()!==wanted) await p.locator('#trailReverse').click()
    const orig=p.url(),before=Number(await p.locator('#trailBar').inputValue()),dir=await backwards()
    assert.ok(Math.abs(before-1340.043575)<.01);if(wanted!==null)assert.equal(dir,wanted)
    await p.locator('#trailPhoto').click();await p.locator('#openVisit').click();assert.equal(await p.locator('#vPanel h1').innerText(),'Остров слёз')
    await p.locator('#vClose').click()
    assert.equal(p.url(),orig);assert.equal(Number(await p.locator('#trailBar').inputValue()),before);assert.equal(await backwards(),dir)
    route.push([before,dir?'reverse':'forward'])
  }
  assert.deepEqual(errors,[])
  if(webgl)assert.equal(await p.locator('#world').evaluate(c=>c.getContext('webgl2')?.isContextLost()),false)
  writeFileSync(ev+'/site-'+mode+'.json',JSON.stringify({mode,viewport,views:log,pinTarget:to,route,errors},null,2))
  console.log('PASS',mode,route,log.map(x=>x[0]))
}finally{await b.close();port.close()}
