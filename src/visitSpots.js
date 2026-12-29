import { PerspectiveCamera, Vector3 } from 'three'
import { ground, surface } from './geo.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
  circus: {
    1: [{"to": 2, "label": "К площадке", "at": [692, 301, 3.4]}, {"to": 6, "label": "Крыша и корона", "at": [710.51, 326.26, 22.5]}],
    2: [{"to": 3, "label": "Дуга входа", "at": [702, 297, 4.3]}, {"to": 8, "label": "Кассы крупно", "at": [729.7, 282.2, 3.0]}],
    3: [{"to": 4, "label": "Дверной ряд", "at": [693.93, 306.91, 1.85]}, {"to": 5, "label": "Капитель", "at": [692, 299.7, 8.5]}],
    4: [{"to": 3, "label": "Этот вход со ступеней", "at": [693.93, 306.91, 1.2]}],
    5: [{"to": 3, "label": "Взгляд на всю колоннаду", "at": [690.8, 299.3, 9.0]}],
    6: [{"to": 1, "label": "Купол в общем виде", "at": [709, 325.6, 20.0]}],
    7: [{"to": 11, "label": "Преграда со стороны моста", "at": [774.6, 340.0, 5.2]}],
    8: [{"to": 2, "label": "Кассы со стороны площади", "at": [734.1, 279.0, 2.3]}],
    9: [{"to": 10, "label": "К набережной", "at": [901.8, 91.0, 2.3]}],
    10: [{"to": 11, "label": "К мосту у парка", "at": [869.5, 253.7, 6.2]}],
    11: [{"to": 10, "label": "Тот же берег с дорожки", "at": [848.5, 300.1, 9.4]}],
  },
  station: {
    1: [
      { label: 'Главный зал', to: 4, via: 2 },
      { label: 'Крыша', to: 3 },
    ],
    2: [{ label: 'Войти', to: 4, via: 2 }],
    // Seen from the opposite end of the room. These points are on the visible
    // timetable and a truss, rather than on the second board or the skylight.
    4: [
      { label: 'Табло', to: 6, at: [-423.363, 1810.993, 6.175] },
      { label: 'Фермы', to: 5, at: [-405.039, 1814.323, 13.651] },
    ],
  },
  gates: {
    1: [
      { label: 'Часы', to: 2 },
      { label: 'Герб', to: 4 },
      { label: 'Фигура', to: 3 },
    ],
  },
  'red-church': {
    1: [
      { label: 'Витраж', to: 3 },
      { label: 'Войти', to: 5, via: 2 },
    ],
    2: [{ label: 'Войти', to: 5, via: 2 }],
    3: [{ label: 'Изнутри', to: 5, via: 3 }],
  },
  'town-hall': {
    1: [
      { label: 'Часы', to: 3 },
      { label: 'Портик', to: 2 },
    ],
  },
  opera: {
    1: [
      { label: 'Аполлон', to: 3 },
      { label: 'Колонны', to: 2 },
    ],
  },
}
const point = ([x, z, h], floor = ground) => new Vector3(x, floor(x, z) + h, z)
export function stillLens(pose, floor=ground) {
  // Match the postcards rendered by world.js, including the ground height
  // under each end of the sightline.
  const c = new PerspectiveCamera(55, 1.6, 0.18, 1370)
  c.position.copy(point(pose, floor))
  c.lookAt(point(pose.slice(3), floor))
  c.updateMatrixWorld()
  return c
}
export function visitLens(v, index) {
  const view = v.views[index], lens = stillLens(view.pose, v.id === 'circus' ? surface : ground)
  if (view.opticalZoom) { lens.zoom = view.opticalZoom; lens.updateProjectionMatrix() }
  return lens
}
export function projectSpot(v, spot, camera) {
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3), v.id==='circus' ? surface : ground).project(camera)
}

export function placeSpots(host, v, index, camera, choose) {
  host.replaceChildren()
  const spots = locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? visitLens(v, index)
  lens.updateMatrixWorld()
  const width = host.clientWidth,
    height = host.clientHeight
  const w = camera ? width : Math.min(width, height * 1.6)
  const h = camera ? height : w / 1.6
  const used = []
  for (const s of spots) {
    const pos = projectSpot(v, s, lens)
    const x = Math.round((width + pos.x * w) / 2),
      y = Math.round((height - pos.y * h) / 2)
    if (pos.z > 1 || pos.z < 0 || x < 28 || x > width - 32 || y < 24 || y > height - 69) continue
    if ((x > width - 84 && Math.abs(y - height * 0.46) < 99) || (y < 68 && (x < 163 || x > width - 175)))
      continue
    if (used.some((p) => Math.abs(x - p.x) < 72 && Math.abs(y - p.y) < 50)) continue
    const b = document.createElement('button')
    b.className = 'vSpot'
    b.style.left = x + 'px'
    b.style.top = y + 'px'
    b.dataset.spot = s.to
    b.setAttribute('aria-label', s.label + ' · ' + v.views[s.to - 1].title)
    const label = document.createElement('span')
    label.textContent = s.label
    b.append(label)
    b.onclick = () => choose(s.to - 1)
    host.append(b)
    used.push({ x, y })
  }
}
