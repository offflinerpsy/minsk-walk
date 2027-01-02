const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu-watchdog','--disable-gpu-compositing','--use-gl=angle','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1318,height:640},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{console.log(String(e));errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,600));errors.push(m.text().slice(0,200))}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  page.setDefaultTimeout(180000)
  await page.addInitScript(()=>{
    const callbacks=new Map();let id=0,now=0
    window.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id}
    window.cancelAnimationFrame=k=>callbacks.delete(k)
    window.step=()=>{now=4200;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
  })
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
  const {circuit,neighbourhood}=await import('./stops11.js')
  const baseline=process.env.MW_R10
  const dir='../evidence/r11/'+(baseline?'before':'after'),manifest=dir+'/manifest.json'
  const hash=buf=>require('crypto').createHash('sha256').update(buf).digest('hex')
  const info=fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest)):{}
  const frames=[['zebra-west','Бордюр и переход',[-7809.45,2498.15,1.77,-7802.3,2496,.45],1],...neighbourhood,...circuit]
  let file=process.env.MW_MAP||'dist/map.html'
  if(baseline){
   const html=fs.readFileSync(baseline,'utf8'),needle='[["zebra-west",'
   assert.equal(hash(html),JSON.parse(fs.readFileSync('../evidence/r11/base.json')).outputs['Minsk-Walk-R10.html'].sha256)
   assert.equal(html.split(needle).length,2)
   // Extend the R10 selector with identical camera presets only.
   file='dist/qa-r10.html'
   fs.writeFileSync(file,html.replace(needle,JSON.stringify(frames.slice(1)).slice(0,-1)+','+needle.slice(1)))
  }
  await page.goto(pathToFileURL(file).href+'#virtual')
  await page.evaluate(()=>{step();document.getElementById('view3d').click()})
  await page.waitForTimeout(1500)
  for(const [key,label,pose,zoom] of frames){
   if(process.argv.length>2&&!process.argv.slice(2).includes(key))continue
   const result=await page.evaluate(id=>{
    const el=document.querySelector('#sightLens');el.value=id
    if(el.value!==id)throw Error('Missing '+id)
    el.dispatchEvent(new Event('change'))
    step()
    const c=document.querySelector('#scene3d canvas')
    return {id:c.dataset.lens,width:c.width,height:c.height,gl:c.getContext('webgl2').getError(),img:c.toDataURL('image/webp',.93).split(',')[1]}
   },key)
   const {img,...frame}=result,b=Buffer.from(img,'base64')
   assert.deepEqual(errors,[]);assert.equal(frame.id,key);assert.equal(frame.gl,0);assert.ok(b.length>4500)
   fs.writeFileSync(dir+'/'+key+'.webp',b)
   info[key]={label,pose,zoom,ms:4200,...frame,sha256:hash(b)}
   fs.writeFileSync(manifest,JSON.stringify(info,null,2)+'\n')
   console.log(key,frame.width,frame.height,b.length,frame.gl)
  }
  console.log('Offline WebGL OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
