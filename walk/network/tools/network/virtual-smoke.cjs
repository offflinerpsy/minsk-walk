const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-gpu']})
try{
for(const [width,height] of [[1350,875],[390,844],[320,568]]){
 const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600,isMobile:width<600})
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 p.setDefaultTimeout(20000)
 p.setDefaultNavigationTimeout(45000)
 await p.goto(pathToFileURL(process.env.MW_MAP||'dist/map.html').href+(width===390?'':'#virtual'))
 const $=id=>p.locator('#'+id)
 assert.equal(await $('virtual').getAttribute('aria-pressed'),'true')
 console.log(width,await $('route').innerText())
 await p.screenshot({path:'dist/virtual-'+width+'.png'})
 const c=await $('mapCanvas').boundingBox()
 async function tap(x,y){const input=width<600?p.touchscreen:p.mouse;await (width<600?input.tap(c.x+x*c.width,c.y+y*c.height):input.click(c.x+x*c.width,c.y+y*c.height))}
 await tap(.45,.47);assert.equal(await $('pinB').getAttribute('aria-pressed'),'true')
 await tap(.5,.68);assert.match(await p.locator('#b').inputValue(),/custom/);assert.match(await $('route').innerText(),/м пешком/)
 console.log(await $('route').innerText())
 await $('play').click();await p.waitForFunction(()=>+document.getElementById('seek').value>1)
 await $('play').click()
 const pos=await $('seek').inputValue()
 await $('fly').click();assert.equal(await $('seek').inputValue(),pos)
 await $('seek').evaluate(el=>{el.value=600;el.dispatchEvent(new Event('input'))})
 await p.screenshot({path:'dist/helicopter-'+width+'.png'})
 await $('speed').selectOption('64');await $('play').click()
 await p.waitForFunction(()=>document.querySelector('#eta').textContent==='Финиш')
 assert.equal(await $('seek').inputValue(),'1000')
 await $('play').click();await $('metro').click()
 assert.equal(await $('player').isVisible(),false)
 await $('virtual').click()
 await $('catalog').click();await $('placeQuery').fill('999999999999999')
 assert.equal(await p.locator('#matches article').count(),0)
 await $('placeQuery').fill('255410011')
 await p.locator('#matches article button').last().click()
 assert.match(await $('route').innerText(),/Янка Купала/)
 await $('flip').click();assert.equal(await $('a').inputValue(),'n255410011')
 await $('pinA').click();await $('home').click();await tap(.03,.75)
 assert.match(await $('pinNotice').innerText(),/нет узла/)
 assert.deepEqual(errors,[])
 assert.equal(await p.evaluate(()=>[document.documentElement,document.querySelector('aside')].some(el=>el.scrollWidth>el.clientWidth+1)),false)
 console.log(width,height,'virtual route, playback, seek, search, off-network rejection, no overflow, offline OK')
 await $('home').click()
 for(const id of ['zebra','bikeCrossings','unmarked','bikePaths','bikeLanes','bikeDesignatedCrossings']){
  await $(id).check()
  assert.equal(await $(id).isChecked(),true)
 }
 const found=await p.evaluate(()=>{
  const c=document.getElementById('mapCanvas'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let n=0
  for(let i=0;i<a.length;i+=4)if(a[i]===24&&a[i+1]===117&&a[i+2]===130)n++
  return n
 })
 assert.ok(found>2,'no cycleway pixels '+found)
 await p.screenshot({path:'dist/stripes-'+width+'.png'})
 console.log(width,'cycleways on canvas',found)
 assert.deepEqual(errors,[])
 await p.close()
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
