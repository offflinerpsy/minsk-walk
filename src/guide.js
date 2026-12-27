import { icon } from './icons.js'
import { shotImage } from './square.js'
import { tourFor } from './tours.js'
const $ = (id) => document.getElementById(id)
const initial = {
  government: 'government-facade',
  domes: 'square-storks',
  tunnel: 'independence',
  church: 'red-belfry',
  portal: 'red-portal',
  hotel: 'hotel-minsk',
  post: 'post-office',
  cinema: 'central-cinema',
  store: 'gum',
  display: 'gum-detail',
  platform: 'station',
  arrival: 'square-gates',
  skyline: 'gates',
  clock: 'tower-clock',
  kirova: 'kirava-view',
  return: 'station-evening',
}
const related = {
  'red-church': 3,
  'square-skylights': 1,
  independence: 1,
  'vilenski-station': 0,
  'station-hall': 0,
  'square-winter': 1,
}
export const hasGuide = (p) => !!tourFor(p)

export function showGuide({ place, points, popup, link, esc, night, enter, active }) {
  const { shots, photos, title, duration } = tourFor(place)
  const list = [
    ...photos,
    ...points
      .filter((p) => shots.some((s) => s.place === p.id))
      .map((p) => ({
        id: p.id,
        photo: p.photo,
        title: p.title,
        alt: p.photoAlt,
        caption: p.photoAlt,
        source: p.photoPage,
        credit: p.photoCredit.split(' · ')[0],
        license: p.photoCredit.split(' · ')[1],
        licenseUrl: p.photoLicense,
      })),
  ]
  const lead =
    active ?? { gum: 8, 'post-office': 6 }[place.id] ?? shots.findIndex((s) => s.place === place.id)
  const info = place.sources.map((u, i) => link(u, 'Источник ' + (i + 1))).join(' · ')
  const osm =
    'https://www.openstreetmap.org/?mlat=' +
    place.lat +
    '&mlon=' +
    place.lon +
    '#map=18/' +
    place.lat +
    '/' +
    place.lon
  popup(
    `<div class="tourguide"><div class="album">
    <div class="photoStage">
      <button id="largePhoto" aria-label="Увеличить фотографию"><img id="picture" alt=""></button>
      <div id="photoCount"></div>
      <button class="photoPrev" aria-label="Предыдущее фото">${icon('left')}</button>
      <button class="photoNext" aria-label="Следующее фото">${icon('right')}</button>
      <button id="expandPhoto" aria-label="Развернуть фото">${icon('full')}</button>
    </div>
    <div class="reel">${list.map((f) => `<button aria-label="${esc(f.title)}"><img src="${ASSETS[f.photo]}" alt=""></button>`).join('')}</div>
    <div class="legend"><div aria-live="polite" id="photoText"></div>
      <button id="compare"></button>
    </div>
  </div>
  <div class="walklist">
    <small>${esc(title)}</small>
    <h2>${esc(place.title)}</h2>
    <div class="address">${esc(place.address)} · ${link(osm, 'Карта')}</div>
    <p>${esc(place.text)}</p>
    <button id="begin">${icon('play')} Смотреть все ракурсы <span>${duration}</span></button>
    <div class="choose">Выбрать ракурс</div>
    <div class="picks">${shots.map((s, i) => `<button data-shot="${i}"><img src="${ASSETS[shotImage(s, night)]}" alt=""><span>${esc(s.title)}<small>${s.air ? 'С высоты' : 'С улицы'}</small></span>${icon('right')}</button>`).join('')}</div>
    <div class="refs">${info}</div>
  </div></div>`,
    'guide',
  )
  const dialog = $('dialog'),
    prev = dialog.querySelector('.photoPrev'),
    next = dialog.querySelector('.photoNext')
  const thumbs = [...dialog.querySelectorAll('.reel button')]
  let pos = list.findIndex((f) => f.id === initial[shots[lead].id])
  function show(i) {
    pos = (i + list.length) % list.length
    const f = list[pos]
    $('picture').onload = () => {
      const img = $('picture')
      img.classList.toggle('portrait', img.naturalWidth < img.naturalHeight)
    }
    $('picture').alt = f.alt
    $('picture').src = ASSETS[f.photo]
    $('photoCount').textContent = pos + 1 + ' / ' + list.length
    $('photoText').innerHTML =
      `<b>${esc(f.title)}${f.year ? ' · ' + esc(f.year) : ''}</b><p>${esc(f.caption)}</p><div>${link(f.source, f.credit)} · ${link(f.licenseUrl, f.license)}</div>`
    thumbs.forEach((b, j) => b.setAttribute('aria-pressed', pos === j))
    const strip = thumbs[pos].parentElement
    strip.scrollLeft = thumbs[pos].offsetLeft - strip.clientWidth / 2 + thumbs[pos].offsetWidth / 2
    const idx = related[f.id] ?? shots.findIndex((s) => initial[s.id] === f.id)
    $('compare').innerHTML = icon('locate') + 'В модели · ' + esc(shots[idx].title)
    $('compare').onclick = () => enter(idx, false)
  }
  function toggle() {
    const open = dialog.classList.toggle('large')
    $('article').scrollTop = 0
    $('largePhoto').setAttribute('aria-label', open ? 'Уменьшить фотографию' : 'Увеличить фотографию')
    $('expandPhoto').setAttribute('aria-label', open ? 'Свернуть фото' : 'Развернуть фото')
  }
  let start, swiped
  $('largePhoto').onpointerdown = (e) => {
    start = [e.clientX, e.clientY]
    swiped = false
  }
  $('largePhoto').onpointerup = (e) => {
    if (!start) return
    const dx = start[0] - e.clientX
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(start[1] - e.clientY)) {
      swiped = true
      show(pos + Math.sign(dx))
    }
    start = null
  }
  $('largePhoto').onclick = () => {
    if (!swiped) toggle()
    swiped = false
  }
  $('expandPhoto').onclick = toggle
  prev.onclick = () => show(pos - 1)
  next.onclick = () => show(pos + 1)
  thumbs.forEach((b, j) => (b.onclick = () => show(j)))
  dialog.onkeydown = (e) => {
    if (!dialog.classList.contains('guide')) return
    if (e.key === 'Escape' && dialog.classList.contains('large')) {
      e.preventDefault()
      toggle()
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      show(pos + (e.key === 'ArrowLeft' ? -1 : 1))
    }
  }
  $('begin').onclick = () => enter(0, true)
  for (const b of dialog.querySelectorAll('[data-shot]'))
    b.onclick = () => enter(Number(b.dataset.shot), false)
  show(pos)
}
