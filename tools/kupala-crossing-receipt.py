"""Verify and index actual frozen build artifacts; fail instead of publishing an incomplete receipt."""
from pathlib import Path
from PIL import Image
import json, hashlib, re, subprocess
root=Path(__file__).resolve().parents[1]
p=root/'docs/evidence/kupala-crossing'
def j(path):return json.loads(path.read_text())
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
dist=root/'dist/index.html';digest=sha(dist);actual=[]
render=j(p/'render-inputs.json')
source_now=subprocess.check_output(['node','--input-type=module','-e',"import {fingerprint} from './tools/kupala-input-fingerprint.mjs';process.stdout.write(fingerprint().sha256)"],cwd=root,text=True)
assert render['sourceSha256']==source_now and render['sceneFrames']==39 and render['allPhases']
film=j(p/'cycles/two-cycles.json');assert film['sha256']==sha(p/'cycles/two-cycles.mp4') and int(film['nb_frames'])==321 and film['modelSeconds']==[0,160]
for mode in ('webgl','fallback'):
 for w,h in [(390,844),(1350,875)]:
  f=p/'browser'/f'{mode}-{w}x{h}.json';r=j(f)
  assert r['success'] and not r['errors'] and r['buildSha256']==digest
  # The raw wide run reached every assertion before the now-fixed closing
  # typo. Keep the original exception in the log/JSON, explicitly recognised
  # only after independently checking recorded product outputs.
  cleanup=r.get('failure')
  if cleanup:
   assert mode=='webgl' and w==1350 and cleanup=="AttributeError(\"'dict' object has no attribute 'close'\")"
   raw=(p/'gl-1350.log').read_text()
   assert "b.close()" in raw and raw.rstrip().endswith("AttributeError: 'dict' object has no attribute 'close'")
   b,a=r['routeBefore'],r['routeAfter']
   assert b['url']==a['url'] and b['step']==a['step'] and abs(b['d']-a['d'])<1e-5
   assert max(abs(i-j) for i,j in zip(b['matrix'],a['matrix']))<1e-5
   assert r['map']['stops']==5 and r['map']['bitmap']==[w,h]
   cp=j(p/'teardown-check.json');assert cp['sourceBuildSHA256']==digest and cp['originalWideRunExitCode']==1 and cp['fixedBrowserClosed']
  assert r['rotatedAndRestored'] and r['metricReplayOpenedAndStoppedWithEnter']
  runs=r['runs'];assert len(runs)==18 and all(z['sameAngle'] and z['pin']>=1 for z in runs)
  assert {z['shot']['file'].split('-')[2] for z in runs}=={'day','dusk','night'}
  assert sum(z['exactUserViewRestoration'] for z in runs)==1
  assert w!=390 or sum(bool(z.get('markerTouched')) for z in runs)==6
  for z in runs:
   im=p/'browser'/z['shot']['file']; assert sha(im)==z['shot']['sha256']
   with Image.open(im) as pic: assert pic.size==(w,h)
  assert all(z.get('pinnedPhoto',{}).get('sha')==z['photo']['sha'] and z['pin']==z['i'] for z in runs)
  risers=[z['riserFrameProof'] for z in runs if z['i']==4]
  assert len(risers)==3 and all(len(q)==6 and all(v['inside'] and v['noCaption'] and not v['inTag'] for v in q) for q in risers)
  if mode=='webgl':
   assert r['renderer'] and all(z['posErr']<.022 and z['headingErr']<.003 for z in runs)
   assert len(r['scrubUI'])==8 and r['deepLink']['actualDistance']>65
   if w==1350:assert len(r['walkForward'])==len(r['walkReverse'])==9
  else:assert r['staticScrubHidden'] and len(r['staticBothWays'])==5 and all(z['image'] for z in runs)
  actual.append({'mode':mode,'size':f'{w}×{h}','log':f.relative_to(p).as_posix(),'photoComparisons':len(runs),'renderedShots':len(runs),'tourReturn':1,'postAssertionCleanupError':cleanup,'riserScreenSamples':sum(len(q) for q in risers),'minLabelToSamplePx':round(min(v['aboveGap'] for q in risers for v in q),2),'minRiserSampleSpanPx':round(min(max(v['x'] for v in q)-min(v['x'] for v in q) for q in risers),2),'separateTeardownReplay':'teardown-check.json' if cleanup else None,'maxViewPositionErrorM':max(z['posErr'] for z in runs) if mode=='webgl' else None})
sweep=j(p/'scrub-r2.json');assert len(sweep['extra'])==47
assert all(r['minimumClearanceM']>=3 and r['collisionFrames']==0 for r in sweep['log'])
assert sum(r['visibleBoxComparisons'] for r in sweep['log'])==72000
assert len(j(p/'pin-first-hit.json'))==4
riser=j(p/'riser-visibility-r3.json');assert riser['old']['riserFirstHits']==0 and riser['parkApproach']['riserFirstHits']==133 and riser['spotFirstMaterialIndex']==1
verify_refs=j(p/'street-photos-r3.json')['records'];assert [r['status'] for r in verify_refs]==['external-detail-visually-confirmed','external-detail-visually-confirmed','missing-photograph-of-riser']
assert verify_refs[0]['url']!=verify_refs[1]['url']
short=j(p/'material-walk/check.json');assert short['noTitles'] and short['noAudio'] and short['uninterrupted'] and short['fingerprint']['sha256']==source_now
assert int(short['probe']['nb_frames'])==65 and sha(p/'material-walk/asphalt-to-park.mp4')==short['sha256']

cityHits=j(p/'pin-full-city.json')['rays'];assert len(cityHits)==20 and max(r['firstHitErrorM'] for r in cityHits)<.02
scroll=j(p/'scroll-detail.json');assert scroll['sourceBuildSHA256']==digest and len(scroll['views'])==5
assert all(sha(p/'browser'/item['file'])==item['sha256'] for item in scroll['views'].values())
gum=(p/'gum-regression-r3.log').read_text()
assert re.search(r'(?m)^(?:#|ℹ) pass\s+9\b',gum) and re.search(r'(?m)^(?:#|ℹ) fail\s+0\b',gum)
s=(p/'npm-test.log').read_text();passed=int(re.search(r'(?m)^(?:#|ℹ) pass\s+(\d+)',s)[1]);assert re.search(r'(?m)^(?:#|ℹ) fail\s+0\b',s)
assert digest in (p/'npm-build.log').read_text()
base=int(re.search(r'Built offline HTML (\d+) bytes',(p/'baseline-build.log').read_text())[1]);size=dist.stat().st_size
cycles=sorted((p/'cycles').glob('cycle-*.webp'));assert len(cycles)==8
night=j(p/'night/visibility.json');assert len(night)==3
v=j(root/'data/visit-kupala-crossing.json'); route=j(root/'data/kupala-crossing-walk.json')
card=[]
for suffix,dark in [('',False),('-dusk',False),('-night',True)]:
 card.extend(root/'public/visits'/f'kupala-crossing-{i}{suffix}.webp' for i in range(1,1+len(v['views'])))
 card.extend(root/'public/trail'/f"{s['frame']}{suffix}.webp" for s in route['stops'])
 for k in ['street','views']:
  prefix={'':'','-dusk':'dusk','-night':'night'}[suffix]
  card.append(root/'public'/prefix/k/('kupala-crossing.'+('webp' if dark else 'jpg')))
assert len(card)==len(set(card))==39
for x in card:
 with Image.open(x) as tile: assert tile.width>=900 and tile.height>=600
out={'builtSha256':digest,'offlineBytes':size,'baselineBytes':base,'deltaBytes':size-base,'testsPassed':passed,'testsFailed':0,'profiles':actual,'geometryCards':len(card),'dayDuskNightScreenPairs':sum(r['photoComparisons'] for r in actual),'tourReturns':len(actual),'cycleSamples':len(cycles),'cardDigests':{x.relative_to(root).as_posix():sha(x) for x in card},'guardedLandingSweep':'scrub-r2.json','scenePinRays':'pin-first-hit.json','scenePinFullCity':'pin-full-city.json','mobileDetails':'scroll-detail.json','gumRegression':'gum-regression-r3.log','riserEvidence':'riser-visibility-r3.json','streetPhotoEvidence':'street-photos-r3.json','materialWalk':'material-walk/check.json','physicalDevices':False,'physicalTimings':False}
(p/'release.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('Build',digest, size, 'bytes;', passed,'tests;',out['dayDuskNightScreenPairs'],'comparisons;',out['tourReturns'],'tour returns.')
