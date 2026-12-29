"""Contact sheets from actual product renderer; publisher originals are not copied."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,hashlib
r=Path(__file__).resolve().parents[1];out=r/'docs/proof-77/r3'
file=lambda fname:r/'public/visits'/fname
fonts=Path('/usr/share/fonts/truetype/dejavu')
f=ImageFont.truetype(str(fonts/'DejaVuSans.ttf'),16);h=ImageFont.truetype(str(fonts/'DejaVuSans-Bold.ttf'),23)
def fit(im,p,wh,where):
 a=Image.open(p).convert('RGB');a.thumbnail(wh,Image.Resampling.LANCZOS);im.paste(a,where)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
cases=[
 (2,out/'before/rim.webp',file('vianok-fountain-2.webp'),'Борт: камеру отвели на 3,42 м. Теперь видны верх, передняя грань, вода и дуги.'),
 (3,out/'before/clean-3.webp',file('vianok-fountain-3-still.webp'),'Камера неизменна: сильнее наклон низкой фигуры, различимы венок и опора.'),
 (4,out/'before/clean-4.webp',out/'matched-profile-4-dry.webp','Одна и та же прежняя камера; тела частично скрывают друг друга.'),
 (5,out/'before/clean-5.webp',out/'matched-profile-5-dry.webp','Одна и та же прежняя камера; отдельные ноги, пряди, кисти и камни.')]
report=[]
for i,b,a,note in cases:
 rows=Image.new('RGB',(1120,758 if i>=3 else 438),'#eeeae0');d=ImageDraw.Draw(rows)
 d.text((18,9),f'№77 · вид {i:02d} · до и после',font=h,fill='#164239')
 d.text((18,46),note,font=f,fill='#38524a')
 for j,(p,t) in enumerate([(b,'Прежняя модель'),(a,'Новая модель')]):
  fit(rows,p,(550,342),(5+j*560,78));d.text((12+j*560,418),t,font=f,fill='#223d35')
 images=[]
 if i>=3:
  for j,(state,name) in enumerate([('без струй',file(f'vianok-fountain-{i}-still.webp')),('со струями',file(f'vianok-fountain-{i}.webp')),('ночь',file(f'vianok-fountain-{i}-night.webp'))]):
   fit(rows,name,(363,254),(8+j*370,484));d.text((13+j*370,724),state+' · текущий кадр',font=f,fill='#223d35')
   images.append(dict(state=state,path=str(name.relative_to(r)),sha256=sha(name)))
 name=f'before-after-{i}.jpg';rows.save(out/name,quality=84,optimize=True)
 report.append(dict(view=i,includesSameCamera=i>=3,before=dict(path=str(b.relative_to(r)),sha256=sha(b)),after=dict(path=str(a.relative_to(r)),sha256=sha(a)),states=images,canvas=name))
walk=Image.new('RGB',(1200,660),'#213a33');d=ImageDraw.Draw(walk)
for i in range(13):
 p=out/f'walk-ring-{i:02}.webp';x=i%5*240;y=i//5*220
 fit(walk,p,(238,190),(x,y))
 d.text((x+6,y+185),f'{i*95.351362/12:.1f} m',font=f,fill='#faf0d4')
walk.save(out/'walk-ring-contact.jpg',quality=80,optimize=True)
(out/'frame-pairs.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
