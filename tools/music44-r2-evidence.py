"""Archive four *successful*, same-build independent CDP runs, then label prior results."""
from pathlib import Path
import hashlib,json,sys,shutil,re
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]).resolve()
ev=root/'docs/evidence/music44'; dst=ev/'r2-browser'; dst.mkdir(exist_ok=True)
hashfile=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
dist=hashfile(root/'dist/index.html')
screen=lambda name:'['+name+']('+name+')'
report=['# Повторная браузерная проверка №44','',f'Автономный файл SHA-256: `{dist}`. Chromium 159.0.8154.112, программное WebGL2 или отключённое WebGL. Во всех четырёх запусках считывались исходное и восстановленное состояние маршрута. Ссылка на экранные результаты ведёт к настоящим JPEG, не к макету.','',
'| Экран / движок | Виды день + ночь | Фотосравнения | Метки мышью / клавиатурой | Возврат к экскурсии |','|---|---:|---:|---:|---|']
entries=[]
for w,h in [(390,844),(1350,875)]:
 for mode in ['static','webgl']:
  m=source/f'music-{mode}-{w}.json'; data=json.loads(m.read_text()); assert data['buildSHA256']==dist,(m,data['buildSHA256'],dist)
  assert data['width']==w and data['height']==h and data['renderer']==mode and not data['consoleExceptions']
  runs=data['runs']; assert len(runs)==16
  assert data['routeBefore']['url']==data['routeAfter']['url'] and abs(data['routeBefore']['d']-data['routeAfter']['d'])<1e-5
  if mode=='webgl': assert data['manualDragVerified'] and data['matrixMaxDelta']<1e-5
  else: assert data['routeBefore']['stillHash']==data['routeAfter']['stillHash'] and data['routeBefore']['stillHash']
  desc='Δ матрицы '+str(data['matrixMaxDelta']) if mode=='webgl' else 'тот же SHA фотографии'
  elems=sum(bool(r.get('pointerAndKeyboardTo')) for r in runs)
  assert elems==8 and all(r['photo']['sha256'] for r in runs)
  for r in runs:
   for sc in [r.get('screen'),r['photo'].get('screen')]:
    if not sc:continue
    f=source/sc['file']; assert hashfile(f)==sc['sha256'];shutil.copyfile(f,dst/f.name)
  shutil.copyfile(m,dst/m.name)
  report.append(f"| [{w}×{h} {mode}]({m.name}) | 8 + 8 | 16 | {elems} / {elems} | {data['routeAfter']['d']} м, {desc} |")
  entries.append((w,h,mode,runs))
report+=['','## Кадры с настоящим интерфейсом и метками','','| Вид | Экран и режим | День | Ночь | Фотография сравнения |','|---:|---|---|---|---|']
for angle in [1,3,5,8]:
 for w,h,mode,runs in entries:
  day=next(r for r in runs if int(r['angle'])==angle and r['screen']['file'].startswith(f'music-{angle}-day-'))
  night=next(r for r in runs if int(r['angle'])==angle and '-night-' in r['screen']['file'])
  report.append(f"| {angle} | {w}×{h} {mode} | {screen(day['screen']['file'])} | {screen(night['screen']['file'])} | "+(screen(day['photo']['screen']['file']) if day['photo'].get('screen') else f'[фотопара](../pairs/{angle:02d}.jpg)')+' |')
report.extend(['','Для остальных четырёх углов рабочая перемотка, фото, подсказка и переход мышью / Enter отражены в журналах; пары с моделью имеются для всех восьми углов. Это не проверка на физическом телефоне и не обмер в городе.',''])
(dst/'README.md').write_text('\n'.join(report))
p=ev/'README.md';s=p.read_text().replace('[Независимая матрица браузера и полноразмерные кадры со всеми метками](browser/README.md).','[Повторная матрица точной сборки и полноразмерные кадры четырёх исправленных видов](r2-browser/README.md).')
s=re.sub(r'[0-9a-f]{64}  dist/index.html',dist+'  dist/index.html',s);s=re.sub(r'[0-9a-f]{64}  index.html',hashfile(root/'index.html')+'  index.html',s);p.write_text(s)
p=ev/'browser/README.md';s=p.read_text(); note='**Архив предыдущей сдачи.** [Текущая проверка и новые кадры →](../r2-browser/README.md)\n\n'
if not s.startswith(note):p.write_text(note+s)
print(dst,dist)
