"""Cross-check screenshots of the built visit rather than treating a night URL as a rendered night."""
import hashlib,itertools,json,sys
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
p=Path('docs/coverage79/r2-proof')
pairs=[]
for size,kind in itertools.product((390,1350),('fallback','webgl')):
 tag=f'after-{size}-{kind}'
 day=p/(tag+'-day.jpg');night=p/(tag+'-night.jpg')
 if not day.exists() or not night.exists():continue
 a=Image.open(day).convert('RGB');b=Image.open(night).convert('RGB');assert a.size==b.size==(size,844 if size==390 else 875)
 w,h=a.size;box=(round(w*.20),round(h*.15),round(w*.75),round(h*.50))
 a=a.crop(box).convert('L');b=b.crop(box).convert('L');dist=ImageChops.difference(a,b);hist=dist.histogram();d=ImageStat.Stat(a).mean[0];n=ImageStat.Stat(b).mean[0]
 pairs.append(dict(profile=tag,crop=box,lumaDay=round(d,2),lumaNight=round(n,2),percentDifferenceAbove10=round(100*sum(hist[11:])/sum(hist),2),daySHA256=hashlib.sha256(day.read_bytes()).hexdigest(),nightSHA256=hashlib.sha256(night.read_bytes()).hexdigest()))
 assert pairs[-1]['percentDifferenceAbove10']>5 and d>n, pairs[-1]
(p/'paired-frames.json').write_text(json.dumps(pairs,indent=2)+'\n')
for v in pairs:print(v['profile'],v['lumaDay'],v['lumaNight'],v['percentDifferenceAbove10'])
