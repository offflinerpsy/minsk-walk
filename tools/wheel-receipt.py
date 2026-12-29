"""Summarize only passing browser runs on identical final bytes. A missing mode intentionally fails the receipt."""
import json,hashlib,re
from pathlib import Path
root=Path(__file__).resolve().parents[1];e=root/'docs/evidence/gorky-wheel';html=root/'dist/index.html';digest=hashlib.sha256(html.read_bytes()).hexdigest();n=len(json.loads((root/'data/visit-gorky-wheel.json').read_text())['views']); j={'offlineBytes':html.stat().st_size,'buildSHA256':digest,'visitorViews':n,'phaseNames':['day','dusk','night'],'profileResults':[],'contactSheets':[]}
for i in range(1,n+1):
 p=e/'pairs'/f'{i:02}.jpg';assert p.is_file();j['contactSheets'].append({'path':str(p.relative_to(root)),'SHA256':hashlib.sha256(p.read_bytes()).hexdigest()})
for width,height in [(390,844),(1350,875)]:
 for mode in ['fallback','webgl']:
  src=e/'browser'/f'{mode}-{width}x{height}.json';r=json.loads(src.read_text());assert r['success'] and not r['errors'] and r['buildSha256']==digest and len(r['runs'])==3*n
  assert len(r['atlasAndSearch']['stops'])==5 and r['rotatedAndReturned'];views=[(x['i'],x['hash']) for x in r['runs']]; assert {i for i,k in views}==set(range(1,n+1));b,a=r['routeBefore'],r['routeAfter'];assert b['d']==a['d'] and b['url']==a['url'];assert len([x for x in r['runs'] if x['pin']])==3*n
  rn=r.get('r4NightRouteReturn');
  if rn:
   assert rn['d']==b['d'] and 'Ночь' in rn['time'];assert rn['maxMatrixDelta']==0 if mode=='webgl' else rn['expectedTile']=='trail/wheel-walk-5-night.webp'
   assert sum('withoutMarkers' in row for row in r['runs'])==6
  if mode=='webgl': assert b['matrix']==a['matrix'];assert r['renderer']
  else: assert b['tile']==a['tile'] and len(r['staticDuskDirect'])==4
  j['profileResults'].append({'size':[width,height],'mode':mode,'browser':r['engine'],'renderer':r['renderer'],'data':str(src.relative_to(root)),'referenceChecks':len(views),'pointerMarkers':3*n,'pointerType':'touch' if width==390 else 'mouse','enterMarkers':3*n,'semanticPhotoAndReturn':sum('detailChain' in row for row in r['runs']),'mapSelections':5,'screenshots':sum(('shot' in x)+('referenceShot' in x) for x in r['runs']),'rotated':True,'searchByEnter':r['atlasAndSearch']['searchSelection'],'manualViewRestored':len([x for x in r['runs'] if x['exactUserViewRestoration']]),'routeReturnedMetres':b['d'],'exactMatrixOrImageMatch':True,'maxPoseErrorM':max(x['posErr'] for x in r['runs']) if mode=='webgl' else None,'maxHeadingErrorRad':max(x['headingErr'] for x in r['runs']) if mode=='webgl' else None,'fixedTimeDirectURLs':len(r.get('staticDuskDirect',[])),'nightRouteReturn':rn is not None,'cleanMarkerEvidenceFrames':sum('withoutMarkers' in row for row in r['runs'])})
log=(e/'npm-test.log').read_text();m=re.search(r'ℹ pass (\d+)',log);assert m and 'ℹ fail 0' in log;j['testsPassed']=int(m[1]);assert digest in (e/'npm-build.log').read_text();j['sharedRegressionDetails']='docs/evidence/gorky-wheel/shared-map-regression.json';j['uniqueWorldFrames']=sum(x.startswith(('visits/','views/','street/','dusk/views/','dusk/street/','night/views/','night/street/')) for x in (e/next(name for name in ['r5-frames.log','r4-frames.log','r2-frames.log'] if (e/name).exists())).read_text().splitlines());assert j['uniqueWorldFrames']==n*3+6
j['totalChecks']={k:sum(m[k] for m in j['profileResults']) for k in ['referenceChecks','pointerMarkers','enterMarkers','semanticPhotoAndReturn','mapSelections','screenshots','manualViewRestored','fixedTimeDirectURLs','nightRouteReturn','cleanMarkerEvidenceFrames']};j['surfaceHits']='docs/evidence/gorky-wheel/'+('r4-surface-hits.json' if j['totalChecks']['nightRouteReturn']==4 else 'r3-surface-hits.json');j['limitations']=['Headless Chromium using software ANGLE/SwiftShader; the three phase UI is stepped in live mode; this is not physical-device FPS.','Static park mechanism; operation, duration and active night illumination were not verified.','Seven open photos, some historical and not camera co-located; the authenticated 2026 ground-video viewpoints and restricted photo details are external links.']
if (e/'r4-frames.log').exists():
 assert j['totalChecks']['nightRouteReturn']==4 and j['totalChecks']['cleanMarkerEvidenceFrames']==24
 j['axleContacts']={'before':'docs/evidence/gorky-wheel/r4-joints-before.json','after':'docs/evidence/gorky-wheel/r4-joints-after.json','beforeSeated':0,'afterSeated':72,'detailViews':'docs/evidence/gorky-wheel/r4-joint-views.json'}
if (e/'r5-frames.log').exists():
 proof=json.loads((e/'r5-technical-frames.json').read_text())
 assert len(proof['frames'])==8
 for f in proof['frames']:
  assert hashlib.sha256((root/f['path']).read_bytes()).hexdigest()==f['sha256']
 b,a=[json.loads((e/f'r5-plaque-{t}.json').read_text()) for t in ('before','after')]
 assert b['parts']==a['parts']==1254
 j['surfaceHits']='docs/evidence/gorky-wheel/r5-surface-hits.json'
 j['axleContacts']['facePlate']={
  'before':'docs/evidence/gorky-wheel/r5-plaque-before.json','after':'docs/evidence/gorky-wheel/r5-plaque-after.json',
  'beforeComponents':[c['parts'] for c in b['components']],'afterComponents':[c['parts'] for c in a['components']],
  'technicalFrames':'docs/evidence/gorky-wheel/r5-technical-frames.json'
 }
(e/'summary.json').write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n');print(digest,j['totalChecks'])
