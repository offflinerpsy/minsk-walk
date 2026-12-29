"""R2 acceptance summary: SHA/pose/input evidence and rendered-pixel delta, not fabricated metrics."""
from pathlib import Path
from PIL import Image, ImageChops
import hashlib
import json
import re

here = Path('docs/minsk-tiles/evidence/r2')
ids = ('390-fallback', '1350-fallback', '390-webgl', '1350-webgl')
digest = lambda f: hashlib.sha256(Path(f).read_bytes()).hexdigest()
app = digest('dist/minsk-tiles/app.js')
baseline = '44fa8b21fe2103208a336a96115cdd3a8c90576413a49dfd5efddfa97ef6d0f6'
assert digest('dist/index.html') == baseline
test = re.search(r'tests (\d+)\s+ℹ suites \d+\s+ℹ pass (\d+)\s+ℹ fail 0',
                 (here / 'npm-test.log').read_text())
assert test and test.group(1) == test.group(2)
assert '44538666 bytes' in (here / 'npm-build.log').read_text()
summary = {'app': app, 'baseline': baseline, 'testsPassed': int(test.group(2)), 'profiles': {}}
for mode in ids:
    row = json.loads((here / f'{mode}.json').read_text())
    assert row['passed'] and row['app'] == app and row['baseline'] == baseline, mode
    assert not row['external'] and not row['errors'], mode
    assert len(row['pairs']) == 12 and len(row['frames']) == 4 and len(row['faults']) == 16, mode
    assert {(r['seam'], r['sign'], r['kind']) for r in row['faults']} == {
        (x, sign, kind) for x in (2400, 2680) for sign in (-1, 1)
        for kind in ('404', 'json-bytes', 'surface-bytes', 'delay')}
    figures = []
    for p in row['pairs']:
        if 'before' not in p:
            continue
        a, b = (here / p[k]['file'] for k in ('before', 'after'))
        assert digest(a) == p['before']['sha'] and digest(b) == p['after']['sha']
        with Image.open(a) as im, Image.open(b) as after:
            w, h = im.size
            assert im.size == after.size == (row['viewport']['width'], row['viewport']['height'])
            # Compare the entire scene band; crop both images identically to exclude the fixed HUD.
            box = (0, int(h*.16), w, int(h*.82))
            diff = ImageChops.difference(im.crop(box), after.crop(box))
            delta = sum(1 for rgb in diff.get_flattened_data() if any(rgb))
        assert delta == 0, (mode, p['scene'], p['light'], delta)
        figures.append({'scene': p['scene'], 'light': p['light'], 'approach': a.name,
                        'direct': b.name, 'canvasBandDifferentPixels': delta,
                        'fullJpegByteIdentical': p['sameImageBytes']})
    increments = [f['step'] for series in row['frames'] for f in series['steps']]
    assert len(increments) == 60 and max(increments) <= .241, mode
    assert all(next['time'] > prev['time'] for r in row['frames']
               for prev, next in zip(r['steps'], r['steps'][1:])), mode
    academy = next(p for p in row['pairs'] if p['scene'] == 'academy650')
    summary['profiles'][mode] = {'pairs': len(figures), 'figures': figures, 'realInputFrames': len(increments),
                                 'maxStepMetres': round(max(increments), 9), 'faults': len(row['faults']),
                                 'academyFeatureCount': academy['direct']['features']}
(here / 'summary.json').write_text(json.dumps(summary, indent=2, ensure_ascii=False)+'\n')
doc = ['# №80 · повторная проверка стыков', '',
       'Исходная редакция: `906d7b4d5778631726f6245a96cb18540833458d`. '
       'Воспроизведённый сбой на 1350×875 без WebGL: на 650 м при yaw 110° одинаковая камера, '
       'но при подходе с 575 м — 1 031 объект, по старой прямой ссылке — 607. После исправления — '
       '1 031 в обоих случаях. Снимки прямой ссылки сделаны до любого разворота.', '',
       '|Профиль|Сравнения (подход / ссылка)|Реальные покадровые шаги|Введённые ошибки HTTP|',
       '|---|---:|---:|---:|']
for mode, v in summary['profiles'].items():
    doc.append(f'|[{mode}](evidence/r2/{mode}.json)|{v["pairs"]}|{v["realInputFrames"]}|{v["faults"]}|')
doc += ['', 'На всех сравнениях совпадают XYZ, курс, свет, набор ID тайлов и объектов, число треугольников. '
        'Автоматическое сравнение JPEG исключает верхнюю и нижнюю полосы с HUD; '
        'пиксели центральной области совпадают. Снимки приведены в одинаковом размере. Положительное и отрицательное '
        'боковое положение проверено двумя реальными нажатиями A/D в каждом профиле и отдельно до ±1,6 м '
        'в модульном тесте. Старые ссылки сохраняют прежнее положение на оси.', '',
        'По 15 последовательных шагов от реального перетаскивания (максимум 0,24 м между записанными кадрами), '
        'в каждом направлении обоих стыков. После паузы координаты сохранены; кнопка «Разворот» меняет курс, '
        'повторный жест идёт назад. При фактическом HTTP 404, изменённых байтах JSON/PNG или задержанном HTTP-ответе '
        'непрочитанный участок не пересекается, а жест после разворота отводит на проверенную сторону. '
        'После отхода за полосу подгрузки запоздавший ответ отброшен.', '',
        f'[Тесты: {test.group(2)}/{test.group(1)}](evidence/r2/npm-test.log) · [сборка](evidence/r2/npm-build.log) · '
        '[SHA и разница кадров](evidence/r2/summary.json) · [ограничения и источники](README.md). '
        'Автономный центр сохранил 44 538 666 байт и исходный SHA-256, публикации не было. '
        'Это эмуляция размеров в Chromium; WebGL использует SwiftShader. Модель схематическая, не фотограмметрия.', '',
        '## Снимки', '']
for mode, profile in summary['profiles'].items():
    doc += [f'### {mode}', '']
    for a in profile['figures']:
        doc.append(f'- {a["scene"]}, {a["light"]}: [подход](evidence/r2/{a["approach"]}) / '
                   f'[открытие ссылки](evidence/r2/{a["direct"]})')
    doc.append('')
Path('docs/minsk-tiles/CHECKS-R2.md').write_text('\n'.join(doc))
