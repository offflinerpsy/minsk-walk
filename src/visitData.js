import gostiny from '../data/visit-gostiny-dvor.json' with { type: 'json' }
import opera from '../data/visit-opera.json' with { type: 'json' }
import hall from '../data/visit-town-hall.json' with { type: 'json' }
import church from '../data/visit-red-church.json' with { type: 'json' }
import station from '../data/visit-station.json' with { type: 'json' }
import gates from '../data/visit-gates.json' with { type: 'json' }
import terminal from '../data/station-gallery.json' with { type: 'json' }
import square from '../data/independence-gallery.json' with { type: 'json' }
import street from '../data/street-gallery.json' with { type: 'json' }
import places from '../data/places.json' with { type: 'json' }

export const visitPoster = (id, index, night = false) =>
  'visits/' + id + '-' + (index + 1) + (night ? '-night' : '') + '.webp'
const extras = {
  station: terminal.filter((f) =>
    ['vilenski-station', 'station-hall', 'station-evening'].includes(f.id),
  ),
  gates: terminal.filter((f) =>
    ['square-gates', 'tower-clock', 'kirava-view', 'square-winter'].includes(f.id),
  ),
  'town-hall': street.filter((f) => f.id.startsWith('hall-')),
  'red-church': square.filter((f) => f.id.startsWith('red-')),
}
function prepare(raw) {
  const p = places.find((x) => x.id === raw.id)
  const [credit, license] = p.photoCredit.split(' · ')
  const hero = {
    photo: p.photo,
    alt: p.photoAlt,
    title: p.title,
    caption: p.photoAlt,
    source: p.photoPage,
    licenseUrl: p.photoLicense,
    license,
    credit,
  }
  // Keep the cover first, retaining a visit-specific caption/date if the
  // atlas identifies the same source. Never duplicate a comparison image.
  const coverNote = raw.photos.find(f => f.photo === hero.photo && decodeURIComponent(f.source) === decodeURIComponent(hero.source))
  const photos = [coverNote ? {...hero, ...coverNote} : hero, ...raw.photos, ...(extras[raw.id] ?? [])]
  return {
    ...raw,
    cover: raw.id === 'station' ? 'gallery/station-evening.jpg' : p.photo,
    title: p.title,
    address: p.address,
    photos: photos.filter(
      (p, i) =>
        photos.findIndex((q) => decodeURIComponent(q.source) === decodeURIComponent(p.source)) === i,
    ),
    map:
      'https://www.openstreetmap.org/?mlat=' +
      p.lat +
      '&mlon=' +
      p.lon +
      '#map=18/' +
      p.lat +
      '/' +
      p.lon,
  }
}
export const visits = [station, gates, church, hall, opera, gostiny].map(prepare)
export const visitFor = (id) => visits.find((v) => v.id === id)
export function pairedView(v, photo, angle) {
  const file = v.photos[photo].photo
  return v.views[angle].match === file ? angle : v.views.findIndex((s) => s.match === file)
}
export const tabs = ['story', 'photos', 'video', 'sources']
export function readVisit(url) {
  const v = visitFor(url.get('visit'))
  if (!v) return null
  const index = (key, length) => {
    if (!/^[1-9][0-9]*$/.test(url.get(key))) return 0
    const n = Number(url.get(key))
    return Number.isInteger(n) && n >= 1 && n <= length ? n - 1 : 0
  }
  return {
    v,
    angle: index('angle', v.views.length),
    tab: tabs.includes(url.get('tab')) ? url.get('tab') : 'story',
    photo: index('image', v.photos.length),
  }
}
export function visitUrl({ v, angle, tab, photo }, current) {
  const url = new URL(current)
  for (const key of ['view', 'walk', 'metres', 'back', 'photos', 'image', 'tab', 'angle'])
    url.searchParams.delete(key)
  url.hash = v.id
  url.searchParams.set('visit', v.id)
  if (angle) url.searchParams.set('angle', angle + 1)
  if (tab !== 'story') url.searchParams.set('tab', tab)
  if (tab === 'photos' && photo) url.searchParams.set('image', photo + 1)
  return url
}
