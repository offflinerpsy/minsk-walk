const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1078,height:648},offline:true,reducedMotion:'reduce'})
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
  const {frames21:frames}=await import('./peopleViews21.js')


  const hash=f=>require('node:crypto').createHash('sha256').update(f).digest('hex')
  const root='../evidence/r21p/',folder=root+'map/'
  fs.mkdirSync(folder,{recursive:true})
  const original=fs.readFileSync('dist/map.html','utf8')
  assert.equal(hash(original),fs.readFileSync(root+'tested-build.txt','utf8').split(' ')[0])
  const [id,,pose,k]=frames.find(r=>r[0]==='station-match')
  const zoom=1.16
  const from=JSON.stringify(pose)+','+k+',0',to=JSON.stringify(pose)+','+zoom+',0'
  assert.equal(original.split(from).length,2)
  // One lens setting only. Restore the photograph's full frame and aspect ratio.
  const target='dist/photo21p.html'
  const hand=frames.find(r=>r[0]==='walk-hand')
  const side=[57.44,752.99,1.56,56.244,751.51,.768],magnification=6.2
  const front=JSON.stringify(hand[2]).replace(',0.',',.')+','+hand[3]+',0'
  assert.equal(original.split(front).length,2)
  // Extra side view of the same hand, with the two nearby walkers
  // and their poses supplied by the production simulation.
  fs.writeFileSync(target,original.replace(from,to).replace(front,JSON.stringify(side)+','+magnification+',0'))
  await page.goto(pathToFileURL(target).href+'#virtual')
  await page.evaluate(()=>{
    const box=document.getElementById('scene3d')
    box.style.width='720px';box.style.height='436px'
    step(4200)
    document.getElementById('view3d').click()
  })
  await page.waitForSelector('#sightLens',{state:'attached'})
  await page.waitForTimeout(1250)
  const result=await page.evaluate(id=>{
   const el=document.getElementById('sightLens')
   el.value=id;el.dispatchEvent(new Event('change'));step(4200)
   const c=document.querySelector('#scene3d canvas')
   return {id:c.dataset.lens,width:c.width,height:c.height,gl:c.getContext('webgl2').getError(),img:c.toDataURL('image/webp',.95).split(',')[1]}
  },id)
  const {img,...frame}=result,content=Buffer.from(img,'base64')
  assert.deepEqual(frame,{id,width:720,height:436,gl:0})
  assert.deepEqual(errors,[])
  assert.ok(content.length>12000)
  fs.writeFileSync(folder+'station-photo.webp',content)
  const photoSHA256=hash(fs.readFileSync('../public/gallery/station-entrance.jpg'))
  assert.equal(photoSHA256,'6ef621885f2363fed4e7cc8debc897c30543a0573a35ba22813ad05474d3dd6e')
  fs.writeFileSync(root+'photo.json',JSON.stringify({...frame,pose,zoom,ms:4200,photoSHA256,sha256:hash(content)},null,2)+'\n')
  console.log('Photo framing OK',frame,content.length)
  const {image,...capture}=await page.evaluate(()=>{
   const el=document.getElementById('sightLens')
   el.value='walk-hand';el.dispatchEvent(new Event('change'));step(4200)
   const c=document.querySelector('#scene3d canvas')
   return {id:c.dataset.lens,width:c.width,height:c.height,gl:c.getContext('webgl2').getError(),image:c.toDataURL('image/webp',.95).split(',')[1]}
  })
  assert.deepEqual(capture,{id:'walk-hand',width:720,height:436,gl:0})
  assert.deepEqual(errors,[])
  const fingers=Buffer.from(image,'base64')
  fs.writeFileSync(folder+'hand-side.webp',fingers)
  fs.writeFileSync(root+'side.json',JSON.stringify({...capture,pose:side,zoom:magnification,ms:4200,source:hash(original),sha256:hash(fingers)},null,2)+'\n')
  console.log('Hand side view OK',capture,fingers.length)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
