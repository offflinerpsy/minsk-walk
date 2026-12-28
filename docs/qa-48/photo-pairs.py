"""Only produces the review sheets/manifest from the actual committed stills; no renderer."""
import hashlib,json,math
from pathlib import Path
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[2];pack=root/'docs/qa-48';out=pack/'pairs';out.mkdir(exist_ok=True)
digest=lambda file:hashlib.sha256(file.read_bytes()).hexdigest()
visit=json.loads((root/'data/visit-bridge.json').read_text())
files=[]
for i,view in enumerate(visit['views'],1):
 photo=root/'public'/(view.get('compareCrop') or view['match'])
 day=root/'public/visits'/f'bridge-{i}.webp';night=root/'public/visits'/f'bridge-{i}-night.webp'
 images=[photo,day,night]
 rec={'angle':i,'pose':view['pose'],'match':view['match'],'comparison':str(photo.relative_to(root)),'files':{}}
 outSheet=Image.new('RGB',(1152,267),'#172326'); draw=ImageDraw.Draw(outSheet)
 for j,(name,x) in enumerate(zip(['PHOTO / REFERENCE','RENDER / DAY','RENDER / NIGHT'],images)):
  im=Image.open(x).convert('RGB')
  rec['files'][str(x.relative_to(root))]={'sha256':digest(x),'size':im.size}
  im.thumbnail((380,236))
  outSheet.paste(im,(j*384+(384-im.width)//2,(237-im.height)//2))
  draw.text((8+384*j,248),f'{i:02d} / {name}',fill='#f2f0e6')
 outSheet.save(out/f'bridge-{i}.jpg',quality=90,optimize=True)
 files.append(rec)
(pack/'logs/asset-manifest.json').write_text(json.dumps(files,indent=2,ensure_ascii=False)+'\n')
