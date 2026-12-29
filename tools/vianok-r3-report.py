"""Complete the R3 review only after all four real browser profiles match the exact build."""
from pathlib import Path
import json,hashlib,re
root=Path(__file__).resolve().parents[1]
p=root/'docs/proof-77'; out=p/'r3'
read=lambda f:json.loads((p/f).read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def link(f,caption):
 assert (out/f).is_file(),f
 return f'[{caption}]({f})'
b=read('build-receipt.json');h=b['offline']['sha256'];fn=root/'dist/index.html'
assert h==sha(fn) and fn.stat().st_size==b['offline']['bytes']
assert b['publishedIndexBefore']==b['publishedIndexAfter']
t=(p/'npm-test.log').read_text();n=int(re.search(r'ℹ pass (\d+)',t)[1]);assert n==int(re.search(r'ℹ tests (\d+)',t)[1])
frames=read('r3/capture-manifest-r3.json')['frames']
assert len(frames)==82
assert all(sha(root/x['path'])==x['sha256'] and (root/x['path']).stat().st_size==x['bytes'] for x in frames.values())
case=read('clearances-r3.json'); rays=read('anchor-rays-r3.json')['receipts'];hand=read('r3/hand-contacts.json')['hands']; walk=read('r3/continuous-mesh-walk.json')
assert len(rays)==5 and max(v['targetToHitMetres'] for v in rays)<1e-6
assert len(hand)==4 and max(v['nearestVertexToSurfaceMetres'] for v in hand)<.002
assert walk['frames']==145 and not walk['audio']
assert all(x['after']['visibleAboveBottomControl']>=80 and x['before']['visibleAboveBottomControl']==0 for x in case['cases'])
txt=['# №77 · Фонтан «Вянок» · R3','',
     f'Окончательный HTML: `{h}`, {fn.stat().st_size:,} байт. Родитель Draft #92: `bb24fb4e1d04c704391c79aca699dffde2a7aa78`. [Все {n} тестов](../npm-test.log) · [сборка](../npm-build.log) · [проверка неизменности index.html](../build-receipt.json).','',
     '1. [Чистые профили исходной сетки](clean-mesh-profiles.jpg). Низкая фигура наклоняется к воде и держит вынесенный венок; у обеих различаются согнутые ноги, руки, пряди и камни. [Четыре кисти](hand-contacts.json) находятся в пределах 1,83 мм от соответствующего венка в модели.',
     '2. [Непрерывное кольцо по фактическим координатам маршрута](continuous-mesh-walk.webm): 145 перспективных кадров, без звука, воды и меток; ускоренная инспекция сетки, **не** запись полного города. [13 кадров настоящего WebGL по порядку](walk-ring-contact.jpg) показывают тот же путь со струями. [4 002 шага, 720/720 заходов в чашу блокируются](../measurements-r3.json).',
     '3. [Сравнения: борт](before-after-2.jpg) · [3](before-after-3.jpg) · [4](before-after-4.jpg) · [5](before-after-5.jpg). Для 3–5 до/после совпадает камера; ниже актуальные виды без струй, со струями и ночью. [Хеши оригиналов и сопоставление](frame-pairs.json). [82 реальных рендера](capture-manifest-r3.json), все файлы проверены.',
     '4. [Пять первых попаданий по мешам](../anchor-rays-r3.json) · [расстояния и проекция кромки](../clearances-r3.json). В обоих размерах вместо нуля в ближней полосе видны 89 граней (48 верхнего скоса и 41 лицевой стороны), полоса на 52–63% высоты картинки. Подпись перенесена в панель также в фотосравнении. 5 900 коротких двунаправленных лучей не пересекают бронзу и камни; нижняя оценка непрерывного зазора от смоделированных струй ≥ 0,524 м.','',
     '| Профиль | Борт · фото | Чистые виды 3 / 4 / 5, день · ночь | Возврат |',
     '|---|---|---|---|']
for m in ['webgl','fallback']:
 for w in [390,1350]:
  fi=f'browser-{m}-{w}.json';j=read('r3/browser/'+fi)
  assert j['buildSHA256']==h and not j['errors'] and not j['lostContexts']
  assert j['wreathToPairAndBack'] and j['mapStops']==5 and len(j['waterMarkerProof'])==10 and len(j['cameras'])==7
  assert len(j['cleanSculptures'])==6 and all(x['titleNotOnStone'] and x['independent'] for x in [j['rimCheck']['scene'],j['rimCheck']['photo']])
  u,v=j['routeReturn'];assert u['distance']==v['distance'] and u['dir']==v['dir']
  assert j['matrixMaxDelta']==0 if m=='webgl' else len(j['allStaticStates'])==42
  rim=link('browser/'+j['rimCheck']['sceneScreenshot'],'ближняя кромка')+' · '+link('browser/'+j['rimCheck']['photoScreenshot'],'пара')
  shots=' / '.join(link('browser/'+x['screenshot'],str(x['view'])+(' вода' if x['jets'] else ' сухо')) for x in j['cleanSculptures'])+' · '+link('browser/'+j['cleanNight'],'ночь')
  txt.append(f'| {w}×{j["height"]} {m} | {rim} | {shots} | '+link('browser/'+fi,'40,8418 м; тот же взгляд' if m=='webgl' else '40,8418 м; то же направление')+' |')
txt+=['','Во всех четырёх профилях прошли пять меток с водой и пять без воды, семь сравнений, касание либо клавиатура, поворот экрана и возврат. Касание эмулируется Chromium, физические телефоны не заявлены.',
      '[Журнал WebGL](browser-webgl.log) · [Журнал без WebGL](browser-fallback.log) · [Фотоисточники и ограничения](photo-notes.json). Только исходный общий кадр в автономном сравнении; крупные планы по внешним ссылкам. Точная камера FindIt для вида 4 не установлена. Позы, кисти и опоры — интерпретация подтверждённых внешних признаков, не обмер и не слепок.']
(out/'README.md').write_text('\n'.join(txt)+'\n')
