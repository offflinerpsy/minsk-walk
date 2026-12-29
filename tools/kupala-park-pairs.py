"""Assemble confirmed local scene cards and open images without stretching/cropping.
Pair strips are a review aid: originals, limitations and pose remain in the catalogue."""
import json,os
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1];v=json.loads((root/'data/visit-kupala-park.json').read_text());reg={r['photo']:r for r in json.loads((root/'docs/kupala-park-photos.json').read_text())}
out=root/os.environ.get('KUPALA_EVIDENCE','docs/evidence/kupala-park')/'pairs';out.mkdir(exist_ok=True,parents=True)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13);head=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for k,c in enumerate(v['views'],1):
 p=reg[c['match']]; W=320;H=206;sheet=Image.new('RGB',(W*2,(H+21)*2+56),'#162222');d=ImageDraw.Draw(sheet)
 d.text((10,7),f'{k:02}  '+c['title'],font=head,fill='#f7f3ec');d.text((10,31),p['credit']+' · '+p['cameraDate']+' · '+p['license'],font=font,fill='#c5d9cc')
 files=[(c['match'],'Фото: ориентир' if c.get('referenceOnly') else 'Фото с той же стороны'),('visits/kupala-park-'+str(k)+'.webp','Модель: день'),('visits/kupala-park-'+str(k)+'-dusk.webp','Модель: сумерки'),('visits/kupala-park-'+str(k)+'-night.webp','Модель: ночь')]
 for i,(path,label) in enumerate(files):
  x=i%2*W;y=56+i//2*(H+21);im=Image.open(root/'public'/path);im.thumbnail((W-4,H));sheet.paste(im,(int(x+(W-im.width)/2),int(y+(H-im.height)/2)));d.text((x+7,y+H+2),label,font=font,fill='white')
 sheet.save(out/f'{k:02}.jpg',quality=83,optimize=True)
