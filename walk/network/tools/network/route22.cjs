const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const folder=process.env.MW_CAPTURE_DIR||'../evidence/r22/map/'
  fs.mkdirSync(folder,{recursive:true})
  const page=await browser.newPage({viewport:{width:1158,height:540},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{console.log(String(e));errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,600));errors.push(m.text().slice(0,200))}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  page.setDefaultTimeout(180000)
  await page.clock.setFixedTime(new Date("2027-01-02T11:37:00Z"))
  await page.addInitScript(()=>{
    const callbacks=new Map();let id=0,now=3950
    window.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id}
    window.cancelAnimationFrame=k=>callbacks.delete(k)
    window.step=(delta=125)=>{now+=delta;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
  })
  page.on('crash',()=>console.error('Chromium renderer crashed'))
  await page.goto(pathToFileURL(process.env.MW_R21P||'dist/map.html').href+'#virtual')
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
  const seek=v=>page.evaluate(v=>{const s=document.querySelector('#seek');s.value=v;s.dispatchEvent(new Event('input'))},v)
  async function shot(name,mode,outer=false){
   const {d,img,gl}=await page.evaluate(()=>{
    window.step()
    const c=document.querySelector('#scene3d canvas')
    if(!c)throw Error(document.querySelector('#sceneError').innerText||'No canvas')
    return {d:{...c.dataset},img:c.toDataURL('image/webp',.92),gl:c.getContext('webgl2').getError()}
   })
   console.log(name,d.mode,d.distance,d.lens,gl,img.length)
   console.log('frame',d.frame);if(img.length<=9000)fs.writeFileSync(require('node:os').tmpdir()+'/'+name+'.webp',Buffer.from(img.split(',')[1],'base64'))
   assert.equal(d.mode,mode);assert.equal(gl,0);assert.ok(img.length>9000)
   if(outer)assert.ok(+d.tiles>=28);if(name==='walking')assert.ok(img.length>35000,'camera obstructed')
   fs.writeFileSync(folder+name+'.webp',Buffer.from(img.split(',')[1],'base64'))
   assert.deepEqual(errors,[])
  }

  const choose=(id,v)=>page.evaluate(([id,v])=>{
    const el=document.getElementById(id)
    el.value=v
    if(el.value!==v)throw Error('Missing '+v)
    el.dispatchEvent(new Event('change'))
  },[id,v])
  const photo=async(width)=>{
    await page.evaluate(()=>[...document.querySelectorAll('#scene3d button')].find(b=>b.textContent==='Фото').click())
    const d=await page.evaluate(async()=>{
     const el=document.querySelector('.refPhoto img');await el.decode()
     return [el.parentElement.hidden,el.src.startsWith('data:'),el.naturalWidth]
    })
    assert.deepEqual(d,[false,true,width])
  }
  await page.evaluate(()=>step())
  await choose('cityWalk','whole')
  const baseline=!!process.env.MW_R21P
  const stop=()=>page.locator('#scene3d canvas').getAttribute('data-distance')
  const lens=()=>page.locator('#scene3d canvas').getAttribute('data-lens')
  await click('view3d')
  const ready=await page.evaluate(()=>[!!document.querySelector('#sightLens'),document.querySelector('#sceneError').textContent])
  assert.deepEqual(ready,[true,''])
  await page.waitForTimeout(1500)
  console.log('WebGL selector ready',browser.version())
  const prefix=baseline?'prior-':'new-'
  await choose('cityStop','6')
  await shot(prefix+'october','walk')
  assert.equal(await stop(),'2512.75')
  await seek(467);await shot(prefix+'lane','walk')
  await seek(468);await shot(prefix+'turn','walk')
  if(baseline)return
  await choose('cityStop','0')
  await click('guideStops')
  await shot('station','detail')
  assert.equal(await lens(),'station')
  assert.equal(await stop(),'0.00')
  await page.screenshot({path:folder+'guide.png'})
  await choose('speed','64')
  await click('play')
  // The last normal 250ms step crosses the gate by 14 metres.
  // Playback must stop at the actual node, not the nearest frame.
  await page.evaluate(()=>{for(let i=0;i<8;i++)step(250)})
  await shot('arrival-gates','detail')
  assert.equal(await lens(),'gates')
  assert.equal(await stop(),'142.71')
  assert.equal(await page.locator('#cityStop').inputValue(),'1')
  await click('play')
  await page.evaluate(()=>{step();step(160);document.getElementById('play').click()})
  await shot('resumed','walk')
  assert.ok(Math.abs(+await stop()-157.05)<.03)
  await choose('cityStop','6')
  await shot('october-sight','detail')
  assert.equal(await lens(),'october')
  await click('fly')
  await shot('october-flight','fly')
  assert.equal(await stop(),'2512.75')
  await click('walk')
  await shot('october-return','walk')
  assert.equal(await stop(),'2512.75')
  await click('guideStops')
  for(const [id,width] of [['hall22-east',640],['hall22-inset',1159],['hall22-angle',960]]){
   await choose('sightLens',id)
   await photo(width)
  }
  await shot('hall-photo','detail')
  await page.screenshot({path:folder+'reference.png'})
  await click('exit3d')
  assert.equal(await page.locator('#guideStops').getAttribute('aria-pressed'),'false')
  await click('flip')
  await click('guideStops')
  await shot('reverse','detail')
  assert.equal(await lens(),'kupala-crossing')
  await choose('cityWalk','')
  assert.ok(await page.locator('#guideStops').isHidden())
  assert.deepEqual(errors,[])
  console.log('Guided stops, reverse, 64x, exact distance, flight, photo controls and exit OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
