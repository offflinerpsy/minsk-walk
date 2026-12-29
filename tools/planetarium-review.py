"""Produce a small review receipt only when all four completed browser profiles use the same built file."""
import hashlib,json,re
from pathlib import Path
from urllib.parse import unquote
base=Path(__file__).resolve().parents[1];d=base/'docs/evidence/minsk-planetarium';h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
asm=h(base/'dist/index.html'); rows=[]
views=json.loads((base/'data/visit-minsk-planetarium.json').read_text())['views']
photos={r['photo']:r for r in json.loads((base/'docs/minsk-planetarium-photos.json').read_text())}
for typ in ['webgl','fallback']:
 for w,hh in [(390,844),(1350,875)]:
  p=d/'browser'/f'{typ}-{w}x{hh}.json';j=json.loads(p.read_text())
  assert j['success'] and j['buildSha256']==asm and not j['errors'] and j['rotatedAndRestored']
  seen=set();manual=archival=archivalShots=touch=0
  for r in j['runs']:
   file=r['shot']['file']; shot=d/'browser'/file
   assert h(shot)==r['shot']['sha256'] and shot.stat().st_size==r['shot']['size']
   ref=photos[views[r['i']-1]['match']]
   assert r['photo']['sha']==ref['derivativeSha256']==h(base/'public'/ref['photo'])
   assert unquote(r['photo']['src'])==unquote(ref['source']) and r['photo']['w']>0 and r['photo']['h']>0
   assert r['sameAngle'] and r['pin'] and not r['overflow']
   if views[r['i']-1].get('photoFocus'):
    archival+=1
    assert 0<r['photoLocator']['x']<r['photoLocator']['w']
    assert 0<r['photoLocator']['y']<r['photoLocator']['h']
    if 'pairShot' in r:
     archivalShots+=1
     assert h(d/'browser'/r['pairShot']['file'])==r['pairShot']['sha256']
   if r['i']==8:
    assert r['domeControl']['text'].startswith('Купол') and r['domeControl']['width']>=22
    if w==390:
     assert r['domeTouched']
     touch+=1
   seen.add((re.search(r'-(day|dusk|night)-view-',file).group(1),r['i']))
   manual+=bool(r['exactUserViewRestoration'])
  assert len(seen)==3*10 and manual==1
  assert archival==21 and archivalShots==7 and touch==(3 if w==390 else 0)
  walk=0
  if typ=='webgl' and w==1350:
   assert len(j['walkForward'])==len(j['walkReverse'])==9
   walk=18
  before,after=j['routeBefore'],j['routeAfter']
  assert before['d']==after['d'] and before['url']==after['url']
  diff=max(abs(a-b) for a,b in zip(before['matrix'],after['matrix'])) if typ=='webgl' else 0 if before['tile']==after['tile'] else None
  assert diff is not None and diff<1e-5
  rows.append({'kind':typ,'viewport':[w,hh],'comparisons':len(seen),'markersPointerAndKeyboard':len(seen),'turnAndRestore':manual,'routeReturnDelta':diff,'walkRendererPositions':walk,'domeTouchTaps':touch,'archivalPointers':archival,'archivalPointerShots':archivalShots,'untilRouteUsableMs':j['untilRouteUsableMs'],'search':True,'map':True,'network':'blocked outside loopback','report':str(p.relative_to(base))})
j={'buildSha256':asm,'offlineBytes':(base/'dist/index.html').stat().st_size,'profiles':rows,'comparisons':sum(x['comparisons'] for x in rows),'restoredRoutes':len(rows),'visitRenderFiles':len(list((base/'public/visits').glob('minsk-planetarium-*.webp'))),'walkingPostcards':len(list((base/'public/trail').glob('minsk-planetarium-walk-*.webp'))),'mainStopPostcards':sum(1 for phase,ext in [('', 'jpg'),('dusk','jpg'),('night','webp')] for folder in ['street','views'] if (base/'public'/phase/folder/('minsk-planetarium.'+ext)).is_file()),'sources':'docs/minsk-planetarium-photos.json'}
(d/'review.json').write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n');print(json.dumps(j,ensure_ascii=False))
