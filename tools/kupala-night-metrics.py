"""Actual renderer, identical camera/time, compare visibility with one group suppressed. Figures count only changes above 12/255 in two channels to suppress WebP quantisation noise."""
import json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
p=Path('docs/evidence/kupala-crossing/night');out=[]
for i in range(3):
 orig=np.array(Image.open(p/f'noct-{i}-scene.webp').convert('RGB'),dtype=np.int16)
 d={'view':['circus curb — waiting','park curb — waiting','side — people crossing'][i],'sameCameraAndTime':True}
 for k in ['kerb','paint','walker']:
  other=np.array(Image.open(p/f'noct-{i}-{k}.webp').convert('RGB'),dtype=np.int16)
  delta=np.abs(orig-other);mask=(delta>12).sum(2)>=2
  y,x=np.nonzero(mask)
  d[k]={'pixels':int(mask.sum()),'bbox':[int(x.min()),int(y.min()),int(x.max()),int(y.max())] if len(x) else None,
    'meanRGBonVisiblePixels':orig[mask].mean(0).round(2).tolist() if len(x) else None,'maxChannelDelta':int(delta.max())}
 out.append(d)
for k in ['kerb','paint','walker']:assert sum(d[k]['pixels'] for d in out)>65,(k,out)
(p/'visibility.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print([(x['view'],[(k,x[k]['pixels']) for k in ('kerb','paint','walker')]) for x in out])
