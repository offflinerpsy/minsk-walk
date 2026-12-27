// The tunnel uses a level floor while terrain slopes above it.
import { underpassFloor, underpassPaths, surface } from './geo.js'
const street = (x, z, a, b, t) => [x, z, 1.77, a, b, t]
const tunnel = (f) => {
  const [, , , p, q] = underpassPaths.plaza
  const at = (d, h) => {
    const x = q[0] + (p[0] - q[0]) * d,
      z = q[1] + (p[1] - q[1]) * d
    return [x, z, underpassFloor(x, z) - surface(x, z) + h]
  }
  return [...at(f, 1.77), ...at(0.93, 1.64)]
}
export const prospectShots = [
  {
    id: 'government',
    place: 'independence',
    title: 'Дом правительства',
    detail: 'В центре длинного фасада — памятник Ленину.',
    from: street(-735, 1314, -779, 1224, 14),
    to: street(-727, 1310, -781, 1220, 14),
  },
  {
    id: 'domes',
    place: 'independence',
    title: 'Купола и фонтан',
    detail: 'Свет проходит сквозь стеклянные купола к подземной галерее.',
    from: street(-567, 1283, -588, 1264, 5.3),
    to: street(-565, 1281, -588, 1264, 5.3),
  },
  {
    id: 'tunnel',
    place: 'independence',
    title: 'Под проспектом',
    detail: 'По этому переходу можно выйти к Красному костёлу.',
    from: tunnel(0.16),
    to: tunnel(0.45),
  },
  {
    id: 'church',
    place: 'red-church',
    title: 'Башни костёла',
    detail: 'С этой стороны видны кирпичные арки боковой галереи.',
    from: street(-645, 1214, -619, 1172, 16),
    to: street(-641, 1212, -619, 1172, 16),
  },
  {
    id: 'portal',
    place: 'red-church',
    title: 'Портал и роза',
    detail: 'Рассмотрите переплёт круглого окна над входом.',
    from: street(-602, 1205, -611, 1185, 8),
    to: street(-598, 1203, -611, 1185, 8),
  },
  {
    id: 'hotel',
    place: 'post-office',
    title: 'Гостиница «Минск»',
    detail: 'На проспект выходят витрины и ряды окон гостиницы.',
    from: street(-467, 1185, -442, 1160, 9),
    to: street(-465, 1183, -442, 1160, 9),
  },
  {
    id: 'post',
    place: 'post-office',
    title: 'Арка Главпочтамта',
    detail: 'Загляните под свод между колоннами.',
    from: street(-400, 1138, -371, 1167, 11),
    to: street(-394, 1133, -371, 1167, 11),
  },
  {
    id: 'cinema',
    place: 'gum',
    title: 'Кинотеатр «Цэнтральны»',
    detail: 'Вывеска кинотеатра вписана в нижний ярус жилого дома.',
    from: street(-272, 1065, -290, 1042, 6),
    to: street(-270, 1063, -290, 1042, 6),
  },
  {
    id: 'store',
    place: 'gum',
    title: 'Фасад ГУМа',
    detail: 'Под карнизом видны круглые окна.',
    from: street(71, 783, 67, 727, 11),
    to: street(75, 779, 67, 727, 11),
  },
  {
    id: 'display',
    place: 'gum',
    title: 'У витрин',
    detail: 'Посмотрите, как меняются отражения в стекле.',
    from: street(83.3, 747.3, 73.8, 733.5, 4.5),
    to: street(85.3, 745.3, 73.8, 733.5, 4.5),
  },
]
