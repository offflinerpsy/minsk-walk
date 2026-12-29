"""Three-panel record: source photograph and identical unlabelled in-game camera v1 before/after."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import hashlib,sys,json
root=Path(__file__).resolve().parents[1]
baseline=Path(sys.argv[1]).resolve()
out=root/'docs/evidence/kupala-museum'
photo=root/'public/gallery/kupala-museum-2.jpg'
raw=(baseline/'public/visits/kupala-museum-1.webp',root/'public/visits/kupala-museum-1.webp')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(raw[0])!=sha(raw[1]),'R3 renderer did not replace the original facade image'
data=['data/visit-kupala-museum.json']
a=json.loads((baseline/data[0]).read_text())['views'][0]['pose']
b=json.loads((root/data[0]).read_text())['views'][0]['pose']
assert a==b
im=Image.new('RGB',(1700,461),'#162727'); draw=ImageDraw.Draw(im)
font=lambda n:ImageFont.truetype('DejaVuSans.ttf',n)
draw.text((16,13),'№78 · Фасад с аллеи: прямое фото и один и тот же ракурс игры',font=font(25),fill='#ffefd6')
records=[('Gruszecki, 06.2010 · CC0',photo),('ff87fdf: прежний фасад',raw[0]),('R3: фактическая новая сцена',raw[1])]
for i,(h,p) in enumerate(records):
 x=16+i*565;draw.text((x,56),h,font=font(19),fill='white')
 pic=Image.open(p).convert('RGB');pic.thumbnail((543,306))
 im.paste(pic,(x+(543-pic.width)//2,87+(306-pic.height)//2))
draw.text((16,415),'Фото ближе к двери; сравниваются архитектурные детали, не совпадение объективов. Два игровых кадра: одна камера, без меток.',font=font(18),fill='#d6e2dc')
im.save(out/'facade-before-after-r3.jpg',quality=91,optimize=True)
audit={'photo':'https://commons.wikimedia.org/wiki/File:Museum_of_Kupala.JPG','date':'2010-06','license':'CC0','photoSHA256':sha(photo),'baseGit':'ff87fdf813921b56287660f054a05236bf51fdec','poseBoth':a,'baselineInGameSHA256':sha(raw[0]),'candidateInGameSHA256':sha(raw[1]),'photoPosition':'Front-on archival reference, nearer to the entrance, not the same pose.','pairedEvidenceSHA256':sha(out/'facade-before-after-r3.jpg')}
(out/'facade-before-after-r3.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
