"""Build photo + two honest model images. No perspective warping or recolouring."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
import json
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'data/visit-zybitskaya.json').read_text())
out=root/'docs/evidence/zybitskaya47/pairs'
out.mkdir(parents=True,exist_ok=True)
font=ImageFont.truetype("DejaVuSans.ttf",18)
head=ImageFont.truetype("DejaVuSans-Bold.ttf",25)
for i,v in enumerate(data['views'],1):
    photo=next((p for p in data['photos'] if p['photo']==v['match']),None)
    paths=[v.get('compareCrop',v['match']),f'visits/zybitskaya-{i}.webp',f'visits/zybitskaya-{i}-night.webp']
    sheet=Image.new("RGB",(1472,436),'#17232b')
    dr=ImageDraw.Draw(sheet);dr.text((16,11),f'{i:02}   {v["title"]}',fill='#fff',font=head)
    for j,p in enumerate(paths):
        frame=ImageOps.contain(Image.open(root/'public'/p),(473,290))
        x=15+488*j;sheet.paste(frame,(x+(473-frame.width)//2,60+(290-frame.height)//2))
        dr.text((x,359),['Фотография · '+('деталь' if v.get('compareCrop') else 'весь кадр'),'День · Three.js','Ночь · Three.js'][j],fill='#f0dfb0',font=font)
    dr.text((15,400),'Фото: Homoatrox · '+(photo['date'] if photo else '2019-10-16')+' · CC BY-SA 3.0   |   Схема: Minsk Walk · не геодезический обмер',fill='#c7d3da',font=font)
    sheet.save(out/f'{i}.jpg',quality=81,optimize=True)
