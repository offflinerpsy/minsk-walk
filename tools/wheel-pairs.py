"""Make side-by-side reading sheets from the actual captured frames and the exact attributed images."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import json,hashlib
root=Path(__file__).resolve().parents[1];out=root/'docs/evidence/gorky-wheel/pairs';out.mkdir(exist_ok=True,parents=True)
data=json.loads((root/'data/visit-gorky-wheel.json').read_text());photos={i['photo']:i for i in json.loads((root/'docs/gorky-wheel-photos.json').read_text())}
font=ImageFont.truetype('DejaVuSans.ttf',15)
for i,v in enumerate(data['views'],1):
 im=Image.new('RGB',(1024,368),'#131a1a');d=ImageDraw.Draw(im)
 d.text((11,8),f"№74   {i:02d}/{len(data["views"]):02d}     "+ v['title'],fill='#f5edd0',font=font)
 file=v.get('locator',{}).get('photo',v['match']);p=photos[file];files=[root/'public'/file,*[root/f"public/visits/gorky-wheel-{i}{s}.webp" for s in ['', '-dusk', '-night']]]
 for j,f in enumerate(files):
  pic=Image.open(f);pic.thumbnail((250,246));x=256*j;im.paste(pic,(x+(256-pic.width)//2,38+(248-pic.height)//2))
  d.text((x+8,291),['Фото / ориентир','День · модель','Сумерки · модель','Ночь · модель'][j],fill='white',font=font)
 d.text((10,322),p['credit']+' · '+p['license']+' · '+p['date'],fill='#d3cdaf',font=font)
 d.text((10,342),'Положение камеры и границы сравнения: docs/gorky-wheel.md',fill='#c4c4bb',font=font)
 im.save(out/f'{i:02d}.jpg',quality=87,optimize=True)
print(f'{len(data["views"])} comparison sheets; originals and un-cropped individual 1280×800 model frames retained separately.')
