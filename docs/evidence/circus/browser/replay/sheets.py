import json,sys,hashlib
from PIL import Image,ImageOps,ImageDraw,ImageFont
from pathlib import Path
D=Path(sys.argv[1]);F="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"; font=ImageFont.truetype(F,15)
for f in D.glob('*.json'):
 j=json.loads(f.read_text())
 if not isinstance(j,dict) or not j.get('success') or 'runs' not in j:continue
 frame=j['runs']; key=lambda r:r['angle']; day={key(r):r for r in frame if 'День' in r['phase']}; night={key(r):r for r in frame if 'Ночь' in r['phase']}; nums=[k for k in sorted(day,key=int) if day[k].get('screen') and night[k].get('screen') and day[k].get('photoScreen')];tw=260 if j['width']==1350 else 135; th=round(tw*j['height']/j['width'])
 for start in range(0,len(nums),4):
  items=nums[start:start+4]; out=Image.new('RGB',((tw*3+18),len(items)*(th+48)), '#faf8f4');draw=ImageDraw.Draw(out)
  for row,n in enumerate(items):
   y=row*(th+48); d=day[n];l=night[n];ds=[d.get('screen'),d.get('photoScreen'),l.get('screen')];
   draw.text((5,y+4),'№'+str(n)+' '+d['title'],font=font,fill='#202536')
   for ix,k in enumerate(ds):
    if not k:continue
    p=D/k['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==k['sha256']
    frame=Image.open(p);frame=frame.resize((tw,th));x=ix*(tw+4);out.paste(frame,(x,y+25))
    draw.text((x+4,y+th+24),['День', ('Схема · не фото' if 'схема' in d.get('photo',{}).get('counter','').lower() else 'Фото'), 'Ночь'][ix],font=font,fill='#202536')
  out.save(D/(f.stem+'-triptychs-'+str(1+start//4)+'.jpg'),quality=85)
