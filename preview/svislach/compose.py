"""Small author-built adapters; input implementations are read as data by stage.py."""
import difflib,re
def compose(path, base, v):
 def rep(s,a,b):
  if s.count(a)!=1:raise ValueError('unexpected anchor in '+path+' '+repr(a[:100]))
  return s.replace(a,b)
 def cut(s,a,b):return s[s.index(a):s.index(b,s.index(a))]
 if path=='src/bridge.js':return v['bridge']
 if path=='src/main.js':
  return rep(v['bridge'],'resumeVisit = () => trail.start(origin, dir === -1, d, route, view)',"resumeVisit = () => trail.start(origin, dir === -1, d, route, view, route.key === 'preview-svislach')")
 if path=='src/walkPanel.js':
  s=rep(v['bridge'],'next = oldTown, restoreView = null) {','next = oldTown, restoreView = null, resumeSection = false) {')
  return rep(s,'if (!restoreView && d === forwardEnd()) dir *= -1','if (!restoreView && !resumeSection && d === forwardEnd()) dir *= -1')
 if path in ('src/index.html','src/trail.css'):return base
 if path=='src/geo.js':
  s="import { makeCanopyCollision } from './zybLayout.js'\nimport { stairBlocks } from './trinityFootprint.js'\nimport { chapelCentre, hillPatch, hillRise, hillWeight, meetsEntryStone, onHillPatch } from './islandFootprint.js'\n"+v['bridge']
  for a,b in [(cut(s,'export function ground(','export function inside('),cut(v['island'],'function baseGround(','export function inside(')),('export function groundTriangle(x,z) {','export function groundTriangle(x,z) {\n  if (onHillPatch(x,z)) return ground(x,z)'),('export const pass =','const awnings = makeCanopyCollision(city.buildings)\nexport const pass ='),('!hitsSpanRail(x,z) && !houseAt(x, z) && !wet(x, z)','!hitsSpanRail(x,z) && !houseAt(x, z) && !wet(x, z) && !stairBlocks(x,z) && !meetsEntryStone(x,z) && !awnings.hits(x,z)'),('return hitsSpanRail(x,z,X,Z) ? null','return (hitsSpanRail(x,z,X,Z) || awnings.hits(x,z,X,Z)) ? null')]:s=rep(s,a,b)
  return s
 if path=='src/blocks.js':
  s="import { musicLaneElevation } from './musicLane.js'\nimport { zybStreetElevation } from './zybFront.js'\nimport { makeYard, yardBuilding } from './trinityCourt.js'\n"+v['bogdanovich']
  term='  if (id === riverHouseID) {'
  i=s.index(term);s=s[:i]+cut(v['music'],'  if (id === 25327511) {',term)+cut(v['zybitskaya'],'  if (id === 386718948) {',term)+s[i:]
  for a,b in [
   ('  [25327511, [168.7, 207.6, 0.684]],\n',''),
   ('  if (id === museumID) height = 9.2','  if (id === 25327509) height = 6.4\n  if (id === 25327528) height = 6.45\n  if (id === museumID) height = 9.2'),
   ('    s = styleFor(b, r)','    s = styleFor(b, r)\n  if (id === 25327492) s.wall = 0xdab5ab'),
   ('      longest = i\n  for (const loop of loops) {','      longest = i\n  if (id === yardBuilding) facades.add(makeYard(base))\n  for (const loop of loops) {'),
   ('      const study =','      if (id === yardBuilding && loop === outline && i < 5) continue\n      const study ='),
   ('      const model = study','      const slab = loop === outline && (musicLaneElevation(id,x,z,X,Z,base) || zybStreetElevation(id,length,u,v,(a,d)=>ground(mx-u*a+v*d,mz-v*a-u*d)-base))\n      const model = slab || (study'),
   (' || avenueElevation(id, length, u, v, height))',' || avenueElevation(id, length, u, v, height)))'),
   ('? 0.12 : old ? 0.54 : 0.39','? 0.12 : id === riverHouseID ? 0.76 : old ? 0.54 : 0.39'),
   ('    stack(x, z, y - 0.6',cut(v['trinity'],'    if (id === riverHouseID) {','    stack(x, z, y - 0.6')+'    stack(x, z, y - 0.6')]:s=rep(s,a,b)
  return s
 if path=='src/map.js':
  s="import { plantedInMemorialApproach as bridgeViewClear } from './bridgeApproach.js'\n"+v['island']
  return rep(s,'if (plantedInMemorialApproach(planted[i][0], planted[i][1]))','if (plantedInMemorialApproach(planted[i][0], planted[i][1]) || bridgeViewClear(planted[i][0], planted[i][1]))')
 if path=='src/world.js':
  s=v['bridge']
  for a,b in [('  function fitLens() {','  let lensFactor = 1\n  function fitLens() {'),('    const selected = Math.max(fov, shotMinFov)','    const selected = Math.max(lensFactor === 1 ? fov : 2*Math.atan(Math.tan(fov*Math.PI/360)/lensFactor)*180/Math.PI, shotMinFov)'),('    shotMinFov = 0\n    fitLens()','    shotMinFov = 0\n    lensFactor = 1\n    fitLens()'),('quiet = false, minFov = 0)','quiet = false, minFov = 0, lens = 1)'),('shotMinFov !== minFov)','shotMinFov !== minFov || lensFactor !== lens)'),('      shotMinFov = minFov','      shotMinFov = minFov\n      lensFactor = lens'),('p.minFov || 0)','p.minFov || 0, p.lens)')]:s=rep(s,a,b)
  return s
 if path=='src/visitData.js':
  s='\n'.join('import '+id+' from "../data/visit-'+id+'.json" with { type: "json" }' for id in ['music','zybitskaya','bridge','bogdanovich','island'])+'\n'+v['trinity']
  return rep(rep(s,'opera, trinity]','opera, music, zybitskaya, bridge, trinity, bogdanovich, island]'),'caption: p.photoAlt,','caption: raw.coverNote?.caption ?? p.photoAlt,\n    year: raw.coverNote?.year,\n    ...(raw.heroDetails || raw.heroMeta || raw.heroCredit || {}),')
 if path=='src/visitSpots.js':
  s="import { entryStone } from './islandFootprint.js'\n"+v['bridge']
  for id in ['music','zybitskaya','trinity','bogdanovich','island']:
   m=re.search(r'(?ms)^  '+id+r': (?:\{\n.+?^  \},\n|Object\.fromEntries[^\n]+\n)',v[id])
   if not m:raise ValueError('missing location '+id)
   s=rep(s,'export const locations = {','export const locations = {\n'+m[0].rstrip())
  s=rep(s,'export function stillLens(pose) {','export function stillLens(pose, lens = 1) {')
  s=rep(s,'  return c\n}', '  c.zoom = lens\n  c.updateProjectionMatrix()\n  return c\n}')
  return rep(s,'stillLens(v.views[index].pose)','stillLens(v.views[index].pose, v.views[index].lens)')
 if path=='src/visits.css':return v['bridge']+'\n'+'\n'.join(l[1:] for l in difflib.unified_diff(base.splitlines(),v['bogdanovich'].splitlines()) if l.startswith('+') and '.vLeftTools' in l)+'\n'
 if path=='src/visits.js':
  s=rep(v['trinity'],"import { placeSpots }","import { locations, placeSpots }")
  added=cut(v['bridge'],"    const host = $('vSpots')","    placeSpots(").split("    if (\n      state.tab")[0].replace("const host = $('vSpots'), entries =","const entries =")
  s=rep(s,"    placeSpots(",added+"    placeSpots(")
  anchor='>' + chr(36) + '{esc(v.title)}</h1>';old=cut(s,anchor,'</div>')
  s=rep(s,old,old+'<span id="vDetailSlot"></span>')
  # A pair may be a specific fragment of a shared original; select it by
  # *current view + matching photo*, never by gallery ordinal alone.
  s=rep(s,"    const item = photo() ? index : angle",
        "    const crop = photo() && v.views[angle].match === current.photo && v.views[angle].compareCrop\n    const item = photo() ? index : angle")
  s=rep(s,"(photo() ? 'Фото' : doc()", "(photo() ? (crop ? 'Фрагмент фото' : 'Фото') : doc()")
  s=rep(s,"${esc(current.caption)}</p>", "${crop ? esc(v.views[angle].compareAlt) + ' Фрагмент оригинала, не другая точка съёмки. ' : ''}${esc(current.caption)}</p>")
  s=rep(s,"image.alt = current.alt ?? current.title","image.alt = crop ? v.views[angle].compareAlt : (current.alt ?? current.title)")
  s=rep(s,"photo() ? ASSETS[current.photo] : poster(angle)","photo() ? ASSETS[crop || current.photo] : poster(angle)")
  return rep(s,"'visit', current.lens)","'visit', !!v.quiet, current.minFov || 0, current.lens)")
def wire(repo):
 def edit(p,pairs):
  q=repo/p;s=q.read_text()
  for a,b in pairs:
   if s.count(a)!=1:raise ValueError('unverifiable wire: '+p+' '+a[:70])
   s=s.replace(a,b)
  q.write_text(s)
 edit('src/trail.js',[("import route from ", "import svislach from '../data/svislach-walk.json' with { type: 'json' }\nimport route from "),('const frame = (s) =>', "const frame = (s) => key === 'preview-svislach' ? 'visits/' + s.id + '-' + s.poster :"),('export const tracks = [avenue, plaza, oldTown]', 'export const tracks = [avenue, plaza, oldTown, makeTrail(svislach)]')])
 edit('src/main.js',[("'Через Верхний город и набережную Свислочи к Троицкому предместью',","'Через Верхний город и набережную Свислочи к Троицкому предместью',\n    'От Музыкального через музей и Горбатый мост к Острову слёз',"),("['gum', 'red-church', 'trinity']","['gum', 'red-church', 'trinity', 'bridge']"),('openPhoto: story,',"openPhoto: (p) => (trail.track.key === 'preview-svislach' && visitFor(p.id) ? portal.open(visitFor(p.id)) : story(p)),")])
 # The mandatory resource loop will now fail the build for a missing crop.
 edit('tools/build.mjs',[("  ...v.photos.map((p) => p.photo),","  ...v.photos.map((p) => p.photo),\n  ...v.views.map((s) => s.compareCrop).filter(Boolean),")])
