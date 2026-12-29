import { visits, visitPoster } from '../src/visitData.js'
import { build, transform } from 'esbuild'
import { cpSync, existsSync, readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { shotImage } from '../src/square.js'
import { tracks } from '../src/trail.js'
import { tours } from '../src/tours.js'
const gallery = tours.flatMap((t) => t.photos),
  shots = tours.flatMap((t) => t.shots)
const points = JSON.parse(read('data/places.json', 'utf8'))
const inline = (p, type) => 'data:' + type + ';base64,' + read(p).toString('base64')
const ASSETS = {}
const visitAssets = visits.flatMap((v) => [
  ...v.photos.map((p) => p.photo),
  ...v.views.flatMap((s, i) => [visitPoster(v.id, i), visitPoster(v.id, i, true)]),
])
for (const asset of visitAssets)
  if (!existsSync('public/' + asset)) throw Error('Missing visit asset ' + asset)

for (let f of [
  ...visitAssets,
  ...visits.map(v=>v.modelReplay).filter(Boolean),
  ...visits.filter(v=>v.duskFrames).flatMap(v=>v.views.map((_,i)=>'visits/'+v.id+'-'+(i+1)+'-dusk.webp')),
  ...tracks.filter(t=>visits.some(v=>v.duskFrames&&v.walk===t.key)).flatMap(t=>t.stops.map(s=>t.frame(s)+'-dusk.webp')),
  ...visits.filter(v=>v.duskFrames).flatMap(v=>['street','views'].map(k=>'dusk/'+k+'/'+v.id+'.jpg')),
  ...tracks.flatMap((t) => t.stops.flatMap((s) => [t.frame(s) + '.webp', t.frame(s) + '-night.webp'])),
  ...gallery.map((p) => p.photo),
  ...shots.flatMap((s) => [shotImage(s, false), shotImage(s, true)]),
  ...points.flatMap((p) => [p.photo, 'views/' + p.id + '.jpg', 'street/' + p.id + '.jpg']),
  ...points.flatMap((p) => ['night/views/' + p.id + '.webp', 'night/street/' + p.id + '.webp']),
  'sky.jpg',
  'evening.jpg',
])
  if (existsSync('public/' + f)) ASSETS[f] = 'public/' + f
const js = (
  await build({
    entryPoints: ['src/main.js'],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    legalComments: 'inline',
  })
).outputFiles[0].text
let fonts = ['latin', 'cyrillic']
  .map(
    (set) =>
      '@font-face{font-family:Manrope;font-weight:200 800;src:url(' +
      inline(
        'node_modules/@fontsource-variable/manrope/files/manrope-' + set + '-wght-normal.woff2',
        'font/woff2',
      ) +
      ') format("woff2");unicode-range:' +
      (set === 'latin' ? 'U+0000-00FF,U+2000-206F,U+20AC,U+2122' : 'U+0400-04FF,U+2116') +
      '}',
  )
  .join('')
const credits = ['licenses/three.txt', 'licenses/manrope.txt'].map((p) => read(p, 'utf8')).join('\n')
const css = await transform(
  read('src/style.css', 'utf8') +
    '\n' +
    read('src/guide.css', 'utf8') +
    '\n' +
    read('src/trail.css', 'utf8') +
    '\n' +
    read('src/visits.css', 'utf8'),
  {
    loader: 'css',
    minify: true,
    charset: 'utf8',
  },
)
const assemble = () =>
  read('src/index.html', 'utf8')
    .replace('</head>', () => '<' + '!--\n' + credits.replaceAll('--', '—') + '\n--></head>')
    .replace('/*STYLE*/', () => fonts + css.code)
    .replace('/*APP*/', () =>
      ('const ASSETS=' + JSON.stringify(ASSETS) + ';' + js).replace(/<\/script/gi, '<\\/script'),
    )
const online = assemble()
if(process.env.MW_NO_ROOT_INDEX!=='1') write('index.html', online)
for (let f of Object.keys(ASSETS))
  ASSETS[f] = inline('public/' + f, f.endsWith('.webp') ? 'image/webp' : 'image/jpeg')
const html = assemble()
mkdirSync('dist', { recursive: true })
if (process.env.SITE === '1') cpSync('public', 'dist/public', { recursive: true })
write('dist/index.html', process.env.SITE === '1' ? online : html)
console.log('Built offline HTML', Buffer.byteLength(html), 'bytes')
