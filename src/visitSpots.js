import { PerspectiveCamera, Vector3 } from 'three'
import { ground, surface } from './geo.js'
import { gateAt } from './gorkyGround.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
const park = (u,v,h) => [...gateAt(u,v),h]
export const locations = {
  'gorky-park-gates': {
    1: [{ label:'К середине моста',to:2,at:[906.23,293.14,.74] }],
    2: [{ label:'К воротам',to:3,at:[916.94,300.22,1.27] }],
    3: [{ label:'К основанию',to:4,at:park(0,-2.20,1.25) }],
    4: [{ label:'Сквозь ворота',to:5,at:park(-2.55,-.65,1.11) }],
    5: [{ label:'К ступеням',to:4,at:park(4.15,2.4,5.3) }],
    6: [{ label:'Глубина портика',to:7,at:park(8.6,3.80,6.29) }],
    7: [{ label:'Сместиться вдоль ряда',to:11,at:park(5.72,4.25,1.48) }],
    8: [{ label:'Ниша сбоку',to:12,at:park(28.45,9.1,1.1) }],
    9: [{ label:'Ниша сбоку',to:13,at:park(-24.45,6.5,1.05) }],
    10: [{ label:'Вдоль колонн',to:7,at:park(1.8,3.82,7.47) }],
    12: [{ label:'Ротонда прямо',to:8,at:park(28.72,9.09,.83) }],
    13: [{ label:'Ротонда прямо',to:9,at:park(-27.23,6.54,.92) }],
    11: [{ label:'Назад к первой точке',to:7,at:park(4.4,4.17,1.9) }],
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
const point = ([x, z, h], terrain = ground) => new Vector3(x, terrain(x, z) + h, z)
export function stillLens(pose, terrain = ground) {
  // Match the postcards rendered by world.js, including the ground height
  // under each end of the sightline.
  const c = new PerspectiveCamera(55, 1.6, 0.18, 1370)
  c.position.copy(point(pose, terrain))
  c.lookAt(point(pose.slice(3), terrain))
  c.updateMatrixWorld()
  return c
}
export function projectSpot(v, spot, camera) {
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3), v.id === 'gorky-park-gates' ? surface : ground).project(camera)
}

export function placeSpots(host, v, index, camera, choose) {
  host.replaceChildren()
  const spots = locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? stillLens(v.views[index].pose, v.id === 'gorky-park-gates' ? surface : ground)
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
