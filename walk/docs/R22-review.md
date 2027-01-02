# Minsk Walk R22 · Проверка улиц и прогулок

База — проверенный архив R21P, включая R20 и доработки прохожих. На карте выберите «Прогулка», затем один из пяти маршрутов и «Осмотр на остановках». От вокзала до перехода у парка Янки Купалы маршрут проходит через 25 остановок. В режиме осмотра после каждой остановки надо нажать «Дальше».

[Детализация достопримечательностей · #110](detail22.md) · [Садовое крыло ратуши](hall22.md) · [Посадки](grove21.md) · [Кромки](../network/docs/verges21.md) · [Денисовская](../network/docs/cycle22.md) · [Вход в зоопарк](../network/docs/gate22.md)

## Камеры и геометрия

Исходный кадр и кадр после правок сняты с одинаковыми позой, углом обзора и освещением в Chromium 143, WebGL 2 через SwiftShader, без сети, размер 960 × 640. В разметку выбора камер R21P для съёмки добавлены только недостающие позы. «Изменено» означает количество пикселей с разницей хотя бы в одном канале RGB на 12 уровней из 255 или больше. Это величина изменения изображения. Качество оценивается отдельно по виду улицы и доступным фотографиям.

| Камера | Раньше | Теперь | Изменено |
|---|---|---|---:|
| Двери и арки | [R21P](../evidence/r22/before/hall22-east.webp) | [R22](../evidence/r22/after/hall22-east.webp) | 111189 |
| У кареты | [R21P](../evidence/r22/before/hall22-inset.webp) | [R22](../evidence/r22/after/hall22-inset.webp) | 110869 |
| Угол пристройки | [R21P](../evidence/r22/before/hall22-angle.webp) | [R22](../evidence/r22/after/hall22-angle.webp) | 146753 |
| Аллея перед зоопарком | [R21P](../evidence/r22/before/gate22-path.webp) | [R22](../evidence/r22/after/gate22-path.webp) | 101070 |
| Со стороны ограды | [R21P](../evidence/r22/before/gate22-hinge.webp) | [R22](../evidence/r22/after/gate22-hinge.webp) | 179237 |
| Покрытие у ворот | [R21P](../evidence/r22/before/gate22-sill.webp) | [R22](../evidence/r22/after/gate22-sill.webp) | 238408 |
| Примыкание к переходу | [R21P](../evidence/r22/before/verge-wide.webp) | [R22](../evidence/r22/after/verge-wide.webp) | 29527 |
| Лоток и шов | [R21P](../evidence/r22/before/verge-gutter.webp) | [R22](../evidence/r22/after/verge-gutter.webp) | 122004 |
| У газона | [R21P](../evidence/r22/before/verge-grass.webp) | [R22](../evidence/r22/after/verge-grass.webp) | 11331 |
| Со стороны струй | [R21P](../evidence/r22/before/grove-south.webp) | [R22](../evidence/r22/after/grove-south.webp) | 207572 |
| Северная дорожка | [R21P](../evidence/r22/before/grove-branches.webp) | [R22](../evidence/r22/after/grove-branches.webp) | 379925 |
| Цветы у развилки | [R21P](../evidence/r22/before/grove-flowers.webp) | [R22](../evidence/r22/after/grove-flowers.webp) | 441247 |
| Денисовская сверху | [R21P](../evidence/r22/before/denis-flight.webp) | [R22](../evidence/r22/after/denis-flight.webp) | 22759 |
| Кнопка у перехода | [R21P](../evidence/r22/before/denis-south.webp) | [R22](../evidence/r22/after/denis-south.webp) | 60138 |
| С островка | [R21P](../evidence/r22/before/denis-island.webp) | [R22](../evidence/r22/after/denis-island.webp) | 44657 |

## По маршруту

В двух местах камера слишком близко проходила у препятствий. Теперь она плавно отступает на подходе со стороны обеих смежных линий. Координаты карты, граф, длина и метки остановок сохранены. Для пяти прогулок проверены центральная линия и точки по обе стороны на расстоянии 0,30 м с шагом не более 0,20 м. На длинной прогулке было пять срабатываний по участкам с учётом пути туда и обратно. Осталось ноль. Это проверка статических препятствий. Стекло, подвижные персонажи, точный зазор до декора и доступность пути на местности требуют отдельного контроля.

| Остановка или положение | R21P | R22 |
|---|---|---|
| Октябрьская, 2 512,75 м | [До](../evidence/r22/map/prior-october.webp) | [После](../evidence/r22/map/new-october.webp) |
| У переулка, 4 074,25 м | [До](../evidence/r22/map/prior-lane.webp) | [После](../evidence/r22/map/new-lane.webp) |
| Поворот, 4 082,98 м | [До](../evidence/r22/map/prior-turn.webp) | [После](../evidence/r22/map/new-turn.webp) |

[Карта](../evidence/r22/map/city-walk.png) · [Осмотр](../evidence/r22/map/guide.png) · [Прибытие к Воротам](../evidence/r22/map/arrival-gates.webp) · [Возврат на путь](../evidence/r22/map/resumed.webp) · [Полёт](../evidence/r22/map/october-flight.webp) · [Снимок ратуши в 3D](../evidence/r22/map/reference.png)

## Границы результата

- На Радиальной видно, где сетка высот прерывает лоток и откос. На Денисовской уточняются реальные фазы сигналов, положение опор и общая разметка за пределами островка.
- В поиске проверены 54 добавленных ID, 51 строка выдачи, шесть общих точек, 108 направлений. [Где заканчивается каждый подход](../network/docs/reach22.md). У зоопарка между тропой и плиткой остался проезд. Автоматически пройти внутрь по карте нельзя.
- Фонтан окружён деревьями. В южном виде листвы и пятен тени на дорожке пока меньше, чем на снимке 2014 года. Расстановка отдельных стволов не документирована.
- Измерений на реальных iPhone и Android и подтверждения стабильности длительной сессии нет. При разработке зафиксированы тайм-аут и короткий кадр в опыте с браузерными часами. Для воспроизведения времени кадра в сценарии маршрутные часы устанавливаются перед планировщиком отрисовки.

## Повторить

Выполните команды в папке проекта. Для самостоятельной сверки R21P нужна исходная автономная карта с хешем из evidence/r22/base.sha256, переданным без изменений. Повторную съёмку сохраняйте в отдельный каталог.

~~~sh
npm ci
node tools/review/twenty-two-compare.mjs
node tools/review/compare22-smoke.cjs
cd network
node tools/network/build-map.mjs
node tools/network/itineraries22.mjs
node tools/network/approaches22.cjs
MW_CAPTURE_DIR=dist/recheck/ MW_R21P=../../Minsk-Walk-R21P.html node tools/network/qa22.cjs
MW_CAPTURE_DIR=dist/recheck/ node tools/network/qa22.cjs
MW_CAPTURE_DIR=dist/recheck/map/ MW_R21P=../../Minsk-Walk-R21P.html node tools/network/route22.cjs
MW_CAPTURE_DIR=dist/recheck/map/ node tools/network/route22.cjs
~~~

В полном архиве для сборки сравнения есть отдельная команда из 00-START-R22.md. Исходные фотографии и лицензии приведены в [документации ратуши](hallDetails18.md). Данные © участники OpenStreetMap, ODbL.
