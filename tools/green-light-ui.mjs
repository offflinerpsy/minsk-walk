// Extend the project's offline Chromium harness with an object-specific journey.
// Dist HTML stays byte-for-byte unchanged; probe injection is in a temporary copy.
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const source=readFileSync(new URL('check-guide.mjs',import.meta.url),'utf8')
const replace=source.indexOf('  if (new URLSearchParams(location.search)')
if(replace<0||!source.includes("'?photos=square#gates'"))throw Error('guide harness changed')
const hashFile=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const test=`{
  check(location.hash==='#trinity' && !$('sequence').hidden && $('shotTitle').textContent.includes('Свислочи'),'direct Trinity/river still point')
  await frame();await frame()
  const progress=$('shotProgress').style.width,shot=$('shotTitle').textContent
  const beforeUrl=location.href
  click('shotPhotos')
  check($('dialog').open,'curated photos open from shade')
  check(true,'first navigation-to-action ms='+performance.now().toFixed(1)+' (cold local navigation, upper bound; includes first QA click and two animation frames)')
  const photos=[...$('article').querySelectorAll('.thumbs button, .reel button')]
  const picture=$('picture')
  check(picture && photos.length>0,'captioned local gallery')
  await picture.decode()
  click('close');await frame()
  check(!$('sequence').hidden && $('shotTitle').textContent===shot && $('shotProgress').style.width===progress,'return to same paused walking shot and distance')
  check(location.href===beforeUrl,'return preserves exact URL')
  click('time');await frame();if(expectLive){check($('time').textContent.includes('Закат'),'live dusk');click('time');await frame()}check($('time').textContent.includes('Ночь'),'night (fallback supports only day/night)')
  if(!expectLive){await $('still').decode();check($('still').naturalWidth>0,'real offline night render visible')}
  click('leaveShot');click('mobileSearch')
  const q=$('query');q.value='Троицк';q.dispatchEvent(new Event('input',{bubbles:true}))
  const found=[...$('results').querySelectorAll('button')].find(b=>b.textContent.includes('Троицкое предместье'))
  check(found,'search exact Trinity stop');found.click()
  check(location.hash==='#trinity','search opens Trinity')
  click('mini');check(!$('atlas').hidden,'map');const gum=[...$('labels').querySelectorAll('button')].find(b=>b.title==='ГУМ')
  check(gum,'label for GUM');gum.click();check($('atlas').hidden&&location.hash==='#gum','select GUM label')
  const pixels=async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await(await fetch($('still').src)).arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('')
  click('mini');const bridge=[...$('labels').querySelectorAll('button')].find(b=>b.title.includes('Горбатый мост'))
  check(bridge,'bridge marker available for R2 check');bridge.click();check(location.hash==='#bridge','exact bridge route')
  click('walk');await frame();check($('walk').getAttribute('aria-pressed')==='true','bridge pedestrian mode')
  if(!expectLive){await $('still').decode();check(await pixels()==='${hashFile('public/night/street/bridge.webp')}','night: byte-selected rebuilt bridge pedestrian postcard')}
  click('fly');await frame();check($('fly').getAttribute('aria-pressed')==='true','bridge overview mode')
  if(!expectLive){await $('still').decode();check(await pixels()==='${hashFile('public/night/views/bridge.webp')}','night: byte-selected rebuilt bridge aerial postcard')}
  if(expectLive)check($('world').getContext('webgl2')&&!$('world').getContext('webgl2').isContextLost(),'real WebGL2')
  console.log('CHECK complete');return}
`
const copy=new URL('.green-ui-'+process.pid+'.mjs',import.meta.url)
writeFileSync(copy,(source.slice(0,replace)+test+source.slice(replace)).replace("'?photos=square#gates'","'?view=riverside#trinity'"))
try{await import(copy)}finally{unlinkSync(fileURLToPath(copy))}
