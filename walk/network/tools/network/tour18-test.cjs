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
    window.step=(delta=125)=>{now+=delta;const prev=[...callbacks.values()];callbacks.clear();for(const cb of prev)cb(now)}
  })
  const baseline=process.env.MW_R17,file=baseline||'dist/map.html'
  const digest=require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  const folder='../evidence/r18/'
  assert.equal(digest,baseline?JSON.parse(fs.readFileSync(folder+'base.json')).outputs['Minsk-Walk-R17.html'].sha256:fs.readFileSync(folder+'tested-build.txt','utf8').split(' ')[0])
  await page.goto(pathToFileURL(file).href+'#virtual')
  await page.evaluate(()=>{step();document.getElementById('view3d').click()})
  await page.waitForSelector('#sightLens',{state:'attached'})
  const items=await page.evaluate(()=>{
   const el=id=>document.getElementById(id)
   return ['hallTour','cityTour','parkTour'].map(id=>{
     el(id).click()
     return [id,el('sightLens').value,document.querySelector('.stopNav span').textContent,!el('routeToPark').hidden,!el('hallCircuit').hidden]
   })
  })
  console.log(JSON.stringify(items))
  const expected=[['hallTour','hall-front','1 / 7',false,true],['cityTour','station','1 / 25',false,false],['parkTour','loshitsa','1 / 9',true,false]]
  if(baseline){
   assert.notDeepEqual(items,expected)
   console.log('R17 wrong destinations reproduced')
  }else{
   assert.deepEqual(items,expected)
   await page.evaluate(()=>document.getElementById('routeToPark').click())
   assert.equal(await page.locator('#b').inputValue(),'park-loshitsa')
   assert.match(await page.locator('#route').innerText(),/м пешком/)
   console.log('Tours and Loshitsa destination OK')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
