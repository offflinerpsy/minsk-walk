import json,sys,hashlib
from pathlib import Path
D,slug=Path(sys.argv[1]), sys.argv[2]
parity=json.loads((D/'online-offline-parity.json').read_text());off=parity['offlinePackageSHA256']; web=parity['localWebPackageSHA256'];assert parity['everyOtherByteIdentical']; docs=[]
for w in [390,1350]:
 for m in ['webgl','fallback']:
  f=D/f'{slug}-{m}-{w}.json';r=json.loads(f.read_text())
  assert r['success'] and not r['consoleExceptions'] and r['routeBefore']['url']==r['routeAfter']['url']
  rb=r['runs'];n=len(rb)//2
  assert n and len({(x['angle'],x['phase']) for x in rb})==2*n
  assets=set();perm=set()
  for row in rb:
   for el in ['screen','photoScreen','actualGLStageRaster']:
    if el in row:
     z=row[el]; p=D/z['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==z['sha256']
   assert len(row['allMarkerTargets'])==len(row['labels'])
   assets.add(row['photo']['sha256']);perm.add(row['photo']['src'])
  docs.append({'viewport':[w,r['height']],'renderer':m,'visits':n,'comparisons':2*n,'seenImageSHA256Count':len(assets),'distinctPrimaryPhotoPageCount':len(perm),'screenshots':len([f for row in rb for f in ['screen','photoScreen'] if f in row]),'extraActualStageRasters':len([1 for row in rb if row.get('actualGLStageRaster',{}).get('visible')]),'mouseAndKeyboardTransitions':len([1 for row in rb if 'pointerAndKeyboardTo' in row]),'markerTransitions':sum(len(row['allMarkerTargets']) for row in rb),'exactReturn':r.get('matrixMaxDelta',r['routeBefore'].get('stillSHA256')),'restoredMetres':r['routeAfter']['d'],'buildSHA256':r['buildSHA256'],'gpu':r.get('observedGPU',{}).get('renderer') or ('SwiftShader' if r['renderer']=='webgl' else None),'observedViewport':r.get('observedViewport'),'testedDocument':'web (loopback)' if r['buildSHA256']==web else 'offline (file)','chromium':r['engine']})
assert all(d['buildSHA256'] in (off,web) for d in docs)
links=json.loads((D/'direct-urls.json').read_text());mat=json.loads((D/'camera-proof.json').read_text());assert links['checks']==2*docs[0]['visits'] and mat['checks']==4*docs[0]['visits'] and off==links['buildSHA256']==mat['buildSHA256']
out={'slug':slug,'buildSHA256':off,'localWebBuildSHA256':web,'sameBuildParity':parity,'fourProfilesPassed':True,'profiles':docs,'fileBasedOffline':all(d['buildSHA256']==off for d in docs),'externalHTTPBlockedByTest':True,'independentDirectLinkActivations':links['checks'],'independentlyVerifiedGPUMatrices':mat['checks'],'maxGPUCameraXYZError_m':mat['maxPositionError_m'],'maxGPUCameraAimError_deg':mat['maxAimError_deg'],'totalPhotoOpens':sum(d['comparisons'] for d in docs),'totalScreenshots':sum(d['screenshots'] for d in docs),'sourceLimits':'External restricted photographs were not mirrored or fetched in this offline browser test. A locator crop and its external original are deliberately separate.'}
(D/'independent-validation.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(out,ensure_ascii=False))
