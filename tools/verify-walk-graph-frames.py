"""Check exported visitor screenshots (offline); Pillow is only required to audit captured images."""
import json
from hashlib import sha256
from pathlib import Path
from PIL import Image,ImageStat,ImageChops
root=Path(__file__).resolve().parents[1]
out=root/'docs/walk-graph/qa'
report=[]
for w,h in ((390,844),(1350,875)):
 for mode in ('static','webgl'):
  key=f'{w}-{mode}'
  j=json.loads((out/(key+'.json')).read_text())
  assert j['status']=='pass' and j['viewport']==[w,h,1] and j['errors']==[],key
  for route in ('station','town-hall','bridge'):
   is_captured=mode=='static' or all(route+'-'+ph in j.get('captured',[]) for ph in ('day','night'))
   build=j['buildSha256'] if is_captured else json.loads((out/'bridge-before'/(key+'.json')).read_text())['buildSha256']
   record={'key':key,'route':route,'captureBuildSHA256':build}
   imgs=[]
   for phase in ('day','night'):
    p=out/f'{key}-{route}-{phase}.webp'
    im=Image.open(p).convert('RGB')
    assert im.size==(w,h),p
    # Exclude controls at top and bottom; these are checks on the scene rather than the UI chrome.
    crop=im.crop((0,round(h*.2),w,round(h*.7))).convert('L')
    record[phase]={'filename':p.name,'sha256':sha256(p.read_bytes()).hexdigest(),'meanSceneLuma':round(ImageStat.Stat(crop).mean[0],2)}
    imgs.append(crop)
   delta=ImageStat.Stat(ImageChops.difference(*imgs)).mean[0]
   assert delta>3 and record['day']['meanSceneLuma']>record['night']['meanSceneLuma']+2,record
   record['meanAbsoluteChange']=round(delta,2)
   report.append(record)
(out/'day-night-frames.json').write_text(json.dumps(report,indent=2)+'\n')
print(f'{len(report)} distinct frame pairs; {len(report)*2} real dimensions checked')

bridge=[]
for w in (390,1350):
 key=f'{w}-webgl'
 before=json.loads((out/'bridge-before'/(key+'.json')).read_text())
 after=json.loads((out/(key+'.json')).read_text())
 before_pose=[s['pose'] for v in before['samples'] if v['from']=='bridge' for s in v['eyePoses'] if s['fraction']==.5][0]
 assert after['framePoses']['bridge-day']==after['framePoses']['bridge-night']==before_pose
 for phase in ('day','night'):
  file=f'{key}-bridge-{phase}.webp'
  pair=[out/'bridge-before'/file,out/file]
  a,b=[Image.open(g).convert('RGB') for g in pair]
  # Narrow strip of the old bark at deck level, without the route HUD.
  # Photographic render pairs are also checked visually.
  coords=(98,547,129,638) if w==390 else (543,677,597,817)
  da,db=[im.crop(coords).convert('L') for im in (a,b)]
  m=round(ImageStat.Stat(ImageChops.difference(da,db)).mean[0],2)
  assert m>10,(key,phase,coords,m)
  bridge.append({'profile':key,'phase':phase,'buildBeforeSHA256':before['buildSha256'],
                 'buildAfterSHA256':after['buildSha256'],'poseX_Y_Z_heading_pitch_chainage_direction':before_pose,
                 'before':str(pair[0].relative_to(out)),'after':file,'cropXYXY':coords,
                 'oldPlantStripMeanPixelChange':m})
(out/'bridge-before-after.json').write_text(json.dumps(bridge,indent=2)+'\n')
print(f'{len(bridge)} before/after comparisons at the identical numerical camera pose')
