# R20 · прогулки, парк, Свислочь и Радиальная

[Пять маршрутов и узкие места](../network/docs/cityWalk20.md) · [Детализация](detail20.md) · [Мост и берег](bank20.md) · [Переход](../network/docs/crossing20.md)

![Остановки на карте](../evidence/r20/map/city-walk.png)

| С уровня глаз | Вертолёт на той же отметке |
|---|---|
| ![У Ворот](../evidence/r20/map/walk-gates.webp) | ![Квартал у Ворот](../evidence/r20/map/air-gates.webp) |
| ![Центр](../evidence/r20/map/walk-centre.webp) | ![Полёт над центром](../evidence/r20/map/air-centre.webp) |

## Девять пар WebGL 2

Одинаковая камера, солнце, момент сцены и разрешение 960 × 640. В последний столбец попали пиксели, изменившиеся хотя бы по одному каналу минимум на 18 из 255. Включены различия сжатия WebP. По этому числу нельзя судить о качестве.

| Ракурс | Высота, м | R19 | R20 | Пикселей |
|---|---:|---|---|---:|
| С развилки | 1.77 | ![R19](../evidence/r20/before/fountain-view.webp) | ![R20](../evidence/r20/after/fountain-view.webp) | 47589 |
| Два венка | 1.77 | ![R19](../evidence/r20/before/fountain-wreath.webp) | ![R20](../evidence/r20/after/fountain-wreath.webp) | 183915 |
| Фонтан с юга | 1.77 | ![R19](../evidence/r20/before/fountain-south.webp) | ![R20](../evidence/r20/after/fountain-south.webp) | 63922 |
| У настила моста | 1.68 | ![R19](../evidence/r20/before/bank-pier.webp) | ![R20](../evidence/r20/after/bank-pier.webp) | 52475 |
| Изгиб берега | 1.68 | ![R19](../evidence/r20/before/bank-turn.webp) | ![R20](../evidence/r20/after/bank-turn.webp) | 109601 |
| Берег у газона | 1.68 | ![R19](../evidence/r20/before/bank-end.webp) | ![R20](../evidence/r20/after/bank-end.webp) | 64045 |
| Знак с тротуара | 1.68 | ![R19](../evidence/r20/before/radial-west.webp) | ![R20](../evidence/r20/after/radial-west.webp) | 25797 |
| Подъезд к островку | 3.3 | ![R19](../evidence/r20/before/radial-east.webp) | ![R20](../evidence/r20/after/radial-east.webp) | 19662 |
| Радиальная сверху | 24 | ![R19](../evidence/r20/before/radial-lanes.webp) | ![R20](../evidence/r20/after/radial-lanes.webp) | 11874 |

Используйте отдельную копию проекта для пересъёмки. Установите зависимости и соберите карту. В переменную MW_CHROMIUM задайте путь к Chromium с поддержкой WebGL 2 либо установите Chromium для Playwright. Поместите исходный автономный HTML R19 рядом с каталогом проекта. Скрипт сверяет его хеш и добавляет только проверяемые камеры.

~~~sh
cd network
MW_R19=../../Minsk-Walk-R19.html node tools/network/qa20.cjs
node tools/network/qa20.cjs
node tools/network/cityWalk20-test.cjs
node tools/network/route20.cjs
cd ..
node tools/review/frame-delta13.mjs 20
node tools/review/twenty-compare.mjs
node tools/review/compare20-smoke.cjs
~~~

[Хеши кадров](../evidence/r20/after/manifest.json) · [Пиксельные различия](../evidence/r20/delta.json) · [Фото и лицензия](fountain20.md). Программный WebGL 2 через Chromium и SwiftShader. Нужна дополнительная проверка на физических устройствах.
