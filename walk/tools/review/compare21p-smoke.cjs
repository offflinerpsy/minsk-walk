const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {readFileSync}=require('fs')
const mapCSS=readFileSync('network/tools/network/map.html','utf8').match(/<style>([\s\S]*?)<\/style>/)[1]
const widget=readFileSync('network/tools/network/stepReview21.js','utf8')
const url=pathToFileURL('dist/Minsk-Walk-R21P-Compare.html').href
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,args:['--disable-background-networking']})
  try{
    for(const width of [1366,390,320]){
      const mobile=width<600
      const page=await browser.newPage({viewport:{width,height:880},offline:true,hasTouch:mobile,isMobile:mobile})
      page.setDefaultTimeout(50000)
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      page.on('request',r=>{if(!r.url().startsWith('data:')&&r.url()!==url)errors.push(r.url())})
      await page.goto(url)
      await page.evaluate(()=>document.fonts.ready)
      assert.equal(await page.locator('.card').count(),9)
      const split=()=>page.locator('#stage').evaluate(e=>e.style.getPropertyValue('--split'))
      const count=()=>page.locator('#count').innerText()
      assert.equal(await split(),'50%')
      await page.keyboard.press('ArrowLeft')
      assert.equal(await count(),'09 / 9')
      await page.keyboard.press('ArrowRight')
      assert.equal(await count(),'01 / 9')
      await page.keyboard.press('1');assert.equal(await split(),'100%')
      await page.keyboard.press('3');assert.equal(await split(),'0%')
      await page.keyboard.press('2')
      const box=await page.locator('#stage').boundingBox()
      assert.ok(Math.abs(box.width/box.height-1.5)<.01)
      if(mobile)await page.touchscreen.tap(box.x+box.width*.75,box.y+box.height*.43)
      else{
        await page.mouse.move(box.x+box.width*.50,box.y+box.height*.5)
        await page.mouse.down()
        await page.mouse.move(box.x+box.width*.75,box.y+box.height*.5,{steps:8})
        await page.mouse.up()
      }
      assert.ok(Math.abs(parseFloat(await split())-75)<=1)
      await page.locator('#next').click()
      assert.equal(await count(),'02 / 9')
      await page.locator('#prev').click()
      for(let i=0;i<9;i++){
        if(mobile)await page.selectOption('#picker',String(i))
        else await page.locator('.card').nth(i).click()
        assert.equal(await count(),String(i+1).padStart(2,'0')+' / 9')
        const ok=await page.evaluate(async()=>{
          const imgs=[...document.querySelectorAll('#stage img')]
          await Promise.all(imgs.map(img=>img.decode()))
          return imgs.length===2 && imgs.every(img=>img.naturalWidth===960&&img.naturalHeight===640&&img.src.startsWith('data:image/webp;base64,')) &&
            document.documentElement.scrollWidth<=innerWidth
        })
        assert.ok(ok,'Invalid pair '+i+' at width '+width)
      }
      await page.click('[data-mode="0"]');assert.equal(await split(),'100%')
      await page.click('[data-mode="2"]');assert.equal(await split(),'0%')
      await page.click('[data-mode="1"]');assert.ok(Math.abs(parseFloat(await split())-75)<=1)
      assert.ok(await page.evaluate(async()=>{
       const extras=[...document.querySelectorAll('.more img')]
       await Promise.all(extras.map(i=>i.decode()))
       return extras.length===7&&extras.slice(-2).every(i=>i.naturalWidth===720&&i.naturalHeight===436)&&extras.every(i=>i.naturalWidth>=640&&i.src.startsWith('data:image/'))&&document.documentElement.scrollWidth<=innerWidth
      }))
      await page.click('summary')
      assert.ok(await page.locator('details p').first().isVisible())
      assert.deepEqual(errors,[])
      // In addition to the full renderer in qaPeople21, exercise the native
      // controls independently at touch widths using the shipping CSS.
      await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+mapCSS+'</style><div id="scene3d"></div>')
      await page.addScriptTag({type:'module',content:widget+'\nwindow.review=stepReview21(document.querySelector("#scene3d"));review.select(true)'})
      await page.waitForSelector('#stepPlay')
      const control=page.locator('#stepRange')
      const range=await control.boundingBox()
      assert.ok(range.width>=60)
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.stepReview>*')].every(node=>{
        const box=node.getBoundingClientRect()
        return box.x>=0 && box.right<=innerWidth && box.bottom<=innerHeight
      })))
      if(mobile)await page.touchscreen.tap(range.x+range.width*.24,range.y+range.height*.5)
      else await control.click({position:{x:25,y:10}})
      assert.ok(Number(await control.inputValue())<4200)
      await control.press('End')
      assert.equal(await control.inputValue(),'5300')
      if(mobile)await page.tap('#stepPlay')
      else await page.click('#stepPlay')
      assert.equal(await page.evaluate(()=>{review.sample(20);return review.sample(100)}),3.14)
      assert.equal(await page.evaluate(()=>{review.select(false);return review.sample(200)}),null)
      assert.deepEqual(errors,[])
      console.log('Playback controls OK',width)
      await page.close()
      console.log('Offline comparison OK',width,'px, all 9 pairs')
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
