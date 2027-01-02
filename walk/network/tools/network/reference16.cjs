const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1318,height:640},offline:true,reducedMotion:'reduce'})
  await page.clock.setFixedTime(new Date('2027-01-02T11:37:00Z'))
  const errors=[]
  page.on('pageerror',e=>{console.log(String(e));errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,600));errors.push(m.text().slice(0,200))}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  page.setDefaultTimeout(180000)
  await page.addInitScript(()=>{
    const callbacks=new Map();let id=0,now=0
    window.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id}
    window.cancelAnimationFrame=k=>callbacks.delete(k)
    window.step=ms=>{now=ms;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
  })
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)

  const dir='../evidence/r16'
  const hash=buf=>require('crypto').createHash('sha256').update(buf).digest('hex')
  const html=fs.readFileSync('dist/map.html','utf8'),needle='[["zebra-west",'
  assert.equal(hash(html),fs.readFileSync(dir+'/tested-build.txt','utf8').split(' ')[0])
  const frames=[
   ['sq-garden','Из сквера',[-44.8,421.1,1.67,-54.3,383,10.9],1,0],
   ['sq-near','Со стороны сквера ближе',[-46.28,413.0,1.67,-55,383,9.9],.91,0],
   ['sq-axis','Напротив башни',[-39.3,419.53,1.67,-54.3,382,11.1],1,0]
  ]
  assert.equal(html.split(needle).length,2)
  const file='dist/hall-review16.html'
  fs.writeFileSync(file,html.replace(needle,JSON.stringify(frames).slice(0,-1)+','+needle.slice(1)))
  await page.goto(pathToFileURL(file).href+'#virtual')
  await page.evaluate(()=>{step(4200);document.getElementById('view3d').click()})
  await page.waitForTimeout(1400)
  const captures={}
  for(const [id,label,pose,zoom,sun] of frames){
   const result=await page.evaluate(id=>{
    const el=document.querySelector('#sightLens');el.value=id;el.dispatchEvent(new Event('change'))
    step(4200)
    const c=document.querySelector('#scene3d canvas')
    return {lens:c.dataset.lens,gl:c.getContext('webgl2').getError(),img:c.toDataURL('image/webp',.93).split(',')[1]}
   },id)
   assert.equal(result.gl,0);assert.equal(result.lens,id);assert.deepEqual(errors,[])
   const b=Buffer.from(result.img,'base64')
   assert.ok(b.length>5500)
   fs.writeFileSync(dir+'/'+id+'.webp',b)
   captures[id]={label,pose,zoom,sun,ms:4200,gl:result.gl,sha256:hash(b)}
   console.log('WebGL',id,b.length)
  }
  fs.writeFileSync(dir+'/align.json',JSON.stringify(captures,null,2)+'\n')
   // Approach the same shop without moving the selected route endpoints.
   const route=await page.locator('#route').innerText()
   const walk=ms=>page.evaluate(ms=>{
     step(ms)
     const c=document.querySelector('#scene3d canvas')
     return {x:+c.dataset.px,z:+c.dataset.pz,mode:c.dataset.mode,gl:c.getContext('webgl2').getError()}
   },ms)
   await page.evaluate(()=>{const el=document.querySelector('#sightLens');el.value='portal-display';el.dispatchEvent(new Event('change'));step(4630)})
   await click('explore11')
   const start=await walk(4710)
   await page.keyboard.down('w')
   const end=await walk(4880)
   await page.keyboard.up('w')
   assert.equal(start.mode,'roam');assert.equal(end.mode,'roam');assert.equal(end.gl,0)
   const dist=Math.hypot(end.x-start.x,end.z-start.z)
   assert.ok(dist>.1&&dist<=.31,'unexpected displacement '+JSON.stringify({start,end,dist}))
   const forward=await page.evaluate(()=>{step(4881);return document.querySelector('#scene3d canvas').toDataURL('image/webp',.93).split(',')[1]})
   assert.ok(forward.length>9500)
   fs.writeFileSync(dir+'/approach.webp',Buffer.from(forward,'base64'))
   await click('explore11')
   const back=await walk(4990);assert.equal(back.mode,'walk');assert.equal(back.gl,0)
   assert.equal(await page.locator('#route').innerText(),route)
   console.log('Free walk at storefront and route return OK',start,end,dist)

   assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
