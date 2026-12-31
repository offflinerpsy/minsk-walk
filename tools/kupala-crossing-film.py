"""Small 2D metric proof, not a photo or a replacement for GPU views."""
import json,sys,math
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
a=json.load(sys.stdin);p=Path('public/visits');p.mkdir(parents=True,exist_ok=True)
f=ImageFont.truetype('DejaVuSans.ttf',14);big=ImageFont.truetype('DejaVuSans-Bold.ttf',17)
def pt(s,n):return 151+s*6.4,133+n*2.0
out=[]
for t in a['timeline']:
 pic=Image.new('RGB',(520,248),'#101c21');d=ImageDraw.Draw(pic);d.text((12,8),'№75  |  Два цикла перехода',fill='white',font=big);d.text((303,11),f"{t['t']:06.1f} с  ·  модель ×10",fill='#b6c6cd',font=f)
 d.rectangle((0,40,520,216),fill='#7b817f');l,r=pt(0,0)[0],pt(a['length'],0)[0];d.rectangle((l,40,r,216),fill='#394047')
 for j in (-2.1,2.1):
  for i in range(0,24,2):d.line((*pt(i,j),*pt(i+1,j)),fill='#e2e1cc',width=2)
 for s,n in t['cars']:
  x,y=pt(s,n);d.rounded_rectangle([x-6.4,y-4.9,x+6.4,y+4.9],radius=2,fill='#90bbf0')
 for i,(s,n) in enumerate(t['walkers']):
  x,y=pt(s,n);d.ellipse([x-4,y-4,x+4,y+4],fill=['#ffd66a','#ff9371'][i],outline='black')
 for x,label in [(12,'Цирк'),(360,'Парк')]:d.text((x,69),label,font=big,fill='white')
 state='Вход разрешён' if t['sig']['enter'] else 'Пешеходы завершают переход' if t['sig']['clear'] else 'Автомобили едут' if t['sig']['car'] else 'Ожидание'
 d.text((12,221),state+'  ·  схема местных актёров',fill='#dbe8ec',font=f);out.append(pic)
out[0].save(p/'kupala-crossing-traffic.webp',save_all=True,append_images=out[1:],duration=50,loop=0,quality=87,method=3);print(len(out),'samples, 0–160 s; 10×; exact model trajectories, metric symbol sizes enlarged.')
