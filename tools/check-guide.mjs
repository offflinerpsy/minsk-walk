// Run after npm run build. Tests an isolated copy of the standalone application.
// CHROME=/path/to/chromium node tools/check-guide.mjs [--webgl] [--mobile]
import { spawn } from 'node:child_process'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline'
const gl = process.argv.includes('--webgl')
const mobile = process.argv.includes('--mobile')
async function smoke(expectLive, tour) {
  const $ = (id) => document.getElementById(id)
  const check = (v, msg) => {
    if (!v) throw Error(msg)
    console.log('CHECK ok ' + msg)
  }
  const frame = () => new Promise((r) => requestAnimationFrame(r))
  const click = (id) => $(id).click()
  const fits = (id) => $(id).scrollWidth <= $(id).clientWidth + 1
  while (!$('loading').hidden) await frame()
  await document.fonts.ready
  check(document.body.classList.contains('live') === expectLive, 'render mode')
  check($('dialog').open && document.querySelectorAll('.reel img').length === 9, 'deep link and gallery')
  await Promise.all([...$('article').querySelectorAll('img')].map((im) => im.decode()))
  check(fits('article') && fits('dialog'), 'gallery width')
  const target = (selector) => {
    const b = document.querySelector(selector)
    const box = b.getBoundingClientRect()
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    check(hit?.closest('button') === b, 'pointer hits ' + selector)
    return hit
  }
  target('.photoPrev')
  target('#expandPhoto')
  target('.photoNext').closest('button').click()
  check(
    $('photoText').textContent.includes('Часы') ||
      $('picture').src === document.querySelectorAll('.reel img')[3].src,
    'clock photo',
  )
  click('expandPhoto')
  check($('dialog').classList.contains('large'), 'full view')
  target('.photoNext')
  target('#expandPhoto')
  $('dialog').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  click('compare')
  await frame()
  check(
    !$('dialog').open &&
      $('shotTitle').textContent.includes('Часы') &&
      location.search.includes('view=clock'),
    'clock match',
  )
  check(fits('sequence'), 'player width')
  click('afterShot')
  check($('shotTitle').textContent.includes('Кирова'), 'pedestrian camera')
  click('shotPhotos')
  click('begin')
  await frame()
  check(
    $('playShot').getAttribute('aria-label') === 'Пауза' &&
      $('shotTitle').textContent.includes('вокзал'),
    'start',
  )
  click('playShot')
  check($('playShot').getAttribute('aria-label') === 'Продолжить', 'pause')
  click('time')
  if (expectLive) click('time')
  check(location.search.includes('time=night'), 'night')
  for (let i = 0; i < 6; i++) {
    if (!expectLive) await $('still').decode()
    await frame()
    check($('shotNo').textContent.includes(i + 1 + ' / 6') && fits('sequence'), 'view ' + (i + 1))
    click('afterShot')
  }
  click('leaveShot')
  check(
    $('sequence').hidden && !location.search.includes('view=') && location.hash === '#station',
    'exit',
  )
  if (tour) {
    click('playSquare')
    const seen = new Set()
    while (!$('shotHint').textContent.includes('завершена')) {
      seen.add($('shotTitle').textContent)
      await frame()
    }
    check(
      seen.size === 6 && $('playShot').getAttribute('aria-label') === 'Посмотреть заново',
      'automatic playback to end',
    )
    click('leaveShot')
  }
  click('next')
  click('next')
  click('read')
  check(!!$('there'), 'standard place')
  click('close')
  target('#trailEntry')
  click('trailEntry')
  check($('trailTitle').textContent === 'Минская ратуша' && fits('trailPanel'), 'route opened')
  for (const b of ['trailPhoto', 'trailMap', 'trailExit', 'trailNext']) target('#' + b)
  check($('trailPlay').hidden !== expectLive, 'correct controls for renderer')
  if (expectLive) {
    click('trailPlay')
    await frame()
    await frame()
    click('trailPlay')
    const d = Number($('trailBar').value)
    check(d > 0 && d < 3, 'continuous walking from origin')
    click('trailSpeed')
    check($('trailSpeed').textContent === '2×', 'speed changes')
    click('trailPhoto')
    await frame()
    check($('dialog').open && Number($('trailBar').value) === d, 'photo holds position')
    click('there')
    check(!$('dialog').open && !$('trailPanel').hidden, 'close photo in place')
    $('trailBar').value = '910'
    $('trailBar').dispatchEvent(new Event('input'))
    check($('trailDistance').textContent.includes('92'), 'seek by distance')
    click('trailReverse')
    check($('trailTitle').textContent.includes('Зыбицкая'), 'reverse')
    click('trailReverse')
    document.querySelector('#trailMarks button').click()
  }
  const names = [
    'Минская ратуша',
    'Свято-Духов собор',
    'Зыбицкая улица',
    'Троицкое предместье',
    'Горбатый мост',
    'Остров слёз',
  ]
  for (let i = 0; i < names.length; i++) {
    if (!expectLive) await $('still').decode()
    else await frame()
    check($('trailTitle').textContent === names[i] && fits('trailPanel'), 'stop ' + i)
    if (i < 5) click('trailNext')
  }
  if (expectLive) check($('trailPlay').textContent === 'Обратно', 'reverse from island')
  click('trailMap')
  const label = [...document.querySelectorAll('#labels button')].find(
    (b) => b.title === 'Минская ратуша',
  )
  check(!label.hidden && !$('atlas').hidden, 'map shows route')
  label.click()
  check($('atlas').hidden && location.hash === '#town-hall', 'map returns to town hall')
  click('trailExit')
  check(
    $('trailPanel').hidden && !location.search.includes('walk=') && !$('place').hidden,
    'return to free walk',
  )
  if (expectLive) check(!$('world').getContext('webgl2').isContextLost(), 'context intact')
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
    process.argv.includes('--tour') +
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
  pathToFileURL(file).href + '?photos=square#gates',
])
const timeout = setTimeout(() => proc.kill(), 180000)
let ok = false
try {
  for await (const line of createInterface({ input: proc.stderr })) {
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
