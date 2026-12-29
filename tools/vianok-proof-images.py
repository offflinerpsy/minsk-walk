"""Pair the licensed on-disk photograph with real canvas exports. No scraped images."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageOps,ImageStat,ImageChops
import json,hashlib
p=Path(__file__).resolve().parents[1]; out=p/'docs/proof-77/pairs';out.mkdir(exist_ok=True)
v=json.loads((p/'data/visit-vianok-fountain.json').read_text()); reg={r['file']:r for r in json.loads((p/'docs/proof-77/photo-register.json').read_text())}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14); title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',19)
labels=['Ось аллеи: исторический снимок снят ближе, юго-западнее.',
 'Кромка и направление дуг; положение камеры не идентично.',
 'Скульптуры за левой границей открытого фрагмента; полный оригинал по ссылке.',
 'Открытый общий вид, обратная сторона неточна. Закрытая фотодеталь по ссылке.',
 'Открытый общий ориентир со стрелкой. Поднятый венок крупно по ссылке автора.',
 'Сопоставимы дуги и борт; направления съёмки на проспект различны.',
 'В обоих кадрах дорожка, исторический снимок не доказывает ту же позицию.']
def drawimg(canvas,path,box):
 im=Image.open(path).convert('RGB');im.thumbnail((box[2],box[3]),Image.Resampling.LANCZOS);canvas.paste(im,(box[0]+(box[2]-im.width)//2,box[1]+(box[3]-im.height)//2));return list(im.size)
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
receipts=[];sheet=Image.new('RGB',(750,7*129),(242,240,234));sd=ImageDraw.Draw(sheet)
for i,view in enumerate(v['views'],1):
 photo=p/'public'/view['match'];meta=reg['public/'+view['match']];main=p/'public/visits'/f'vianok-fountain-{i}.webp';off=main.with_name(main.stem+'-still.webp')
 receipt={'view':i,'reference':v['sources'][view['reference']]['url'],'matchPhoto':meta['original'],'license':meta['license'],'author':meta['author'],'date':meta['date'],'photoSHA256':sha(photo),'render':{}}
 canvas=Image.new('RGB',(960,632),(236,232,221));d=ImageDraw.Draw(canvas);d.text((16,8),f'{i:02d} / {view["title"]}',font=title,fill='#253532');d.text((18,37),labels[i-1],font=font,fill='#46534d')
 drawimg(canvas,photo,(5,72,470,256));drawimg(canvas,main,(485,72,470,256));d.text((13,334),f'{meta["author"]} · {meta["date"]} · {meta["license"]}',font=font,fill='#1d332c');d.text((493,334),'Сборка · день · струи включены',font=font,fill='#1d332c')
 for ix,(tag,name) in enumerate([('day',main),('dusk',main.with_name(main.stem+'-dusk.webp')),('night',main.with_name(main.stem+'-night.webp')),('off',off)]):
  receipt['render'][tag]=sha(name)
  a=Image.open(name);luma=ImageStat.Stat(a.convert('L'));receipt[tag+'LumaMean']=round(luma.mean[0],2)
  drawimg(sheet,name,(ix*176,129*(i-1),175,108));sd.text((ix*176+3,129*(i-1)+106),f'{i} / {tag}',font=font,fill='#24392e')
 for ix,(fn,tx) in enumerate([(main.with_name(main.stem+'-dusk.webp'),'Сумерки'),(main.with_name(main.stem+'-night.webp'),'Ночь'),(off,'Струи выключены')]):
  drawimg(canvas,fn,(6+ix*318,375,314,196));d.text((13+ix*318,573),tx,font=font,fill='#1d332c')
 d.text((14,610),'Положение камер, первоисточники, ограничения и внешние крупные планы: docs/vianok-fountain.md',font=font,fill='#46534d')
 # Compare running/still from the same final camera, phase and frozen animation time.
 for state,pathA,pathB in [('dayWater',main,off),('nightWater',main.with_name(main.stem+'-night.webp'),main.with_name(main.stem+'-still-night.webp')),('dayToNight',main,main.with_name(main.stem+'-night.webp'))]:
  da=ImageChops.difference(Image.open(pathA).convert('RGB'),Image.open(pathB).convert('RGB'));hist=da.convert('L').histogram();receipt[state+'PixelsAbove8']=sum(hist[9:]);receipt[state+'SourcePixels']=sum(hist);receipt[state+'MeanAbsRGB']=list(map(lambda x:round(x,4),ImageStat.Stat(da).mean))
 filename=f'{i:02d}.jpg';canvas.save(out/filename,quality=80,optimize=True);receipt['pair']=filename;receipts.append(receipt)
sheet.save(out/'contact.jpg',quality=80,optimize=True);(out/'index.json').write_text(json.dumps(receipts,ensure_ascii=False,indent=2)+'\n')
