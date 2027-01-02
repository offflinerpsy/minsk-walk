// Run from network. MW_MAP may point at the same catalogue in a flat build.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const read=name=>readFileSync('data/'+name)
async function main(){
 const {createFootGraph}=await import('./virtual-route.mjs')
 const g=createFootGraph(read('outdoor.bin'))
 const origin=g.nearest([-392.12,1768.22],.02).id
 const sites=JSON.parse(read('reach22.json')).sites
 const cases=[]
 for(const site of sites){
   const {matches,node,name,gate,meters,fee,proof}=site
   const expected=Math.round(g.route(origin,node).meters)
   assert.equal(expected,Math.round(g.route(node,origin).meters))
   for(const [alias,label] of matches){
     const names=matches.filter(r=>r[1]===label).map(r=>r[0])
     cases.push({alias,names,label,node,name,gate,gap:Math.round(meters),expected,
       paid:fee==='yes',track:proof.some(r=>r[1]==='track')})
   }
 }
 assert.equal(cases.length,54)
 assert.equal(new Set(cases.map(c=>c.alias)).size,54)
 assert.equal(new Set(cases.map(c=>c.names[0])).size,51)
 const browser=await chromium.launch({executablePath:process.env.MW_CHROMIUM||undefined,
   args:['--disable-background-networking','--disable-dev-shm-usage','--disable-gpu-compositing']})
 try{
   const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,
     hasTouch:true,offline:true,reducedMotion:'reduce'})
   const errors=[]
   page.on('pageerror',e=>errors.push(String(e)))
   page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
   page.setDefaultTimeout(60000)
   await page.goto(pathToFileURL(process.env.MW_MAP||'dist/map.html').href+'#virtual')
   const byId=id=>page.locator('#'+id)
   await byId('catalog').waitFor()
   assert.equal(await page.evaluate(()=>innerWidth),360)
   async function route(c,side){
     const result=await page.evaluate(()=>{
       const el=id=>document.getElementById(id)
       return {a:el('a').value,b:el('b').value,route:el('route').innerText,hint:el('hint').textContent,
         distance:el('distance').textContent,modal:el('landmarkPicker').open,
         overflow:['route','hint'].filter(k=>el(k).scrollWidth>el(k).clientWidth+1)}
     })
     assert.equal(result.modal,false)
     assert.deepEqual(result.overflow,[],c.alias+' narrow route')
     assert.equal(result[side],c.names[0])
     assert.equal(result[side==='b'?'a':'b'],'station')
     assert.equal(result.distance,'0 / '+c.expected+' м')
     assert.ok(result.route.replace(/\s/g,'').includes(c.expected+'мпешком'),result.route)
     assert.ok(result.route.includes(c.label)&&result.route.includes(c.name),result.route)
     assert.match(result.hint,/внешними подходами/)
     assert.match(result.hint,/не проверены/)
     note(result.route,c)
     assert.deepEqual(errors,[])
   }
   function note(text,c){
     assert.ok(text.includes('без маршрута внутри'),text)
     assert.ok(text.includes(c.gap?'До входа по OSM ещё ≈ '+c.gap+' м':'У входа по OSM'),text)
     assert.equal(text.includes('платный вход'),c.paid)
     assert.equal(text.includes('часть по проезду'),c.track)
   }
   for(const [i,c] of cases.entries()){
     // The previous flip leaves the station on alternating sides. Exercise
     // both picker buttons without a reset or programmatic selection.
     const side=i%2?'a':'b'
     await byId('catalog').tap()
     await byId('placeQuery').fill(c.alias)
     // w23586637 is both the cemetery record and the host of a memorial.
     // Searching the site deliberately returns both. Require exactly one
     // row with the requested key in its displayed OSM aliases.
     const hits=page.locator('#matches article')
     assert.equal(await hits.count(),c.alias==='w23586637'?2:1,c.alias+' results')
     const row=hits.filter({has:page.locator('small').filter({hasText:c.alias})})
     assert.equal(await row.count(),1,c.alias)
     const text=await row.innerText()
     assert.ok(text.includes(c.name)&&text.includes(c.label),text)
     for(const name of c.names)assert.ok(text.includes(name),name)
     note(text,c)
     const visible=await row.evaluate(el=>{
       const dialog=el.closest('dialog'),box=dialog.getBoundingClientRect()
       return box.left>=0&&box.right<=innerWidth+1&&box.bottom<=innerHeight+1&&box.top>=0&&
         [el,el.parentElement,dialog,...el.querySelectorAll('button,small,strong')].every(e=>e.scrollWidth<=e.clientWidth+1)
     })
     assert.ok(visible,c.alias+' narrow picker')
     await row.locator('button').nth(side==='a'?0:1).tap()
     await route(c,side)
     await byId('flip').tap()
     await route(c,side==='a'?'b':'a')
     console.log(c.alias,'=>',c.names[0],'node',c.node,'gate',c.gate,'station round trip',c.expected,'m each way')
   }
   assert.deepEqual(errors,[])
   console.log('PASS 360x740 offline, 54 aliases, 51 groups, 6 approaches, 108 directions')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
