"""Build a faithful contact sheet for the label-free early R2 ground-review clip."""
from hashlib import sha256
from math import hypot
import json,os,re,subprocess
from pathlib import Path
from PIL import Image,ImageOps,ImageChops
root=Path(__file__).resolve().parents[1]
out=root/os.environ.get('KUPALA_EVIDENCE','docs/evidence/kupala-park-r2')/'ground'
parent='9e5e41655fd72eadd4f54f912639deb0b22a6c0a'
digest=lambda q:sha256(q.read_bytes()).hexdigest()
old=json.loads(subprocess.check_output(['git','show',parent+':data/visit-kupala-park.json'],cwd=root))
new=json.loads((root/'data/visit-kupala-park.json').read_text())
pose=old['views'][5]['pose'];assert pose==new['views'][5]['pose']
movie=out/'path-turn.mp4';seq=json.loads((out/'continuous-poses.json').read_text())
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',str(movie)]))['streams']
assert len(probe)==1 and probe[0]['codec_type']=='video' and probe[0]['nb_read_frames']=='32'
assert probe[0]['r_frame_rate']=='12/1' and len(seq)==32 and all(n['pose'][2]==1.77 for n in seq)
dist=[hypot(a['pose'][0]-b['pose'][0],a['pose'][1]-b['pose'][1]) for a,b in zip(seq,seq[1:])]
assert max(dist)<=.12500001 and min(dist)>.10
f0=out/'before-view-6.webp';f1=out/'after-view-6.webp'
with Image.open(f0) as base,Image.open(f1) as after,Image.open(root/'public/gallery/kupala-bench.jpg') as ref:
 assert base.size==after.size==(1280,800)
 assert f0.read_bytes()==subprocess.check_output(['git','show',parent+':public/visits/kupala-park-6.webp'],cwd=root)
 assert f1.read_bytes()==(root/'public/visits/kupala-park-6.webp').read_bytes()
 d=ImageChops.difference(base.convert('RGB'),after.convert('RGB'))
 g=d.crop((190,394,1090,800))
 changer=lambda obj:sum(1 for pixel in obj.getdata() if max(pixel)>12)
 c=Image.new('RGB',(960,220),'#172226')
 for i,img in enumerate([ref,base,after]):
  tile=ImageOps.contain(img.convert('RGB'),(314,215));c.paste(tile,(i*320+(320-tile.width)//2,(220-tile.height)//2))
 c.save(out/'photo-before-after.jpg',quality=89)
 data={'photo':'https://commons.wikimedia.org/wiki/File:Park_Janki_Kupaly_(Minsk)_p04.jpg','credit':'Homoatrox, 2019-11-16 14:05, CC BY-SA 3.0','photoNote':'Front-side park bench and masonry reference. No GPS; correspondence is side and type of view, not an assertion that the photograph uses the exact same station. Ancient or recent paving styles were not inferred from this 2019 photograph.','sheetOrder':['open side reference 2019','prior Draft RAW scene','after RAW scene'],'beforeParent':parent,'identicalBeforeAfterProjection':pose,'beforeByteSHA256':digest(f0),'afterByteSHA256':digest(f1),'differentPixelsThreshold12':changer(d),'differentPixelsGroundCropThreshold12':changer(g),'motion':{'file':movie.name,'sha256':digest(movie),'size':[probe[0]['width'],probe[0]['height']],'fps':12,'frames':32,'audioTracks':0,'firstRouteMetres':seq[0]['metres'],'lastRouteMetres':seq[-1]['metres'],'maxXZStepMetres':max(dist),'capture':'32 adjacent modeled poses with the actual renderer, observer height 1.77m, 12° down, no UI, captions, retouch or interpolation.'}}
(out/'verification.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
print(data['motion'],data['differentPixelsGroundCropThreshold12'])
