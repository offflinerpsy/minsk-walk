import { gateAt } from './gorkyGround.js'
const park = (u,v,h) => [...gateAt(u,v),h]
import { PerspectiveCamera, Vector3 } from 'three'
import { ground, surface } from './geo.js'

// View numbers match the public ?angle= links. By default the pin sits on
// the destination's sightline target. A door can also lead to a room behind it.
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
  'alexander-square': {
    1: [{ label: 'К фонтану', to: 2, at: [397.79, 617.35, 3.78] }],
    // Keep pins on the visible lip, not over the boy, swan or date stone.
    2: [{ label: 'Крылья', to: 3, at: [396.713, 613.336, 0.64] }],
    3: [{ label: 'Вдоль борта', to: 4, at: [397.211, 613.229, 0.666] }],
    4: [{ label: 'Другой берег чаши', to: 5, at: [399.4, 613.85, 1.40] }],
    5: [{ label: 'Вода', to: 6, at: [395.704, 620.95, 0.542] }],
    6: [{ label: 'К театру', to: 7, at: [393.762, 616.273, 0.64] }],
    7: [{ label: 'Обернуться', to: 8, at: [394.3, 682.6, 10.4] }],
    8: [{ label: 'Обойти чашу', to: 2, at: [397.79, 617.35, 3.6] }],
  },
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
  return point(spot.at ?? v.views[(spot.via ?? spot.to) - 1].pose.slice(3), ['kupala-theatre','circus','gorky-park-gates'].includes(v.id) ? surface : ground).project(camera)
}

export function placeSpots(host, v, index, camera, choose) {
  host.replaceChildren()
  const spots = locations[v.id]?.[index + 1]
  if (!spots) return
  const lens = camera ?? stillLens(v.views[index].pose, ['kupala-theatre','circus','gorky-park-gates'].includes(v.id) ? surface : ground, v.views[index].lens ?? v.views[index].opticalZoom ?? 1)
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
