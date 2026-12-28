"""Make a contact sheet from the shipped open match and both actual scene exports (no generated substitutes)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
import json
root=Path(__file__).resolve().parents[4];v=json.loads((root/'data/visit-october.json').read_text())
fonts='/usr/share/fonts/truetype/dejavu/';F=lambda n:ImageFont.truetype(fonts+'DejaVuSans.ttf',n)
photos={r['photo']:r for r in v['photos']}
photos['photos/october.jpg']={'credit':'Thomas Vogt','license':'CC BY 2.0'}
for i,q in enumerate(v['views'],1):
 c=Image.new('RGB',(1440,385),'#171a1e');d=ImageDraw.Draw(c)
 d.text((16,11),f"№57 · {i} · {q['title']}",font=F(21),fill='white')
 for j,(path,caption) in enumerate([(q['match'],"Фотография · "+photos[q['match']]['credit']+" · "+photos[q['match']]['license']), (f"visits/october-{i}.webp","Дневной рендер"), (f"visits/october-{i}-night.webp","Ночной рендер")]):
  im=Image.open(root/'public'/path).convert('RGB');im.thumbnail((466,273))
  c.paste(im,(j*480+(480-im.width)//2,46+(275-im.height)//2));d.text((j*480+10,329),caption,font=F(16),fill='white')
 if i in (6,8):d.text((10,360),'Фотограф стоит дальше на площади. Фронтальная сверка: Sergey A., Minsk 98, ссылка и прямоугольник даны в отчёте.',font=F(15),fill='#c6cbd3')
 c.save(root/f'docs/evidence/october57/pair-{i}.jpg',quality=86,optimize=True)
# R2 low view and the 5m shift; no copy of the restricted feature photograph.
c=Image.new('RGB',(1440,682),'#171a1e');d=ImageDraw.Draw(c)
for j,(title,day,night) in enumerate([('Низкий косой · основание','docs/evidence/october57/r2/low-day.webp','docs/evidence/october57/r2/low-night.webp'), ('13-я ступень · исходная точка','public/visits/october-6.webp','public/visits/october-6-night.webp'),('Та же ступень · 5 м вдоль входа','public/visits/october-8.webp','public/visits/october-8-night.webp')]):
 d.text((j*480+8,8),title,font=F(17),fill='white')
 for k,fn in enumerate([day,night]):
  im=Image.open(root/fn).convert('RGB');im.thumbnail((476,294));c.paste(im,(j*480+2,35+k*320));d.text((j*480+8,330+k*320),'День' if not k else 'Ночь',font=F(15),fill='white')
c.save(root/'docs/evidence/october57/r2/geometry-views.jpg',quality=88,optimize=True)
