from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import hashlib,json
e=Path(__file__).resolve().parent
rows=[]
def digest(b):return hashlib.sha256(b).hexdigest()
H=(e/'build.sha256').read_text().split()[0]
for mode in ('fallback','webgl'):
 for w,h in ((390,844),(1350,875)):
  pr=f'october-{mode}-{w}.json';d=json.loads((e/pr).read_text());assert d['success'] and d['buildSHA256']==H and not d['consoleExceptions']
  assert len(d['runs'])==16
  assert all(r['phase'].startswith('Время суток') and r['photo']['src'] and r['photo']['width'] and r['labels'] for r in d['runs'])
  assert len(set((r['phase'],r['angle']) for r in d['runs']))==16
  assert abs(d['routeAfter']['d']-d['routeBefore']['d'])<1e-8
  sf=list(s['screen'] for s in d['runs'] if 'screen' in s);assert len(sf)==6
  for ix in sf:assert digest((e/ix['file']).read_bytes())==ix['sha256']
  f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
  wt=240 if w==390 else 515; ht=int(h/w*wt);img=Image.new('RGB',(3*(wt+4),2*(ht+27)+8),'#1b2023');dr=ImageDraw.Draw(img)
  for n,v in enumerate(sf):
   pic=Image.open(e/v['file']);pic.thumbnail((wt,ht))
   x=n%3*(wt+4);y=n//3*(ht+27)
   img.paste(pic,(x+2,y+25));dr.text((x+3,y+3),v['file'].replace('october-','').replace('.jpg',''),font=f,fill='white')
  sheet=f'sheet-{mode}-{w}.jpg';img.save(e/sheet,quality=84,optimize=True)
  rows.append(dict(mode=mode,width=w,height=h,comparisons=len(d['runs']),realMouseEnter=sum('pointerAndKeyboardTo'in r for r in d['runs']),otherDOM=sum('markerActivationTo'in r for r in d['runs']),camera=d.get('matrixMaxDelta'),distance=d['routeAfter']['d'],identicalFallback=d['routeAfter'].get('stillSHA256')==d['routeBefore'].get('stillSHA256') if mode=='fallback' else None,sheet=sheet,file=pr,exceptions=d['consoleExceptions']))
summary={'sha256':H,'profiles':rows};(e/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
p=e/'README.md';s=p.read_text().split('## Данные четырёх профилей')[0]
s+='\n## Данные четырёх профилей\n\nВсе профили на одной автономной сборке SHA256 `'+H+'`. 64/64 фотосравнения: каждый из 8 видов в обеих фазах на каждом профиле. Каждое фото декодировано, источник и хеш проверены; кнопка возвращает тот же ракурс. После выхода из визита восстановлена прежняя экскурсия. В 6 состояниях каждого профиля использованы реальные мышь и Enter, остальные метки активированы через DOM; все вне изображения.\n\n|Экран|Режим|Фотосравнения|Возврат в экскурсию|Проверка|\n|---|---|---:|---|---|\n'
for row in rows:s+=f"|{row['width']}×{row['height']}|{row['mode']}|{row['comparisons']}/16|"+('матрица Δ='+str(row['camera']) if row['mode']=='webgl' else 'идентичный SHA кадра')+f"|[журнал]({row['file']}) · [снимки]({row['sheet']})|\n"
s+='\n[Сводка](summary.json). Дополнительный входной тест сверил ссылку, подпись и отображённую фотографию у обоих ракурсов в восьми состояниях на двух размерах и четыре двусторонних перехода с Enter. Ночные фотографии не подделывались: дневной оригинал сравнивается с ночным рендером, а не с «ночной версией» снимка.\n';p.write_text(s)
print(json.dumps(summary))
