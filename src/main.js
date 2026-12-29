import { visitPanel } from './visits.js'
import { readVisit, visitFor, visitPoster } from './visitData.js'
import { planner, readPlan } from './routePlanner.js'
import { tracks } from './trail.js'
import { walkPanel } from './walkPanel.js'
import { hasGuide, showGuide } from './guide.js'
import { tourFor, tours } from './tours.js'
import { shotImage, poseAt } from './square.js'
import * as T from 'three'
import { icon } from './icons.js'
import { startWorld } from './world.js'
import { atlas } from './atlas.js'
import { views } from './views.js'
import { city, ground, points, clamp, edge } from './geo.js'

const $ = (id) => document.getElementById(id)
const app = $('world'),
  dialog = $('dialog'),
  article = $('article'),
  query = $('query'),
  search = $('searchBox'),
  header = document.querySelector('header')
let place =
    points.find((p) => p.id === location.hash.substring(1)) ||
    points.find((p) => p.id === 'gates') ||
    points[0],
  world,
  fly = true,
  phase = Math.max(
    0,
    ['day', 'dusk', 'night'].indexOf(new URLSearchParams(location.search).get('time')),
  ),
  route = null,
  modeMoved = false,
  serial = 0,
  noticeTimer
const repo = 'https://github.com/offflinerpsy/minsk-walk'
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const dist = (p, x, z) => Math.hypot(p.x - x, p.z - z)
const link = (url, label) =>
  '<a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' + esc(label) + '</a>'
const district = (p) =>
  p.district ||
  (['trinity', 'bogdanovich'].includes(p.id)
    ? 'Троицкое предместье'
    : p.id === 'island'
      ? 'Свислочь'
      : p.id === 'opera'
        ? 'Театральный сквер'
        : 'Верхний город')
function note(message) {
  clearTimeout(noticeTimer)
  $('notice').hidden = false
  $('notice').textContent = message
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 3000)
}
function popup(html, klass = '') {
  dialog.onkeydown = null
  article.innerHTML = html
  dialog.className = klass
  article.scrollTop = 0
  if (!dialog.open) dialog.showModal()
  world?.reset()
}
function close() {
  if (dialog.open) dialog.close()
}
$('close').onclick = close
dialog.onclick = (e) => {
  if (e.target === dialog) close()
}
const launch = new URLSearchParams(location.search)
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const sequence = $('sequence')
let reel = null
function address(view, position, dir) {
  try {
    const url = new URL(location.href)
    url.hash = place.id
    for (const key of ['visit', 'angle', 'tab', 'image']) url.searchParams.delete(key)
    url.searchParams.delete('walk')
    for(const key of ['rgx','rgz','rgmode'])url.searchParams.delete(key)
    url.searchParams.delete('view')
    url.searchParams.delete('photos')
    if (view) url.searchParams.set('view', view)
    url.searchParams.delete('metres')
    url.searchParams.delete('back')
    if (trail.active) {
      url.searchParams.set('walk', trail.track.key)
      if(trail.track.planner?.mode==='step-free')url.searchParams.set('rgmode','step-free')
      if (Number.isFinite(position)) url.searchParams.set('metres', trail.track.graphMode?String(position):position.toFixed(1))
      if (dir === -1) url.searchParams.set('back', '1')
    }
    history.replaceState(null, '', url)
  } catch {}
}
function catalogue(album = reel?.tour ?? tourFor(place)) {
  if (reel) setPlaying(false)
  const monument = visitFor(place.id)
  showGuide({
    place,
    points,
    popup,
    link,
    esc,
    night: phase === 2,
    album,
    visit: monument ? () => portal.open(monument) : null,
    enter: (idx, play) => enterShot(idx, play, album),
    active: reel?.tour === album ? reel.idx : undefined,
  })
}
function presentShot() {
  const s = reel.tour.shots[reel.idx]
  const position = poseAt(s, world && !reduceMotion.matches ? reel.ms / 10000 : 0.5)
  if (world) world.present(position, s.air, s.id)
  else {
    const [x, z, , a, b] = position
    $('still').src = ASSETS[shotImage(s, phase === 2)]
    $('softMat').hidden = false
    $('softMat').src = $('still').src
    $('still').alt = s.title
    map.update(x, z, Math.atan2(x - a, z - b), place, true)
  }
}
function setPlaying(on) {
  reel.playing = on
  reel.last = performance.now()
  const label = on ? 'Пауза' : reel.ms >= 10000 ? 'Посмотреть заново' : 'Продолжить'
  $('playShot').setAttribute('aria-label', label)
  $('playShot').title = label
  $('playShot').innerHTML = icon(on ? 'pause' : 'play')
}
function tick(now) {
  if (!reel) return
  const elapsed = Math.max(0, now - reel.last)
  reel.last = now
  if (reel.playing && !document.hidden && !dialog.open && $('atlas').hidden && $('results').hidden) {
    reel.ms += Math.min(500, elapsed)
    if (reel.ms >= 10000) {
      if (reel.idx === reel.tour.shots.length - 1) {
        reel.ms = 10000
        setPlaying(false)
        $('shotHint').textContent = 'Прогулка завершена. Выберите другой ракурс или откройте фотографии.'
      } else {
        enterShot(reel.idx + 1, true)
        return
      }
    }
    if (world && !reduceMotion.matches) presentShot()
    $('shotProgress').style.transform = 'scaleX(' + reel.ms / 10000 + ')'
  }
  reel.frame = requestAnimationFrame(tick)
}
function enterShot(i, play = false, tour = reel?.tour ?? tourFor(place)) {
  trail.leave()
  const { shots } = tour
  if (reel) cancelAnimationFrame(reel.frame)
  const idx = (i + shots.length) % shots.length,
    s = shots[idx]
  stopTour()
  endSearch()
  close()
  world?.reset()
  place = points.find((p) => p.id === s.place)
  fly = !!s.air
  modeMoved = true
  reel = { idx, tour, ms: play ? 0 : 5000 }
  card()
  address(s.id)
  if (sequence.hidden) {
    document.body.classList.add('guided')
    sequence.hidden = false
    sequence.innerHTML = `<div id="shotInfo" aria-live="polite"><small id="shotNo"></small><strong id="shotTitle"></strong><span id="shotHint"></span></div>
      <div class="controls">
        <button id="beforeShot" aria-label="Предыдущий ракурс">${icon('left')}</button>
        <button id="playShot"></button>
        <button id="afterShot" aria-label="Следующий ракурс">${icon('right')}</button>
        <button id="shotPhotos">${icon('photo')} Фото</button>
        <button id="leaveShot"></button>
      </div><div class="duration"><div id="shotProgress"></div></div>`
    $('beforeShot').onclick = () => enterShot(reel.idx - 1, reel.playing)
    $('afterShot').onclick = () => enterShot(reel.idx + 1, reel.playing)
    $('playShot').onclick = () => (reel.ms >= 10000 ? enterShot(0, true) : setPlaying(!reel.playing))
    $('shotPhotos').onclick = story
    $('leaveShot').onclick = exitShot
  }
  $('leaveShot').innerHTML = icon('x') + (world ? 'Свободно' : 'Выйти')
  $('leaveShot').title = world ? 'Управлять камерой самостоятельно' : 'Закрыть прогулку'
  $('shotNo').textContent = tour.title + ' · ' + (idx + 1) + ' / ' + shots.length
  $('shotTitle').textContent = s.title
  $('shotHint').textContent = s.detail
  $('shotProgress').style.transform = 'scaleX(' + reel.ms / 10000 + ')'
  setPlaying(play)
  presentShot()
  reel.frame = requestAnimationFrame(tick)
}
function exitShot() {
  if (!reel) return
  cancelAnimationFrame(reel.frame)
  reel = null
  sequence.hidden = true
  world?.finishShot()
  $('softMat').hidden = true
  document.body.classList.remove('guided')
  card()
  address()
}
$('playSquare').onclick = () => enterShot(0, !reduceMotion.matches)
let lastPlan=null
function graphCoords() {const q=trail.position(), pose=trail.gaze();if(!pose)return;const c=world?.camera;const x=c?.position.x??pose.x,z=c?.position.z??pose.z,y=c?.position.y??(pose.floor+1.77),heading=c?.rotation.y??pose.heading,pitch=c?.rotation.x??pose.pitch;popup('<section><h2>Моя точка на линии</h2><output id="rgPose">'+[x,y,z,heading,pitch,q.d,q.dir].map(v=>Number(v).toFixed(5)).join(' / ')+'</output><p>X / Y / Z (метры), поворот / наклон (радианы), пройдено (метры), направление. Север сверху на карте.</p></section>','routes')}
function chooseWalk() {
  const summaries = [
    'Дом правительства, Красный костёл, Главпочтамт, ГУМ и Октябрьская площадь',
    'С южной стороны проспекта через подземный переход к Красному костёлу',
    'Через Верхний город и набережную Свислочи к Троицкому предместью',
  ]
  const covers = ['gum', 'red-church', 'trinity']
  const cards = tracks.map((track, i) => {
    const km =
      track.length < 1000
        ? Math.round(track.length) + ' м'
        : (track.length / 1000).toFixed(2).replace('.', ',') + ' км'
    const photo = ASSETS[points.find((p) => p.id === covers[i]).photo]
    return (
      '<button class="routeCard" id="route-' +
      track.key +
      '"><img alt="" src="' +
      photo +
      '"><span><small>' +
      km +
      ' · ' +
      track.stops.length +
      (track.stops.length === 2 ? ' остановки' : ' остановок') +
      '</small><strong>' +
      track.name +
      '</strong><span>' +
      summaries[i] +
      '</span></span>' +
      icon('right') +
      '</button>'
    )
  })
  popup(
    '<section><h2>Маршруты пешком</h2><button id="buildOwnRoute">Свой маршрут: выбрать начало и конец</button>' +
      cards.join('') +
      '<button id="showStreet">' +
      icon('play') +
      'Минск в деталях · 1 мин</button>' +
      '<button id="showArchitecture">' +
      icon('play') +
      'Проспект за 1 мин 40 с</button></section>',
    'routes',
  )
  $('buildOwnRoute').onclick=()=>{
    const active=trail.active&&trail.track.graphMode?trail.track.planner:null
    planner({popup,previous:active??lastPlan,active,position:active&&world&&!world.flying?[world.camera.position.x,world.camera.position.z]:null,
      start(track,metres){lastPlan=track.planner;trail.start(null,false,metres,track)}})
  }
  $('showStreet').onclick = () => enterShot(0, !reduceMotion.matches, streetTour)
  $('showArchitecture').onclick = () =>
    enterShot(
      0,
      !reduceMotion.matches,
      tours.find((t) => t.key === 'avenue'),
    )
  for (const t of tracks) $('route-' + t.key).onclick = () => trail.start(null, false, null, t)
}
$('trailEntry').onclick = chooseWalk
function openLink() {
  const tour = tours.find((t) => t.shots.some((s) => s.id === launch.get('view')))
  const idx = tour?.shots.findIndex((s) => s.id === launch.get('view')) ?? -1
  if (initialVisit) portal.open(initialVisit.v, initialVisit)
  else if (initialTrack)
    trail.start(
      place.id,
      launch.get('back') === '1',
      initialTrack.graphMode?initialTrack.startMetres:launch.has('metres')?Number(launch.get('metres')):null,
      initialTrack,
    )
  else if (launch.get('walk') === 'architecture')
    enterShot(
      0,
      !reduceMotion.matches,
      tours.find((t) => t.key === 'avenue'),
    )
  else if (launch.get('walk') === 'street') enterShot(0, !reduceMotion.matches, streetTour)
  else if (launch.get('walk') === 'square') enterShot(0, !reduceMotion.matches, tours[0])
  else if (idx !== -1) enterShot(idx, false, tour)
  else if (launch.get('photos') === 'street' && streetTour.shots.some((s) => s.place === place.id))
    catalogue(streetTour)
  else if (hasGuide(place) && launch.get('photos') === tourFor(place).key) catalogue()
}
function story() {
  if (reel) setPlaying(false)
  trail.pause()
  const v = visitFor(place.id)
  if (v && !trail.active && !reel) return portal.open(v)
  if (reel || hasGuide(place)) return catalogue()
  let p = place
  popup(
    '<img alt="' +
      esc(p.photoAlt) +
      '" src="' +
      ASSETS[p.photo] +
      '"><div class="body"><h2>' +
      esc(p.title) +
      '</h2><p class="meta">' +
      esc(p.address) +
      '</p><p>' +
      esc(p.text) +
      '</p><p class="note">Фото · ' +
      link(p.photoPage, p.photoTitle) +
      '<br>' +
      link(p.photoLicense, p.photoCredit) +
      '</p><p class="note">' +
      p.sources.map((u, i) => link(u, 'Источник ' + (i + 1))).join(' · ') +
      ' · ' +
      link(
        'https://www.openstreetmap.org/?mlat=' +
          p.lat +
          '&mlon=' +
          p.lon +
          '#map=18/' +
          p.lat +
          '/' +
          p.lon,
        'На карте OSM',
      ) +
      '</p>' +
      (v ? '<button id="openVisit">' + icon('museum') + ' Виртуальный визит</button>' : '') +
      '<button id="there">' +
      icon(trail.active || fly ? 'walk' : 'fly') +
      (trail.active ? 'Вернуться на маршрут' : fly ? 'Посмотреть с улицы' : 'Подняться над городом') +
      '</button></div>',
  )
  if (v) $('openVisit').onclick = () => portal.open(v)
  $('there').onclick = () => {
    close()
    if (trail.active) return
    modeMoved = false
    switchMode(!fly)
  }
}
function about() {
  popup(
    '<div class="body"><h2>Гуляем па Мінску</h2><p>От вокзала через Ворота Минска к площади Независимости, дальше по проспекту до площади Победы. Во второй части прогулки вас ждут Верхний город, Троицкое предместье и Большой театр. Выбирайте место на карте или откройте экскурсию по всем ' +
      points.length +
      ' остановкам.</p><p>Пройдите по проспекту, спуститесь в переход или прогуляйтесь вдоль Свислочи. Откройте маршруты под логотипом или клавишей R. Выберите остановку на линии или карте. В 3D нажмите «Идти», скорость меняется от 1× до 8×. Чтобы остановиться и осмотреться, потяните за сцену. Пробел продолжит прогулку. Esc возвращает свободное управление.</p>' +
      '<p>Откройте «Достопримечательности» или «Посетить» на телефоне. Метки на зданиях открывают крупные планы, стрелки переключают ракурсы. Нажмите «Сравнить с фото», чтобы увидеть снимок и модель рядом. Из прогулки откройте фотографию остановки и нажмите «Виртуальный визит». Крестик вернёт вас на маршрут.</p>' +
      (world
        ? '<p>Тяните мышью, чтобы осмотреться. Идите или летите клавишами <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. Удерживайте Shift для ускорения. Колесо меняет высоту в полёте. На телефоне используйте круг слева и проводите пальцем по экрану.</p><p><kbd>F</kbd> Сменить режим · <kbd>M</kbd> Карта<br><kbd>T</kbd> Время суток · <kbd>I</kbd> О месте<br><kbd>Q</kbd> Ниже · <kbd>E</kbd> Выше</p>'
        : '<p>В этом браузере не удалось запустить WebGL 2. Открыты заранее отрисованные виды из 3D-сцены. Выбирайте места, переключайтесь между землёй и высотой, сравнивайте с фотографиями. Для свободного движения нужен WebGL 2.</p>') +
      '<p class="note">Версия 0.9 · Планировка взята из OpenStreetMap. Высоты, фасады и движение приближённые. Фотографии показывают город в разные годы. Для реальной навигации используйте актуальные карты.</p><p>' +
      link(repo, 'GitHub') +
      ' · ' +
      link(repo + '/blob/main/SOURCES.md', 'Данные и лицензии') +
      '</p><button id="suggest">Предложить место</button></div>',
  )
  $('suggest').onclick = () =>
    window.open(repo + '/issues/new?template=place.yml', '_blank', 'noopener,noreferrer')
}
$('help').onclick = about
$('read').onclick = story
const map = atlas((p) => select(p), jump)
const trail = walkPanel({
  map,
  getWorld: () => world,
  night: () => phase === 2,
  before() {
    close()
    endSearch()
    map.hide()
    exitShot()
    stopTour()
    world?.reset()
    fly = false
    modeMoved = true
  },
  changePlace(p, d, dir) {
    place = p
    address(null, d, dir)
  },
  openPhoto: story,
  after(p) {
    $('softMat').hidden = true
    place = p
    card()
    address()
  },
})
$('rgWhere').onclick=()=>{trail.pause();graphCoords()}
let resumeVisit = null
const portal = visitPanel({
  getWorld: () => world,
  getPhase: () => phase,
  changeTime: () => $('time').click(),
  playSquare: () => enterShot(0, !reduceMotion.matches, tours[0]),
  popup,
  esc,
  prepare(id) {
    if (!portal.active) {
      if (trail.active) {
        const { d, dir } = trail.position(),
          route = trail.track,
          origin = place.id
        const gaze = trail.gaze()
        resumeVisit = () => { trail.start(origin, dir === -1, d, route);trail.restoreGaze(gaze) }
      } else if (reel) {
        const { idx, tour, ms } = reel
        resumeVisit = () => {
          enterShot(idx, false, tour)
          reel.ms = ms
          $('shotProgress').style.transform = 'scaleX(' + ms / 10000 + ')'
          presentShot()
        }
      }
    }
    close()
    endSearch()
    map.hide()
    trail.leave()
    exitShot()
    stopTour()
    world?.reset()
    place = points.find((p) => p.id === id)
    fly = true
    modeMoved = false
    card()
    return !!resumeVisit
  },
  leave(street) {
    const resume = resumeVisit
    resumeVisit = null
    if (!street && resume) {
      resume()
      return
    }
    fly = !street
    world?.mode(fly, place)
    select(place, true)
  },
})
function jump(x, z) {
  trail.leave()
  exitShot()
  if (!world) {
    let p = points.reduce((a, b) => (dist(a, x, z) < dist(b, x, z) ? a : b))
    select(p)
    note('Ближайшая видовая точка')
    return
  }
  stopTour()
  modeMoved = true
  world.jump(x, z)
  place = points.reduce((a, b) => (dist(a, x, z) < dist(b, x, z) ? a : b))
  card()
}
function card() {
  let p = place
  const tour = tourFor(p)
  $('playSquare').hidden = !tour
  if (tour) {
    $('playSquare').setAttribute('aria-label', 'Смотреть ракурсы · ' + tour.title)
    $('playSquare').title = tour.title + ' · ' + tour.duration
  }
  $('more').innerHTML = visitFor(p.id)
    ? icon('museum') + 'Посетить · 3D и фото'
    : hasGuide(p)
      ? icon('photo') + 'Фото и ' + tour.shots.length + ' ракурсов'
      : 'О месте ' + icon('book')
  $('more').classList.toggle('special', hasGuide(p) || !!visitFor(p.id))
  $('name').textContent = p.title
  $('district').textContent = district(p)
  $('thumb').src = ASSETS[p.photo]
  $('count').textContent = points.indexOf(p) + 1 + ' / ' + points.length
  $('walk').classList.toggle('on', !fly)
  $('fly').classList.toggle('on', fly)
  $('walk').setAttribute('aria-pressed', !fly)
  $('fly').setAttribute('aria-pressed', fly)
  $('zoom').hidden = !fly || !world
  if (!world) {
    const [x, z, h, X, Z, t, u, v] = views[p.id] || [
      p.x - 35,
      p.z + 35,
      40,
      p.x,
      p.z,
      0,
      p.x - 12,
      p.z + 12,
    ]
    const a = fly ? x : u,
      b = fly ? z : v
    const base = (fly ? 'views/' : 'street/') + p.id
    const night = ASSETS['night/' + base + '.webp']
    $('time').hidden = !night
    $('still').src = (phase === 2 && night) || ASSETS[base + '.jpg'] || ASSETS[p.photo]
    $('still').alt = p.title
    map.update(a, b, Math.atan2(a - X, b - Z), p, true)
  }
}
function select(p, immediate = false, keep = false) {
  trail.leave()
  exitShot()
  if (!keep) stopTour()
  close()
  endSearch()
  place = p
  modeMoved = false
  card()
  world?.visit(p, immediate)
  address()
}
function switchMode(next) {
  trail.leave()
  exitShot()
  if (next === fly) {
    select(place)
    return
  }
  fly = next
  world?.mode(fly, modeMoved ? null : place)
  card()
}
function step(n, auto = false) {
  const i = points.indexOf(place) + n
  if (auto && i === points.length) {
    stopTour()
    note('Экскурсия завершена')
    return
  }
  select(points[(i + points.length) % points.length], false, !!route)
  if (route) route.next = performance.now() + 11500
}
function stopTour() {
  if (!route) return
  clearInterval(route.id)
  route = null
  $('tour').classList.remove('on')
  $('tour').innerHTML = icon('route') + 'Экскурсия'
}
$('tour').onclick = () => {
  if (route) {
    stopTour()
    return
  }
  select(points[0])
  $('tour').classList.add('on')
  $('tour').textContent = 'Завершить'
  route = {
    next: performance.now() + 11500,
    id: setInterval(() => {
      if (document.hidden || dialog.open || !$('atlas').hidden || !$('results').hidden) {
        route.next = performance.now() + 11000
        return
      }
      if (performance.now() > route.next) step(1, true)
    }, 300),
  }
  note('Откройте карточку, чтобы остановиться и прочитать историю')
}
$('prev').onclick = () => step(-1)
$('next').onclick = () => step(1)
$('walk').onclick = () => switchMode(false)
$('fly').onclick = () => switchMode(true)
$('brand').onclick = () => select(points.find((p) => p.id === 'gates') || points[0])
function updateLight() {
  world?.light(phase)
  $('time').setAttribute('aria-label', 'Время суток · ' + ['День', 'Закат', 'Ночь'][phase])
  $('time').innerHTML =
    icon(['sun', 'dusk', 'night'][phase]) + '<span>' + ['День', 'Закат', 'Ночь'][phase] + '</span>'
}
$('time').onclick = () => {
  phase = world ? (phase + 1) % 3 : phase === 2 ? 0 : 2
  updateLight()
  if (!world) {
    if (trail.active) trail.still()
    else if (reel) presentShot()
    else card()
  }
  try {
    const url = new URL(location.href)
    if (phase) url.searchParams.set('time', phase === 2 ? 'night' : 'dusk')
    else url.searchParams.delete('time')
    history.replaceState(null, '', url)
  } catch {}
}
$('full').hidden = !document.fullscreenEnabled
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    note('Полный экран недоступен в этом окне')
  }
}
const norm = (s) => s.toLowerCase().replace(/[ё]/g, 'е').replaceAll('і', 'и').replaceAll('ў', 'у')
const addresses = city.buildings.filter((b) => b[6] && /[а-яі]/i.test(b[6]))
function results() {
  let q = norm(query.value.trim()),
    list = $('results')
  list.replaceChildren()
  list.hidden = false
  for (let p of points) {
    if (
      !norm(p.title + ' ' + p.address + ' ' + district(p) + ' ' + (p.aliases || []).join(' ')).includes(
        q,
      )
    )
      continue
    let node = document.createElement('button')
    node.innerHTML =
      '<img alt="" src="' +
      ASSETS[p.photo] +
      '"><span>' +
      esc(p.title) +
      '<small>' +
      esc(p.address) +
      '</small></span>'
    node.onclick = () => select(p)
    list.append(node)
  }
  if (q && world) {
    let options = new Map()
    for (let [, w, , p, name] of city.roads)
      if (name && norm(name).includes(q)) {
        // Return the segment nearest to the current position, inside the playable square.
        const { x: cx, z: cz } = world.camera.position
        let best = options.get(name),
          limit = best ? Math.hypot(best[0] - cx, best[1] - cz) : Infinity
        for (let j = 0; j < p.length; j += 2) {
          if (Math.max(Math.abs(p[j]), Math.abs(p[j + 1])) >= edge) continue
          const d = Math.hypot(p[j] - cx, p[j + 1] - cz)
          if (d < limit) {
            limit = d
            options.set(name, [p[j], p[j + 1]])
          }
        }
      }
    for (let b of addresses) if (norm(b[6]).includes(q)) options.set(b[6], [b.cx, b.cz])
    for (let [title, [x, z]] of Array.from(options).slice(0, 14)) {
      if (Math.max(Math.abs(x), Math.abs(z)) >= edge) continue
      let node = document.createElement('button')
      node.innerHTML = icon('pin') + esc(title)
      node.onclick = () => {
        endSearch()
        jump(x, z)
        note(title)
      }
      list.append(node)
    }
  }
  if (!list.children.length) list.innerHTML = '<p>Совпадений нет. Попробуйте другое название.</p>'
}
function endSearch() {
  $('results').hidden = true
  query.blur()
  query.value = ''
  header.classList.remove('find')
}
query.oninput = query.onfocus = results
query.onkeydown = (e) => {
  if (e.code === 'Enter') $('results').querySelector('button')?.click()
}
$('mobileSearch').onclick = () => {
  header.classList.add('find')
  query.focus()
}
$('cancel').onclick = endSearch
document.addEventListener('pointerdown', (e) => {
  if (!search.contains(e.target) && !$('mobileSearch').contains(e.target)) endSearch()
})
let drag
app.onpointerdown = (e) => {
  exitShot()
  app.setPointerCapture(e.pointerId)
  drag = [e.clientX, e.clientY]
}
app.onpointermove = (e) => {
  if (drag) {
    if (trail.active) trail.panBy(e.clientX - drag[0], e.clientY - drag[1])
    else world.turn(e.clientX - drag[0], e.clientY - drag[1])
    drag = [e.clientX, e.clientY]
  }
}
app.onlostpointercapture = () => (drag = null)
app.onwheel = (e) => {
  e.preventDefault()
  exitShot()
  trail.leave()
  const q = clamp(e.deltaY, -180, 180)
  world.translate(0, fly ? -0.03 * q : -0.019 * q, fly ? 0.053 * q : 0)
}
for (let [id, delta] of [
  ['up', 7],
  ['down', -7],
])
  $(id).onclick = () => world.translate(0, 0, delta)
const stick = $('stick')
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  stick.onpointermove(e)
}
stick.onpointermove = (e) => {
  if (!world || !stick.hasPointerCapture(e.pointerId)) return
  const b = stick.getBoundingClientRect(),
    x = e.clientX - b.left - b.width / 2,
    z = b.top + b.height / 2 - e.clientY,
    l = Math.max(35, Math.hypot(x, z))
  world.touch.x = x / l
  world.touch.z = z / l
  stick.firstElementChild.style.transform = 'translate(' + (x / l) * 31 + 'px,' + (-z / l) * 31 + 'px)'
}
stick.onlostpointercapture = () => {
  world.reset()
  stick.firstElementChild.style.transform = ''
}
addEventListener('keydown', (e) => {
  if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
  if (portal.active) return portal.key(e)
  if (e.code === 'Escape') {
    if ($('atlas').hidden && $('results').hidden) {
      trail.leave()
      exitShot()
    }
    map.hide()
    endSearch()
    stopTour()
    return
  }
  if (document.activeElement === query) return
  if (e.code === 'KeyM') {
    map.toggle()
    return
  }
  if (!$('atlas').hidden) return
  if (e.code === 'KeyR' && !e.repeat) {
    if (trail.active) trail.leave()
    else chooseWalk()
    return
  }
  if (trail.active) {
    if (
      e.target === $('trailBar') &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'End', 'Home'].includes(e.code)
    )
      return
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat) trail.step(e.code === 'ArrowLeft' ? -1 : 1)
      return
    }
    if (e.code === 'Space' && !e.target.closest('button')) {
      e.preventDefault()
      if (!e.repeat) trail.toggle()
      return
    }
    if (world && /^(Key[WASD]|ArrowUp|ArrowDown)$/.test(e.code)) trail.leave()
  }
  if (e.code === 'Slash') {
    e.preventDefault()
    $('mobileSearch').click()
    return
  }
  if (reel) {
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat) enterShot(reel.idx + (e.code === 'ArrowLeft' ? -1 : 1), reel.playing)
      return
    }
    if (e.code === 'Space' && !e.target.closest('button')) {
      e.preventDefault()
      if (!e.repeat) $('playShot').click()
      return
    }
    if (world && /^(Key[WASDEQ]|ArrowUp|ArrowDown)$/.test(e.code)) exitShot()
  }
  if (!e.repeat && e.code === 'KeyF') switchMode(!fly)
  if (!e.repeat && e.code === 'KeyT') $('time').click()
  if (!e.repeat && e.code === 'KeyI') story()
  if (e.code === 'Space' && e.target.closest('button')) return
  if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault()
  if (!world) {
    if (e.code === 'ArrowLeft') step(-1)
    if (e.code === 'ArrowRight') step(1)
    return
  }
  world.key(e.code, true)
})
addEventListener('keyup', (e) => world?.key(e.code, false))
addEventListener('blur', () => {
  drag = null
  world?.reset()
})
addEventListener('hashchange', () => {
  const p = points.find((p) => p.id === location.hash.substring(1))
  if (p && portal.active) portal.exit()
  if (p) select(p)
})
const pins = points.map((p) => {
  let b = document.createElement('button')
  b.innerHTML = icon('pin') + esc(p.title)
  b.className = 'pin'
  b.hidden = true
  b.onclick = () => select(p)
  $('pins').append(b)
  return b
})
let lastPin = 0
function frame(cam, seq, travel) {
  if (!world || portal.active) return
  const { x, z } = cam.position
  if (reel || trail.active) serial = seq
  if (seq !== serial) {
    serial = seq
    modeMoved = true
    stopTour()
    const nearest = points.reduce((a, b) => (dist(a, x, z) < dist(b, x, z) ? a : b))
    if (place !== nearest && dist(nearest, x, z) < 65 && dist(nearest, x, z) + 14 < dist(place, x, z)) {
      place = nearest
      card()
    }
  }
  map.update(x, z, cam.rotation.y, place)
  if (trail.active || reel || performance.now() - lastPin < 80) return
  lastPin = performance.now()
  let used = []
  for (let [i, p] of points.entries()) {
    const node = pins[i]
    node.hidden = true
    if (
      travel ||
      p === place ||
      used.length >= 3 ||
      innerWidth < 670 ||
      dist(p, x, z) > 320 ||
      dist(p, x, z) < 30
    )
      continue
    let [, , , a, b, t] = views[p.id] || [0, 0, 0, p.x, p.z, 8]
    const v = new T.Vector3(a, ground(a, b) + t * 2 + 6, b).project(cam)
    if (v.z < 0 || v.z >= 1) continue
    const X = (0.5 + 0.5 * v.x) * innerWidth,
      Y = (0.5 - 0.5 * v.y) * innerHeight
    if (
      X < 143 ||
      X > innerWidth - 143 ||
      Y < 157 ||
      Y > innerHeight - 205 ||
      Math.abs(X - innerWidth / 2) < 148 ||
      used.some(([xx, yy]) => Math.abs(X - xx) < 245 && Math.abs(Y - yy) < 65)
    )
      continue
    used.push([X, Y])
    node.style.left = Math.round(X) + 'px'
    node.style.top = Math.round(Y) + 'px'
    node.hidden = false
  }
}
function stillMode() {
  app.hidden = true
  $('still').hidden = false
  $('time').hidden = true
  $('fallback').hidden = false
  $('fly').innerHTML = icon('fly') + 'Сверху'
  $('walk').innerHTML = icon('walk') + 'С улицы'
  query.placeholder = 'Найти место'
  world = null
  if (phase === 1) phase = 0
  updateLight()
  document.body.classList.remove('live')
  $('pins').hidden = true
  $('loading').hidden = true
  card()
  if (portal.active) portal.refresh()
  if (trail.active) trail.still()
  if (reel) {
    presentShot()
    $('leaveShot').innerHTML = icon('x') + 'Выйти'
  }
}
function start() {
  if (!app.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })) {
    stillMode()
    return
  }
  try {
    world = startWorld(app, frame, () => {
      $('loading').hidden = true
      document.body.classList.add('live')
    })
    updateLight()
    select(place, true)
    app.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      stillMode()
    })
  } catch (err) {
    console.error(err)
    stillMode()
  }
}
$('still').onpointerdown = (e) => (drag = [e.clientX, e.clientY])
$('still').onpointerup = (e) => {
  if (drag && Math.abs(drag[0] - e.clientX) > 45) {
    const dir = Math.sign(drag[0] - e.clientX)
    if (trail.active) trail.step(dir)
    else if (reel) enterShot(reel.idx + dir, reel.playing)
    else step(dir)
  }
  drag = null
}
card()
// Show the actual point of arrival during the initial geometry build.
const initialVisit = readVisit(launch)
const initialTrack = readPlan(launch) ?? tracks.find((t) => t.key === launch.get('walk'))
if(initialTrack?.planner)lastPlan=initialTrack.planner
const streetTour = tours.find((t) => t.key === 'street')
const firstShot =
  tours.flatMap((t) => t.shots).find((s) => s.id === launch.get('view')) ??
  (launch.get('walk') === 'street' ? streetTour.shots[0] : null) ??
  (launch.get('walk') === 'architecture' ? tours.find((t) => t.key === 'avenue').shots[0] : null)
const poster =
  (initialVisit && ASSETS[visitPoster(initialVisit.v.id, initialVisit.angle, phase === 2)]) ||
  (firstShot && ASSETS[shotImage(firstShot, phase === 2)]) ||
  (initialTrack &&
    ASSETS[
      initialTrack.staticPhoto ? initialTrack.staticPhoto(initialTrack.stops.find((s)=>s.id===place.id)??initialTrack.stops[0],phase===2) : initialTrack.frame(initialTrack.stops.find((s) => s.id === place.id) ?? initialTrack.stops[0]) +
        (phase === 2 ? '-night' : '') +
        '.webp'
    ]) ||
  $('still').src
if (poster) {
  $('loading').style.backgroundImage = 'linear-gradient(#112c3255,#112c3299), url("' + poster + '")'
  $('loading').style.backgroundSize = 'cover'
  $('loading').style.backgroundPosition = 'center'
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    start()
    openLink()
  }),
)
