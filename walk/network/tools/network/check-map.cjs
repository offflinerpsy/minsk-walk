const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-background-networking','--disable-gpu']})
 try{
 for(const [width,height] of [[1350,875],[390,844],[320,568]]){
   const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600,isMobile:width<600})
   const errors=[]
   p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
   p.setDefaultNavigationTimeout(45000)
   await p.goto(pathToFileURL('dist/map.html').href+'#metro')
   const $=id=>p.locator('#'+id), next=async()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   const check=async()=>{
     await next()
     assert.deepEqual(errors,[])
     const stats=await p.evaluate(()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=3;i<d.length;i+=128)if(d[i]>128)s++;return [s,document.documentElement.scrollWidth-innerWidth,document.querySelector('aside').scrollWidth-document.querySelector('aside').clientWidth]})
     assert.ok(stats[0]>150);assert.ok(stats[1]<=1&&stats[2]<=1,stats.join(' '))
   }
   await check()
   assert.equal(await p.locator('#district option').count(),10)
   assert.equal(await p.locator('#a option').count(),36)
   assert.match(await $('route').innerText(),/Купаловская/)
   await p.screenshot({path:'dist/map-'+width+'.png'})
   await $('flip').click();assert.equal(await $('a').inputValue(),'Немига')
   await $('district').selectOption('3');await check()
   await $('home').click();await $('foot').click()
   assert.equal(await p.locator('#a option').count(),25)
   assert.match(await $('route').innerText(),/м пешком/)
   await check();await p.screenshot({path:'dist/walk-'+width+'.png'})
   await $('b').selectOption('station');assert.match(await $('route').innerText(),/на месте/)
   await $('b').selectOption('island');await $('flip').click()
   await $('lines').click()
   for(const [mode,n] of [['bus',292],['tram',13],['trolleybus',116]]){
      await $('a').selectOption(mode);assert.equal(await p.locator('#b option').count(),n)
      await $('b').selectOption({index:1})
      assert.ok(await p.locator('#route li').count()>=2)
      await check()
   }
   await $('metro').click()
   for(const key of ['signals','crossings','bike','stops','places'])await $(key).check()
   await $('plus').click();await $('minus').click();await $('fit').click()
   await check()
   console.log(width,height,'metro reverse, walk, three surface modes, layers, district, zoom, no overflow, offline OK')
   await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
