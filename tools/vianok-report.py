"""Index only verified, cross-matched, real frames. Refuse to call a missing profile complete."""
from pathlib import Path
import hashlib, re, json, math
root=Path(__file__).resolve().parents[1];p=root/'docs/proof-77';get=lambda name:json.loads((p/name).read_text())
build=get('build-receipt.json');h=build['offline']['sha256'];assert build['publishedIndexBefore']==build['publishedIndexAfter']
tests=(p/'npm-test.log').read_text();n=int(re.search(r'(?:ℹ |# )tests (\d+)',tests).group(1));passed=int(re.search(r'(?:ℹ |# )pass (\d+)',tests).group(1));assert n==passed
manifest=get('capture-manifest.json');assert len(manifest['frames'])==65
for item in manifest['frames'].values():assert hashlib.sha256((root/item['path']).read_bytes()).hexdigest()==item['sha256'],item
directions=[];measure=get('measurements.json')['views'];pairs=get('pairs/index.json');assert len(pairs)==7;load=get('cold-load.json')
def link(f,t=None):
 assert (p/f).is_file(),f
 return f'[{t or f}]({f})'
rows=['# №77 · Доказательства из окончательной сборки','',
f'Один автономный HTML во всех четырёх режимах: `{h}`, {build["offline"]["bytes"]:,} байт. {n}/{n} тестов. [Журнал тестов](npm-test.log) · [Журнал сборки](npm-build.log) · [контроль исходного index.html](build-receipt.json).','',
'## Проверки посетителя','',
'| Режим | Открытие, мс¹ | Все метки, пары и возврат | Полноразмерные кадры: день / ночь |','|--|--:|--|--|']
for k in ['webgl','fallback']:
 for w in [390,1350]:
  name=f'browser-{k}-{w}.json';r=get(name);assert r['buildSHA256']==h and len(r['cameras'])==7 and not r['errors'] and r['lostContexts']==0 and r['mapStops']==5 and r['search']==['Венок','Вянок']
  a,b=r['routeReturn']; assert a['distance']==b['distance'] and a['dir']==b['dir']
  if k=='webgl':assert len(r['normalSpeedForwardAndBack'])==2 and r['matrixMaxDelta']<0.003 and all(q['poseDeltaXZ']<.03 for q in r['cameras'])
  if k=='webgl':
   for c,m in zip(r['cameras'],measure):
    mat=c['viewMatrix'];actual=math.degrees(math.atan2(-mat[2],mat[10]))%360;err=abs((actual-m['bearing_deg']+180)%360-180);assert err<.005
    directions.append({'width':w,'view':c['angle'],'actualDeg':actual,'plannedDeg':m['bearing_deg'],'absoluteDeltaDeg':err})
  else:assert len(r['fallbackWalkBothDirections'])==8 and len(r['allStaticStates'])==42
  both=' · '.join(link(q['dayScreenshot'],str(q['angle'])+'Д')+'/'+link(q['nightScreenshot'],'Н') for q in r['cameras'])
  meta=link(name,'Протокол')+' · '+link(r['mapScreenshot'],'карта')+' · '+link(r['cameras'][1]['pairUI'],'фотопара')+' · '+link(r['screens'][1],'закат')
  rows += [f'| {w}×{r["height"]}, {k} | {r["timeToAppReady_ms"]} | {meta} | {both} |']
rows+=['','¹ Запуск новой копии Chromium на общей машине; это не прогноз скорости реального телефона. Мобильный размер и касание эмулированы. В WebGL проверено движение 1× в обе стороны и восстановление матрицы после поворота головы. Без WebGL посетитель идёт по статичным остановкам, а не плавно движущейся 3D-сцене. Дополнительно без WebGL декодировано по 42 комбинации режима струй, света и положения в каждом размере.','',
'## Содержимое, геометрия и нагрузка','',
'[Семь сравнений с оригинальными фото](pairs/index.json) · [контактный лист](pairs/contact.jpg) · [65 кадров, размеры и контрольные суммы](capture-manifest.json) · [упрощённая вода](low-on.webp) / [без струй](low-off.webp).','',
'[Привязка к карте и обход](measurements.json) · [запас до деревьев и скамей](corridor.json) · [геометрические тесты](geometry-tests.txt) · [карта и её версия](osm-way.json) · [фото, лицензии и обработка](photo-register.json) · [проверенные фрагменты видео](video-observations.json).','',
f'[Сравнение размеров сборок и трёх холодных запусков каждой версии](cold-load.json): на том же Chromium, том же месте, при выключенном WebGL медианы {load["medianMs"]["before"]} → {load["medianMs"]["after"]} мс; разница размеров {load["byteDelta"]:+,} байт. Это загрузка всего приложения до панели, не FPS. [Отдельная оценка геометрии](load.json): +10 пакетов отрисовки, +14 944 треугольника, +525 760 байт массивов, включая отражение.','',
'Оригиналы крупных планов, для которых право на републикацию не установлено, доступны по внешним ссылкам. Локальные указатели не подменяют отсутствующую фотографию с точно той же позиции.']
assert len(directions)==14
(p/'camera-bearings.json').write_text(json.dumps(directions,indent=2)+'\n')
rows += ['','[Проверенная ориентация всех 14 камер WebGL](camera-bearings.json): максимальная разница с направлением проектного ракурса '+format(max(x['absoluteDeltaDeg'] for x in directions),'.7f')+'° (значение получено из итоговых матриц отрисовки, не из события нажатия).']
(p/'README.md').write_text('\n'.join(rows)+'\n')
