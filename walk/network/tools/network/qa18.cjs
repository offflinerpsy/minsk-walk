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
  const {frames18:frames}=await import('./stops18.js')
  const {parkWalk}=await import('./stops12.js')
  const baseline=process.env.MW_R17
  const dir=(process.env.MW_CAPTURE_DIR||'../evidence/r18/')+(baseline?'before':'after'),manifest=dir+'/manifest.json'
  const hash=buf=>require('crypto').createHash('sha256').update(buf).digest('hex')
  const info=fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest)):{}
  let file=process.env.MW_MAP||'dist/map.html'
  if(baseline){
   const html=fs.readFileSync(baseline,'utf8'),needle='[["zebra-west",'
   assert.equal(hash(html),JSON.parse(fs.readFileSync('../evidence/r18/base.json')).outputs['Minsk-Walk-R17.html'].sha256)
   assert.equal(html.split(needle).length,2)
   // Extend the R17 selector with identical camera presets only.
   file='dist/qa-r17.html'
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
   if(!baseline&&key.startsWith('bus-')){
    const check=await page.evaluate(()=>{
     const c=document.querySelector('#scene3d canvas').dataset
     return [c.bus,c.busState,c.busDoors,c.transitActors,!document.querySelector('#routeToPark').hidden]
    })
    const first=frames.find(v=>v[0]===key)[7]==='bus-grekova'
    assert.deepEqual(check,[first?'79':'95','open','1.000','2',first])
   }
   const {img,...frame}=result,b=Buffer.from(img,'base64')
   assert.deepEqual(errors,[]);assert.equal(frame.id,key);assert.equal(frame.gl,0);assert.ok(b.length>4500)
   fs.writeFileSync(dir+'/'+key+'.webp',b)
   info[key]={label,pose,zoom,sun,ms,...frame,sha256:hash(b)}
   fs.writeFileSync(manifest,JSON.stringify(info,null,2)+'\n')
   console.log(key,await page.evaluate(()=>{let d=document.querySelector("#scene3d canvas").dataset;return [d.park,d.lamps,d.walkers]}),frame.width,frame.height,b.length,frame.gl)
  }
  if(!baseline&&(!process.argv.slice(2).length||process.env.MW_MOTION)){
   await click('busTour')
   const sample=async(ms,name)=>{
    const q=await page.evaluate(t=>{
     step(t)
     const c=document.querySelector('#scene3d canvas'),d=c.dataset
     return {ref:d.bus,metres:+d.busMetres,doors:+d.busDoors,state:d.busState,gl:c.getContext('webgl2').getError(),lens:d.lens,
       data:c.toDataURL('image/webp',.93).split(',')[1]}
    },ms)
    assert.equal(q.gl,0);assert.equal(q.ref,'79');assert.equal(q.lens,'bus-grekova')
    const frame=Buffer.from(q.data,'base64')
    assert.ok(frame.length>9000)
    fs.writeFileSync(dir+'/../map/'+name+'.webp',frame)
    delete q.data
    console.log(name,ms,JSON.stringify(q))
    return {...q,ms,sha256:hash(frame)}
   }
   const open=await sample(4200,'boarding')
   const closed=await sample(9800,'closed')
   const moving=await sample(14300,'pull-away')
   assert.equal(open.doors,1);assert.equal(open.metres,closed.metres);assert.equal(closed.doors,0)
   assert.ok(moving.metres>closed.metres+6&&moving.doors===0)
   await click('repeatBus')
   const incoming=await sample(14400,'arrive')
   assert.ok(incoming.metres<open.metres-8&&incoming.state==='approach')
   const again=await sample(19000,'kerb')
   assert.ok(again.metres===open.metres&&again.doors===0)
   await page.evaluate(()=>step(23000))
   await page.screenshot({path:dir+'/../map/scene.png'})
   await click('routeToPark')
   assert.equal(await page.locator('#b').inputValue(),'bus-grekova')
   assert.match(await page.locator('#route').innerText(),/м пешком/)
   assert.match(await page.locator('#pinNotice').innerText(),/тротуаре/)
   await page.evaluate(()=>step(23100))
   await page.screenshot({path:dir+'/../map/route.png'})
   const route=await page.locator('#route').innerText()
   fs.writeFileSync(dir+'/../motion.json',JSON.stringify({open,closed,moving,incoming,again,route},null,2)+'\n')
   assert.deepEqual(errors,[])
   console.log('Bus arrival, doors, departure, replay and walk to Grekova OK')
  }
  console.log('Offline WebGL OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
