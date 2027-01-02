const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const url=pathToFileURL('dist/Minsk-Walk-R22-Compare.html').href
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
      assert.equal(await page.locator('.card').count(),15)
      assert.deepEqual(await page.locator('#picker optgroup').evaluateAll(nodes=>nodes.map(n=>n.children.length)),[3,3,3,3,3])
      assert.equal(await page.locator('#gallery h2').count(),5)
      const split=()=>page.locator('#stage').evaluate(e=>e.style.getPropertyValue('--split'))
      const count=()=>page.locator('#count').innerText()
      assert.equal(await split(),'50%')
      await page.keyboard.press('ArrowLeft')
      assert.equal(await count(),'15 / 15')
      await page.keyboard.press('ArrowRight')
      assert.equal(await count(),'01 / 15')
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
      assert.equal(await count(),'02 / 15')
      await page.locator('#prev').click()
      for(let i=0;i<15;i++){
        if(mobile)await page.selectOption('#picker',String(i))
        else await page.locator('.card').nth(i).click()
        assert.equal(await count(),String(i+1).padStart(2,'0')+' / 15')
        if(i<3)assert.ok(await page.evaluate(i=>document.querySelectorAll('.study')[i].querySelectorAll('img')[1].src===document.getElementById('after').src,i))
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
       return extras.length===6&&extras.every((img,i)=>img.naturalWidth>=640&&img.src.startsWith('data:image/'+(i%2?'webp':'jpeg')+';base64,'))&&
         [...document.querySelectorAll('.study')].every(section=>section.querySelectorAll('a[href^="https://"]').length===2)&&
         document.documentElement.scrollWidth<=innerWidth
      }))
      for(const button of await page.locator('.study button').all()){
        await button.click()
        assert.ok(await page.locator('#zoom').isVisible())
        assert.ok(await button.evaluate(async b=>{
          const img=document.getElementById('full')
          await img.decode()
          return img.src===b.querySelector('img').src&&document.documentElement.scrollWidth<=innerWidth
        }))
        if(mobile)await page.tap('#zoom button')
        else await page.keyboard.press('Escape')
        await page.locator('#zoom').waitFor({state:'hidden'})
      }
      await page.click('summary')
      assert.ok(await page.locator('details p').first().isVisible())
      assert.deepEqual(errors,[])
      await page.close()
      console.log('Offline comparison OK',width,'px, all 15 pairs')
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

