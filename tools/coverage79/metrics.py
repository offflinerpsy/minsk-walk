"""Generate a bounded, transparent before/after comparison from genuine completed native runs."""
import hashlib,json,pathlib,sys
root=pathlib.Path('docs/coverage79');proof=root/'r2-proof'
files=[('PR97 R1',pathlib.Path(sys.argv[1])/'r2-baseline.html'),('№79',pathlib.Path('dist/index.html'))]
def meta(p):
 b=p.read_bytes()
 return f'{len(b):,} B; SHA-256 `{hashlib.sha256(b).hexdigest()}`'.replace(',',' ')
lines=['# Сравнение на одном компьютере','',*(f'* {lbl}: {meta(p)}' for lbl,p in files),'']
m=json.loads(pathlib.Path('data/coverage79/manifest.json').read_text()); size=sum(x[2] for x in m['files'])
lines+= [f"{len(m['files'])} частей городского указателя занимают {size} B в gzip. Base64, геометрия районов и код входят в конечный HTML. Загружаемых по сети карт нет.",'',
'| Сборка | Экран / режим | До разблокировки, мс | До ответа на ввод, мс | p95, мс | GPU-вызовов/кадр | V8, МиБ | Вход в городской указатель, мс | V8 с ним, МиБ |','|---|---|---:|---:|---:|---:|---:|---:|---:|']
for w in (390,1350):
 for gl in ('fallback','webgl'):
  for obj, label in [('base','PR97 R1'),('after','№79')]:
   key=f'{obj}-{w}-{gl}';path=proof/(key+'.json')
   if not path.exists():
    lines.append(f'| {label} | {w} {gl} | нет прогона | | | | | | |');continue
   o=json.loads(path.read_text()); ctrl=o.get('firstControlMs'); heap=o.get('v8UsedBytes'); openMs=o.get('atlasOpenMs'); atlasHeap=o.get('v8WithIndexBytes')
   cells=[label,f'[{w}×{844 if w==390 else 875} {gl}](r2-proof/{key}.json)',f"{o['readyMs']:.0f}",f'{ctrl:.0f}' if ctrl else '—',f"{o['p95Ms']:.1f}",f"{o['drawsPerFrame']:.1f}",f'{heap/2**20:.1f}' if heap else '—',f'{openMs:.0f}' if openMs else '—',f'{atlasHeap/2**20:.1f}' if atlasHeap else '—']
   lines+=['| '+' | '.join(cells)+' |']
lines+=['','Для каждого прогона создан новый чистый Chromium-процесс, offline=true, DPR 1, данные встроены в HTML. Колонка «до ответа» означает фактически доставленную клавишу M и видимую реакцию обычной карты от начала навигации, включая задержку драйвера. Разблокировка измерена отдельно по скрытию загрузчика. Для новой сборки отдельно измерено первое открытие дополнительного указателя до вывода количества результатов. У R1 указатель уже был; эти два столбца показывают только проверку R2.',
'','p95 — 23-е из 24 отсортированных межкадровых интервалов после разминки. Выборка мала: один запуск на версию и режим; не прогноз для физических устройств. Количество вызовов — фактически перехваченные drawArrays/drawElements и их варианты WebGL2. У Canvas2D fallback GPU-вызовов WebGL нет; это не означает отсутствие работы. Память — моментный usedSize по CDP Runtime.getHeapUsage, без принудительной сборки мусора, это не пиковый RSS и не видеопамять. Программный SwiftShader и параллельные системные задачи могут сильно влиять на время, особенно на большом экране. Повторить в нескольких холодных сериях на выделенном телефоне до решения о бюджете производительности.',
'','Кадры **-atlas** показывают выбранную точку вне сцены, **-overview** — городской охват с анклавом, **-day** и **-night** — существующую остановку Вокзал с ракурса 4; при выборе фото и возврате ракурс тот же. Прогоны в JSON включают сравнение адреса маршрута, направления и преобразования компаса до/после просмотра указателя, отдельную загрузку прямой ссылки без сети и переход из списка в опубликованный визит с возвратом. Геоданные геометрические, новых фотографий нет.']
(root/'r2-metrics.md').write_text('\n'.join(lines)+'\n')
