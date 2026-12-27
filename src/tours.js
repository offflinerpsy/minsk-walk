import streetPhotos from '../data/street-gallery.json' with { type: 'json' }
import { streetShots } from './streetShots.js'
import { shots as stationShots } from './square.js'
import gallery from '../data/station-gallery.json' with { type: 'json' }

import { prospectShots } from './prospectShots.js'
import independencePhotos from '../data/independence-gallery.json' with { type: 'json' }
import prospectPhotos from '../data/prospect-gallery.json' with { type: 'json' }
export const tours = [
  {
    key: 'square',
    title: 'Привокзальная площадь',
    shots: stationShots,
    photos: gallery,
    duration: '1 мин',
  },
  {
    key: 'avenue',
    title: 'Проспект Независимости',
    shots: prospectShots,
    photos: [...independencePhotos, ...prospectPhotos],
    duration: '1 мин 40 с',
  },
  {
    key: 'street',
    title: 'Минск в деталях',
    shots: streetShots,
    photos: [...prospectPhotos.filter((p) => p.id === 'gum-detail'), ...streetPhotos],
    duration: '1 мин',
  },
]
export const tourFor = (p) =>
  tours.find((t) => t.key !== 'street' && t.shots.some((s) => s.place === p.id))
