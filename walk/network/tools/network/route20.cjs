const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const folder=process.env.MW_CAPTURE_DIR||'../evidence/r20/map/'
  fs.mkdirSync(folder,{recursive:true})
  const page=await browser.newPage({viewport:{width:1158,height:540},offline:true,reducedMotion:'reduce'})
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
   console.log(name,d.mode,d.distance,d.lens,gl,img.length)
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
  await click('view3d')
  await page.waitForSelector('#sightLens',{state:'attached'})
  await choose('cityStop','1')
  await shot('walk-gates','walk')
  const stop=()=>page.locator('#scene3d canvas').getAttribute('data-distance')
  const gate=await stop()
  assert.ok(+gate>=110&&+gate<200)
  await click('fly')
  await shot('air-gates','fly')
  assert.equal(await stop(),gate)
  await choose('cityStop','9')
  await shot('air-centre','fly')
  assert.ok(+await stop()>2400)
  await click('walk')
  await shot('walk-centre','walk')
  await click('play')
  await page.evaluate(()=>{step();step(240);step(240)})
  await click('play')
  await shot('walk-next','walk')
  await choose('sightLens','station-match')
  await photo(720)
  await choose('sightLens','fountain-south')
  await photo(1000)
  await shot('wreath-reference','detail')
  await click('cityTour')
  await choose('sightLens','opera')
  assert.equal(await page.locator('#routeToPark').getAttribute('hidden'),null)
  await click('routeToPark')
  assert.equal(await page.locator('#cityWalk').inputValue(),'')
  assert.equal(await page.locator('#b').inputValue(),'opera')
  assert.match(await page.locator('#route').innerText(),/м пешком/)
  await page.evaluate(()=>step())
  await page.screenshot({path:folder+'opera.png'})
  assert.deepEqual(errors,[])
  console.log('WebGL tour, walk, fly, photo credits and destination OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
