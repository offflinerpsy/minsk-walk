"""Summarize exact day/night render bytes and make a cropped comparison guide.
Original, unmarked 1280x800 technical renders remain separate."""
import json,hashlib
from pathlib import Path
from PIL import Image,ImageChops,ImageDraw,ImageFont

root=Path(__file__).resolve().parents[1];e=root/'docs/evidence/gorky-wheel'
out=e/'r5-technical';names=['plaque-profile','plaque-oblique']
angles=json.loads((e/'r5-plaque-cameras.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',18)
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
rows=[]; diff=[]
for n in names:
 for sep in ['','-night']:
  k=n+sep
  images=[]
  for mode in ['before','after']:
   p=out/mode/(k+'.webp');im=Image.open(p).convert('RGB')
   assert im.size==(1280,800);images.append(im)
   rows.append({'pose':n,'phase':'night' if sep else 'day','source':mode,'path':str(p.relative_to(root)),'sha256':h(p),'pixels':list(im.size)})
  # Frame centre is the exact same location (+5.04m on shaft). Tight centred
  # crops report the changed pixel count but geometry, not pixels, certifies
  # the positive overlap of the surfaces.
  box=(449,246,831,554);left,right=[i.crop(box) for i in images]
  changed=sum(1 for pixel in ImageChops.difference(left,right).getdata() if max(pixel)>=12)
  assert changed>0,(k,'new shape not discernible')
  contact_sheet=Image.new('RGB',(776,356),'#12191e')
  contact_sheet.paste(left,(0,39));contact_sheet.paste(right,(394,39))
  d=ImageDraw.Draw(contact_sheet);d.text((11,7),'До · зазор',font=font,fill='#ffe8c4');d.text((405,7),'После · тот же вид',font=font,fill='#ffe8c4')
  vis=out/(k+'-compare.jpg');contact_sheet.save(vis,quality=92,optimize=True)
  detail=(611,347,669,453)
  close=Image.new('RGB',(486,472),'#12191e')
  for xx,img in zip((4,250),images):
   region=img.crop(detail).resize((232,424),Image.Resampling.NEAREST)
   close.paste(region,(xx,40))
  d=ImageDraw.Draw(close);d.text((10,8),'До · шов ×4',font=font,fill='#ffe8c4');d.text((254,8),'После · шов ×4',font=font,fill='#ffe8c4')
  seam=out/(k+'-seam.jpg');close.save(seam,quality=95,optimize=True)
  diff.append({'pose':n,'phase':'night' if sep else 'day','unchangedViewCropXYXY':box,'changedPixelsAt12RGB':changed,
   'path':str(vis.relative_to(root)),'sha256':h(vis),'zoomedSeam':{'sourceBox':detail,'enlargement':4,'path':str(seam.relative_to(root)),'sha256':h(seam)}})
(e/'r5-technical-frames.json').write_text(json.dumps({
 'method':'Actual offline Three.js scene renders at unchanged fixed QA-only cameras. WebP originals beside unchanged-framing reading sheets. No exposure or scene edits.',
 'baseline':'be6dfbca22ba9eaafb2440ae08aa2d03aa01e56c','technicalPoses':angles,'frames':rows,'comparisons':diff},ensure_ascii=False,indent=2)+'\n')
