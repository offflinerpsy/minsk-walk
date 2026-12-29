"""Assemble unmodified photographs and output images with readable references. No generative visuals."""
import json,math
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont
p=Path('docs/evidence/kupala-crossing');d=json.load(open('data/visit-kupala-crossing.json')); meta={r['photo']:r for r in json.load(open('docs/kupala-crossing-photos.json'))}
font=ImageFont.truetype('DejaVuSans.ttf',14);heading=ImageFont.truetype('DejaVuSans-Bold.ttf',16)
def sheet(items,labels,out):
 size=(1240,32+len(items)*180);im=Image.new('RGB',size,'#182128');draw=ImageDraw.Draw(im)
 for c,l in enumerate(labels):draw.text((c*310+8,6),l,font=heading,fill='#faf7e8')
 for y,(files,sub) in enumerate(items):
  for i,f in enumerate(files):
   img=Image.open(f).convert('RGB');img.thumbnail((306,149),Image.Resampling.LANCZOS)
   l=i*310+int((310-img.width)/2);top=32+y*180+int((149-img.height)/2);im.paste(img,(l,top));draw.text((i*310+6,32+y*180+153),sub[i],font=font,fill='white')
 im.save(p/out,quality=86,optimize=True)
items=[]
for i,v in enumerate(d['views'],1):
 photo=meta[v['match']];fi=[Path('public')/v['match']]+[Path('public/visits')/f"kupala-crossing-{i}{k}.webp" for k in ('','-dusk','-night')]
 items.append((fi,[photo['author']+' · '+photo['license'],f'{i}. '+v['title'][:28],f'Тот же ракурс {i}; сумерки',f'Тот же ракурс {i}; ночь']))
sheet(items,['Открытый ориентир (не обмер)','День · реальный рендер','Сумерки · реальный рендер','Ночь · реальный рендер'],'pairs-and-light.jpg')
