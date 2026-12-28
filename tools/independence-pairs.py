"""Build comparison sheets from the actual, unwarped local photo / two stills."""
import json
from pathlib import Path
from PIL import Image, ImageFont, ImageOps, ImageDraw
root=Path(__file__).resolve().parents[1]; out=root/'docs/evidence/independence51/pairs'; out.mkdir(parents=True,exist_ok=True)
d=json.loads((root/'data/visit-independence.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',16); title=ImageFont.truetype('DejaVuSans-Bold.ttf',23)
hero=dict(photo='photos/independence.jpg',credit='Zedlik',license='CC BY-SA 3.0',**d['heroDetails'])
for i,v in enumerate(d['views'],1):
 sheet=Image.new('RGB',(1472,442),'#182228');dr=ImageDraw.Draw(sheet)
 dr.text((16,11),f'{i:02} · '+v['title'],font=title,fill='white')
 p=next(p for p in [hero,*d['photos']] if p['photo']==v['match'])
 for j,path in enumerate([v['match'],f'visits/independence-{i}.webp',f'visits/independence-{i}-night.webp']):
  frame=ImageOps.contain(Image.open(root/'public'/path).convert('RGB'),(470,284))
  x=16+488*j;sheet.paste(frame,(x+(470-frame.width)//2,54+(284-frame.height)//2))
  dr.text((x,351),['Фото · '+('фрагмент нижней части' if p.get('id')=='independence-evening' else 'открытый оригинал'),'Модель · день','Модель · ночь'][j],font=font,fill='#e2c797')
 dr.text((16,391),f"{p['credit']} · {p['date']} · {p['license']}  |  Позиции фотографа и виртуальной камеры не идентичны. Атрибуция и обработка: PHOTO-CREDITS.md.",font=font,fill='#dae1e2')
 sheet.save(out/f'{i}.jpg',quality=83,optimize=True)
