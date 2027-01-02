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
  const {frames16:frames}=await import('./stops16.js')
  const {parkWalk}=await import('./stops12.js')
  const baseline=process.env.MW_R15
  const dir=(process.env.MW_CAPTURE_DIR||'../evidence/r16/')+(baseline?'before':'after'),manifest=dir+'/manifest.json'
  const hash=buf=>require('crypto').createHash('sha256').update(buf).digest('hex')
  const info=fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest)):{}
  let file=process.env.MW_MAP||'dist/map.html'
  if(baseline){
   const html=fs.readFileSync(baseline,'utf8'),needle='[["zebra-west",'
   assert.equal(hash(html),JSON.parse(fs.readFileSync('../evidence/r16/base.json')).outputs['Minsk-Walk-R15.html'].sha256)
   assert.equal(html.split(needle).length,2)
   // Extend the R15 selector with identical camera presets only.
   file='dist/qa-r15.html'
   fs.writeFileSync(file,html.replace(needle,JSON.stringify(frames.filter(([id])=>!html.includes('["'+id+'",'))).slice(0,-1)+','+needle.slice(1)))
  }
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
   if(!baseline&&key.startsWith('district-')){
    const status=await page.evaluate(()=>{const c=document.querySelector('#scene3d canvas');return [+c.dataset.cars,document.querySelector('#sightLens').options.length]})
    assert.ok(status[0]>0,key+' missing traffic')
    assert.equal(status[1],110)
   }
   if(!baseline&&parkWalk.some(row=>row[0]===key))assert.ok(await page.evaluate(()=>Number(document.querySelector('#scene3d canvas').dataset.walkers)>0),key+' missing pedestrians')
   const {img,...frame}=result,b=Buffer.from(img,'base64')
   assert.deepEqual(errors,[]);assert.equal(frame.id,key);assert.equal(frame.gl,0);assert.ok(b.length>4500)
   fs.writeFileSync(dir+'/'+key+'.webp',b)
   info[key]={label,pose,zoom,sun,ms,...frame,sha256:hash(b)}
   fs.writeFileSync(manifest,JSON.stringify(info,null,2)+'\n')
   console.log(key,await page.evaluate(()=>{let d=document.querySelector("#scene3d canvas").dataset;return [d.park,d.lamps,d.walkers]}),frame.width,frame.height,b.length,frame.gl)
  }
  if(!baseline&&info['district-tail']&&(process.argv.length===2||process.argv.slice(2).includes('district-tail'))){
   const delta=await page.evaluate(()=>{
    step(4520)
    const c=document.querySelector('#scene3d canvas')
    return {lens:c.dataset.lens,cars:Number(c.dataset.cars),gl:c.getContext('webgl2').getError(),img:c.toDataURL('image/webp',.93).split(',')[1]}
   })
   assert.equal(delta.lens,'district-tail');assert.equal(delta.gl,0);assert.ok(delta.cars>0)
   const b=Buffer.from(delta.img,'base64')
   assert.notEqual(hash(b),info['district-tail'].sha256)
   fs.writeFileSync(dir+'/../movement.webp',b)
   console.log('district-tail 4.52s',delta.cars,'vehicles in area',hash(b))
   assert.deepEqual(errors,[])
  }
  console.log('Offline WebGL OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
