"""Crop actual R4 visit renders at 2x; annotate the visible mesh points on separate
copies. No night exposure correction or external restricted reference copying."""
import hashlib,json,subprocess
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1];e=root/'docs/evidence/gorky-wheel';out=e/'r4-joint-views';out.mkdir(exist_ok=True)
base='9377971695837d41c0b0221f934c7da115dd1330'
pose=json.loads(subprocess.check_output(['node','tools/wheel-joint-views.mjs'],cwd=root))
font=ImageFont.truetype('DejaVuSans.ttf',20)
def h(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def crop(im,b):
 assert im.size==(1280,800)
 return im.crop(tuple(b)).resize((2*(b[2]-b[0]),2*(b[3]-b[1])),Image.Resampling.LANCZOS)
def mark(im,b,points):
 d=ImageDraw.Draw(im)
 for j,(z,p) in enumerate(points):
  px,py=(p[0]-b[0])*2,(p[1]-b[1])*2
  xx,yy=(12,12) if j==0 else (im.width-170,im.height-44)
  color=('#ffff7b','#7df5ff')[j]
  d.line([(xx+72,yy+14),(px,py)],fill='#101010',width=5)
  d.line([(xx+72,yy+14),(px,py)],fill=color,width=2)
  d.ellipse((px-5,py-5,px+5,py+5),outline=color,width=2,fill='#101010')
  d.rounded_rectangle((xx,yy,xx+158,yy+32),radius=6,fill='#141b20',outline=color,width=2)
  d.text((xx+9,yy+3),f"Z = {z:+.2f} м",font=font,fill=color)
 return im
for row in pose:
 n=row['view'];box=row['bounds'];row['images']={}
 for phase in ('day','night'):
  p=root/f"public/visits/gorky-wheel-{n}{'-night' if phase=='night' else ''}.webp"
  exp=crop(Image.open(p).convert('RGB'),box);row['images'][phase]={'source':str(p.relative_to(root)),'sourceSHA256':h(p)}
  if phase=='day':
   old=Image.open(BytesIO(subprocess.check_output(['git','show',f'{base}:{p.relative_to(root)}'],cwd=root)))
   prev=out/f'{n}-before.webp';crop(old.convert('RGB'),box).save(prev,lossless=True)
   row['images'][phase]['before']=[str(prev.relative_to(root)),h(prev)]
  for option,img in [('plain',exp),('marked',mark(exp.copy(),box,row['points']))]:
   q=out/f'{n}-{phase}-{option}.webp';img.save(q,lossless=True)
   row['images'][phase][option]=[str(q.relative_to(root)),h(q)]
(e/'r4-joint-views.json').write_text(json.dumps({'frameSource':'Three.js offline render 1280x800; identical visit cameras, 2x reading crops, model annotation only','baseline':base,'views':pose},ensure_ascii=False,indent=2)+'\n')
