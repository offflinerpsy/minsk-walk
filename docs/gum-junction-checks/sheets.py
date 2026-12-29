"""Combine authentic Chromium output and readback captions. No rendering or retouching."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont
import json,sys
p=Path(__file__).resolve().parent
assets=Path(sys.argv[1]) if len(sys.argv)>1 else p/'frames'
j={q['id']:q for q in json.loads((p/'frame-times.json').read_text())}
f='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
title=ImageFont.truetype(f,24); tag=ImageFont.truetype(f,17); small=ImageFont.truetype(f,14)
aspects={'green':'зелёный','red':'красный','amber':'жёлтый'}
def make(name,caption,rows):
 w,h=350,238;can=Image.new('RGB',(w*3,h*len(rows)+48),'#14222d');d=ImageDraw.Draw(can);d.text((10,11),caption,font=title,fill='white')
 for ri,row in enumerate(rows):
  for ci,id in enumerate(row):
   q=j[id];mid=id.replace('cycle-',''); source=assets/(id+'.webp');img=Image.open(source)
   t=q['clock'];x=ci*w;y=ri*h+48
   a=ImageOps.contain(img,(w-8,h-42));can.paste(a,(x+(w-a.width)//2,y))
   s=tuple(aspects[x] for x in q['aspects'])
   d.text((x+8,y+h-42),f'{t:g} с · проспект: {s[0]}',fill='#f2f4f6',font=tag);d.text((x+8,y+h-22),f'Ленина: {s[1]}',fill='#cfdae0',font=small)
 can.save(p/name,quality=88,optimize=True)
for perspective,caption in [('top','Три цикла сверху'),('street','Три цикла с тротуара')]:
 make(perspective+'-cycles.jpg',caption,[[f'cycle-{perspective}-{a}' for a in row] for row in [('8','17p5','26'),('44','53p5','62'),('80','89p5','98')]])
make('stairs-day-night.jpg','На реальных ступенях: спуск → галерея → подъём',[['down','hall','up-night']])
