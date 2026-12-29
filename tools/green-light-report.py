#!/usr/bin/env python3
"""Compare four isolated renderer receipts without treating emulation as hardware.
Run from repository root after all four runs; writes JSON to stdout only.
Requires Pillow for image readback. No photos or code are uploaded.
"""
from pathlib import Path
from statistics import fmean,median
from PIL import Image, ImageStat, ImageChops
import hashlib,json,sys
root=Path(sys.argv[1] if len(sys.argv)>1 else 'docs/minsk-green-light/qa')
scenes=('avenue-kerb','lenina-canopy','trinity-alley','island-reverse')
times=('day','dusk','night')
result={'limits':['four independent 2–10 m segments on one world per run, 20 samples per measured loop',
 'median of ten per-loop p95 is not pooled p95; mean of per-loop means weights 200 frames equally',
 'renderer geometry/texture counters are object counts, not heap or VRAM bytes',
 'luma = mean 8-bit gamma-encoded Pillow L, not illuminance; lower middle ROI includes all visible surfaces, not a material mask',
 'software Chromium timings, moving vehicles/people and background machine load limit repeatability'], 'sets':{}}
for w,h in [(390,844),(1350,875)]:
 sets={}
 for version in ['before','after']:
  path=root/f'{version}-{w}'
  series=json.loads((path/'laps.json').read_text())
  assert len(series)==11 and all('ms' in s for s in series)
  for loop in series:
   assert all(loop[k]['max']>=loop[k]['min'] for k in ['ms','calls','tris','geoms','tex'])
  meta=path/'meta.json'
  info=json.loads(meta.read_text()) if meta.exists() else {}
  if info:assert info['width']==w and info['height']==h and info['rounds']==10
  warm=series[1:]
  sets[version]={'firstRenderMs':info.get('firstMs'),'buffer':info.get('buffer'),'renderer':info.get('renderer'),
    'meanMs':round(fmean(l['ms']['mean'] for l in warm),3),'medianOfLapP95Ms':round(median(l['ms']['p95'] for l in warm),3),
    'meanFullSceneCalls':round(fmean(l['calls']['mean'] for l in warm),2),'meanFullSceneTriangles':round(fmean(l['tris']['mean'] for l in warm),2),
    'v8HeapBytesByLap':([s['jsHeapBytes']['max'] for s in series] if all('jsHeapBytes' in s for s in series) else None),'geometriesByLap':[s['geoms']['max'] for s in series],'texturesByLap':[s['tex']['max'] for s in series]}
 frames={}
 for scene in scenes:
  for t in times:
   name=scene+'-'+t+'.webp';paths=[root/f'{v}-{w}'/name for v in ['before','after']];ims=[Image.open(p).convert('RGB') for p in paths];assert all(im.size==(w,h) for im in ims)
   roi=(int(.18*w),int(.50*h),int(.82*w),int(.88*h)); vals=[round(ImageStat.Stat(im.crop(roi).convert('L')).mean[0],3) for im in ims]
   diff=ImageStat.Stat(ImageChops.difference(*ims))
   frames[name]={'lowerMiddleLuma':vals,'meanAbsolute8BitRgbDifference':round(fmean(diff.mean),3),'sha256':[hashlib.sha256(p.read_bytes()).hexdigest() for p in paths]}
 result['sets'][w]={'measurements':sets,'images':frames}
print(json.dumps(result,indent=2,ensure_ascii=False))
