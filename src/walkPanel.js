import { permittedDistance, safeSeekDistance } from './additions/kupala-crossing-logic.js'
import { icon } from './icons.js'
import { clamp } from './geo.js'
import { oldTown } from './trail.js'

const $ = (id) => document.getElementById(id)
const metres = (n) => Math.round(n).toLocaleString('ru-RU') + ' м'
const rates = [1, 2, 4, 8]
export function walkPanel({ getWorld, map, openPhoto, changePlace, night, dusk, before, after }) {
  const panel = $('trailPanel')
  let track = oldTown,
    { stops, nearest, ahead, length, sample, advance, trailView, upcoming } = track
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
    get track() {
      return track
    },
    get active() {
      return active
    },
    position: () => ({ d, dir }),
    snapshot: () => ({ d, dir, look: look && { ...look }, stopIndex: atStop ? stops.indexOf(atStop) : -1, pan }),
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
  bar.step = 'any'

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
  function placeWalker(world, pose) {
    if(track.key==='kupala-crossing')world.crossingPedestrian?.(pose)
    world.walkAt(pose)
  }
  function setTrack(next) {
    track = next
    ;({ stops, nearest, ahead, length, sample, advance, trailView, upcoming } = track)
    bar.max = String(length)
    panel.setAttribute('aria-label', track.name)
    $('trailMarks').replaceChildren()
    for (const stop of stops) {
      const mark = document.createElement('button')
      mark.style.left = (100 * stop.at) / length + '%'
      mark.title = stop.point.title
      mark.setAttribute('aria-label', 'Остановка · ' + stop.point.title)
      mark.onclick = () => visit(stop)
      $('trailMarks').append(mark)
    }
  }
  function start(id, back = false, distance = null, next = oldTown, snapshot = null) {
    if (active) leave()
    setTrack(next)
    before()
    active = true
    document.body.classList.add('walking')
    dir = back ? -1 : 1
    rate = 0
    speed.textContent = '1×'
    speed.setAttribute('aria-label', 'Скорость · 1×')
    panel.hidden = false
    map.follow(player)
    if (snapshot) {
      d = clamp(snapshot.d, 0, length)
      atStop = stops[snapshot.stopIndex] ?? (!getWorld() ? nearest(d) : null)
      look = snapshot.look || trailView(d, dir, null, 0, atStop)
      pan = snapshot.pan
      if (getWorld()) placeWalker(getWorld(),look)
      else still()
    } else {
      if (getWorld() && Number.isFinite(distance) && distance >= 0 && distance <= length) seek(distance, true)
      else visit(stops.find((s) => s.id === id) ?? stops[0])
      if (d === forwardEnd()) dir *= -1
    }
    refresh(true)
    if (snapshot && getWorld()) map.update(look.x, look.z, look.heading, topic.point, true)
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function leave({retainCrossing=false} = {}) {
    if (!active) return
    active = false
    playing = false
    cancelAnimationFrame(raf)
    panel.hidden = true
    document.body.classList.remove('walking')
    map.follow(null)
    if(!retainCrossing&&track.key==='kupala-crossing')getWorld()?.crossingPedestrian?.(null)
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
    $('still').src = ASSETS[track.frame(near) + (night() ? '-night' : dusk() && ASSETS[track.frame(near)+'-dusk.webp'] ? '-dusk' : '') + '.webp']
    $('still').alt = near.point.title
    $('softMat').hidden = false
    $('softMat').src = $('still').src
    map.update(x, z, pose.heading, near.point, true)
    refresh(true)
  }
  function visit(stop) {
    seek(stop.at)
  }
  function seek(distance, cold=false) {
    if (!active) return
    playing = false
    dwell = 0
    pan = false
    focused = 0
    const world = getWorld()
    const requested = clamp(distance, 0, length)
    d = track.key==='kupala-crossing'&&world ? safeSeekDistance(requested,cold?null:d,dir,track.marks) : requested
    const held = requested!==d
    const near = nearest(d)
    atStop = Math.abs(near.at - d) < 3 || !getWorld() ? near : null
    if (atStop) d = atStop.at
    look = trailView(d, dir, null, 0, atStop)
    refresh(true)
    if (world) {
      if(held) $('trailHint').textContent='На дороге нельзя выбрать точку ползунком. Чтобы перейти, нажмите «Идти».'
      placeWalker(world,look)
      map.update(look.x, look.z, look.heading, topic.point, true)
    } else still()
  }
  function reverse() {
    dir = -dir
    pause()
    pan = false
    if (!atStop) look = trailView(d, dir, null, 0, null)
    if (getWorld()) placeWalker(getWorld(),look)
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
    placeWalker(getWorld(),look)
  }
  function tunnelHint(d, dir) {
    const enter = track.marks[dir === 1 ? track.from : track.to],
      exit = track.marks[dir === 1 ? track.to : track.from]
    const turn = upcoming(d, dir)
    if (turn && turn.metres < 12)
      return 'Переход · через ' + metres(turn.metres) + (turn.right ? ' направо' : ' налево')
    return (
      (Math.abs(d - enter) < 16
        ? 'Спуск в переход'
        : Math.abs(d - exit) < 16
          ? 'Подъём на улицу'
          : 'Подземный переход') +
      ' · до выхода ' +
      metres(Math.abs(exit - d))
    )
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
      : track.below(d)
        ? tunnelHint(d, dir)
        : turn
          ? 'Через ' + metres(turn.metres) + (turn.right ? ' поворот направо' : ' поворот налево')
          : track.ends[dir > 0 ? 1 : 0] + ' · осталось ' + metres(Math.abs(forwardEnd() - d))
    const progress = d / length
    bar.value = String(d)
    $('trailTrack').style.setProperty('--progress', progress * 100 + '%')
    bar.setAttribute('aria-valuetext', metres(d) + ' от начала маршрута')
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
        const allowed=track.key==='kupala-crossing'?permittedDistance(d,move.d,dir,track.marks,world.crossingClock?.() ?? now/1000):move.d
        if(allowed!==move.d)move.arrived=null
        d = allowed
        if (move.arrived) {
          atStop = move.arrived
          if (d === forwardEnd()) {
            playing = false
            focused = 2.7
          } else dwell = 7
        }
        refresh(!!move.arrived)
        if (allowed !== move.d) $('trailHint').textContent = 'Ждём разрешающий сигнал перед краем проезжей части.'
      }
      if (!pan) {
        look = trailView(d, dir, look, dt, atStop)
        placeWalker(world,look)
      }
      if (focused) focused = Math.max(0, focused - dt)
    }
    raf = requestAnimationFrame(tick)
  }
  return player
}
