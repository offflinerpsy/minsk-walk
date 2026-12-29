"""Verify R3 browser receipts and the returned camera raster against healthy captures."""
import hashlib
import json
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

D = Path('docs/minsk-tiles/evidence/r3')
H = '44fa8b21fe2103208a336a96115cdd3a8c90576413a49dfd5efddfa97ef6d0f6'
ids = ('390-fallback', '1350-fallback', '390-webgl', '1350-webgl')
digest = lambda f: hashlib.sha256(Path(f).read_bytes()).hexdigest()
app = digest('dist/minsk-tiles/app.js')
assert digest('dist/index.html') == H
assert '44538666 bytes' in (D / 'npm-build.log').read_text()
tests = re.search(r'tests (\d+)\s+ℹ suites \d+\s+ℹ pass \1\s+ℹ fail 0', (D / 'npm-test.log').read_text())
assert tests
grid=json.loads((D/'recovery-grid.json').read_text())
assert grid['total']==len(grid['rows'])==180 and 0<grid['minEdgeClearanceX']<=grid['maxEdgeClearanceX']<.5
base = json.loads((D / 'repro-before.json').read_text())
assert [x['features'] for x in base] == [486, 607] and all(x['pose']['y'] is None and x['warn'] == '' for x in base)
summary = {'parent': 'c32caa267b9b1d6ec0c94998ecca82ed67899af0', 'appSHA256': app, 'standaloneSHA256': H,
           'tests': int(tests.group(1)), 'numericChecks':grid['total'], 'oldRepro': 'repro-before.json', 'profiles': {}}
doc = ['# №80 · восстановление сохранённого вида при отказе текущего тайла', '',
       'Исправление [замечания к Draft PR №95](https://github.com/offflinerpsy/minsk-walk/pull/95#issuecomment-8197007171). '
       'На прежнем HEAD при 650 м с отсутствующим tile 2 и при настоящем HTTP 404 tile 1 на 630 м '
       'соседняя геометрия уже была прочитана (486 и 607 объектов), но камера не имела высоты, '
       'а интерфейс выдавал сохранённые координаты за текущие. [Исходная запись](evidence/r3/repro-before.json).', '',
       'Теперь позиция из ссылки помечена как недоступная. Экран объясняет причину, показывает '
       'сохранённые координату, курс, боковое смещение и режим света, а также проверенную точку на соседней '
       'стороне стыка, если она доступна. Обычные жесты и клавиши не передвигают камеру из этой заглушки. '
       'Только «К доступной границе» устанавливает камеру на реальном тротуаре. Неудачное «Перечитать» '
       'не сбрасывает последнее доступное положение, удачное восстанавливает первоначальный вид. '
       'Если не прочитан ни один сосед, кнопки перехода нет, но повторное чтение доступно.', '',
       '|Профиль Chromium|Отказы текущего файла|Точное восстановление по файлам и кадру|',
       '|---|---:|---:|']
frames = {}
def image(ref, size):
    f = D / ref['file']
    assert digest(f) == ref['sha'], f
    im = Image.open(f)
    assert im.size == size
    return im

def equal(a, b, size):
    w,h=size
    with image(a,size) as ia,image(b,size) as ib:
        diff = ImageChops.difference(ia,ib)
        # Ignore only the HUD and controls, including their shadow/JPEG boundary padding.
        # Compare every other visible pixel, including both sides of the road above and below.
        mask = ImageDraw.Draw(diff)
        mask.rectangle((0,0,min(w-1,500),159),fill=(0,0,0))
        mask.rectangle((0,h-162,min(w-1,520),h-1),fill=(0,0,0))
        return diff.getbbox() is None

for mode in ids:
    row = json.loads((D / (mode+'.json')).read_text())
    assert row['passed'] and row['app']==app and row['standalone']==H and not row['pageErrors'] and not row['external'], mode
    size=(row['viewport']['width'],row['viewport']['height'])
    assert row['demo']['features']==486 and not row['demo']['usable']
    assert row['demo']['canvas2d']==mode.endswith('fallback')
    assert row['noNeighbor']['before']['boundary'] is None and not row['noNeighbor']['before']['usable'] and row['noNeighbor']['directRecovered']['usable']
    h=row['healthy']
    assert h['walked']['pose']==h['direct']['pose'] and h['direct']['features']==1031 and h['direct']['featureSHA']==h['walked']['featureSHA']
    assert equal(h['walkFrame'],h['linkFrame'],size), (mode,'healthy link parity')
    assert {(c['s'],c['kind']) for c in row['cases']} == {(s,k) for s in (306,324,630,650) for k in ('404','json')}|{(630,'png'),(650,'png')}
    all_f=[]
    for r in row['cases']:
        assert not r['blocked']['usable'] and r['blocked']['visual']=='hidden' and r['blocked']['pose']['y'] is None
        assert r['restored']['saved'] is None and r['restored']['usable'] and r['backed']['pose']==r['stillBad']['pose']
        assert r['park']['pose']['s']==r['blocked']['boundary']['s'] and (r['backed']['pose']['s']-r['park']['pose']['s'])*r['dir']>1.9
        assert r['restored']['pose']['s']==r['s'] and r['restored']['pose']['offset']==r['offset'] and r['restored']['yaw']==r['yaw']
        assert r['restored']['day']==(r['light']=='day')
        assert equal(r['frames']['good'],r['frames']['recoveredFrame'],size),(mode,r['s'],r['kind'])
        for name in ('missingFrame','parkedFrame'):
            with image(r['frames'][name],size):
                pass
        all_f.append({'s':r['s'],'kind':r['kind'],'tilesWhileBlocked':r['blocked']['tiles'],'available':r['blocked']['boundary'],
                      'restored':r['restored']['pose'],'light':r['light'],'sceneOutsideHudIdentical':True,'frames':r['frames']})
    frames[mode] = {'demo':row['demo']['frame'],'healthy':[h['walkFrame'],h['linkFrame']],'cases':all_f}
    summary['profiles'][mode]={'scenarioCount':len(all_f),'noNeighborRetry':True,'healthyAcademyFeatures':1031,'frames':frames[mode]}
    doc.append(f'|[{mode}](evidence/r3/{mode}.json)|{len(all_f)}|{len(all_f)}|')

doc += ['', 'В каждом профиле: настоящий HTTP 404 и повреждённый JSON по обеим сторонам швов X=2400 и X=2680; '
        'дополнительно повреждённый PNG на 630 и 650 м. После каждого отказа проверены отсутствие скрытого '
        'хода, явный выбор границы, жест в сторону доступного участка, ещё неудачное чтение и точное '
        'восстановление s, XYZ, offset, yaw и света после возвращения исходных байтов. '
        'Проверены также исходная демонстрационная ссылка и повторное чтение без единого заранее доступного соседа. Отдельная [численная сетка](evidence/r3/recovery-grid.json) из 180 поз проверяет обе стороны двух границ: точка перехода оказалась на 0,292–0,315 м внутри проверенного участка.',
        '', 'После исправления здоровая ссылка на 650 м, yaw=110, даёт те же 1 031 объект и тот же '
        'кадр, что подход с 575 м. Во всех парах совпали пиксели видимой сцены вне интерфейса; неподвижный '
        'верхний интерфейс и кнопки внизу не входят в сравнение. WebGL использует программный SwiftShader; '
        'размеры экранов эмулированы, модель не является фотограмметрией.',
        '', f'[Тесты {tests.group(1)}/{tests.group(1)}](evidence/r3/npm-test.log) · '
        '[сборка](evidence/r3/npm-build.log) · [итоговый JSON с SHA и позами](evidence/r3/summary.json). '
        'Автономный HTML остался побайтно прежним (44 538 666 байт).', '', '## Реальные кадры', '',
        'В каждом ряду: сначала причина отказа и предлагаемая безопасная точка; затем камера на доступной стороне '
        'после явного выбора и отхода; затем восстановление сохранённой позы. Дневной/ночной режим указан в строке.', '']
kind_label={'404':'404','json':'битый JSON','png':'битый PNG'}
for mode,v in frames.items():
    doc += [f'### {mode}', '', 'Действующий вид на 650 м: '+ ' / '.join(
        f'[{label}](evidence/r3/{r["file"]})' for label,r in zip(('подход с 575 м','открытие ссылки'),v['healthy']))+'.',
        '[Ссылка с встроенным отсутствующим тайлом](evidence/r3/'+v['demo']['file']+').','']
    for r in v['cases']:
        shots=' / '.join(f'[{label}](evidence/r3/{r["frames"][name]["file"]})' for name,label in
                         [('missingFrame','отказ'),('parkedFrame','возврат на тротуар'),('recoveredFrame','точка восстановлена')])
        doc.append(f'- {r["s"]} м, {kind_label[r["kind"]]}, '+('день' if r['light']=='day' else 'ночь')+': '+shots+'.')
    doc.append('')
(D/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
Path('docs/minsk-tiles/CHECKS-R3.md').write_text('\n'.join(doc))
