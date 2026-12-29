"""Verify final screenshot bytes, camera returns, and build IDs; print release summary JSON."""
from pathlib import Path
import json,hashlib
root=Path(__file__).resolve().parents[1]
r=root/'docs/evidence/gorky-park-gates/r3';b=r/'browser'
build=json.loads((r/'builds.json').read_text())
out={'profiles':[],'comparisons':0,'mouseAndKeyboardMarkerTransitions':0,'returns':0,'screenshots':0}
for mode in ('fallback','webgl'):
 for size in ('390x844','1350x875'):
  f=b/(f'{mode}-{size}.json')
  d=json.loads(f.read_text());assert d['success'] and not d['errors'] and len(d['runs'])==8 and 'pinMiss' not in d
  assert d['buildSha256']==build['standalone' if mode=='fallback' else 'sameCodeModule']
  assert sorted(i['i'] for i in d['runs'])==[8,8,9,9,12,12,13,13]
  for i in d['runs']:
   p=b/i['shot']['file'];assert p.exists() and all([i['sameAngle'],i['pin'],i['photo']['w']>0,i['photo']['h']>0])
   assert hashlib.sha256(p.read_bytes()).hexdigest()==i['shot']['sha256']
  old,new=d['routeBefore'],d['routeAfter']
  M=max(abs(a-b) for a,b in zip(old['matrix'],new['matrix'])) if mode=='webgl' else None
  if mode=='webgl':assert M==0
  else:assert old['tile']==new['tile']
  assert old['url']==new['url'] and old['d']==new['d'] and old['step']==new['step']
  out['returns']+=1;out['comparisons']+=8;out['mouseAndKeyboardMarkerTransitions']+=16;out['screenshots']+=8
  out['profiles'].append({'mode':mode,'size':size,'renderer':d['renderer'],'routeM':old['d'],'cameraMatrixMaximumDelta':M,'unchangedFallbackFrame':old.get('tile')==new.get('tile') if mode=='fallback' else None,'file':'browser/'+f.name})
print(json.dumps(out,ensure_ascii=False,indent=2))
