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
  const {frames21:frames}=await import('./peopleViews21.js')
  const {parkWalk}=await import('./stops12.js')
  const baseline=process.env.MW_R20
  const dir=(process.env.MW_CAPTURE_DIR||'../evidence/r21p/')+(baseline?'before':'after'),manifest=dir+'/manifest.json'
  fs.mkdirSync(dir,{recursive:true})
  const hash=buf=>require('crypto').createHash('sha256').update(buf).digest('hex')
  const info=fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest)):{}
  let file=process.env.MW_MAP||'dist/map.html'
  if(baseline){
   const html=fs.readFileSync(baseline,'utf8'),needle='[["zebra-west",'
   assert.equal(hash(html),fs.readFileSync('../evidence/r21p/base.sha256','utf8').trim())
   assert.equal(html.split(needle).length,2)
   // Extend the R20 selector with identical camera presets only.
   file='dist/qa-r20.html'
   fs.writeFileSync(file,html.replace(needle,JSON.stringify(frames.filter(([id])=>!html.includes(JSON.stringify(id)))).slice(0,-1)+','+needle.slice(1)))
  }
  const source=hash(fs.readFileSync(baseline||file))
  console.log(browser.version(),source)
  // The live signal controller caps jumps and never rewinds. Start a
  // fresh world per time group, with its very first frame at capture time.
  let currentMs,phase
  for(const [key,label,pose,zoom,sun,,ms] of frames){
   if(process.argv.length>2&&!process.argv.slice(2).includes(key))continue
   if(ms!==currentMs){
    currentMs=ms;phase=0
    if(page.url().endsWith('#virtual'))await page.goto('about:blank')
    await page.goto(pathToFileURL(file).href+'#virtual')
    await page.evaluate(ms=>{step(ms);document.getElementById('view3d').click()},ms)
    await page.waitForTimeout(1500)
    assert.deepEqual(errors,[])
    await page.waitForSelector('#sightLens',{state:'attached'})
   }
   while(phase!==sun){
    await page.evaluate(()=>[...document.querySelectorAll('#scene3d button')].find(b=>b.textContent.startsWith('Свет ·')).click())
    phase=(phase+1)%4
   }
   const result=await page.evaluate(([id,ms])=>{
    const el=document.querySelector('#sightLens');el.value=id
    if(el.value!==id)throw Error('Missing '+id)
    el.dispatchEvent(new Event('change'))
    step(ms)
    const c=document.querySelector('#scene3d canvas')
    return {id:c.dataset.lens,width:c.width,height:c.height,gl:c.getContext('webgl2').getError(),img:c.toDataURL('image/webp',.93).split(',')[1]}
   },[key,ms])
   const {img,...frame}=result,b=Buffer.from(img,'base64')
   assert.deepEqual(errors,[]);assert.equal(frame.id,key);assert.equal(frame.gl,0);assert.ok(b.length>4500)
   fs.writeFileSync(dir+'/'+key+'.webp',b)
   info[key]={source,label,pose,zoom,sun,ms,...frame,sha256:hash(b)}
   fs.writeFileSync(manifest,JSON.stringify(info,null,2)+'\n')
   console.log(key,await page.evaluate(()=>{let d=document.querySelector("#scene3d canvas").dataset;return [d.park,d.lamps,d.walkers]}),frame.width,frame.height,b.length,frame.gl)
  }
  if(!baseline && (process.argv.length===2 || process.argv.includes('walk-gum') || process.argv.includes('motion'))){
   const out=dir+'/../motion'
   fs.mkdirSync(out,{recursive:true})
   if(!currentMs){
    await page.goto(pathToFileURL(file).href+'#virtual')
    await page.evaluate(()=>{step(4200);document.getElementById('view3d').click()})
    await page.waitForSelector('#sightLens',{state:'attached'})
    await page.waitForTimeout(1500)
   }
   const start=await page.evaluate(()=>{
     const el=document.querySelector('#sightLens')
     el.value='walk-gum';el.dispatchEvent(new Event('change'))
     step(4200)
     const c=document.querySelector('#scene3d canvas')
     return [c.dataset.distance,c.dataset.pedestrianTime,!document.querySelector('.stepReview').hidden]
   })
   assert.deepEqual(start.slice(1),['4.200',true])
   const shots=[]
   for(const time of [3700,4200,4650]){
     const r=await page.evaluate(ms=>{
       const input=document.querySelector('#stepRange')
       input.value=ms
       input.dispatchEvent(new Event('input'))
       step(4200)
       const c=document.querySelector('#scene3d canvas')
       return {time:c.dataset.pedestrianTime,d:c.dataset.distance,gl:c.getContext('webgl2').getError(),img:c.toDataURL('image/webp',.93).split(',')[1]}
     },time)
     assert.equal(r.time,(time/1000).toFixed(3))
     assert.equal(r.d,start[0]);assert.equal(r.gl,0)
     const b=Buffer.from(r.img,'base64')
     fs.writeFileSync(out+'/'+time+'.webp',b)
     shots.push({time,sha256:hash(b),gl:r.gl,distance:r.d})
     console.log('seek',time,b.length)
   }
   assert.equal(new Set(shots.map(r=>r.sha256)).size,3)
   const playback=await page.evaluate(()=>{
     const c=document.querySelector('#scene3d canvas')
     const play=document.querySelector('#stepPlay')
     play.click();step(5000);step(5080)
     const run=c.dataset.pedestrianTime
     play.click();step(5130)
     const pause=c.dataset.pedestrianTime
     const el=document.querySelector('#sightLens')
     el.value='';el.dispatchEvent(new Event('change'));step(5200)
     return {run,pause,distance:c.dataset.distance,hidden:document.querySelector('.stepReview').hidden,reset:!c.dataset.pedestrianTime,gl:c.getContext('webgl2').getError()}
   })
   assert.deepEqual(playback,{run:'4.690',pause:'4.690',distance:start[0],hidden:true,reset:true,gl:0})
   assert.deepEqual(errors,[])
   fs.writeFileSync(out+'/manifest.json',JSON.stringify({source,shots,playback},null,2)+'\n')
   console.log('Playback, pause and route restored',playback)
  }
  console.log('Offline WebGL OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
