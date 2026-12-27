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
]
export const tourFor = (p) => tours.find((t) => t.shots.some((s) => s.place === p.id))
