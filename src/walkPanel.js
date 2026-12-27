import { icon } from './icons.js'
import { clamp } from './geo.js'
import { stops, nearest, ahead, length, sample, advance, trailView, upcoming } from './trail.js'

const $ = (id) => document.getElementById(id)
const metres = (n) => Math.round(n).toLocaleString('ru-RU') + ' м'
const rates = [1, 2, 4, 8]
export function walkPanel({ getWorld, map, openPhoto, changePlace, night, before, after }) {
  const panel = $('trailPanel')
  let active = false,
    d = 0,
    dir = 1,
    playing = false,
    rate = 0,
    look = null,
    pan = false,
    last = 0,
    raf,
    dwell = 0,
    atStop,
    topic,
    previousMeter,
    focused = 0
  const speed = $('trailSpeed'),
    play = $('trailPlay'),
    bar = $('trailBar')
  const forwardEnd = () => (dir === 1 ? length : 0)
  const player = {
    get active() {
      return active
    },
    position: () => ({ d, dir }),
    start,
    leave,
    visit,
    panBy,
    still,
    step,
    pause,
    toggle,
    reverse,
    seePhoto,
    seek,
  }
  bar.max = String(length)
  bar.step = 'any'
  $('trailEntry').onclick = () => start()
  $('trailLength').textContent = (length / 1000).toFixed(2).replace('.', ',') + ' км'
  $('trailExit').onclick = leave
  $('trailPhoto').onclick = seePhoto
  $('trailMap').onclick = map.show
  $('trailReverse').onclick = reverse
  $('trailPrev').onclick = () => step(-1)
  $('trailNext').onclick = () => step(1)
  speed.onclick = () => {
    rate = (rate + 1) % rates.length
    speed.textContent = rates[rate] + '×'
    speed.setAttribute('aria-label', 'Скорость · ' + rates[rate] + '×')
  }
  play.onclick = toggle
  bar.oninput = () => seek(Number(bar.value))
  for (const stop of stops) {
    const mark = document.createElement('button')
    mark.style.left = (100 * stop.at) / length + '%'
    mark.title = stop.point.title
    mark.setAttribute('aria-label', 'Остановка · ' + stop.point.title)
    mark.onclick = () => visit(stop)
    $('trailMarks').append(mark)
  }
  function start(id = 'town-hall', back = false, distance = null) {
    if (active) leave()
    before()
    active = true
    document.body.classList.add('walking')
    dir = back ? -1 : 1
    rate = 0
    speed.textContent = '1×'
    speed.setAttribute('aria-label', 'Скорость · 1×')
    panel.hidden = false
    map.follow(player)
    if (getWorld() && Number.isFinite(distance) && distance >= 0 && distance <= length) seek(distance)
    else visit(stops.find((s) => s.id === id) ?? stops[0])
    if (d === forwardEnd()) dir *= -1
    refresh(true)
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function leave() {
    if (!active) return
    active = false
    playing = false
    cancelAnimationFrame(raf)
    panel.hidden = true
    document.body.classList.remove('walking')
    map.follow(null)
    getWorld()?.reset()
    after(nearest(d).point)
    topic = null
  }
  function seePhoto() {
    pause()
    openPhoto(topic.point)
  }
  function still() {
    if (!active) return
    playing = false
    const near = nearest(d)
    d = near.at
    atStop = near
    const [x, z] = sample(d)
    const pose = trailView(d, dir, null, 0, near)
    $('still').src = ASSETS['trail/' + near.id + (night() ? '-night' : '') + '.webp']
    $('still').alt = near.point.title
    $('softMat').hidden = false
    $('softMat').src = $('still').src
    map.update(x, z, pose.heading, near.point, true)
    refresh(true)
  }
  function visit(stop) {
    seek(stop.at)
  }
  function seek(distance) {
    if (!active) return
    playing = false
    dwell = 0
    pan = false
    focused = 0
    d = clamp(distance, 0, length)
    const near = nearest(d)
    atStop = Math.abs(near.at - d) < 3 || !getWorld() ? near : null
    if (atStop) d = atStop.at
    look = trailView(d, dir, null, 0, atStop)
    refresh(true)
    if (getWorld()) {
      getWorld().walkAt(look)
      map.update(look.x, look.z, look.heading, topic.point, true)
    } else still()
  }
  function reverse() {
    dir = -dir
    pause()
    pan = false
    if (!atStop) look = trailView(d, dir, null, 0, null)
    if (getWorld()) getWorld().walkAt(look)
    map.update(look.x, look.z, look.heading, topic.point, true)
  }
  function step(n) {
    visit(ahead(d, n * dir))
  }
  function pause() {
    if (!active) return
    playing = false
    dwell = 0
    focused = 0
    refresh(true)
  }
  function toggle() {
    if (playing) return pause()
    if (!getWorld()) return
    if (d === forwardEnd()) dir *= -1
    pan = false
    focused = 0
    atStop = null
    playing = true
    last = performance.now()
    refresh(true)
  }
  function panBy(dx, dy) {
    if (!active || !getWorld()) return
    if (!pan) {
      pause()
      pan = true
    }
    look.heading -= dx * 0.004
    look.pitch = clamp(look.pitch - dy * 0.004, -1.41, 1.41)
    getWorld().walkAt(look)
  }
  function refresh(force = false) {
    const next = atStop ?? ahead(d, dir)
    const meter = Math.round(d)
    if (!force && previousMeter === meter && next === topic) return
    previousMeter = meter
    if (topic !== next || force) {
      topic = next
      const p = topic.point
      changePlace(p, atStop ? null : d, dir)
      $('trailTitle').textContent = p.title
      $('trailPhotoImg').src = ASSETS[p.photo]
      $('trailPhoto').setAttribute('aria-label', 'Фото и история · ' + p.title)

      const live = !!getWorld()
      play.hidden = speed.hidden = bar.hidden = !live
      const name = playing ? 'Пауза' : d === forwardEnd() ? 'Обратно' : 'Идти'
      play.innerHTML = icon(playing ? 'pause' : 'walk') + name
      const idx = stops.indexOf(topic) + 1
      $('trailReverse').hidden = !live
      panel.classList.toggle('inReverse', dir < 0)
      panel.classList.toggle('staticPath', !live)
      $('trailStage').textContent = (atStop ? 'Остановка ' : 'Впереди ') + idx + ' из ' + stops.length
      for (const [i, node] of Array.from($('trailMarks').children).entries())
        node.classList.toggle('selected', stops[i] === topic)
    }
    $('trailPrev').disabled = d === (dir === 1 ? 0 : length)
    $('trailNext').disabled = d === forwardEnd()
    const turn = upcoming(d, dir)
    $('trailHint').textContent = atStop
      ? topic.hint
      : turn
        ? 'Через ' + metres(turn.metres) + (turn.right ? ' поворот направо' : ' поворот налево')
        : (dir > 0 ? 'К Острову слёз' : 'К Ратуше') + ' · осталось ' + metres(Math.abs(forwardEnd() - d))
    const progress = d / length
    bar.value = String(d)
    $('trailTrack').style.setProperty('--progress', progress * 100 + '%')
    bar.setAttribute('aria-valuetext', metres(d) + ' от Ратуши')
    $('trailDistance').textContent = atStop
      ? metres(d) + ' из ' + metres(length)
      : 'через ' + metres(Math.abs(next.at - d))
  }
  function tick(now) {
    if (!active) return
    const dt = clamp((now - last) / 1000, 0, 0.25)
    last = now
    const world = getWorld()
    const blocked =
      document.hidden ||
      $('dialog').open ||
      !$('atlas').hidden ||
      !$('results').hidden ||
      !$('loading').hidden
    if (world && !blocked && (playing || focused)) {
      if (playing && dwell > 0) {
        dwell = Math.max(0, dwell - dt)
        if (!dwell) {
          atStop = null
          refresh(true)
        }
      } else if (playing) {
        const move = advance(d, dir, dt, rates[rate])
        d = move.d
        if (move.arrived) {
          atStop = move.arrived
          if (d === forwardEnd()) {
            playing = false
            focused = 2.7
          } else dwell = 7
        }
        refresh(!!move.arrived)
      }
      if (!pan) {
        look = trailView(d, dir, look, dt, atStop)
        world.walkAt(look)
      }
      if (focused) focused = Math.max(0, focused - dt)
    }
    raf = requestAnimationFrame(tick)
  }
  return player
}
