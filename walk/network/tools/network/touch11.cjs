const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(180000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.addInitScript(()=>{
    const callbacks=new Map();let id=0,now=0
    window.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id}
    window.cancelAnimationFrame=k=>callbacks.delete(k)
    window.step=()=>{now+=170;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
  })
  await page.goto(pathToFileURL('dist/map.html').href+'#virtual')
  const run=()=>page.evaluate(()=>step())
  async function tap(name){
    const b=await page.locator(name).boundingBox()
    assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=391&&b.y+b.height<=845,name)
    await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
  }
  await run()
  await tap('#hallTour')
  await page.waitForTimeout(1100)
  await run()
  const state=()=>page.evaluate(()=>{
    const c=document.querySelector('#scene3d canvas')
    return {mode:c.dataset.mode,lens:c.dataset.lens,z:+c.dataset.pz,error:c.getContext('webgl2').getError(),w:document.documentElement.scrollWidth}
  })
  const view=await state();assert.equal(view.lens,'hall-front')
  assert.ok(view.w<=390);assert.equal(view.error,0)
  await page.screenshot({path:'dist/mobile-tour.png'})
  await tap('#explore11')
  const b=await page.locator('#walkPad').boundingBox()
  const client=await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+9}]})
  await run()
  const walking=await state()
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  console.log({view,walking})
  assert.equal(walking.mode,'roam');assert.ok(walking.z>349);assert.equal(walking.error,0)
  await page.screenshot({path:'dist/mobile-stick.png'})
  await tap('#exit3d')
  assert.equal(await page.locator('#scene3d canvas').count(),0)
  assert.deepEqual(errors,[])
  console.log('390x844 · offline touch WebGL tour, joystick and exit OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
