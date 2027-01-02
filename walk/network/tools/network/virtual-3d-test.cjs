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
    window.step=()=>{now+=125;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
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
  await page.evaluate(()=>step())
  await page.screenshot({path:'dist/route-center.png'})
  await click('view3d')
  await page.waitForTimeout(1000)
  await shot('walking','walk')
  const choose=id=>page.evaluate(id=>{
   const el=document.querySelector('#sightLens')
   if(el.options.length!==54) throw Error('Missing places')
   el.value=id;el.dispatchEvent(new Event('change'))
  },id)
  await click('play');await choose('clock')
  await shot('lens-clock','detail')
  assert.equal(await page.locator('#scene3d canvas').getAttribute('data-distance'),'0.00')
  await choose('flag');await shot('lens-flag','detail')
  await choose('town-hall');await shot('lens-hall','detail')
  await click('fly');await seek(320);await shot('over-city','fly')
  await click('exit3d');await click('catalog')
  const key=await page.evaluate(()=>{
   const input=document.querySelector('#placeQuery')
   for(const name of ['4297160008','5369196629','4297635157']){
    input.value=name;input.dispatchEvent(new Event('input'))
    const button=document.querySelector('#matches article button')
    if(button){button.click();return name}
   }
  })
  assert.ok(key);console.log('Outer OSM node',key)
  await page.evaluate(()=>step())
  await page.screenshot({path:'dist/route-outer.png'})
  await click('view3d');await seek(20)
  await shot('over-district','fly',true)
  await click('walk');await shot('walking-district','walk',true)
  await choose('zebra-west');await shot('zebra-west','detail',true)
  await choose('')
  await page.evaluate(()=>{const btn=document.querySelector('#scene3d button');btn.click();btn.click()})
  await shot('district-night','walk',true)
  await click('exit3d')
  assert.ok(await page.evaluate(()=>!document.querySelector('#scene3d canvas')))
  assert.deepEqual(errors,[]);console.log('OK offline map + route + WebGL')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
