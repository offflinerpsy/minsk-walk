"""Make comparison strips from the exact licensed originals and the actual rendered camera positions."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import json
r=Path(__file__).resolve().parents[1];output=r/'docs/evidence/kupala-museum/pairs';output.mkdir(exist_ok=True,parents=True)
data=json.loads((r/'data/visit-kupala-museum.json').read_text());photos={i['photo']:i for i in data['photos']}
place=next(i for i in json.loads((r/'data/places.json').read_text()) if i['id']==data['id'])
photos[place['photo']]={'credit':'Mi1ancy','license':'CC BY-SA 4.0','date':'23.10.2026 в карточке / 07.01.2007 EXIF'}
font=ImageFont.truetype('DejaVuSans.ttf',15)
for i,v in enumerate(data['views'],1):
 im=Image.new('RGB',(1024,368),'#18201e');d=ImageDraw.Draw(im)
 d.text((11,8),f"№78   {i:02d}/08     "+v['title'],fill='#f5edd0',font=font)
 file=v['match'];p=photos[file];files=[r/'public'/v.get('locator',{}).get('photo',file),*[r/f'public/visits/kupala-museum-{i}{s}.webp' for s in ['', '-dusk', '-night']]]
 for j,f in enumerate(files):
  pic=Image.open(f);pic.thumbnail((250,246));x=256*j;im.paste(pic,(x+(256-pic.width)//2,38+(248-pic.height)//2))
  d.text((x+8,291),['Фото / ориентир','День · модель','Сумерки · модель','Ночь · модель'][j],fill='white',font=font)
 d.text((10,322),p['credit']+' · '+p['license']+' · '+str(p.get('date') or p.get('year')),fill='#d3cdaf',font=font)
 d.text((10,342),'Координаты камеры и оговорки: docs/kupala-museum.md',fill='#c4c4bb',font=font)
 im.save(output/f'{i:02d}.jpg',quality=86,optimize=True)
print('8 matching comparison sheets; original aspect ratios, actual day/dusk/night build frames.')
