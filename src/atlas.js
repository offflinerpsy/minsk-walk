import { drawMap } from './map.js'
import { R, points, clamp, edge } from './geo.js'
const el = (id) => document.getElementById(id)
export function atlas(select, jump) {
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
    drag,
    last = 0
  const labels = points.map((p, i) => {
    let b = document.createElement('button')
    buttons.append(b)
    b.title = p.title
    b.setAttribute('aria-label', p.title)
    b.onclick = () => {
      hide()
      select(p)
    }
    return b
  })
  function place(c, a, b, scale, w, h) {
    c.fillStyle = '#dbe4dd'
    c.fillRect(0, 0, w, h)
    c.drawImage(sheet, w / 2 - (R + a) * scale, h / 2 - (R + b) * scale, scale * 2 * R, scale * 2 * R)
    for (let p of points) {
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
        X = w / 2 + (p.x - x) * s,
        Y = h / 2 + (p.z - z) * s - 4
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
      button.textContent = String(i + 1) + (full ? '  ' + p.title : '')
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
  return { update, show, hide, toggle: () => (modal.hidden ? show() : hide()) }
}
