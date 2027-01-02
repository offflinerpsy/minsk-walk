const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu','--disable-background-networking']})
 try{
  const {parkWalk}=await import('./stops12.js')
  const p=await browser.newPage({viewport:{width:1050,height:780},offline:true})
  const failures=[]
  p.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())})
  p.on('pageerror',e=>failures.push(e.message))
  await p.goto(pathToFileURL('dist/map.html').href+'#virtual',{timeout:120000})
  for(const [id,title] of parkWalk){
   await p.locator('#catalog').click()
   await p.locator('#placeQuery').fill(title)
   const first=p.locator('#matches article').first()
   assert.equal(await first.locator('strong').innerText(),title)
   assert.match(await first.innerText(),/остановка на аллее/)
   await first.locator('button').last().click()
   assert.equal(await p.locator('#b').inputValue(),'park-'+id)
   assert.match(await p.locator('#route').innerText(),/м пешком/)
   assert.equal(await p.locator('#player').isVisible(),true)
   console.log(title,(await p.locator('#route').innerText()).split('\n')[0])
   await p.locator('#flip').click()
  }
  assert.deepEqual(failures,[])
  console.log('Nine park searches, A/B routing and reversal OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
