import json,sys,statistics
import numpy as np
from PIL import Image
from pathlib import Path
p=Path('docs/evidence/kupala-crossing/night');reports=[]
for r in json.load(sys.stdin):
 im=np.asarray(Image.open(p/f"noct-{r['view']-2}-scene.webp").convert('RGB'),dtype=float)
 assert im.shape[:2]==(800,1280)
 groups={}
 for k,points in r['patches'].items():
  rgb=np.array([im[y,x] for x,y in points]);assert rgb.shape[0]>=40
  # Display-referred weighted sRGB intensity (8-bit); not a lux reading or WCAG ratio.
  y=rgb@np.array([.2126,.7152,.0722])
  groups[k]={'n':len(rgb),'screenBounds':[min(x for x,_ in points),min(y for _,y in points),max(x for x,_ in points),max(y for _,y in points)],'p10':round(float(np.percentile(y,10)),2),'median':round(float(np.median(y)),2),'p90':round(float(np.percentile(y,90)),2)}
 reports.append({'view':r['view'],'samples':groups,'apronMinusRoadMedian':round(groups['apron']['median']-groups['road']['median'],2)})
 assert groups['apron']['median']>4
(p/'waiting-area.json').write_text(json.dumps({'scope':'Displayed sRGB, not a physical light meter. Two lateral strips exclude the standing avatars and the marking. Same eye pose, real 6 s night render.', 'checks':reports},indent=2)+'\n')
print(reports)
