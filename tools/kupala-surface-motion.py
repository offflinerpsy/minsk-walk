"""Compare real repeat frames at an oblique eye-level pose, using world-space camera deltas.
Fixed scene time and unchanged pointing direction. These are screen RGB differences, not a general guarantee for all GPUs."""
from pathlib import Path
from PIL import Image
import numpy as np,json
p=Path('docs/evidence/kupala-crossing/surface');measure=[]
# Both samples are away from signal heads, pedestrian silhouettes and the sky.
areas={'near_paving':[.14,.74,.29,.86],'along_road':[.23,.35,.34,.42]}
for phase in (0,1):
 arr=[np.asarray(Image.open(p/f'grip-{phase}-{i}.webp').convert('RGB'),dtype=np.int16) for i in range(4)]
 assert len({a.shape for a in arr})==1
 h,w,_=arr[0].shape;report={'phase':['day','dusk'][phase],'pose':'curb #2, oblique to asphalt/paving','worldTranslationMetres':[0,0,.006,.012],'areas':{}}
 for name,[x0,y0,x1,y1] in areas.items():
  points=[a[int(y0*h):int(y1*h),int(x0*w):int(x1*w)] for a in arr];num=points[0].shape[0]*points[0].shape[1]
  diffs=[]
  for i in [1,2,3]:
   delta=np.mean(np.abs(points[i]-points[i-1]),axis=2);diffs.append({'pixels':num,'p50':round(float(np.median(delta)),3),'p95':round(float(np.percentile(delta,95)),3),'p99':round(float(np.percentile(delta,99)),3),'fractionDeltaAbove32':round(float(np.mean(delta>32)),5)})
  assert diffs[0]['p95']<2 and max(d['p95'] for d in diffs[1:])<25,(name,diffs)
  report['areas'][name]={'normalisedRect':[x0,y0,x1,y1],'transitions':diffs}
 measure.append(report)
(p/'readback.json').write_text(json.dumps(measure,ensure_ascii=False,indent=2)+'\n')
print([(m['phase'],[(k,[d['p95'] for d in v['transitions']]) for k,v in m['areas'].items()]) for m in measure])
