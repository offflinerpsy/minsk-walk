import { PerspectiveCamera, Vector3 } from 'three'
import { ground } from './geo.js'
import { cx, cz, world as museumWorld } from './kupalaThreshold.js'

// Visible clear glass of the upper frontward bay on the northeast end wall.
const endglass = museumWorld(15.871,-6.20)
const museumEndWindow=[...endglass,ground(cx,cz)+7.59-ground(...endglass)]

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
  'kupala-museum': {
    // View 1 is intentionally an unlabelled first look at the real facade.
    2: [{to:3,label:'К ступеням',at:[549.773,103.16,.462]}],
    3: [{to:4,label:'Порог',at:[548.256,101.636,.857]}],
    4: [{to:5,label:'От косяка к табличкам',at:[550.045,99.718,2.779]}],
    5: [{to:4,label:'Обрамление двери',at:[549.113,100.811,3.528]}],
    6: [{to:5,label:'Фонарь',at:[550.306,99.977,4.3]}],
    7: [{to:7,label:'Окно торца',at:museumEndWindow,photo:true}],
    8: [{to:4,label:'Верх дверей',at:[548.15,101.53,3.9]}],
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
export function stillLens(pose) {
  // Match the postcards rendered by world.js, including the ground height
  // under each end of the sightline.
  const c = new PerspectiveCamera(55, 1.6, 0.18, 1370)
  c.position.copy(point(pose))
  c.lookAt(point(pose.slice(3)))
  c.updateMatrixWorld()
  return c
}
export function projectSpot(v, spot, camera) {
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3)).project(camera)
}

export function placeSpots(host, v, index, camera, choose) {
  host.replaceChildren()
  const spots = locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? stillLens(v.views[index].pose)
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
    if (s.photo) b.dataset.spotPhoto = ''
    b.setAttribute('aria-label', s.label + ' · ' + (s.photo ? 'открыть фотодеталь' : v.views[s.to - 1].title))
    const label = document.createElement('span')
    label.textContent = s.label
    b.append(label)
    b.onclick = () => choose(s.to - 1, s.photo === true)
    host.append(b)
    used.push({ x, y })
  }
}
