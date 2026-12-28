"""Build independent audit from four measured Chrome profiles; never invent successful checks."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageStat
import json, hashlib, sys, math
repo=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve(); JSON=lambda p:json.loads(p.read_text()); sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
v=JSON(repo/'data/visit-bridge.json')['views']; details=[]; clean={}; status=[]
for w,h in [(390,844),(1350,875)]:
 for mode in ('webgl','fallback'):
  d=JSON(out/f'bridge-{mode}-{w}.json');assert d['success'] and len(d['runs'])==2*len(v) and d['buildSHA256']==sha(repo/'dist/index.html')
  rows=d['runs']; shots=0;nmatch=0; reflection=[]; staged_centres={}; levels=[]
  for j,r in enumerate(rows):
   i=j%len(v)+1;phase='day' if j<len(v) else 'night';sc=r['screen'];assert sha(out/sc['file'])==sc['sha256']; shots+=1
   f=r['photo'];assert sha(repo/'public'/f['asset'])==f['sha256']
   if f.get('screen'):assert sha(out/f['screen']['file'])==f['screen']['sha256'];shots+=1
   if 'viewMatrix' in r:
    m=r['viewMatrix']; c=[-sum(m[4*k+t]*m[12+t] for t in range(3)) for k in range(3)]
    pose=v[i-1]['pose']; dx=math.hypot(c[0]-pose[0], c[2]-pose[1])
    staged_centres[f'{phase}/{i}']={'xyz':c,'requestedXZ':pose[:2],'horizontalDeltaMetres':dx}
    if dx<.02:nmatch+=1
   refl=r.get('mirrorRailProof'); angle=f'{phase}/{i}'
   if refl and refl['angle']==angle:reflection.append({'angle':angle,'pixels':refl['pixels'],'bounds':refl['changedBounds'],'target':refl['framebuffer'],'lighting':r['riverDraw']})
  for row in rows:
   x,y,a,b=row['stage']; area=tuple(map(int,[x+a*.10,y+b*.13,x+a*.88,y+b*.76])); pix=Image.open(out/row['screen']['file']).crop(area).convert('L'); levels.append(round(ImageStat.Stat(pix).mean[0],3))
  lightAudit=[{'angle':i+1,'day':levels[i],'night':levels[len(v)+i],'nightDayRatio':round(levels[len(v)+i]/levels[i],4)} for i in range(len(v))]
  assert all(t['day']>t['night']*1.12 for t in lightAudit),(w,mode,lightAudit)
  clean[f'{w}-{mode}']={'renderedFrames':sum('screen'in r for r in rows),'photosCompared':len(rows),'pointerAndKeyboard':sum('pointerAndKeyboardTo'in r for r in rows),'screenshots':shots,'exceptions':d['consoleExceptions'],'route':d['routeAfter']['url'],'returnMatrixDelta':d.get('matrixMaxDelta'),'reflectionRailIsolated':reflection,'cameraCentreMatchedXZ':nmatch,'cameraCentres':staged_centres,'actualSceneLuma':lightAudit,'liveSearch':d.get('liveSearch'),'mobileLiveMarkerContrast':[{'angle':j%len(v)+1,'phase':'day' if j<len(v) else 'night',**r['markerContrast']} for j,r in enumerate(rows) if 'markerContrast' in r]}
  status.append((w,mode,len(rows),shots,nmatch,len(reflection),d.get('matrixMaxDelta')))
  # Labels kept in original CSS; show the full actual viewport, not recreated artwork.
  thumb=Image.new('RGB', (2*math.ceil(len(v)/2) * (125 if w==390 else 255),2*(280 if w==390 else 200)), '#26313e')
  draw=ImageDraw.Draw(thumb); tw=125 if w==390 else 255; th=280 if w==390 else 200
  for j,r in enumerate(rows):
   k=j%len(v); x=k*tw; y=(j//len(v))*th
   im=Image.open(out/r['screen']['file']); im.thumbnail((tw-4,th-18));thumb.paste(im,(x+(tw-im.width)//2,y+15));draw.text((x+2,y+1),f'V{k+1} '+('day' if j<len(v) else 'night'), fill='#fff')
  thumb.save(out/f'bridge-contact-{w}-{mode}.jpg',quality=85)
audit={'scope':'Actual release; no origin deploy, physical measurements or device claims. SwiftShader/WebGL2 on Linux; software fallback with --disable-webgl. No synthetic substitutes. Mirror RGB deltas observed before vs after bridge railing draw only in the real reflection target.','releaseSHA256':sha(repo/'dist/index.html'),'profiles':clean}
(out/'independent-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
print(status)
