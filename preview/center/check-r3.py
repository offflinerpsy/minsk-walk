"""Verify exact-build R3 readings and produce a hash/dimension manifest."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image

root=Path(sys.argv[1]).resolve()
read=lambda n:json.loads((root/n).read_text())
expected=read('parity.json')['offlinePackageSHA256']
core=read('reversal-after.json')
assert core['cases']==46 and sum(x['samples'] for x in core['observations'])==2109
for row in core['observations']:
 assert row['handlerJump_m']==0 and row['before']==row['after'],row
 assert row['maxStep_m']<=4.2*row['cadence_ms']/1000+1e-8,row
old=read('reversal-before.json')
for key,direction,metres in [('circus-gates',1,3.9094754447),('circus-gates',-1,3.9094754447),('square-theatre',-1,7.3238722246)]:
 r=next(o for o in old['observations'] if (o['key'],o['direction'],o['delayFrames'])==(key,direction,5))
 assert abs(r['handlerJump_m']-metres)<1e-7
samples=0
for r in read('seams.json')['pairs']:
 for p in r['passes']:
  assert p['blocked']==p['overlap']==0
  samples+=p['samples']
assert samples==47102
proof={}
shots=[]
for w,h in [(390,844),(1350,875)]:
 for mode in ['webgl','static']:
  tag=f'{w}-{mode}'
  doc=read(tag+'.json')
  if mode=='webgl':
   assert doc['viewport']==[w,h] and doc['sha256Standalone']==expected and doc['variant']=='standalone'
   assert doc['singleSessionComplete'] and not doc['errors'] and not doc['crashes']
   assert len(doc['reversals'])==3
   assert len(doc['runs'])==2 and all(len(r['passes'])==2 and len(r['visits'])==2 for r in doc['runs'])
   assert all(r['handlerJump_m']==0 and r['frameStep_m']<=.16835 for r in doc['reversals'])
   for r in doc['reversals']:
    expect=54.83580745306938 if r['route']=='circus-gates' else 359.1297700952523
    assert abs(r['before']['d']-expect)<1e-8
    assert r['handler']['back']!=r['before']['back'] and r['after40']['d']==r['before']['d']
   if w==390:
    door=next(r['doorPhoto'] for r in doc['runs'] if r['route']=='circus-gates')
    a,b=door['pose'],door['return']
    assert a['drawFrame']<b['drawFrame'] and a['matrix']==b['matrix'] and a['projection']==b['projection']
    assert abs(a['d']-54.83580745306938)<1e-8 and min(door['size'])>0
   visits=[r for run in doc['runs'] for r in run['visits']]
   for visit in visits:
    a,b=visit['routeBefore'],visit['routeAfter']
    assert a['d']==b['d'] and a['back']==b['back'] and a['doc']==b['doc']==doc['document']
    assert b['drawFrame']>a['drawFrame']
    assert max(abs(x-y) for x,y in zip(a['matrix'],b['matrix']))<1e-5
    assert max(abs(x-y) for x,y in zip(a['projection'],b['projection']))<1e-5
    assert all((root/p['screenshot']).is_file() for p in [a,b])
    assert visit['source'].startswith('https:') and min(visit['decodedPixels'])>0
   proof[tag]={'seamPasses':4,'visitReturns':len(visits),'maxViewMatrixDelta':max(x['poseDelta'] for x in visits)}
  else:
   assert doc['complete'] and not doc['errors'] and doc['combined']['sha256']==expected and doc['viewport']==[w,h]
   visits=[s for r in doc['pairs'] for s in r['visits']]
   assert len(visits)==4 and all(s['poseDelta']==0 and s['before']==s['after'] and s['renderedRouteBefore']==s['renderedRouteAfter'] for s in visits)
   proof[tag]={'visitReturns':len(visits),'maxFrameHashDelta':0}
  for p in sorted(root.glob(tag+'-*.jpg')):
   with Image.open(p) as im:assert im.size==(w,h),p
   shots.append(dict(file=p.name,pixels=[w,h],sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
out={'standaloneSHA256':expected,'profiles':proof,'screenshots':shots}
(root/'capture-manifest.json').write_text(json.dumps(out,indent=2)+'\n')
print(sum(x['visitReturns'] for x in proof.values()),'photo returns;',len(shots),'screenshots; four profiles; 46 reversal scenarios.')
