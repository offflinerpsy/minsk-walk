"""Contact sheets only. Original unmodified WebGL frames remain alongside."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, hashlib
root=Path(__file__).resolve().parents[1]
out=root/'docs/evidence/gum55-r2'
fontpath='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def font(n): return ImageFont.truetype(fontpath,n)
def place(canvas,src,xy):
    with Image.open(src) as im:
        assert im.size==(1280,800)
        canvas.paste(im.convert('RGB').resize((512,320),Image.Resampling.LANCZOS),xy)
names=[('rear-straight','Дальний торец · прямо'),('rear-oblique','Дальний торец · наискосок'),('front-straight','У проспекта · прямо'),('front-oblique','У проспекта · наискосок')]
for phase,phase_ru in [('day','день'),('night','ночь')]:
    sheet=Image.new('RGB',(1072,1548),(242,240,234));pen=ImageDraw.Draw(sheet)
    pen.text((16,10),'ГУМ  /  граница каменного пояса',font=font(29),fill='#192c2a')
    pen.text((16,52),'До исправления',font=font(20),fill='#374540')
    pen.text((544,52),'После исправления   ·   '+phase_ru,font=font(20),fill='#374540')
    for n,(slug,label) in enumerate(names):
        y=86+n*358
        pen.text((16,y),label,font=font(17),fill='#192c2a')
        for x,state in [(16,'before'),(544,'after')]:
            place(sheet,out/state/(slug+'-'+phase+'.webp'),(x,y+30))
    sheet.save(out/f'pairs-{phase}.jpg',quality=86,optimize=True)
checks={}
for state in ['before','after']:
    frames={}
    for f in sorted((out/state).glob('*.webp')):
        with Image.open(f) as im:
            assert im.size==(1280,800)
            frames[f.name]={'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'bytes':f.stat().st_size,'size':list(im.size)}
    assert len(frames)==12
    checks[state]=frames
(out/'frame-manifest.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2)+'\n')
# Negative control: the two contextual cameras do not move when only navigation
# is fixed, so both of their day/night renders must remain identical.
from PIL import ImageChops, ImageStat
equal={}
for name in sorted(checks['before']):
    a=Image.open(out/'before'/name).convert('RGB');b=Image.open(out/'after'/name).convert('RGB')
    diff=ImageChops.difference(a,b);same=not bool(diff.getbbox())
    assert same==('-context-' in name),name
    equal[name]={'samePixels':same,'meanAbsoluteRGB':[round(v,4) for v in ImageStat.Stat(diff).mean]}
(out/'pixel-comparisons.json').write_text(json.dumps(equal,indent=2)+'\n')
