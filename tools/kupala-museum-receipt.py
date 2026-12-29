"""Read checked outputs after all four browser profiles finish. Refuse a partial receipt."""
from pathlib import Path
import json,hashlib,re
r=Path(__file__).resolve().parents[1];d=r/'docs/evidence/kupala-museum';build=r/'dist/index.html'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assembly=sha(build);summaries=[]
for mode in ('fallback','webgl'):
 for size in ('390x844','1350x875'):
  p=d/'browser'/f'{mode}-{size}.json';a=json.loads(p.read_text());assert a['success'] and not a['errors'] and a['buildSha256']==assembly
  runs=a['runs'];assert len(runs)==24 and all(row['sameAngle'] and (row.get('pin') or row.get('unlabelledFacade') and row['i']==1) for row in runs)
  sh=([row['shot'] for row in runs if 'shot' in row]+[val for row in runs for val in row.get('detailChain',{}).get('shots',{}).values()]+[a['duskRouteBeforeShot'],a['duskRouteAfterShot'],a['duskAlleyExit']['shot']]+([a['nativeFreeApproach']['shot']] if mode=='webgl' else []));assert all(sha(p.parent/s['file'])==s['sha256'] for s in sh)
  b=a['routeBefore'];e=a['routeAfter']
  m=max(abs(x-y) for x,y in zip(b['matrix'],e['matrix'])) if mode=='webgl' else None
  summaries.append(dict(profile=size+'/'+mode,comparisons=len(runs),detailChains=sum('detailChain' in row for row in runs),maxCameraDeltaOnReturn=m,distanceBefore=b['d'],distanceAfter=e['d'],duskAlleyDistance=a['duskAlleyExit']['after']['d'],nativeFreeDoorSamples=len(a.get('nativeFreeApproach',{}).get('forward',[]))+len(a.get('nativeFreeApproach',{}).get('backward',[])),sameOrientationOrImage=True,markerPointerAndKeyboard=sum(bool(row.get('pin')) for row in runs),maxCameraPositionErrorMetres=max(row['posErr'] for row in runs),maxBearingErrorRadians=max(row['headingErr'] for row in runs),atlasStops=len(a['atlasAndSearch']['sixDifferentRouteDistances']),languages=len(a['atlasAndSearch']['ruBe']),orientationRoundTrip=a['rotatedAndReturned'],screens=len(sh),pan=a['manualPanInput']))
visit=list((r/'public/visits').glob('kupala-museum-*.webp'));route=list((r/'public/trail').glob('kupala-tour-*.webp'));mains=[x for x in (r/'public').rglob('kupala-museum.*') if ('street' in x.parts or 'views' in x.parts)]
assert len(visit)==24 and len(route)==18 and len(mains)==6
test=(d/'npm-test.log').read_text();assert re.search(r'fail\s+0\b',test);passed=int(re.search(r'pass\s+(\d+)',test)[1])
facade=json.loads((d/'facade-r2.json').read_text());assert facade['endMarker']['firstHit']=='recessed-window'
rec=dict(localBase='e9c43e75ee9b2eb7f4756a231c21072d0e93bb36',build=dict(sha256=assembly,bytes=build.stat().st_size),testsPassed=passed,actualFrames=dict(visits=len(visit),route=len(route),stop=len(mains)),browser=summaries,parent='ff87fdf813921b56287660f054a05236bf51fdec',facadeEvidence=facade,portalEvidence=json.loads((d/'portal-r3.json').read_text()),limitations=['Desktop headless Chromium emulation, not physical phones.','Material lights are simulated; field measurements, current yard access, and authentic night lighting not established.','3D restoration uses observed camera uniform; fallback restoration compares exact image bytes and manual pan/zoom.'])
(d/'summary.json').write_text(json.dumps(rec,ensure_ascii=False,indent=2)+'\n');print(json.dumps(rec,ensure_ascii=False))
