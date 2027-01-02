const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1100,height:710},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{console.log(String(e));errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,600));errors.push(m.text().slice(0,200))}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  page.setDefaultTimeout(180000)
  await page.addInitScript(()=>{
    const callbacks=new Map();let id=0,now=0
    window.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id}
    window.cancelAnimationFrame=k=>callbacks.delete(k)
    window.step=(delta=125)=>{now+=delta;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
  })
  await page.goto(pathToFileURL('dist/map.html').href+'#virtual')
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
  const seek=v=>page.evaluate(v=>{const s=document.querySelector('#seek');s.value=v;s.dispatchEvent(new Event('input'))},v)
  async function shot(name,mode,outer=false){
   const {d,img,gl}=await page.evaluate(()=>{
    window.step()
    const c=document.querySelector('#scene3d canvas')
    if(!c)throw Error(document.querySelector('#sceneError').innerText||'No canvas')
    return {d:{...c.dataset},img:c.toDataURL('image/webp',.92),gl:c.getContext('webgl2').getError()}
   })
   console.log(name,d,gl,img.length)
   assert.equal(d.mode,mode);assert.equal(gl,0);assert.ok(img.length>9000)
   if(outer)assert.ok(+d.tiles>=28);if(name==='walking')assert.ok(img.length>35000,'camera obstructed')
   fs.writeFileSync('dist/'+name+'.webp',Buffer.from(img.split(',')[1],'base64'))
   assert.deepEqual(errors,[])
  }
  const {hallWalk13}=await import('./hallWalk13.js')
  const lens=()=>page.locator('#sightLens').inputValue()
  const metres=async()=>+await page.locator('.hallGuide').getAttribute('data-metres')
  await page.evaluate(()=>step());await click('view3d')
  await page.waitForTimeout(1200);await click('hallTour')
  assert.equal(await lens(),'hall-front')
  assert.ok(await page.locator('#hallCircuit').isVisible())
  await click('hallCircuit')
  await shot('guide-step','detail')
  const first=await metres()
  assert.ok(first>0&&first<=.25)
  await click('hallPace');await click('hallPace')
  assert.equal(await page.locator('#hallPace').textContent(),'4×')
  await page.evaluate(()=>step());const next=await metres()
  assert.ok(Math.abs(next-first-.7)<.002)
  await click('hallPlay');await page.evaluate(()=>step(900))
  assert.equal(await metres(),next)
  const scrub=d=>page.evaluate(d=>{
    const el=document.querySelector('#hallDistance')
    el.value=d;el.dispatchEvent(new Event('input'))
  },d)
  for(const {id,distance} of hallWalk13.stops){
    await scrub(distance)
    await shot('guide-'+id,'detail')
    assert.equal(await lens(),id)
    assert.ok(Math.abs(await metres()-distance)<.002)
    assert.equal(await page.locator('#scene3d canvas').getAttribute('data-distance'),'0.00')
    if(id==='hall-side')await page.screenshot({path:'dist/guide-side.png'})
  }
  assert.equal(await page.locator('#hallPlay').textContent(),'Сначала')
  await click('hallPlay');await page.evaluate(()=>step())
  assert.ok(await metres()<1)
  await scrub(68);await click('hallBack')
  assert.ok(await page.locator('.hallGuide').isHidden())
  assert.ok(await page.locator('.stopNav').isVisible())
  await click('hallCircuit');await click('parkTour')
  assert.equal(await lens(),'loshitsa')
  assert.ok(await page.locator('.hallGuide').isHidden())
  for(const id of ['station-door','kupala-03','kupala-04']){
    await page.evaluate(id=>{let el=document.querySelector('#sightLens');el.value=id;el.dispatchEvent(new Event('change'))},id)
    await page.evaluate(()=>Array.from(document.querySelectorAll('.stopNav button')).find(b=>b.textContent==='Фото').click())
    const meta=await page.evaluate(async()=>{
      const el=document.querySelector('.refPhoto img');await el.decode()
      return [el.naturalWidth,el.src.startsWith('data:'),!el.parentElement.hidden]
    })
    assert.deepEqual(meta,[id==='station-door'?720:960,true,true])
    console.log(id,'reference',meta[0])
  }
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844})
    await click('hallTour');await page.evaluate(()=>step())
    await click('hallCircuit');await scrub(78);await page.evaluate(()=>step())
    const layout=await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const ctl=box('.hallGuide'),hud=box('#sightLens'),back=box('#hallBack')
      return ctl.bottom<=hud.top&&back.right<=innerWidth&&ctl.left>=0&&back.bottom<=ctl.bottom
    })
    await page.screenshot({path:'dist/guide-'+width+'.png'})
    assert.ok(layout,'guide controls overlap '+width)
    await click('hallBack')
    assert.ok(await page.locator('#hallCircuit').isVisible())
  }
  await page.evaluate(()=>Array.from(document.querySelectorAll('#scene3d button')).find(b=>b.textContent==='К маршруту').click())
  await shot('guide-rejoin','walk')
  assert.deepEqual(errors,[])
  console.log('OK circuit · seven views, speed, pause, scrub, replay, switching tours, three photos, 390/320, return to route')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
