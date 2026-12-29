// Materialize an opt-in integration example in a NEW system temp dir. Never changes
// common modules or the published index.html in the repository being reviewed.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync, symlinkSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
const root = fileURLToPath(new URL('../', import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'mw10-preview-')),
  read = (f) => readFileSync(join(out, f), 'utf8')
for (const f of [
  'src',
  'public',
  'data',
  'models',
  'tools',
  'tests',
  'docs',
  'SOURCES.md',
  'PHOTO-CREDITS.md',
  'licenses',
  'package.json',
  'package-lock.json',
])
  cpSync(join(root, f), join(out, f), { recursive: true })
if (existsSync(join(root, 'node_modules')))
  symlinkSync(join(root, 'node_modules'), join(out, 'node_modules'), 'dir')
const put = (f, s) => writeFileSync(join(out, f), s)
const replace = (f, from, to) => {
  let s = read(f)
  if (s.split(from).length !== 2) throw Error('Unrecognized integration seam: ' + f)
  put(
    f,
    s.replace(from, () => to),
  )
}
// Sample-only seams; normal site modules, city data, and published index are untouched.
replace('src/geo.js',"import { createUnderpasses }", "import { porticoCell, support as porticoSupport, xy0 as palaceOrigin } from './additions/trade-unions-walk.js'\nimport { createUnderpasses }")
replace('src/geo.js','t < 0 ? ground(x, z) : deckAt(t)','t < 0 ? porticoSupport(x, z, ground) : deckAt(t)')
replace('src/geo.js','&& !houseAt(x, z) && !wet(x, z)',`&& (() => {const zone=porticoCell(x,z),house=houseAt(x,z);return zone!=='wall' && zone!=='column' && (!house || (house[0]===25327558 && zone==='walk'))})() && !wet(x, z)`)
replace('src/geo.js','underpassPaths, walkStep, blockedSurface','underpassPaths, walkStep: cityStep, blockedSurface')
put('src/geo.js', read('src/geo.js') + `\nexport function walkStep(x,z,y,X,Z){
  if(Math.abs(X-palaceOrigin[0])>32||Math.abs(Z-palaceOrigin[1])>32)return cityStep(x,z,y,X,Z);
  const n=Math.max(1,Math.ceil(Math.hypot(X-x,Z-z)/.08));let floor=y;
  for(let i=1;i<=n;i++){const k=i/n,u=x+(X-x)*k,v=z+(Z-z)*k;if(!pass(u,v))return null;const q=surface(u,v);if(Math.abs(q-floor)>.32)return null;floor=q}
  return floor
}\n`)
replace('src/visitSpots.js',"import { ground } from './geo.js'","import { surface as ground } from './geo.js'")
// Context cards are annotated derivatives (not new originals). Keep each original
// only once in the photo gallery; bind exact per-view evidence at comparison time.
replace('src/visits.js','image.src = photo() ? ASSETS[current.photo] : poster(angle)',"image.src = photo() ? ASSETS[(v.id==='trade-unions' && v.views[angle].match===current.photo && v.views[angle].compareCrop) || current.photo] : poster(angle)")
replace('tools/build.mjs','...v.photos.map((p) => p.photo),','...v.photos.map((p) => p.photo), ...v.views.flatMap(s=>s.compareCrop?[s.compareCrop]:[]),')
let places = JSON.parse(read('data/places.json')),
  place = JSON.parse(read('data/trade-unions-place.json'))
if (places.some((p) => p.id === place.id))
  throw Error('Existing trade-unions card: reconcile rather than duplicate')
cpSync(join(out, 'public/gallery/trade-unions-square.jpg'), join(out, 'public', place.photo))
cpSync(join(out, 'data/trade-unions-visit.json'), join(out, 'data/visit-trade-unions.json'))
places.push(place)
put('data/places.json', JSON.stringify(places, null, 2) + '\n')
replace(
  'src/prospect.js',
  'export const prospect = [',
  "import {tradeUnions} from './additions/trade-unions.js'\nexport const prospect = [tradeUnions, ",
)
replace(
  'src/blocks.js',
  '    bake(scene, g, stonework)\n  }\n  const { material',
  `    if(model.makeFar) {
      const lod=new T.LOD(); lod.name='trade-unions-distance-levels';lod.position.copy(g.position)
      for(const [source,dist] of [[g,0],[model.makeFar(),model.switchDistance]]){
        source.position.y=g.position.y
        const layer=new T.Group();bake(layer,source,stonework);layer.position.copy(lod.position).negate();lod.addLevel(layer,dist,.03)
      }
      scene.add(lod)
    } else bake(scene, g, stonework)
  }
  const { material`,
)
replace(
  'src/visitData.js',
  'export const visits = [',
  "import tradeUnions from '../data/visit-trade-unions.json' with {type:'json'}\nexport const visits = [tradeUnions, ",
)
replace(
  'src/visitSpots.js',
  'export const locations = {',
  `import {tradeUnionsSpots} from './additions/trade-unions.js'
export const locations = {'trade-unions':tradeUnionsSpots,`,
)
replace(
  'src/main.js',
  '  const v = visitFor(place.id)\n  if (v',
  `  const v = visitFor(place.id) ?? (trail.active && place.id === 'october' ? visitFor('trade-unions') : null)
  if (v`,
)
replace(
  'src/main.js',
  "icon('museum') + ' Виртуальный визит</button>'",
  "icon('museum') + (v.id === 'trade-unions' ? ' Аркады Дворца профсоюзов' : ' Виртуальный визит') + '</button>'",
)
// Scoped to the trade-unions portal. Baseline start() restores distance but
// throws away look (including manual route pan) when seek() rebuilds the camera.
replace(
  'src/main.js',
  '          origin = place.id\n        resumeVisit = () => trail.start(origin, dir === -1, d, route)',
  `          origin = place.id,
          view = id === 'trade-unions' ? trail.viewState() : null
        resumeVisit = () => trail.start(origin, dir === -1, d, route, view)`,
)
replace(
  'src/walkPanel.js',
  '    position: () => ({ d, dir }),',
  `    position: () => ({ d, dir }),
    viewState: () => getWorld() && look ? { ...look } : null,`,
)
replace(
  'src/walkPanel.js',
  '  function start(id, back = false, distance = null, next = oldTown) {',
  '  function start(id, back = false, distance = null, next = oldTown, restoreView = null) {',
)
replace(
  'src/walkPanel.js',
  '    if (d === forwardEnd()) dir *= -1\n    refresh(true)\n    last = performance.now()',
  `    if (getWorld() && restoreView) {
      look = { ...restoreView }
      pan = true
      getWorld().walkAt(look)
      map.update(look.x, look.z, look.heading, topic.point, true)
    } else if (d === forwardEnd()) dir *= -1
    refresh(true)
    last = performance.now()`,
)
replace(
  'src/visits.js',
  "    $('vTitle').textContent = current.title",
  `    if(state.v.id==='trade-unions'){
      document.getElementById('tradeField')?.remove();document.getElementById('tradeOriginal')?.remove();document.getElementById('tradeLocatorNote')?.remove()
      const observed=v.views[state.angle], hasView=!photo() || observed.match===current.photo, field=hasView?observed.fieldSource:current.source, original=hasView?observed.fieldOriginal:current.original
      if(field && (photo()||state.tab==='story')){
        const a=document.createElement('a');a.id='tradeField';a.href=field;a.target='_blank';a.rel='noopener noreferrer'
        a.textContent=photo()?'Оригинал натурного фото ↗ (нужна сеть)':'Натурное фото этого вида ↗ (нужна сеть)'
        const parent=photo()?$('vCredit'):$('vPair').parentElement
        if(photo())parent.insertAdjacentElement('afterend',a);else parent.append(a)
        if(original){
          a.textContent='Автор и права ↗ (сеть)'; const direct=a.cloneNode(false); direct.id='tradeOriginal';direct.href=original;
          direct.textContent='Открыть фото детали ↗ (нужна сеть)';a.insertAdjacentElement('beforebegin',direct)
        }
        if(photo() && observed.match===current.photo && observed.offlineNote){
          const note=document.createElement('p');note.id='tradeLocatorNote';note.textContent=observed.offlineNote;
          a.insertAdjacentElement('afterend',note)
        }
      }
    }
    $('vTitle').textContent = current.title`,
)
put(
  'src/visits.css',
  read('src/visits.css') +
    '\n#tradeOriginal,#tradeField{display:inline-flex;align-items:center;min-height:44px;padding:0 10px;font-weight:600;background:#fff;color:#253845;border-radius:6px} #tradeOriginal:hover,#tradeOriginal:focus-visible,#tradeField:hover,#tradeField:focus-visible{color:#102c43;outline:2px solid #284776}\n',
)
console.log(out)
