// Run after npm run build. Tests an isolated copy of the standalone application.
// CHROME=/path/to/chromium node tools/check-guide.mjs [--webgl] [--mobile] [--visit | --terminal]
import { spawn } from 'node:child_process'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline'
const gl = process.argv.includes('--webgl')
const mobile = process.argv.includes('--mobile')

const route = process.argv.includes('--route')
async function smoke(expectLive, mobile, route) {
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
    const before=location.search+'|'+location.hash
    const metres = Number($('trailBar').value)
    check(Number.isFinite(metres) && Math.abs(metres - 259.798) < 0.3, 'cathedral chainage '+metres)
    click('trailPhoto'); click('openVisit')
    check(location.hash==='#holy-spirit'&&!$('visitShell').hidden,'open from excursion')
    click('vClose')
    check(Math.abs(Number($('trailBar').value) - metres) < 0.01,'physical chainage restored '+$('trailBar').value)
    check(before===location.search+'|'+location.hash&&$('visitShell').hidden,'return to same route position')
  } else {
    check(location.hash==='#holy-spirit'&&$('vTitle').textContent.includes('Фасад с площади'),'direct angle 3')
    check(fits('vPanel')&&fits('vBody')&&$('vImage').hidden===expectLive,'arrival layout')
    for (let i=0;i<5;i++) {
      if (!expectLive) await $('vImage').decode()
      const day=$('vImage').src
      for (let t=0;t<3 && !location.search.includes('time=night');t++) click('vTime')
      check(location.search.includes('time=night'),'night '+i)
      if (!expectLive) {await $('vImage').decode(); check(day!==$('vImage').src,'unique night frame '+i)}
      click('vTime')
      const before=$('vTitle').textContent
      click('vPair')
      await Promise.all([$('vImage').decode(),$('vReturn').querySelector('img').decode()])
      check($('vCredit').querySelector('a[href*="commons.wikimedia.org"]')&&fits('vBody'),'licensed comparison '+i)
      click('vReturn')
      check($('vTitle').textContent===before,'camera restored '+i)
      click('vNext')
    }
    const first = () => document.querySelector('[data-camera="0"]').click()
    first()
    const settle = async () => { await frame(); await frame() }
    const assertSpots = () => {
      const bs = Array.from($('vSpots').querySelectorAll('button'))
      check(bs.map(b=>b.dataset.spot).sort().join(',')==='4,5','both architectural labels')
      const r=bs.map(b=>b.getBoundingClientRect())
      check(r[0].right<=r[1].left || r[1].right<=r[0].left || r[0].bottom<=r[1].top || r[1].bottom<=r[0].top,'separate tap targets')
      for (let i=0;i<bs.length;i++){
        const hit=document.elementFromPoint(r[i].x+r[i].width/2,r[i].y+r[i].height/2)
        check(bs[i].contains(hit),'uncovered '+bs[i].textContent)
      }
    }
    await settle(); assertSpots()
    dispatchEvent(new Event('resize')); await settle(); assertSpots()
    for(const n of [5,4]){
      $('vSpots').querySelector('[data-spot="'+n+'"]').click()
      check(new URLSearchParams(location.search).get('angle')===String(n),'pin navigates '+n)
      if (n===5) check($('vTitle').textContent.includes('У ступеней входа'),'stair leads to entrance close-up')
      click('vPair'); await $('vImage').decode(); click('vReturn')
      check(new URLSearchParams(location.search).get('angle')===String(n),'pin photo returns '+n)
      first(); await settle(); assertSpots()
    }
    click('vWide'); await settle()
    check(!$('vSpots').children.length,'wide mode hides labels')
    click('vWide'); await settle(); assertSpots()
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
    mobile + ',' + route +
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
    (route ? '?walk=old-town&metres=260#holy-spirit' : '?visit=holy-spirit&angle=3'),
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
