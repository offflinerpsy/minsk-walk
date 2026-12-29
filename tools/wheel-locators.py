"""Reproduce offline pointers from the bundled licensed pictures; no external download."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math
p=Path(__file__).resolve().parents[1]/'public'
f=ImageFont.truetype('DejaVuSans.ttf',18);small=ImageFont.truetype('DejaVuSans.ttf',15)
def sheet(key,src,crop,points,labels):
 im=Image.open(p/src).convert('RGB');o=Image.new('RGB',(900,530),'#17232b');thumb=im.copy();thumb.thumbnail((538,423));x=(540-thumb.width)//2;y=42+(421-thumb.height)//2;o.paste(thumb,(x,y)); dr=ImageDraw.Draw(o); a,b,c,d=crop
 def pos(pt):return (round(x+pt[0]*thumb.width/im.width),round(y+pt[1]*thumb.height/im.height))
 dr.rectangle((*pos((a,b)),*pos((c,d))),outline='#fff093',width=3);z=im.crop(crop);z.thumbnail((339,359));z=z.resize((round(z.width*min(339/z.width,359/z.height)),round(z.height*min(339/z.width,359/z.height))),Image.Resampling.LANCZOS);ox=552+(339-z.width)//2;oy=68+(359-z.height)//2;o.paste(z,(ox,oy))
 dr.text((18,10),labels[0],font=f,fill='white');dr.text((552,10),'Фрагмент этого же фото',font=f,fill='#ffec8a')
 for i,(px,py) in enumerate(points):
  tx=ox+(px-a)*z.width/(c-a);ty=oy+(py-b)*z.height/(d-b);sx=tx+(24 if i==0 else -24);sy=ty+(-29 if i==0 else 29)
  dr.line((sx,sy,tx,ty),fill='#13212a',width=6);dr.line((sx,sy,tx,ty),fill='#ffed68',width=3);dr.ellipse((tx-3,ty-3,tx+3,ty+3),outline='#ffed68',width=2)
  dr.ellipse((sx-10,sy-10,sx+10,sy+10),fill='#10242e',outline='#ffe176',width=2);dr.text((sx-4,sy-9),str(i+1),font=small,fill='white')
 dr.text((15,477),labels[1],font=f,fill='#fff2b8');dr.text((15,503),labels[2],font=small,fill='#d3dcdf');o.save(p/('gallery/gorky-wheel-'+key+'.jpg'),quality=94,optimize=True)
sheet('truss','photos/gorky-wheel.jpg',(0,0,371,225),[(161,82),(161,113)],['Обод при взгляде снизу','1–2 · Два контура у подвесов. Косой вид см. по отдельной ссылке.','botfor · 01.08.2010 · CC BY 3.0 · выделение и увеличение; размеры не измерены'])
sheet('hub','photos/gorky-wheel.jpg',(306,246,595,421),[(469,313)],['Ступица между опорами','1 · Овальная накладка в центре, где сходятся спицы.','botfor · 01.08.2010 · CC BY 3.0 · общий кадр и увеличенный фрагмент'])
sheet('fence','gallery/gorky-wheel-2.jpg',(181,560,477,640),[(348,619),(244,613)],['Основание с наружной стороны','1 · Металлическая секция справа.  2 · Панель перед основанием.','Gruszecki · 27.05.2010 · CC0 · общий кадр и фрагмент; точка аллеи не установлена'])
sheet('tree-arc','gallery/gorky-wheel-1.jpg',(192,89,664,377),[(427,145)],['Обод над деревьями','1 · Видна только верхняя дуга; ось и боковые опоры закрыты кронами.','texx1978 · 01.06.2013 · CC BY 2.0 · выделен участок; точка съёмки неизвестна'])
sheet('northeast-hub','gallery/gorky-wheel-3.jpg',(125,197,560,590),[(351,441),(225,537)],['Ориентир · ступица среди деревьев','1 · Ступица.  2 · Одна из связей.  Косой вид: отдельная сетевая ссылка.','Jeanpieranaya · дата не установлена · CC BY-SA 3.0 · не северо-восточная геопривязка'])
