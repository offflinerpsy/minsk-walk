"""Independent checks of the actual R2 evidence, source identity and render differences."""
import hashlib,json,math,sys
from pathlib import Path
from PIL import Image,ImageStat,ImageChops
d=Path(sys.argv[1]);read=lambda n:json.loads((d/n).read_text());snap=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
sha=read('parity.json')['offlinePackageSHA256'];metrics={}
m0,m1=read('before-camera.json')['tests'],read('after-camera.json')['tests']
assert [x['mapFramesSHA256'] for x in m0]==[x['mapFramesSHA256'] for x in m1]
total=sum(y['frames'] for r in m1 for y in r['counters'].values())
assert all(not y['overLimit'] for r in m1 for y in r['counters'].values())
def sources(runs):
 return [(x['id'],x['source'],x['decodedPixels']) for r in runs for x in r['visits']]
for w,h in [(390,844),(1350,875)]:
 for m in ['static','webgl']:
  k=str(w)+'-'+m
  report=read(k+'.json');assert report['viewport']==[w,h] and not report['errors']
  if m=='static':
   assert report['complete'] and report['combined']['sha256']==sha
   returns=[v['poseDelta'] for pair in report['pairs'] for v in pair['visits']]
   maps=[p['mapMarkerCount'] for p in report['pairs']];assert min(maps)>1
  else:
   assert report['variant']=='standalone' and report['singleSessionComplete'] and not report['crashes'] and report['sha256Standalone']==sha
   assert len(report['runs'])==2 and all(len(r['passes'])==2 and {v['dir'] for v in r['passes']}=={1,-1} for r in report['runs'])
   xs=sources(report['runs']);assert {x[0] for x in xs}=={'alexander-square','kupala-theatre','circus','gorky-park-gates'} and all(min(x[2])>0 and x[1].startswith('https://') for x in xs)
   returns=[v['poseDelta'] for r in report['runs'] for v in r['visits']]
  assert returns==[0]*4
  diffs={}
  for s in ['kupala-theatre','alexander-square','circus','gorky-park-gates']:
   c1,c2=(Image.open(d/(k+'-'+s+'-'+p+'.jpg')).convert('RGB') for p in ['day','night'])
   assert c1.size==c2.size==(w,h)
   roi=(int(w*.07),int(h*.10),int(w*.60),int(h*.45))
   diffs[s]=sum(ImageStat.Stat(ImageChops.difference(c1.crop(roi),c2.crop(roi))).mean)/3
   assert diffs[s]>3,(k,s,diffs[s])
  metrics[k]={'returns':returns,'lightChangeRGB':diffs}
files=sorted(d.glob('*.jpg'))
print(json.dumps({'standalone':sha,'walkCameraFramesPerVersion':total,'allFourMapTracksUnchanged':True,'profiles':metrics,'screenshots':[{'file':f.name,'sha256':snap(f),'bytes':f.stat().st_size} for f in files]},indent=2))
