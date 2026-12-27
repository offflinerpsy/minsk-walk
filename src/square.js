// Metres in the local frame of the Gates. +v faces the terminal.
const local = (u, v, h) => [-360.68 + 0.9462 * u - 0.32357 * v, 1672.8 + 0.32357 * u + 0.9462 * v, h]
const walk = (u, v, x, z, h) => [...local(u, v, 1.77), ...local(x, z, h)]
const air = (u, v, y, x, z, h) => [...local(u, v, y), ...local(x, z, h)]
export const shots = [
  {
    id: 'platform',
    place: 'station',
    title: 'У входа в вокзал',
    detail: 'Проследите за изгибом стеклянного фасада.',
    from: walk(21, 90, 2, 119, 9),
    to: walk(8, 90, -4, 120, 8),
  },
  {
    id: 'arrival',
    place: 'gates',
    title: 'Вид от вокзала',
    detail: 'Между башнями начинается улица Кирова.',
    from: walk(-12, 90, 1, 0, 17),
    to: walk(2, 90, 0, 0, 18),
  },
  {
    id: 'skyline',
    place: 'gates',
    title: 'Над площадью',
    detail: 'С высоты виден весь ансамбль Привокзальной.',
    air: true,
    from: air(21, 78, 29, 1, 0, 19),
    to: air(-4, 68, 35, -2, 0, 19),
  },
  {
    id: 'clock',
    place: 'gates',
    title: 'Часы на башне',
    detail: 'Взгляните на обрамление циферблата и карниз.',
    air: true,
    from: air(-37, 30, 35, -30, 11, 38.5),
    to: air(-23, 28, 38, -30, 11, 38),
  },
  {
    id: 'kirova',
    place: 'gates',
    title: 'По улице Кирова',
    detail: 'Пройдите вдоль основания правой башни.',
    from: walk(15.4, 22, 6, -7, 8),
    to: walk(15.4, 8, 7, -25, 7),
  },
  {
    id: 'return',
    place: 'station',
    title: 'Обратно к вокзалу',
    detail: 'Вечером особенно хорошо видны огни вокзала.',
    air: true,
    from: air(-14, 28, 22, 0, 121, 9),
    to: air(10, 39, 16, 1, 121, 10),
  },
]
export const poseAt = (shot, fraction) => shot.from.map((v, i) => v + (shot.to[i] - v) * fraction)
export const shotImage = (shot, night) => 'square/' + shot.id + (night ? '-night' : '') + '.webp'
