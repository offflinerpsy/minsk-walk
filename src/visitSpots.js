import { PerspectiveCamera, Vector3 } from 'three'
import { ground, surface } from './geo.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
  'kupala-theatre': {
    1: [{label:'Крыша → к окнам',to:2,at:[384.36161,681.73170,20.34118]}],
    2: [{label:'Сандрик',to:3,at:[393.44,708.96,6.735]}],
    3: [{label:'Парадная дверь',to:6,at:[376.05366,718.79766,2.4]}],
    4: [{label:'Взгляд по оси',to:5,at:[375.05,718.25,6.72]}],
    5: [{label:'Балкон и капители',to:7,at:[375.5,718.7,9.05]},{label:'Порог',to:6,at:[376.05366,718.79766,2.0]}],
    6: [{label:'Козырёк и балкон',to:7,at:[375.61,718.47,3.39]}],
    7: [{label:'Ниже — к дверям',to:6,at:[376.05366,718.79766,6.0]}],
    8: [{label:'Обратно к крылу',to:1,at:[397.9,617.3,1.65]}],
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
const point = ([x, z, h], floor=ground) => new Vector3(x, floor(x, z) + h, z)
export function stillLens(pose, floor=ground, zoom=1) {
  // Match the postcards rendered by world.js, including the ground height
  // under each end of the sightline.
  const c = new PerspectiveCamera(55, 1.6, 0.18, 1370)
  c.zoom = zoom
  c.updateProjectionMatrix()
  c.position.copy(point(pose, floor))
  c.lookAt(point(pose.slice(3), floor))
  c.updateMatrixWorld()
  return c
}
export function projectSpot(v, spot, camera) {
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3), v.id==='kupala-theatre' ? surface : ground).project(camera)
}

export function placeSpots(host, v, index, camera, choose) {
  host.replaceChildren()
  const spots = locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? stillLens(v.views[index].pose, v.id==='kupala-theatre' ? surface : ground, v.views[index].lens ?? 1)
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
