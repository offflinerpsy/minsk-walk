// Ten-second glides at walking height. Keep the real point of interest as the
// parent of each view so its photographs remain accessible during playback.
const eye = (x, z, a, b, h) => [x, z, 1.77, a, b, h]
export const streetShots = [
  {
    id: 'book-shop',
    place: 'gum',
    title: 'Центральный книжный',
    detail: 'У дома № 19 загляните в витрину со стороны проспекта.',
    from: eye(-54.8, 853.6, -53.2, 840.9, 3.3),
    to: eye(-49.8, 849.8, -53.2, 840.9, 3.3),
  },
  {
    id: 'kerb',
    place: 'gum',
    title: 'У остановки «Леніна»',
    detail: 'Вдоль проезжей части тянется полоса тактильной плитки.',
    from: eye(47.5, 769, 72, 744, 1.42),
    to: eye(52.5, 765, 80, 738, 1.98),
  },
  {
    id: 'boulevard',
    place: 'gum',
    title: 'Улица Ленина',
    detail: 'Здесь машины на улице Ленина ждут зелёного сигнала, чтобы пересечь проспект.',
    from: eye(170.7, 749.2, 133, 725, 3.5),
    to: eye(167.3, 744.8, 133, 725, 3.5),
  },
  {
    id: 'central-market',
    place: 'gum',
    title: 'Универсам «Центральный»',
    detail: 'За перекрёстком у дома № 23 виден вход в универсам.',
    from: eye(175, 662.5, 167.7, 655.75, 3.6),
    to: eye(179.9, 658.7, 167.7, 655.75, 3.6),
  },
  {
    id: 'linden',
    place: 'town-hall',
    title: 'В тени у Ратуши',
    detail: 'Пройдите под кронами вдоль галереи Ратуши.',
    from: eye(-78, 417.5, -54, 382, 9),
    to: eye(-72, 414.5, -54, 382, 10),
  },
  {
    id: 'riverside',
    place: 'trinity',
    title: 'Вдоль Свислочи',
    detail: 'С набережной открывается вид на Троицкое предместье.',
    from: eye(-158, -126, -122, -162, 3.6),
    to: eye(-156, -134, -128, -166, 4),
  },
]
