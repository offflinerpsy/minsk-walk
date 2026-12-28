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
      document.getElementById('tradeField')?.remove()
      const field=v.views[state.angle].fieldSource
      if(field && (photo()||state.tab==='story')){
        const a=document.createElement('a');a.id='tradeField';a.href=field;a.target='_blank';a.rel='noopener noreferrer'
        a.textContent=photo()?'Открыть натурное фото этого ракурса':'Сверить с натурным фото ↗'
        const parent=photo()?$('vCredit'):$('vPair').parentElement
        if(photo())parent.insertAdjacentElement('afterend',a);else parent.append(a)
      }
    }
    $('vTitle').textContent = current.title`,
)
put(
  'src/visits.css',
  read('src/visits.css') +
    '\n#tradeField{display:inline-flex;align-items:center;min-height:44px;padding:0 10px;font-weight:600;background:#fff;color:#253845;border-radius:6px} #tradeField:hover,#tradeField:focus-visible{color:#102c43;outline:2px solid #284776}\n',
)
console.log(out)
