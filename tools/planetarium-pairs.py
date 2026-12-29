"""Make overview proofs from actual saved Three.js renders and licensed photo derivatives."""
import hashlib,json
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont
base=Path(__file__).resolve().parents[1]
visit=json.loads((base/'data/visit-minsk-planetarium.json').read_text())
out=base/'docs/evidence/minsk-planetarium'
out.mkdir(parents=True,exist_ok=True)
ff='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font=ImageFont.truetype(ff,13) if Path(ff).exists() else ImageFont.load_default()
for sheet in range((len(visit["views"])+2)//3):
 rows=visit['views'][3*sheet:3*sheet+3];canvas=Image.new('RGB',(1280,len(rows)*237),'#17242e');dr=ImageDraw.Draw(canvas)
 for i,row in enumerate(rows,sheet*3+1):
  y=(i-sheet*3-1)*237;ref=base/'public'/row['match']
  paths=[ref]+[base/'public/visits'/('minsk-planetarium-'+str(i)+s+'.webp') for s in ('','-dusk','-night')]
  for j,path in enumerate(paths):
   im=ImageOps.contain(Image.open(path).convert('RGB'),(312,192));x=j*320+(320-im.width)//2
   top=y+17+(192-im.height)//2
   canvas.paste(im,(x,top))
   if j==0 and row.get('photoFocus'):
    u,v=row['photoFocus'];px=x+im.width*u;py=top+im.height*v
    dr.ellipse((px-9,py-9,px+9,py+9),outline='#9c471c',width=3)
    dr.ellipse((px-6,py-6,px+6,py+6),outline='#fff7da',width=2)
   dr.text((j*320+9,y),['Фото / архив','День','Сумерки','Ночь'][j],font=font,fill='#d9ddd9')
  dr.text((9,y+212),str(i)+'. '+row['title'],font=font,fill='white')
 canvas.save(out/f'pairs-{sheet+1}.jpg',quality=86,optimize=True)
