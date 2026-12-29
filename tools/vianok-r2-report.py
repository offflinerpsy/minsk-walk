from pathlib import Path
import json,hashlib,re
root=Path(__file__).resolve().parents[1];p=root/'docs/proof-77';r=p/'r2'
def get(f):return json.loads((p/f).read_text())
def link(f,label):
 assert (r/f).is_file(),f
 return f'[{label}]({f})'
b=get('build-receipt.json');h=b['offline']['sha256'];gs=(root/'dist/index.html').read_bytes()
assert hashlib.sha256(gs).hexdigest()==h and len(gs)==b['offline']['bytes']
assert b['publishedIndexBefore']==b['publishedIndexAfter']
t=(p/'npm-test.log').read_text();n=int(re.search(r'ℹ pass (\d+)',t)[1]);assert n==int(re.search(r'ℹ tests (\d+)',t)[1])
rays=get('anchor-rays-r2.json')['receipts'];assert len(rays)==5 and all(x['targetToHitMetres']<.000001 for x in rays)
manifest=get('capture-manifest.json')['frames'];assert len(manifest)==65 and all(hashlib.sha256((root/x['path']).read_bytes()).hexdigest()==x['sha256'] for x in manifest.values())
rows=[
 '# №77 · Доказательства после замечаний к Draft PR №92','',
 f'Проверенный HTML: `{h}`, {len(gs):,} байт. Базовый коммит Draft: `d0e50dc8c7e4cbdee86f4aa237ee413e0e1f0877`. [Тесты: {n}/{n}](../npm-test.log) · [Сборка](../npm-build.log) · [исходный index.html не изменился](../build-receipt.json).','',
 '[Первые пересечения пяти лучей](../anchor-rays-r2.json): поднятый венок, ближайшая гранитная кромка и низкая фигура. Погрешность координат в модели не более '+format(max(x['targetToHitMetres'] for x in rays)*1e6,'.3f')+' мкм. Это не замер физических деталей.','',
 '| Профиль | 5 целей с водой + 5 без воды | Цепочка «Венок → сравнение → назад» | Фото видов 3 / 4 / 5 | Возврат к маршруту |','|---|---|---|---|---|',
]
minimum=100.
for mode in ['webgl','fallback']:
 for w in [390,1350]:
  f=f'browser-{mode}-{w}.json';a=get('r2/'+f);points=a['waterMarkerProof']
  assert a['buildSHA256']==h and a['mapStops']==5 and a['wreathToPairAndBack'] and a['lostContexts']==0 and not a['errors']
  assert len(points)==10 and sum(d['jets'] for d in points)==5 and len(a['cameras'])==7
  m=min(d['contrastOnWhite'] for d in points);assert m>=4.5
  minimum=min(minimum,m)
  u,v=a['routeReturn'];assert u['distance']==v['distance'] and u['dir']==v['dir']
  assert a['matrixMaxDelta']==0 if mode=='webgl' else len(a['allStaticStates'])==42
  mark=' · '.join(link(x['screenshot'],str(x['view'])+'→'+str(x['to'])+('+' if x['jets'] else '−')) for x in points)
  photos=' / '.join(link(x['annotatedPhoto'],str(x['angle'])) for x in a['cameras'][2:5])
  rows+=[f'| {w}×{a["height"]} {mode} | {mark} | '+link(a['wreathToPairScreenshot'],'сравнение')+f' | {photos} | '+link(f,'40,841798660 м; та же камера' if mode=='webgl' else '40,841798660 м; то же направление')+' |']
rows+=['',f'40 из 40 переходов с меток активированы реальным касанием (эмуляция) либо фокусом и Enter. Минимальный контраст <strong>{minimum:.2f}:1</strong> на светлой подложке. Обе матрицы WebGL совпали с исходными. В каждом из двух профилей без WebGL декодированы все 42 состояния. В JSON также есть снимки семи ракурсов днём и ночью, карта и полные параметры камеры.','',
'[Реальные неподменённые кадры 3D-модели](../capture-manifest.json) остались попиксельно прежними. Трогали указатели и фотосравнение, не геометрию. Новые снимки программы по ссылкам в таблице.','',
'[Семь фотопар](../pairs/index.json) · [Внешние оригиналы, лицензии, SHA-256 и границы сопоставления](../photo-angles-r2.json) · [Журнал WebGL](../r2-webgl.log) · [Журнал без WebGL](../r2-fallback.log).',
'В автономном фото оставлен только полный общий кадр Наталии Семёновой, без обрезки и ретуши. Указатели поставлены на видимые фигуры и венок. Крупные планы открываются из источников. В виде 4 фото FindIt подтверждает положение фигур справа и их наложение, но его точный азимут и северная точка съёмки не подтверждены.']
(r/'README.md').write_text('\n'.join(rows)+'\n')
