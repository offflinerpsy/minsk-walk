// The published detail belongs to another site. Never fetch or embed its image in tests.
// Open its real address offline to exercise the new tab and return, not the publisher's availability.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
export async function checkWideDetail({ page,vp,gl,out,go,tick,click,assertAngle,errs,cdp,log,records }) {
  const $=s=>page.locator(s), exact='https://www.nemiga.info/karta-minska/victory-square/bembel.htm'
  const context=page.context(), attempts=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()))attempts.push(r.url())})
  await context.setOffline(true) // before the very first file:// load; no HTTP cache or server needed
  async function capture(name){
    await tick()
    const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true})
    writeFileSync(out+'/'+name+'.jpg',Buffer.from(data,'base64'))
  }
  const hash=s=>createHash('sha256').update(s).digest('hex')
  const trail=()=>page.evaluate(()=>({url:location.search+location.hash,metres:document.querySelector('#trailBar').value}))
  const state=()=>page.evaluate(()=>({url:location.search+location.hash,angle:document.querySelector('[data-camera][aria-pressed=true]')?.dataset.camera,
    phase:document.querySelector('#vTime').getAttribute('aria-label'),title:document.querySelector('#vTitle').textContent, camera:window.__victoryCamera??null}))
  for(const phase of ['day','night']){
    console.log('OPEN autonomous '+phase)
    await go('?walk=victory-rim&metres=37.4&back=1'+(phase==='night'?'&time=night':'')+'#victory')
    console.log('LOADED '+phase)
    let eye
    if(gl){
      const x=vp.width<500?160:615,y=vp.width<500?280:320
      const initial=await page.evaluate(()=>window.__victoryCamera)
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+48,y-17,{steps:3});await page.mouse.up();await tick()
      eye=await page.evaluate(()=>window.__victoryCamera)
      assert.equal(eye?.length,16);assert.notDeepEqual(eye,initial)
    }
    const before=await trail()
    assert(new URL(page.url()).searchParams.has('back'))
    await click('#trailPhoto');await click('#openVisit')
    await click('[data-camera="2"]');await assertAngle(3);await tick()
    if(!gl)await $('#vImage').evaluate(e=>e.decode())
    await capture('view3-'+phase)
    await click('[data-camera="3"]');await assertAngle(4);await tick()
    assert.match(await $('#vTime').getAttribute('aria-label'),phase==='night'?/Ночь/:/День/)
    console.log('VIEW 4 '+phase)
    const story=await state()
    await capture('view4-'+phase)
    console.log('FRAME '+phase)
    async function openSource(link){
      assert.equal(await link.getAttribute('href'),exact)
      assert.match(await link.innerText(),/нужен интернет/)
      assert.equal(await link.getAttribute('target'),'_blank')
      assert((await link.getAttribute('rel')).includes('noopener'))
      const request=context.waitForEvent('request',{predicate:r=>r.url()===exact})
      const popup=page.waitForEvent('popup')
      await link.evaluate(e=>e.click())
      const newTab=await popup;await request
      await newTab.close()
      await page.bringToFront()
    }
    // A link from the model must not restore/replace the model (including camera).
    await openSource($('#vExternalDetail a'));assert.deepEqual(await state(),story)
    await click('#vPair');await $('#vImage').evaluate(e=>e.decode())
    const bytes=await $('#vImage').evaluate(e=>e.currentSrc.slice(e.currentSrc.indexOf(',')+1))
    assert.equal(hash(Buffer.from(bytes,'base64')),'cad06ffb46ec35eab08034f78a00ba1f0e3b1c13663e8c4b1118a880f1250e85')
    const geometry=()=>page.evaluate(()=>{
       const img=document.querySelector('#vImage'),r=img.getBoundingClientRect(),el=document.querySelector('#vLocatorOverlay rect'),a=el.getBoundingClientRect()
       const k=Math.min(r.width/960,r.height/720),x=r.left+(r.width-960*k)/2,y=r.top+(r.height-720*k)/2
       return {actual:[a.x,a.y,a.width,a.height],expected:[x+528*k,y+434*k,67*k,40*k],natural:[img.naturalWidth,img.naturalHeight],fit:getComputedStyle(img).objectFit}
    })
    const g=await geometry()
    assert.deepEqual(g.natural,[960,720]);assert.equal(g.fit,'contain')
    g.actual.forEach((x,i)=>assert(Math.abs(x-g.expected[i])<1,JSON.stringify(g)))
    assert.equal(await $('#vLocatorToggle').getAttribute('aria-pressed'),'true')
    assert(await $('#vPlus').isDisabled());await page.keyboard.press('+');assert.deepEqual(await geometry(),g)
    await capture('overview-'+phase)
    await $('#vLocatorToggle').focus();await page.keyboard.press('Enter')
    assert(await $('#vLocatorOverlay').isHidden());assert.equal(await $('#vLocatorToggle').getAttribute('aria-pressed'),'false')
    await page.keyboard.press('Space');assert(await $('#vLocatorOverlay rect').isVisible())
    const atPhoto=await state();await openSource($('#vCredit .vLocatorLegend a'));assert.deepEqual(await state(),atPhoto)
    await click('#vReturn');await tick();await assertAngle(4);const st=await state()
    assert.equal(st.url,story.url);assert.equal(st.phase,story.phase)
    await click('#vClose');await tick();assert.deepEqual(await trail(),before)
    if(gl){assert.deepEqual(await page.evaluate(()=>window.__victoryCamera),eye);log(phase+' exact 16-element trail view matrix restored after manual look')}
    log(phase+' offline file: original wide JPG 960x720 exact SHA; locator screen box '+g.actual.map(x=>+x.toFixed(2)).join(',')+'; hide/show by keyboard, no zoom; model and photo each open exact URL in new tab. Same view 4, phase, route & distance restored: '+JSON.stringify(before))
  }
  assert.deepEqual(attempts,[]);assert.deepEqual(errs,[])
  log('PASS '+vp.width+'x'+vp.height+' '+(gl?'WebGL2':'fallback')+'; original tab issued zero http(s) requests')
  writeFileSync(out+'/checks.json',JSON.stringify({viewport:vp,webgl:gl,checks:records,errors:errs},null,2))
}
