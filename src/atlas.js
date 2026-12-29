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
  const parkPins = []
  function drawParkPins(w, h) {
    const park = trail?.track.key === 'gorky-alleys'
    for (const b of parkPins) b.hidden = true
    if (!park) return
    for (const [i, stop] of stops.entries()) {
      if (!parkPins[i]) {
        const b = document.createElement('button')
        b.dataset.parkStop = i + 1
        b.onclick = () => { const s = stops[i]; hide(); trail.visit(s) }
        b.textContent = String(i + 1)
        buttons.append(b)
        parkPins[i] = b
      }
      const b = parkPins[i], [ax, az] = path[stop.index]
      const X = w / 2 + (ax - x) * s, Y = h / 2 + (az - z) * s - 2
      b.style.left = X + 'px'; b.style.top = Y + 'px'
      b.hidden = X < 16 || X > w-16 || Y < 36 || Y > h
      b.title = 'Остановка ' + (i+1) + ': ' + stop.hint
      b.setAttribute('aria-label', b.title)
      b.classList.toggle('active', Math.abs(trail.position().d - stop.at) < 0.5)
    }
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
      if (trail.track.key === 'gorky-alleys' && c !== small) {
        c.font='600 12px sans-serif'; c.textBaseline='middle'
        for(const [idx,label] of [[0,'Ворота · №62'],[21,'К планетарию · №73'],[path.length-1,'К колесу · №74']]){
          const [xx,zz]=path[idx],u=w/2+(xx-a)*scale,v=h/2+(zz-b)*scale
          if (u < 0 || u > w || v < 0 || v > h) continue
          const width=c.measureText(label).width
          // Keep the text outside the numbered pin and away from the right zoom controls.
          const boxRight = u+24+width+5,
            moveLeft = boxRight > w-10 || (boxRight > w-78 && v > h/2-92 && v < h/2+110),
            lx = Math.max(8,Math.min(w-width-8,moveLeft ? u-width-24 : u+24)),
            ly = Math.max(16,Math.min(h-16,v-19))
          c.textAlign='left'
          c.fillStyle='#173e37';c.fillRect(lx-4,ly-9,width+8,18)
          c.fillStyle='#fff';c.fillText(label,lx,ly)
        }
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
    drawParkPins(w, h)
    if (trail?.track.key === 'gorky-alleys') {
      for (const b of labels) b.hidden = true
      return
    }
    let taken = []
    const order = points
      .map((p, i) => i)
      .sort((a, b) => Number(points[b] === current) - Number(points[a] === current))
    for (let i of order) {
      const p = points[i],
        button = labels[i],
        anchor = stops.find((t) => t.id === p.id)
      if (trail && !anchor) {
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
  }
  function show() {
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
    canvas.setPointerCapture(e.pointerId)
    drag = { x, z, u: e.clientX, v: e.clientY }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      x = drag.x + (drag.u - e.clientX) / s
      z = drag.z + (drag.v - e.clientY) / s
      draw()
    }
  }
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag.u, e.clientY - drag.v) < 6) {
      let xx = x + (e.clientX - innerWidth / 2) / s,
        zz = z + (e.clientY - innerHeight / 2) / s
      if (Math.abs(xx) > edge || Math.abs(zz) > edge) {
        el('atlasTop').querySelector('span').textContent = 'За границами прогулки'
      } else {
        if (trail) {
          const found = stops.find(
            (t) => Math.hypot(path[t.index][0] - xx, path[t.index][1] - zz) * s < 18,
          )
          if (found) {
            hide()
            trail.visit(found)
          }
          return
        }
        const target = points.find((p) => Math.hypot(p.x - xx, p.z - zz) * s < 13)
        hide()
        if (target) select(target)
        else jump(xx, zz)
      }
    }
    drag = null
  }
  canvas.onpointercancel = () => (drag = null)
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
    update(px, pz, heading, current, true)
  }
  return { follow, update, show, hide, toggle: () => (modal.hidden ? show() : hide()) }
}
