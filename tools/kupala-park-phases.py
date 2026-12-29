"""Check actual encoded render output, no image substitutions or guessed lux values."""
from pathlib import Path
from hashlib import sha256
from PIL import Image,ImageDraw,ImageOps,ImageStat,ImageChops
from statistics import median
import json,os
root=Path(__file__).resolve().parents[1]; output=root/os.environ.get('KUPALA_EVIDENCE','docs/evidence/kupala-park'); arr=[]
Q=[('day',''),('dusk','-dusk'),('night','-night')]
for i in range(1,10):
 row={'view':i,'files':{}}
 vals=[]
 for t,s in Q:
  f=root/'public/visits'/f'kupala-park-{i}{s}.webp'
  with Image.open(f) as im:
   assert im.size==(1280,800)
   image=im.convert('RGB');lim=image.crop((160,480,1120,760)).convert('L')
   vals.append(ImageStat.Stat(lim).median[0]);row['files'][t]={'path':f.relative_to(root).as_posix(),'sha256':sha256(f.read_bytes()).hexdigest(),'size':im.size,'groundRegionMedian8Bit':vals[-1]}
 assert len({x['sha256'] for x in row['files'].values()})==3 and vals[2]<min(vals[:2]) and vals[0]!=vals[1],(i,vals)
 arr.append(row)
records={'scope':'Nine actual rendered views. Common central lower image region x160..1120, y480..760 contains paving, planting or river depending on the view; medians are scene digital brightness, not physical illumination. Dusk river highlights may exceed daylight because the reflected sky is different; only night must be below the other phases. A lower region median is not an accessibility verdict.', 'views':arr}
(output/'phase-check.json').write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n')
sheet=Image.new('RGB',(720,3*163),'#202826');d=ImageDraw.Draw(sheet)
for j,(t,ph) in enumerate(Q):
 for k,i in enumerate((1,6,7)):
  f=root/'public/visits'/f'kupala-park-{i}{ph}.webp';im=Image.open(f)
  sheet.paste(ImageOps.contain(im,(240,145)),(240*k,163*j));d.text((240*k+4,163*j+146),f'{t.upper()} - {("Avenue path","Bench and shade","River edge")[k]}',fill='white')
sheet.save(output/'avenue-bench-river-phases.jpg',quality=88)
