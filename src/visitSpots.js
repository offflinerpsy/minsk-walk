import { PerspectiveCamera, Vector3 } from 'three'
import { ground } from './geo.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
  'kupala-park': {
    1: [{ label: 'Памятник впереди', to: 2, at: [624, 194, 2.4] }],
    2: [{ label: 'Кисти и трость', to: 10, at: [628.3, 139.94, 2.8] }],
    3: [{ label: 'Вокруг поэта', to: 4, at: [628.3, 139.94, 2.2] }],
    4: [{ label: 'Плащ памятника', detail: true, at: [628.35509, 139.47743, 2.78510984] }],
    5: [{ label: 'За чашу', to: 6, at: [639.9, 39.8, 0.72] }],
    6: [{ label: 'Скамья', detail: true, at: [598.06141, -1.91250, .48616027416] }],
    7: [{ label: 'От берега', to: 8, at: [538, -91, 0.4] }],
    8: [{ label: 'Обратная аллея', to: 9, at: [548.1, 101.5, 3.0] }],
    9: [{ label: 'К началу', to: 1, at: [640.95, 236.52, 1.77] }],
    10: [{ label: 'Хват трости', detail: true, at: [627.67527806, 140.55364024, 2.54517663] }],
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
const point = ([x, z, h]) => new Vector3(x, ground(x, z) + h, z)
export function stillLens(pose, opticalZoom = 1) {
  // Match the postcards rendered by world.js, including the ground height
  // under each end of the sightline.
  const c = new PerspectiveCamera(55, 1.6, 0.18, 1370)
  c.zoom = opticalZoom
  c.updateProjectionMatrix()
  c.position.copy(point(pose))
  c.lookAt(point(pose.slice(3)))
  c.updateMatrixWorld()
  return c
}
export function projectSpot(v, spot, camera) {
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3)).project(camera)
}

export function placeSpots(host, v, index, camera, choose, compare) {
  host.replaceChildren()
  const spots = locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? stillLens(v.views[index].pose, v.views[index].opticalZoom)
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
    // A navigation control is not the object being described. The park's
    // figure, bench, museum doorway and narrow rim must remain uncovered.
    // Keep the real projected point, but stop a fine leader short of it.
    let labelX = x
    if (v.id === 'kupala-park') {
      const reach = Math.min(108, Math.round(width * .204))
      const safe = px => px >= 65 && px <= width - 90
      labelX = safe(x - reach) ? x - reach : safe(x + reach) ? x + reach : x
      b.dataset.subjectX = String(x)
      b.dataset.subjectY = String(y)
      if (labelX !== x) {
        b.dataset.leader = labelX < x ? 'right' : 'left'
        b.style.setProperty('--park-leader', (Math.abs(labelX - x) - 18) + 'px')
      }
    }
    b.style.left = labelX + 'px'
    b.style.top = y + 'px'
    if (s.detail) {
      b.dataset.detail = String(index + 1)
      b.setAttribute('aria-label', s.label + ' · сравнить с фото')
    } else {
      b.dataset.spot = s.to
      b.setAttribute('aria-label', s.label + ' · ' + v.views[s.to - 1].title)
    }
    const label = document.createElement('span')
    label.textContent = s.label
    b.append(label)
    b.onclick = s.detail ? compare : () => choose(s.to - 1)
    host.append(b)
    used.push({ x, y })
  }
}
