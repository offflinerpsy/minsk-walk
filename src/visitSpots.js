import { PerspectiveCamera, Vector3 } from 'three'
import { ground, surface } from './geo.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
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
const point = ([x, z, h], heightAt = ground) => new Vector3(x, heightAt(x, z) + h, z)
export function stillLens(pose, visitId) {
  // The crossing postcards use world.js's walking surface (including the
  // step). Only the sightline's endpoints change datum: the explicit marker
  // anchor remains measured from raw ground in projectSpot.
  const heightAt = visitId === 'kupala-crossing' ? surface : ground
  const c = new PerspectiveCamera(55, 1.6, 0.18, 1370)
  c.position.copy(point(pose, heightAt))
  c.lookAt(point(pose.slice(3), heightAt))
  c.updateMatrixWorld()
  return c
}
export function projectSpot(v, spot, camera) {
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3)).project(camera)
}

export function placeSpots(host, v, index, camera, choose, compare) {
  host.replaceChildren()
  const own=v.views[index].spot
  const spots = own ? [{ ...own, to: index+1, compare:true }] : locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? stillLens(v.views[index].pose, v.id)
  lens.updateMatrixWorld()
  // The static image's contained rectangle can have fractional CSS height.
  // Keep the crossing postcard projection aligned with that actual rectangle,
  // not the rounded clientHeight (362.90625 → 363 at 390×844).
  const bounds = !camera && v.id === 'kupala-crossing' ? host.getBoundingClientRect() : null
  const width = bounds?.width ?? host.clientWidth,
    height = bounds?.height ?? host.clientHeight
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
    if(s.compare)b.dataset.spotAction='compare'
    if (s.labelSide === 'above') b.dataset.labelSide = 'above'
    b.setAttribute('aria-label', s.label + ' · ' + (s.compare ? 'показать деталь и фото' : v.views[s.to - 1].title))
    const label = document.createElement('span')
    label.textContent = s.label
    b.append(label)
    b.onclick = () => s.compare ? compare(s.label) : choose(s.to - 1)
    host.append(b)
    used.push({ x, y })
  }
}
