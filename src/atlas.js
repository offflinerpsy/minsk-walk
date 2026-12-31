import { oldTown } from './trail.js'
import { drawMap } from './map.js'
import { R, points, clamp, edge } from './geo.js'
const el = (id) => document.getElementById(id)
export function atlas(select, jump) {
  let { path, stops, marks, length } = oldTown
  const sheet = drawMap(),
    canvas = el('bigmap'),
    modal = el('atlas'),
    buttons = el('labels')
  const small = el('compass').getContext('2d'),
    ctx = canvas.getContext('2d')
  let x = 0,
    z = 0,
    s = 1,
    px = 0,
    pz = 0,
    heading = 0,
    current,
    trail,
    drag,
    pendingTap,
    routeLabels = [],
    last = 0
  const labels = points.map((p, i) => {
    let b = document.createElement('button')
    buttons.append(b)
    b.title = p.title
    b.setAttribute('aria-label', p.title)
    b.onclick = () => {
      hide()
      if (trail) trail.visit(stops.find((t) => t.id === p.id))
      else select(p)
    }
    return b
  })
  // A route can revisit the same place with a different stop/camera number.
  // Point labels alone cannot represent such a route.
  function placeRouteLabels() {
    routeLabels.forEach(b => b.remove())
    routeLabels = []
    const repeated = !!trail && new Set(stops.map(t => t.id)).size !== stops.length
    modal.classList.toggle('repeatedStops', repeated)
    if (!repeated) return
    routeLabels = stops.map((stop, i) => {
      const b = document.createElement('button')
      b.textContent = String(i + 1)
      b.title = 'Остановка ' + (i + 1) + ' · ' + stop.point.title
      b.setAttribute('aria-label', b.title)
      b.dataset.trailStop = String(i + 1)
      b.onclick = () => {
        const run = trail
        hide()
        run.visit(stop)
      }
      buttons.append(b)
      return b
    })
  }
  function place(c, a, b, scale, w, h) {
    c.fillStyle = '#dbe4dd'
    c.fillRect(0, 0, w, h)
    c.drawImage(sheet, w / 2 - (R + a) * scale, h / 2 - (R + b) * scale, scale * 2 * R, scale * 2 * R)
    if (trail) {
      const u = trail.position()
      c.save()
      c.lineCap = c.lineJoin = 'round'
      const line = (from, to, width, color) => {
        c.beginPath()
        for (let i = from; i <= to; i++) {
          const [xx, zz] = path[i]
          c.lineTo(w / 2 + (xx - a) * scale, h / 2 + (zz - b) * scale)
        }
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke()
      }
      const size = c === small ? 9 : 5
      line(0, path.length - 1, size + 4, '#fffff5')
      line(0, path.length - 1, size, '#1a685f')
      let i = marks.findIndex((m) => m >= u.d)
      const from = u.dir > 0 ? 0 : i,
        to = u.dir > 0 ? Math.max(0, i - 1) : path.length - 1
      line(from, to, size, '#c25732')
      const [lx, lz] = path[u.dir > 0 ? to : from]
      c.beginPath()
      c.moveTo(w / 2 + (lx - a) * scale, h / 2 + (lz - b) * scale)
      c.lineTo(w / 2 + (px - a) * scale, h / 2 + (pz - b) * scale)
      c.stroke()
      if (trail.track.tunnel) {
        c.save()
        c.setLineDash([2, 8])
        line(trail.track.from + 1, trail.track.to - 1, size * 0.56, '#f5f7fa')
        c.restore()
      }
      for (const s of stops) {
        const [sx, sz] = path[s.index]
        c.beginPath()
        c.arc(w / 2 + (sx - a) * scale, h / 2 + (sz - b) * scale, size + 0.5, 0, 2 * Math.PI)
        c.fillStyle = '#fff'
        c.fill()
        c.lineWidth = 3
        c.strokeStyle = '#174943'
        c.stroke()
      }
      c.restore()
    }
    for (let p of trail ? [] : points) {
      c.beginPath()
      c.arc(w / 2 + (p.x - a) * scale, h / 2 + (p.z - b) * scale, c === small ? 7 : 5, 0, Math.PI * 2)
      c.fillStyle = p === current ? '#ad4129' : '#266259'
      c.fill()
      c.lineWidth = c === small ? 3 : 2
      c.strokeStyle = 'white'
      c.stroke()
    }
    c.save()
    c.translate(w / 2 + (px - a) * scale, h / 2 + (pz - b) * scale)
    c.rotate(-heading)
    if (c === small) c.scale(1.65, 1.65)
    c.fillStyle = '#a03921'
    c.beginPath()
    c.moveTo(0, -14)
    c.lineTo(-10, 11)
    c.lineTo(0, 7)
    c.lineTo(10, 11)
    c.closePath()
    c.lineWidth = 2
    c.stroke()
    c.fill()
    c.restore()
  }
  function update(xx, zz, y, p, force = false) {
    if (!force && performance.now() - last < 85 && p === current) return
    if (!force && Math.hypot(px - xx, pz - zz) < 0.15 && Math.abs(heading - y) < 0.002 && current === p)
      return
    last = performance.now()
    px = xx
    pz = zz
    heading = y
    current = p
    place(small, px, pz, 0.95, 352, 352)
  }
  function draw() {
    const w = innerWidth,
      h = innerHeight,
      r = Math.min(devicePixelRatio, 2)
    canvas.width = w * r
    canvas.height = h * r
    ctx.scale(r, r)
    x = clamp(x, -edge, edge)
    z = clamp(z, -edge, edge)
    place(ctx, x, z, s, w, h)
    ctx.font = '700 13px Manrope'
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    for (let [name, u, v] of [
      ['Свислочь', -252, -101],
      ['ВЕРХНИЙ ГОРОД', 15, 324],
      ['ТРОИЦКОЕ ПРЕДМЕСТЬЕ', -11, -278],
      ['Немига', -355, 259],
      ['пл. Октябрьская', 232, 543],
      ['парк Горького', 1204, 411],
      ['Привокзальная пл.', -425, 1950],
      ['пл. Независимости', -890, 1080],
      ['просп. Независимости', 740, 179],
    ]) {
      if (s < 0.48) continue
      let X = w / 2 + (u - x) * s,
        Z = h / 2 + (v - z) * s
      ctx.strokeStyle = '#fffefaab'
      ctx.strokeText(name, X, Z)
      ctx.fillStyle = '#40565b'
      ctx.fillText(name, X, Z)
    }
    let taken = []
    const order = points
      .map((p, i) => i)
      .sort((a, b) => Number(points[b] === current) - Number(points[a] === current))
    for (let i of order) {
      const p = points[i],
        button = labels[i],
        anchor = stops.find((t) => t.id === p.id)
      if (trail && (!anchor || routeLabels.length)) {
        button.hidden = true
        continue
      }
      const [ax, az] = trail ? path[anchor.index] : [p.x, p.z]
      const X = w / 2 + (ax - x) * s,
        Y = h / 2 + (az - z) * s - 6
      button.hidden = X < 0 || X > w || Y < 0 || Y > h
      button.classList.toggle('active', p === current)
      if (button.hidden) continue
      let width = ctx.measureText(p.title).width + 50
      let full =
        width < w &&
        X > width / 2 &&
        X + width / 2 < w &&
        !taken.some((t) => Math.abs(t[0] - X) < (width + t[2]) / 2 && Math.abs(t[1] - Y) < 35)
      if (!full && taken.some((t) => Math.abs(t[0] - X) < (32 + t[2]) / 2 && Math.abs(t[1] - Y) < 29)) {
        button.hidden = true
        continue
      }
      button.textContent = String((trail ? stops.indexOf(anchor) : i) + 1) + (full ? '  ' + p.title : '')
      taken.push([X, Y, full ? width : 32])
      button.style.left = X + 'px'
      button.style.top = Y + 'px'
    }
    if (routeLabels.length) {
      const nearest = trail.track.nearest(trail.position().d)
      routeLabels.forEach((button, i) => {
        const [ax, az] = path[stops[i].index]
        const X = w / 2 + (ax - x) * s, Y = h / 2 + (az - z) * s - 6
        button.hidden = X < 0 || X > w || Y < 0 || Y > h
        button.classList.toggle('active', stops[i] === nearest)
        button.style.left = X + 'px'
        button.style.top = Y + 'px'
      })
    }
  }
  function resetGesture() {
    const press = drag
    drag = null
    pendingTap = null
    if (press && canvas.hasPointerCapture(press.id)) canvas.releasePointerCapture(press.id)
  }
  function show() {
    resetGesture()
    el('atlasTop').querySelector('span').textContent = 'Выберите место'
    modal.hidden = false
    s = clamp(Math.min((innerWidth - 48) / 2150, (innerHeight - 148) / 2350), 0.15, 1.1)
    x = 205
    z = 730
    if (trail) {
      el('atlasTop').querySelector('span').textContent = 'Выберите остановку'
      el('atlasTop').querySelector('b').textContent =
        'Пешком · ' +
        (length < 1000
          ? Math.round(length) + ' м'
          : (length / 1000).toFixed(2).replace('.', ',') + ' км')
      const xs = path.map((p) => p[0]),
        zs = path.map((p) => p[1])
      x = (Math.min(...xs) + Math.max(...xs)) / 2
      z = (Math.min(...zs) + Math.max(...zs)) / 2
      s = clamp(
        Math.min(
          (innerWidth - 100) / (Math.max(...xs) - Math.min(...xs)),
          (innerHeight - 190) / (Math.max(...zs) - Math.min(...zs)),
        ),
        0.12,
        3.4,
      )
    } else el('atlasTop').querySelector('b').textContent = 'Карта Минска'
    draw()
  }
  function hide() {
    resetGesture()
    modal.hidden = true
  }
  function zoom(q, X = innerWidth / 2, Y = innerHeight / 2) {
    let next = clamp(s * q, 0.13, 6)
    x += (X - innerWidth / 2) * (1 / s - 1 / next)
    z += (Y - innerHeight / 2) * (1 / s - 1 / next)
    s = next
    draw()
  }
  el('closeMap').onclick = hide
  el('map').onclick = el('mini').onclick = show
  el('in').onclick = () => zoom(1.55)
  el('out').onclick = () => zoom(0.65)
  el('home').onclick = () => {
    x = px
    z = pz
    s = 1.8
    draw()
  }
  canvas.onpointerdown = (e) => {
    if (modal.hidden || e.button !== 0 || !e.isPrimary || drag) return
    pendingTap = null
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x, z, u: e.clientX, v: e.clientY, moved: false }
  }
  canvas.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    if (e.pointerType === 'mouse' && !e.buttons) {
      resetGesture()
      return
    }
    if (Math.hypot(e.clientX - drag.u, e.clientY - drag.v) >= 6) drag.moved = true
    if (drag.moved) {
      x = drag.x + (drag.u - e.clientX) / s
      z = drag.z + (drag.v - e.clientY) / s
      draw()
    }
  }
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const press = drag
    // Clear the gesture on every release, including a trail tap. Do not
    // close the modal until click: the browser may dispatch a compatibility
    // click after pointerup, especially on touch devices.
    drag = null
    pendingTap = !press.moved && Math.hypot(e.clientX - press.u, e.clientY - press.v) < 6
      ? { u: e.clientX, v: e.clientY } : null
  }
  canvas.onclick = (e) => {
    const tap = pendingTap
    pendingTap = null
    if (modal.hidden || !tap || Math.hypot(e.clientX - tap.u, e.clientY - tap.v) >= 2) return
    const xx = x + (tap.u - innerWidth / 2) / s,
      zz = z + (tap.v - innerHeight / 2) / s
    if (Math.abs(xx) > edge || Math.abs(zz) > edge) {
      el('atlasTop').querySelector('span').textContent = 'За границами прогулки'
      return
    }
    if (trail) {
      const distance = t => Math.hypot(path[t.index][0] - xx, path[t.index][1] - zz)
      const d = trail.position().d
      const found = [...stops].filter(t => distance(t) * s < 18).sort(
        (a, b) => distance(a) - distance(b) || Math.abs(a.at - d) - Math.abs(b.at - d)
      )[0]
      if (found) {
        const run = trail
        hide()
        run.visit(found)
      }
      return
    }
    const target = points.find((p) => Math.hypot(p.x - xx, p.z - zz) * s < 13)
    hide()
    if (target) select(target)
    else jump(xx, zz)
  }
  canvas.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) resetGesture()
    else pendingTap = null
  }
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) resetGesture()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.8 : 1.25, e.clientX, e.clientY)
  }
  addEventListener('resize', () => {
    if (!modal.hidden) draw()
  })
  function follow(run) {
    trail = run
    if (run) ({ path, stops, marks, length } = run.track)
    placeRouteLabels()
    update(px, pz, heading, current, true)
  }
  return { follow, update, show, hide, toggle: () => (modal.hidden ? show() : hide()) }
}
