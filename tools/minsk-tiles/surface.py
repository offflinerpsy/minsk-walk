"""Bake one local land-cover texture per chunk; no assets or services outside data/minsk-tiles.
OSM styling, widths and dashed carriageway centres are illustrative, not road-marking surveys.
"""
import json,hashlib,math
from pathlib import Path
from PIL import Image, ImageDraw
d=Path(__file__).resolve().parents[2]/'data/minsk-tiles';m=json.loads((d/'manifest.json').read_text())
# Rasterise once in absolute coordinates before cropping. Independent polygon clipping / widths
# can otherwise put a different pixel along the same geographic edge. Visitor still loads each tile separately.
ts=[json.loads((d/r['file']).read_text()) for r in m['tiles']]
x0,z0=ts[0]['box'][:2];x1,z1=ts[-1]['box'][2:];scale=3;size=(int((x1-x0)*scale+1),int((z1-z0)*scale+1))
im=Image.new('RGB',size,'#a1ae90');p=ImageDraw.Draw(im)
features={f['id']:f for t in ts for f in t['features']}
def points(f):return [((x-x0)*scale,(z-z0)*scale) for x,z in f['p']]
for k,fill in [('green','#82996c'),('water','#7b9ca6'),('paving','#bcb7a9'),('road','#626b71'),('path','#dccdb4')]:
 for f in sorted(features.values(),key=lambda f:f['id']):
  if f['k']!=k:continue
  ps=points(f)
  if k in ('green','water','paving'):p.polygon(ps,fill=fill)
  else:
   w=max(1,round(f['w']*scale));p.line(ps,fill='#94968c' if k=='road' else '#b7ac95',width=w+2,joint='curve')
   p.line(ps,fill=fill,width=w,joint='curve')
shared=im.convert('P',palette=Image.Palette.ADAPTIVE,colors=16)
for row,t in zip(m['tiles'],ts):
 l,_,r,_=t['box'];clip=shared.crop(((l-x0)*scale,0,(r-x0)*scale+1,size[1]))
 # Indexed palette chosen losslessly; optimize file size.
 file='surface-'+str(row['id'])+'.png';clip.save(d/file,optimize=True,bits=4)
 b=(d/file).read_bytes();row['surface']={'file':file,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'scale':scale}
(d/'manifest.json').write_text(json.dumps(m,ensure_ascii=False,separators=(',',':'))+'\n')
