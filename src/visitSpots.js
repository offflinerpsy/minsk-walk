import { PerspectiveCamera, Vector3 } from 'three'
import { ground } from './geo.js'
import { clearPin, screenExhibits } from './gostinyPinLayout.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
export const locations = {
  'gostiny-dvor': {
    1: [{ label: 'К портику', to: 2, at: [-55,327,5.2], beside: true }],
    2: [{ label: 'Обойти угол', to: 3, at: [-65.1, 300.4, 6.25], beside: true, protect: 'columns' }],
    3: [{ label: 'Весь фасад', to: 4, at: [-95.0, 343, 6.6], beside: true }],
    4: [{ label: 'К витринам', to: 5, at: [-110.75, 312.75, 9.0], beside: true, protect: 'domes' }],
    5: [{ label: 'Отойти', to: 4, beside: true }],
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
    // Adjacent annotation, not a sticker on the exhibit. Reserve the label as well
    // as the button; scale with the rendered view (letterboxed in fallback).
    const offset = s.beside ? Math.min(178, Math.max(88, w * 0.17)) : 0
    const anchorX = Math.round((width + pos.x * w) / 2 - offset)
    let x = anchorX, y = Math.round((height - pos.y * h) / 2)
    if (pos.z > 1 || pos.z < 0) continue
    if (s.protect) {
      const ax = (width + pos.x*w)/2
      if (ax < 0 || ax > width || y < 0 || y > height) continue
    } else {
      if (x < 28 || x > width - 32 || y < 24 || y > height - 69) continue
      if ((x > width - 84 && Math.abs(y - height * 0.46) < 99) || (y < 68 && (x < 163 || x > width - 175))) continue
      if (used.some((p) => Math.abs(x - p.x) < 72 && Math.abs(y - p.y) < 50)) continue
    }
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
    if (s.protect) {
      const origin = host.getBoundingClientRect(), r=b.getBoundingClientRect(), l=label.getBoundingClientRect()
      const dx=(r.left+r.right)/2, dy=(r.top+r.bottom)/2
      const footprint={left:Math.min(r.left,l.left)-dx, right:Math.max(r.right,l.right)-dx,
        top:Math.min(r.top,l.top)-dy,bottom:Math.max(r.bottom,l.bottom)-dy}
      const obstacles=screenExhibits(s.protect,lens,width,height,w,h)
      const controls=host.closest('#vStage').querySelectorAll('.vTop button,.vTools button,.vCaption button,#vTitle,#vCounter,#vHint')
      for(const el of controls) {
        const r=el.getBoundingClientRect()
        if(r.width && r.height) obstacles.push({left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top})
      }
      const result=clearPin(x,y,width,height,footprint,obstacles)
      if (!result) {
        // If the user zooms until there is no free canvas, keep the same named
        // action available alongside 'Compare with photo', outside the exhibit.
        const dock = host.closest('#visitShell')?.querySelector('#vBody .vActions')
        if (dock) {
          b.className = 'vSpotDocked'
          b.style.removeProperty('left'); b.style.removeProperty('top')
          dock.prepend(b)
        } else b.remove()
        continue
      }
      x=result.x; y=result.y
      // Keep the button within the same part of the scene even in the
      // interval between a CSS breakpoint and the stage observer delivery.
      b.style.left=(100*x/width)+'%'; b.style.top=(100*y/height)+'%'
    }
    used.push({ x, y })
  }
}
