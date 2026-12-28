// Run after npm run build. Tests an isolated copy of the standalone application.
// CHROME=/path/to/chromium node tools/check-island.mjs [--webgl] [--mobile] [--route [--back]]
import { spawn } from 'node:child_process'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline'
const gl = process.argv.includes('--webgl')
const mobile = process.argv.includes('--mobile')
const startAngle=Number(process.argv.find(a=>a.startsWith('--angle='))?.split('=')[1] || 3)
if (![1,2,3,4,5,6].includes(startAngle)) throw new Error('invalid initial angle')

const route = process.argv.includes('--route')
const reverse = process.argv.includes('--back')
async function smoke(expectLive, mobile, route, startAngle, wantBack) {
  const $ = id => document.getElementById(id)
  const check = (ok,label) => { if (!ok) throw Error(label); console.log('CHECK ok '+label) }
  const frame = () => new Promise(requestAnimationFrame)
  const click = id => { if (!$(id)) throw Error('missing '+id); $(id).click() }
  const fits = id => $(id).scrollWidth <= $(id).clientWidth + 1
  while (!$('loading').hidden) await frame()
  await document.fonts.ready
  check(document.body.classList.contains('live')===expectLive,'mode')
  check(innerWidth===(mobile?390:1350)&&innerHeight===(mobile?844:875),'viewport')
  if (route) {
    // The terminal initially faces back toward town. Exercise both actual directions.
    if (expectLive && $('trailPanel').classList.contains('inReverse') !== wantBack) click('trailReverse')
    const before=location.search+'|'+location.hash
    const metre=Number($('trailBar').value), backwards=$('trailPanel').classList.contains('inReverse')
    if(expectLive) check(backwards===wantBack,'requested route direction')
    check(Math.abs(metre-1340.04)<0.15,'actual slider before visit '+metre)
    click('trailPhoto'); click('openVisit')
    check(location.hash==='#island'&&!$('visitShell').hidden,'open from excursion')
    click('vClose')
    check(before===location.search+'|'+location.hash&&$('visitShell').hidden,'return to same route URL')
    check(Math.abs(Number($('trailBar').value)-metre)<0.001 && $('trailPanel').classList.contains('inReverse')===backwards,
      'actual position and direction after return '+$('trailBar').value+' '+(backwards?'backward':'forward'))
  } else {
    check(location.hash==='#island'&&new URLSearchParams(location.search).get('angle')===String(startAngle),'direct angle '+startAngle)
    check(fits('vPanel')&&fits('vBody')&&$('vImage').hidden===expectLive,'arrival layout')
    const seen = new Set()
    let labels = 0
    for (let i=0;i<6;i++) {
      if (!expectLive) await $('vImage').decode()
      check(!$('vCounter').textContent.includes('Документальное фото') && !$('vTime').hidden,'model with day/night '+i)
      const day=$('vImage').src
      for (let t=0;t<3 && !location.search.includes('time=night');t++) click('vTime')
      check(location.search.includes('time=night'),'night '+i)
      if (!expectLive) {await $('vImage').decode(); check(day!==$('vImage').src,'unique night frame '+i)}
      click('vTime')
      const before=$('vTitle').textContent
      seen.add(before)
      labels += $('vSpots').children.length
      const pairedAngle=Number(new URLSearchParams(location.search).get('angle')||1)
      click('vPair')
      await Promise.all([$('vImage').decode(),$('vReturn').querySelector('img').decode()])
      check($('vCredit').querySelector('a[href*="commons.wikimedia.org"]')&&fits('vBody'),'licensed comparison '+i)
      const original=$('vCredit').querySelector('a[href*=\"commons.wikimedia.org\"]').href
      if(pairedAngle===6) check(original.includes('Bridge_Island_of_Tears_'),'shore reference looking from island')
      click('vReturn')
      check($('vTitle').textContent===before,'camera restored '+i)
      click('vNext')
    }
    check(seen.size===6, 'six distinct angles')
    check(labels>0, 'label overlays')
    for (let i=0; i<6 && !$('vSpots').firstElementChild; i++) click('vNext')
    const pin=$('vSpots').firstElementChild
    check(!!pin,'visible landmark pin')
    const to=pin.dataset.spot; pin.click()
    check(Number(new URLSearchParams(location.search).get('angle')||1)===+to,'pin opens its destination')
    for(const name of ['video','sources']){
      const tab=document.querySelector('[data-page="'+name+'"]')
      check(!!tab,'tab '+name); tab.click()
      check($('vBody').querySelector('a[href^="https://"]'),'link in '+name)
    }
    click('vClose')
    check($('visitShell').hidden&&!location.search.includes('visit='),'close direct')
  }
  if(expectLive) check(!$('world').getContext('webgl2').isContextLost(),'context intact')
  console.log('CHECK complete')
}
const work = mkdtempSync(join(tmpdir(), 'minsk-guide-'))
const file = join(work, 'test.html')
const html = readFileSync('dist/index.html', 'utf8').replace(
  '</body>',
  () =>
    '<script>(' +
    smoke.toString() +
    ')(' +
    gl +
    ',' +
    mobile + ',' + route + ',' + startAngle + ',' + reverse +
    ').catch(e=>console.log("CHECK failure "+e))</script></body>',
)
writeFileSync(file, html)
const proc = spawn(process.env.CHROME || 'chromium', [
  '--headless',
  '--disable-dev-shm-usage',
  '--disable-background-networking',
  '--no-first-run',
  '--user-data-dir=' + join(work, 'profile'),
  '--enable-logging=stderr',
  '--window-size=' + (mobile ? '390,844' : '1350,875'),
  ...(gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl']),
  pathToFileURL(file).href +
    (route ? '?walk=old-town&metres=1340.04' + (reverse ? '&back=1' : '') + '#island' : '?visit=island&angle='+startAngle),
])
const timeout = setTimeout(() => proc.kill(), gl ? 420000 : 180000)
let ok = false
try {
  for await (const line of createInterface({ input: proc.stderr })) {
    if (line.includes('Shader Error') || line.includes('VALIDATE_STATUS false'))
      throw Error(line.slice(0, 500))
    const msg = line.match(/"CHECK (.*?)", source:/)?.[1]
    if (!msg) continue
    console.log(msg)
    if (msg === 'complete' || msg.startsWith('failure')) {
      ok = msg === 'complete'
      break
    }
  }
} finally {
  clearTimeout(timeout)
  if (proc.exitCode === null && !proc.signalCode) {
    proc.kill()
    await new Promise((r) => proc.on('exit', r))
  }
  rmSync(work, { recursive: true, force: true, maxRetries: 4 })
}
if (!ok) throw Error('Guide check failed')
