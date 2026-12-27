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
const direct = process.argv.includes('--visit')
const terminal = process.argv.includes('--terminal')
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
  if (new URLSearchParams(location.search).get('visit') === 'station') {
    const hit = (selector) => {
      const b = document.querySelector(selector)
      check(!!b, 'station link ' + selector)
      b.scrollIntoView({ block: 'nearest' })
      const r = b.getBoundingClientRect()
      check(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === b,
        'pointer ' + selector,
      )
      b.click()
    }
    check(
      location.hash === '#station' && $('vCounter').textContent.includes('Реконструкция'),
      'direct station hall',
    )
    check($('vImage').hidden === expectLive && fits('vPanel') && fits('vBody'), 'arrival layout')
    if (!expectLive) await $('vImage').decode()
    hit('#vPair')
    await Promise.all([$('vImage').decode(), $('vReturn').querySelector('img').decode()])
    check(
      $('vCredit').textContent.includes('Groutas') &&
        $('vReturn').textContent.includes('В главном зале'),
      'hall model plus 2007 photo',
    )
    check(fits('vBody') && document.querySelectorAll('[data-photo]').length >= 8, 'hall album fits')
    hit('#vReturn')
    click('vInside')
    hit('[data-spot="4"]')
    check(location.search.includes('angle=4'), 'hall hotspot')
    click('vNext')
    click('vNext')
    check(location.search.includes('angle=6'), 'board view')
    click('vPair')
    click('vReturn')
    check(location.search.includes('angle=6'), 'shared reference preserves board camera')
    hit('#vCross')
    check(location.hash === '#gates' && fits('vBody'), 'across the square')
    hit('[data-spot="2"]')
    check($('vTitle').textContent.includes('часов'), 'clock pin opens dial')
    click('vPair')
    await $('vImage').decode()
    check($('vCredit').textContent.includes('Часы'), 'clock original')
    click('vReturn')
    click('vPrev')
    hit('[data-spot="4"]')
    click('vPair')
    await $('vImage').decode()
    check(
      $('vReturn').textContent.includes('Герб') && document.querySelectorAll('[data-photo]').length >= 9,
      'emblem comparison',
    )
    click('vReturn')
    hit('#vRoute')
    click('shotPhotos')
    click('openVisit')
    check(location.hash === '#station' && $('sequence').hidden, 'visit from arrival tour')
    click('vCross')
    click('vClose')
    check(
      location.search.includes('view=platform') && !$('sequence').hidden,
      'return to starting shot after switching monuments',
    )
    click('leaveShot')
    click('visitEntry')
    check(document.querySelectorAll('.vLibrary button').length >= 5 && fits('article'), 'new catalogue')
    hit('[data-open="gates"]')
    click('vWide')
    check(!$('vSpots').children.length, 'clear view hides pins')
    click('vWide')
    check($('vSpots').children.length >= 2, 'return of labels')
    click('vGo')
    check(
      $('visitShell').hidden && location.hash === '#gates' && $('walk').classList.contains('on'),
      'leave on foot',
    )
    if (expectLive) check(!$('world').getContext('webgl2').isContextLost(), 'context intact')
    console.log('CHECK complete')
    return
  }
  if (new URLSearchParams(location.search).has('visit')) {
    check(
      location.hash === '#red-church' &&
        $('vTitle').textContent.includes('Внутри') &&
        $('vCounter').textContent.includes('Реконструкция'),
      'direct nave URL',
    )
    check($('vImage').hidden === expectLive, 'live camera or static plate')
    if (!expectLive) await $('vImage').decode()
    click('vPair')
    await $('vImage').decode()
    check($('vCredit').textContent.includes('Роза изнутри'), 'interior photograph')
    click('vReturn')
    click('vNext')
    await frame()
    check($('vTitle').textContent.includes('алтарю'), 'turn from window to altar')
    click('vClose')
    check(!location.search.includes('visit=') && location.hash === '#red-church', 'leave direct visit')
    console.log('CHECK complete')
    return
  }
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
  check(document.querySelectorAll('[data-shot]').length === 10, 'avenue gallery')
  const photos = [...document.querySelectorAll('.reel button')]
  check(photos.length === 12, 'avenue photo count')
  for (const b of photos) {
    b.click()
    await $('picture').decode()
    check($('compare').textContent.includes('В модели'), 'compare with model')
  }
  document.querySelector('[data-shot="4"]').click()
  check(location.search.includes('view=portal'), 'church portal shot')
  click('shotPhotos')
  check($('photoText').textContent.length > 35, 'photo credit')
  click('close')
  click('leaveShot')
  for (let j = 0; j < 4; j++) click('next')
  click('read')
  check(!!$('there'), 'standard place')
  click('close')
  target('#trailEntry')
  click('trailEntry')
  check($('dialog').open && fits('article'), 'route chooser')
  target('#route-avenue')
  click('route-old-town')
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
  click('trailPhoto')
  click('openVisit')
  check(location.search.includes('visit=town-hall'), 'visit from walking route')
  document.querySelector('[data-illustration]').click()
  await $('vImage').decode()
  check(location.search.includes('image=2'), 'Kramer drawing from history')
  click('vClose')
  check(
    !$('trailPanel').hidden &&
      location.hash === '#town-hall' &&
      location.search.includes('walk=old-town'),
    'return to original walk',
  )
  click('trailExit')
  check(
    $('trailPanel').hidden && !location.search.includes('walk=') && !$('place').hidden,
    'return to free walk',
  )
  for (const [route, ids, metres] of [
    ['avenue', ['independence', 'red-church', 'post-office', 'gum', 'october'], 1115],
    ['plaza', ['independence', 'red-church'], 58],
  ]) {
    click('trailEntry')
    click('route-' + route)
    check(
      location.search.includes('walk=' + route) && $('trailMarks').children.length === ids.length,
      route + ' deep link',
    )
    for (const id of ids) {
      if (id !== ids[0]) click('trailNext')
      check(fits('trailPanel') && location.hash === '#' + id, route + ' ' + id)
      if (!expectLive) await $('still').decode()
    }
    if (expectLive) {
      $('trailBar').value = String(metres)
      $('trailBar').dispatchEvent(new Event('input'))
      check($('trailHint').textContent.toLowerCase().includes('переход'), route + ' below street')
      click('trailReverse')
      click('trailPlay')
      await frame()
      await frame()
      click('trailPlay')
      check(
        Number($('trailBar').value) < metres && location.search.includes('back=1'),
        route + ' reverse in tunnel',
      )
    }
    click('trailMap')
    check(
      ![...document.querySelectorAll('#labels button')].find((b) => b.title === 'Площадь Независимости')
        .hidden,
      route + ' map',
    )
    $('labels').querySelector('button:not([hidden])').click()
    click('trailExit')
  }
  click('trailEntry')
  click('showArchitecture')
  check(
    location.search.includes('view=government') && $('shotNo').textContent.includes('1 / 10'),
    'architecture preview',
  )
  click('beforeShot')
  check(location.search.includes('view=display'), 'avenue gallery loops independently')
  click('leaveShot')
  click('trailEntry')
  $('showStreet').scrollIntoView({ block: 'center' })
  target('#showStreet')
  click('showStreet')
  check(location.search.includes('view=book-shop') && fits('sequence'), 'street sequence')
  click('shotPhotos')
  check($('dialog').open && !!$('photoText'), 'avenue from street')
  click('close')
  click('beforeShot')
  check(location.search.includes('view=riverside') && location.hash === '#trinity', 'street loop')
  click('shotPhotos')
  check($('dialog').open && $('photoText').textContent.includes('Sazanovich'), 'riverside photo credit')
  check(document.querySelectorAll('.reel img').length === 9, 'nine street photos')
  for (let i = 0; i < 9; i++) {
    await $('picture').decode()
    check($('compare').textContent.length > 12, 'linked photograph ' + i)
    document.querySelector('.photoNext').click()
  }
  click('compare')
  check(location.search.includes('view=riverside'), 'return from photograph')
  click('shotPhotos')
  click('close')
  for (const name of ['book-shop', 'kerb', 'boulevard', 'central-market', 'linden', 'riverside']) {
    click('afterShot')
    check(location.search.includes('view=' + name) && fits('sequence'), 'street ' + name)
    if (name === 'linden') {
      click('shotPhotos')
      click('openVisit')
      click('vClose')
      check(location.search.includes('view=linden') && !$('sequence').hidden, 'tour resumes at linden')
    }
    if (!expectLive) await $('still').decode()
  }
  click('leaveShot')
  target('#visitEntry')
  click('visitEntry')
  const chooseVisit = (id) => document.querySelector('[data-open="' + id + '"]').click()
  check(
    $('dialog').open && fits('article') && document.querySelectorAll('[data-open]').length >= 3,
    'landmark shelf',
  )
  target('[data-open="red-church"]')
  chooseVisit('red-church')
  const tab = (key) => document.querySelector('[data-page="' + key + '"]').click()
  check(fits('vPanel') && fits('vBody') && fits('vStage') && $('vPanel').clientWidth > 0, 'visit layout')
  target('#vNext')
  target('#vClose')
  target('#vInside')
  click('vInside')
  check(
    location.search.includes('angle=5') && $('vCounter').textContent.includes('Реконструкция'),
    'inside the nave',
  )
  click('vPlus')
  check(!$('vMinus').disabled, 'zoom control')
  click('vCenter')
  check($('vMinus').disabled, 'recenter')
  click('vTime')
  if (!expectLive) await $('vImage').decode()
  else
    check(
      $('world').clientWidth === $('vStage').clientWidth &&
        $('world').clientHeight === $('vStage').clientHeight,
      'camera aspect',
    )
  click('vNext')
  check(location.search.includes('angle=6'), 'sanctuary')
  click('vWide')
  check(
    $('vStage').clientWidth === innerWidth && $('vStage').clientHeight === innerHeight,
    'expanded view',
  )
  click('vWide')
  target('#vPair')
  click('vPair')
  await $('vImage').decode()
  check(
    $('vCredit').textContent.includes('Adam Jones') &&
      location.search.includes('image=3') &&
      fits('vBody'),
    'paired photo',
  )
  click('vReturn')
  check(
    location.search.includes('angle=6') && !location.search.includes('image='),
    'same camera on return',
  )
  tab('video')
  check(
    document.querySelector('.vVideos a').target === '_blank' && fits('vBody'),
    'video opens separately',
  )
  tab('sources')
  check(
    document.querySelectorAll('.vLinks li').length >= 10 && fits('vBody'),
    'photo and chapter sources',
  )
  click('vOther')
  check(location.search.includes('visit=town-hall') && fits('vBody'), 'next landmark')
  click('vNext')
  click('vNext')
  click('vPair')
  await $('vImage').decode()
  check(location.search.includes('image=4'), 'clock details')
  click('vAll')
  chooseVisit('opera')
  check(location.search.includes('visit=opera') && fits('vPanel'), 'theatre arrival')
  for (const p of ['photos', 'sources', 'video', 'story']) {
    tab(p)
    check(fits('vBody') && fits('vPanel'), 'theatre ' + p)
    if (p === 'photos') {
      const photos = document.querySelectorAll('[data-photo]')
      for (const b of photos) {
        b.click()
        await $('vImage').decode()
      }
      check($('vCredit').textContent.includes('люстр'), 'chandelier')
    }
  }
  target('#vGo')
  click('vGo')
  check(
    $('visitShell').hidden &&
      $('walk').classList.contains('on') &&
      location.hash === '#opera' &&
      !location.search.includes('visit='),
    'return to street',
  )
  click('read')
  click('vClose')
  check($('visitShell').hidden && $('fly').classList.contains('on'), 'leave to aerial view')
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
  pathToFileURL(file).href +
    (terminal
      ? '?visit=station&angle=4'
      : direct
        ? '?visit=red-church&angle=5'
        : '?photos=square#gates'),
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
