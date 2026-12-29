import { icon } from './icons.js'
import { pairedView, tabs, visits, visitPoster, visitUrl } from './visitData.js'
import { placeSpots } from './visitSpots.js'
import { clamp } from './geo.js'
const $ = (id) => document.getElementById(id)
const count = (i, n) => String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0')
const circle = (id, symbol, label) =>
  `<button id="${id}" class="vRound" aria-label="${label}" title="${label}">${icon(symbol)}</button>`
const link = (url, caption) =>
  `<a target="_blank" rel="noopener noreferrer" href="${url}">${caption}${icon('external')}</a>`

export function visitPanel({ getWorld, getPhase, changeTime, prepare, leave, popup, esc, playSquare, startWalk }) {
  let state = null,
    zoom = 1,
    shiftX = 0,
    shiftY = 0,
    origin = null,
    distance = null
  const pointers = new Map()
  const shell = $('visitShell')
  const body = document.body.classList
  function shelf() {
    popup(
      `<section class="vLibrary"><small>Минск · Виртуальные визиты</small>
       <h2>Достопримечательности</h2><div>
       ${visits
         .map(
           (v) => `<button data-open="${v.id}">
         <img alt="" src="${ASSETS[v.cover]}"/>
         <span><strong>${esc(v.title)}</strong><small>${esc(v.address)}</small></span>
         ${v.views.some((view) => view.interior) ? '<i>' + icon('museum') + ' Внутри</i>' : ''}</button>`,
         )
         .join('')}</div></section>`,
      'visitShelf',
    )
    for (const b of document.querySelectorAll('[data-open]'))
      b.onclick = () => open(visits.find((v) => v.id === b.dataset.open))
  }
  $('visitEntry').onclick = shelf
  function address() {
    try {
      history.replaceState(null, '', visitUrl(state, location.href))
    } catch {}
  }
  function open(v, settings = {}) {
    const returnToRoute = prepare(v.id)
    state = { v, tab: 'story', angle: 0, photo: 0, ...settings }
    body.add('visiting')
    body.remove('vWide')
    shell.hidden = false
    shell.innerHTML = `<div id="vStage">
      <div id="vFrame" tabindex="0" aria-label="Осмотр достопримечательности"><img id="vImage" hidden draggable="false" alt=""><span id="vPhotoLocator" aria-hidden="true" hidden></span></div>
      <div id="vSpots"></div>
      <div class="vTop"><button id="vAll">${icon('grid')}Все места</button>
        <div>${circle('vTime', 'sun', 'Время суток')}${circle('vWide', 'full', 'Развернуть вид')}${circle('vClose', 'x', returnToRoute ? 'Вернуться на маршрут' : 'Вернуться в город')}</div>
      </div>
      <div class="vTools">${circle('vPlus', 'plus', 'Приблизить')}${circle('vMinus', 'minus', 'Отдалить')}${circle('vCenter', 'locate', 'Вернуть исходный вид')}</div>
      <div class="vCaption">
        <div aria-live="polite"><small id="vCounter"></small><strong id="vTitle"></strong><p id="vHint"></p></div>
        <div class="vArrows">${circle('vPrev', 'left', 'Назад')}${circle('vNext', 'right', 'Далее')}</div>
      </div>
    </div>
    <aside id="vPanel" aria-label="Путеводитель">
      <div class="vHeading">
        <div><h1>${esc(v.title)}</h1>${link(v.map, esc(v.address))}</div>
        ${circle('vShare', 'share', 'Скопировать ссылку')}
      </div>
      <div class="vTabs">${tabs.map((key, i) => `<button data-page="${key}">${['Обзор', 'Фото · ' + v.photos.length, 'Видео', 'Источники'][i]}</button>`).join('')}</div>
      <div id="vBody"></div>
      <div class="vFoot"><button id="vGo">${icon('walk')}На улицу</button><button id="vOther">Следующее место${icon('right')}</button></div>
    </aside><div id="vNotice" hidden role="status"></div>`
    $('vAll').onclick = shelf
    $('vGo').onclick = () => exit(true)
    $('vClose').onclick = () => exit(false)
    $('vOther').onclick = () => open(visits[(visits.indexOf(v) + 1) % visits.length])
    $('vWide').onclick = wide
    $('vTime').onclick = () => {
      changeTime()
      display(false)
    }
    $('vShare').onclick = async () => {
      const el = $('vNotice')
      try {
        await navigator.clipboard.writeText(location.href)
        el.textContent = 'Ссылка скопирована'
      } catch {
        el.textContent = 'Скопируйте адрес из строки браузера'
      }
      el.hidden = false
      setTimeout(() => (el.hidden = true), 2600)
    }
    $('vPrev').onclick = () => step(-1)
    $('vNext').onclick = () => step(1)
    $('vPlus').onclick = () => magnify(zoom * 1.38)
    $('vMinus').onclick = () => magnify(zoom / 1.38)
    $('vCenter').onclick = () => display()
    for (const b of shell.querySelectorAll('[data-page]')) b.onclick = () => showTab(b.dataset.page)
    movement()
    $('vImage').addEventListener('load', photoLocator)
    getWorld()?.resize()
    showTab(state.tab, true)
    $('vFrame').focus({ preventScroll: true })
  }
  function exit(street = false) {
    if (!state) return
    state = null
    pointers.clear()
    body.remove('visiting', 'vWide', 'photoVisit')
    shell.hidden = true
    shell.replaceChildren()
    const w = getWorld()
    if (w) {
      w.camera.zoom = 1
      w.finishShot()
      w.resize()
    }
    leave(street)
    const focus = body.contains('walking')
      ? 'trailPhoto'
      : body.contains('guided')
        ? 'shotPhotos'
        : 'read'
    $(focus).focus({ preventScroll: true })
  }
  function wide() {
    const full = body.toggle('vWide')
    $('vWide').innerHTML = icon(full ? 'collapse' : 'full')
    const label = full ? 'Показать описание' : 'Развернуть вид'
    $('vWide').setAttribute('aria-label', label)
    $('vWide').title = label
    getWorld()?.resize()
    magnify(zoom)
  }
  const photo = () => state?.tab === 'photos'
  const poster = (i) => ASSETS[visitPoster(state.v.id, i, getPhase() === 2).replace(/\.webp$/, state.v.duskFrames && getPhase() === 1 ? '-dusk.webp' : '.webp')]
  function selectAngle(i) {
    state.angle = i
    display()
  }
  function photoLocator() {
    if (!state) return
    const marker = $('vPhotoLocator'), image = $('vImage')
    const focus = photo() && state.compare?.photo===state.photo ? state.v.views[state.compare.angle].photoFocus : null
    marker.hidden = !focus || !image.naturalWidth || image.hidden
    if (marker.hidden) return
    const { clientWidth:w, clientHeight:h, naturalWidth:nw, naturalHeight:nh } = image
    const k = Math.min(w/nw,h/nh)*zoom
    marker.style.left = (w/2 + shiftX + (focus[0]-.5)*nw*k)+'px'
    marker.style.top = (h/2 + shiftY + (focus[1]-.5)*nh*k)+'px'
  }
  function pin() {
    if (!state) return
    photoLocator()
    const host = $('vSpots')
    if (
      state.tab !== 'story' ||
      body.contains('vWide') ||
      pointers.size ||
      (!getWorld() && zoom !== 1)
    ) {
      host.replaceChildren()
      return
    }
    placeSpots(host, state.v, state.angle, getWorld()?.camera, selectAngle, compareCurrent)
  }
  addEventListener('resize', () => {
    if (state) requestAnimationFrame(pin)
  })
  function compareCurrent(detail = null) {
    const { v, angle } = state
    const camera = getWorld()?.camera
    state.photo = Math.max(0, v.photos.findIndex((p) => p.photo === v.views[angle].match))
    state.compare = { angle, photo: state.photo, detail, shiftX, shiftY, zoom,
      position: camera?.position.clone(), rotation: camera?.quaternion.clone() }
    showTab('photos')
    if(detail)$('vReturn').focus({preventScroll:true})
  }
  function showTab(key, first = false) {
    const { v } = state
    const reset = first || photo() !== (key === 'photos')
    state.tab = key
    const panel = $('vBody')
    body.toggle('photoVisit', photo())
    for (const b of shell.querySelectorAll('[data-page]'))
      b.setAttribute('aria-pressed', b.dataset.page === key)
    if (key === 'story') {
      const inside = v.views.findIndex((s) => s.interior)
      const opposite = visits.find(
        (x) => x.id === (v.id === 'station' ? 'gates' : v.id === 'gates' ? 'station' : ''),
      )
      const chapter = (c) => {
        const refs = [c.source, ...(c.also || [])]
          .map(
            (i) =>
              `<a class="vRef" href="${v.sources[i].url}" title="${esc(v.sources[i].title)}" target="_blank" rel="noopener noreferrer">[${i + 1}]</a>`,
          )
          .join(' ')
        const i = v.photos.findIndex((f) => f.photo === c.illustration)
        const image =
          i < 0
            ? ''
            : `<button class="vFigure" data-illustration="${i}"><img src="${ASSETS[v.photos[i].photo]}" alt=""><span>${esc(v.photos[i].title)}</span>${icon('expand')}</button>`
        return `<h3>${esc(c.title)}</h3><p>${esc(c.text)} ${refs}</p>${image}`
      }
      panel.innerHTML = `<div class="vFilm">${v.views.map((s, i) => `<button data-camera="${i}" title="${esc(s.title)}" aria-label="${esc(s.title)}"><img src="${poster(i)}" alt=""><small>${i + 1}</small></button>`).join('')}</div>
      <div class="vActions">${inside >= 0 ? '<button id="vInside"></button>' : ''}<button id="vPair">${icon('camera')}Сравнить с фото</button></div>
      ${v.walk ? '<p><button id="vWalk" class="vMore">' + icon('walk') + 'Пройти весь маршрут' + icon('right') + '</button></p>' : ''}
      <p id="vHintMobile"></p>
      <p id="vViewReference" class="vNote" hidden></p>
      <p class="vIntro">${esc(v.intro)}</p>
      ${
        opposite
          ? `<div class="vSquare">
        <button id="vCross"><img alt="" src="${ASSETS[opposite.cover]}">
         <span><small>Напротив, через площадь</small><strong>${esc(opposite.title)}</strong></span>
        </button>
        <button id="vRoute">${icon('play')}Экскурсия по площади · 1 мин</button>
      </div>`
          : ''
      }
      ${v.modelReplay ? '<div class="vCycle"><button id="vCycle" class="vMore" aria-expanded="false">Два цикла перехода · показать схему</button><div id="vCycleFilm" hidden></div></div>' : ''}
      ${v.chapters.map(chapter).join('')}
      <button class="vMore" id="vRefs">Все источники ${icon('right')}</button>`
      for (const b of panel.querySelectorAll('[data-camera]'))
        b.onclick = () => selectAngle(+b.dataset.camera)
      if(v.modelReplay) {
        const toggle=$('vCycle'),film=$('vCycleFilm');
        toggle.onclick=()=>{const open=film.hidden;film.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
          toggle.textContent=open?'Остановить схему':'Два цикла перехода · показать схему';film.replaceChildren();
          if(open){const im=document.createElement('img');im.alt='Схема двух 80-секундных циклов: две машины ждут, пока люди переходят проезжую часть.';im.src=ASSETS[v.modelReplay];film.append(im);
            const cap=document.createElement('p');cap.textContent='Ускорено в 10 раз. Это расчётное движение тех же участников, не видеозапись и не реальный график светофоров.';film.append(cap)}
        }
      }
      if (opposite) {
        $('vCross').onclick = () => open(opposite)
        $('vRoute').onclick = () => {
          exit(true)
          playSquare()
        }
      }
      for (const b of panel.querySelectorAll('[data-illustration]'))
        b.onclick = () => {
          state.photo = +b.dataset.illustration
          showTab('photos')
        }
      if (inside >= 0)
        $('vInside').onclick = () => {
          state.angle = v.views[state.angle].interior ? 0 : inside
          display()
        }
      if ($('vWalk')) $('vWalk').onclick = () => { exit(true); startWalk(v.walk) }
      $('vPair').onclick = () => compareCurrent()
      $('vRefs').onclick = () => showTab('sources')
    } else if (photo()) {
      panel.innerHTML = `<button id="vReturn"></button><div id="vCredit"></div><div class="vGallery">${v.photos.map((f, i) => `<button data-photo="${i}" aria-label="${esc(f.title)}"><img alt="" src="${ASSETS[f.photo]}"></button>`).join('')}</div>`
      for (const b of panel.querySelectorAll('[data-photo]'))
        b.onclick = () => {
          state.photo = +b.dataset.photo
          display()
        }
      $('vReturn').onclick = () => {
        const saved = state.compare?.photo === state.photo ? state.compare : null
        state.compare = null
        const paired = pairedView(v, state.photo, state.angle)
        if (saved) state.angle = saved.angle
        else if (paired !== -1) state.angle = paired
        showTab('story')
        if (saved) {
          const camera = getWorld()?.camera
          if (camera && saved.position && saved.rotation) {
            camera.position.copy(saved.position)
            camera.quaternion.copy(saved.rotation)
            camera.updateMatrixWorld()
          }
          shiftX = saved.shiftX
          shiftY = saved.shiftY
          magnify(saved.zoom)
        }
      }
    } else if (key === 'video') {
      panel.innerHTML = `<div class="vVideos">${v.videos
        .map(
          (item, i) => `<a href="${item.url}" target="_blank" rel="noopener noreferrer">
       <span><img alt="" src="${ASSETS[v.photos[i % v.photos.length].photo]}"><i>${icon('play')}</i></span>
       <span><strong>${esc(item.title)}</strong><small>${esc(item.publisher)}</small></span>${icon('external')}</a>`,
        )
        .join('')}</div><p class="vNote">Видео откроется на сайте публикатора.</p>`
    } else {
      panel.innerHTML = `<h3>История и архитектура</h3><ol class="vLinks">${v.sources.map((s) => `<li>${link(s.url, esc(s.title))}</li>`).join('')}</ol>
      <h3>Фотографии</h3><ul class="vLinks">${v.photos.map((f) => `<li>${link(f.source, esc(f.title))}<small>${esc(f.credit)} · ${link(f.licenseUrl, esc(f.license))}</small></li>`).join('')}</ul>
      <p class="vNote">Трёхмерная реконструкция выполнена по снимкам разных лет. Размеры и оформление отдельных деталей приблизительные. Фото для сайта уменьшены или перекодированы.</p>`
    }
    panel.scrollTop = 0
    display(reset)
  }
  function display(reset = true) {
    if (!state) return
    const w = getWorld(),
      { v, angle, photo: index } = state
    const current = photo() ? v.photos[index] : v.views[angle]
    const item = photo() ? index : angle
    const image = $('vImage')
    image.hidden = !photo() && !!w
    $('vTime').hidden = photo()
    $('vTime').innerHTML = icon(['sun', 'dusk', 'night'][getPhase()])
    $('vTime').title = 'Время суток · ' + ['День', 'Закат', 'Ночь'][getPhase()]
    $('vTime').setAttribute('aria-label', $('vTime').title)
    $('vCounter').textContent =
      (photo() ? 'Фото' : w ? 'Осмотр в 3D' : 'Вид из модели') +
      '  ·  ' +
      count(item, photo() ? v.photos.length : v.views.length)
    $('vTitle').textContent = current.title
    if (current.interior) $('vCounter').textContent = 'Реконструкция · ' + count(angle, v.views.length)
    if ($('vHintMobile')) $('vHintMobile').textContent = current.detail
    const reference = (s) =>
      s?.reference ? link(s.reference.url, esc(s.reference.label)) + ' ' + esc(s.reference.note) : ''
    const viewSource = $('vViewReference')
    if (viewSource) {
      viewSource.hidden = !current.reference
      viewSource.innerHTML = reference(current)
    }
    if ($('vPair')) $('vPair').innerHTML = icon('camera') + (current.referenceOnly ? 'Сравнить с ориентиром' : 'Сравнить с фото')
    if ($('vInside'))
      $('vInside').innerHTML = icon('museum') + (current.interior ? 'К фасаду' : 'Войти внутрь')
    $('vHint').textContent = photo()
      ? current.credit + (current.year ? ' · ' + current.year : '')
      : current.detail
    for (const b of shell.querySelectorAll('[data-camera]')) {
      b.setAttribute('aria-pressed', +b.dataset.camera === angle)
      b.querySelector('img').src = poster(+b.dataset.camera)
    }
    if (photo()) {
      const view = pairedView(v, index, angle)
      const back = $('vReturn')
      back.innerHTML =
        view < 0
          ? icon('museum') + 'Вернуться к модели'
          : `<img src="${poster(view)}" alt=""><span><small>Вид из модели</small>${esc(v.views[view].title)}</span><i>${icon('museum')}Открыть</i>`
      back.setAttribute(
        'aria-label',
        view < 0 ? 'Вернуться к модели' : 'К модели · ' + v.views[view].title,
      )
      for (const b of shell.querySelectorAll('[data-photo]'))
        b.setAttribute('aria-pressed', +b.dataset.photo === index)
      const comparison = state.compare?.photo===index ? state.compare : null
      const detail = comparison?.detail
      $('vCredit').innerHTML = `<h3>${esc(current.title)}</h3>
        <div>${link(current.source, esc(current.credit))}${current.year ? ' · ' + esc(current.year) : ''} · ${link(current.licenseUrl, esc(current.license))}</div><p>${esc(current.caption)}</p>${detail ? '<p class="vNote" id="vSpotDetail"><strong>' + esc(detail) + '</strong> · ' + esc(v.views[comparison.angle].detail) + '</p>' : ''}${comparison && v.views[comparison.angle].referenceOnly
          ? '<p class="vNote">' + esc(v.views[comparison.angle].comparisonNote ||
              'Открытый снимок показывает эту деталь, но сделан с другой точки. Не используется как обмер.') + '</p>'
          : ''}
        ${comparison && v.views[comparison.angle].reference ? '<p class="vNote">' + reference(v.views[comparison.angle]) + '</p>' : ''}`
      if (reset) $('vBody').scrollTop = 0
    }
    if (!image.hidden) {
      image.alt = current.alt ?? current.title
      image.src = photo() ? ASSETS[current.photo] : poster(angle)
    } else if (reset) {
      w.present(current.pose, current.pose[2] > 5 && !current.interior, 'visit')
    }
    if (reset) {
      shiftX = shiftY = 0
      magnify(1)
    } else pin()
    address()
  }
  function step(direction) {
    const key = photo() ? 'photo' : 'angle'
    const n = photo() ? state.v.photos.length : state.v.views.length
    state[key] = (state[key] + n + direction) % n
    display()
  }
  function magnify(factor) {
    zoom = clamp(factor, 1, 4)
    const w = getWorld()
    if (!photo() && w) {
      w.camera.zoom = zoom
      w.camera.updateProjectionMatrix()
    } else {
      const el = $('vImage')
      const x = el.clientWidth * (zoom - 1) * 0.5,
        y = el.clientHeight * (zoom - 1) * 0.5
      shiftX = clamp(shiftX, -x, x)
      shiftY = clamp(shiftY, -y, y)
      el.style.transform = 'translate(' + shiftX + 'px,' + shiftY + 'px) scale(' + zoom + ')'
      photoLocator()
    }
    $('vMinus').disabled = zoom <= 1
    $('vPlus').disabled = zoom >= 4
    pin()
  }
  function movement() {
    const area = $('vFrame')
    pointers.clear()
    distance = origin = null
    area.onwheel = (e) => {
      e.preventDefault()
      magnify(zoom * Math.exp(-clamp(e.deltaY, -160, 160) * 0.0025))
    }
    area.onpointerdown = (e) => {
      if (e.button !== 0) return
      area.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, [e.clientX, e.clientY])
      origin = pointers.size === 1 ? e.clientX : null
      $('vSpots').replaceChildren()
    }
    area.onpointermove = (e) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p[0],
        dy = e.clientY - p[1]
      pointers.set(e.pointerId, [e.clientX, e.clientY])
      if (pointers.size >= 2) {
        const [a, b] = pointers.values(),
          d = Math.hypot(a[0] - b[0], a[1] - b[1])
        if (distance > 0) magnify((zoom * d) / distance)
        distance = d
      } else if (!photo() && getWorld()) {
        getWorld().turn(dx / zoom, dy / zoom)
      } else {
        shiftX += dx
        shiftY += dy
        magnify(zoom)
      }
    }
    area.onpointerup = (e) => {
      if (zoom === 1 && origin !== null && (photo() || !getWorld()) && Math.abs(origin - e.clientX) > 44)
        step(Math.sign(origin - e.clientX))
    }
    area.onlostpointercapture = (e) => {
      pointers.delete(e.pointerId)
      distance = origin = null
      pin()
    }
    area.ondblclick = () => magnify(zoom > 1 ? 1 : 2)
  }
  function key(e) {
    if (e.code === 'Escape') {
      body.contains('vWide') ? wide() : exit()
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      step(e.key === 'ArrowLeft' ? -1 : 1)
    }
    if (e.key === '+' || e.key === '=') magnify(zoom * 1.3)
    if (e.key === '-') magnify(zoom / 1.3)
    if (e.code === 'KeyT' && !photo() && !e.repeat) $('vTime').click()
    if (e.key === '0') display()
  }
  return {
    open,
    exit,
    shelf,
    key,
    refresh: display,
    get duskFrames() {return !!state?.v.duskFrames},
    get active() {
      return !!state
    },
  }
}
