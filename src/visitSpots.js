import { PerspectiveCamera, Vector3 } from 'three'
import { ground } from './geo.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
  music: {
    1: [{label:'Повернуть',to:2,guide:true,at:[61.3,259.3,3.65]}],
    2: [{label:'К дому №3',to:3,guide:true,at:[145.86,234.82,2.61]}],
    3: [{label:'Ко второй двери',to:8,guide:true,at:[143.7,234.06,3.05]}],
    4: [{label:'К фасаду',to:5,guide:true,at:[169,201.6,5.69]}],
    5: [{label:'К порогу',to:6,guide:true,at:[168.55,207.25,4.98]}],
    6: [{label:'Осмотреть улицу',to:7,guide:true,at:[168.88,207.54,1.72]}],
    7: [{label:'К началу',to:1,guide:true,at:[157.3,224.2,2.19]}],
    8: [{label:'К музею',to:4,guide:true,at:[148.23,230.08,2.37]}],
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
    // These are links to another view, not pins claiming an architectural
    // feature at one exact pixel. Keep them in the guide, outside the scene.
    if (s.guide) {
      const dock = host.querySelector('.vSpotDock') || host.appendChild(document.createElement('div'))
      dock.className = 'vSpotDock'
      const b = document.createElement('button')
      b.className = 'vSpotLink'
      b.dataset.spot = s.to
      b.setAttribute('aria-label', s.label + ' · ' + v.views[s.to - 1].title)
      b.textContent = s.label + ' →'
      b.onclick = () => {
        const keyboard = document.activeElement === b && b.matches(':focus-visible')
        choose(s.to - 1)
        if (keyboard) (host.querySelector('button') || document.getElementById('vFrame')).focus({ preventScroll: true })
      }
      dock.append(b)
      continue
    }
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
