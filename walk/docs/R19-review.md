# R19 · Вокзал, Грекова и дорожка к автобусу №95

В «Прогулке» откройте 3D и выберите группу «Вход в вокзал» или «Дома на улице Грекова». В «Автобусы и остановки» выберите «95 · Железнодорожный переход» и нажмите «Идти сюда». Путь от вокзала заканчивается на тротуаре за 3,6 м до центра павильона.

[Вокзал и схема подгонки камеры](station19.md) · [Материалы и узлы подъездов](../network/docs/facade19.md) · [Подход к остановке](../network/docs/access19.md) · [Следующие замечания](detail19.md)

## Вход со стороны площади

| [Artekimus, 2020](https://commons.wikimedia.org/wiki/File:UvahodNaVakzal_MienskPasajirski.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · уменьшенная копия | R19 · камера в формате снимка |
| --- | --- |
| ![Вход на фотографии](../public/gallery/station-entrance.jpg) | ![Вход в WebGL](../evidence/r19/map/station-photo.webp) |

Оба изображения 720 × 436. В [отдельной проверке](../network/tools/network/photo19.cjs) от исходного HTML отличается только приближение камеры station-match. У 19 ориентиров среднеквадратичное отклонение по одной координате составило 4,81 пикселя. Это точность совмещения выбранных осей, не оценка сходства всего фасада. Опоры, фриз и блики на буквах стали объёмнее. На снимке площадка перед дверями длиннее, остекление светлее. Перила и интерьер требуют уточнения.

## Сопоставимые кадры

Левый столбец снят из карты R18 с добавлением семи точек осмотра, правый — из автономной R19. Часы в обеих сценах остановлены на 4,2 с. Размер 960 × 640. Высота, поза, свет и оптика совпадают внутри каждой пары. Два кадра остановки №79 до изменений побайтно совпадают с проверенными снимками прошлой версии.

| Место | R18 | R19 |
| --- | --- | --- |
| Обе опоры с площади · 1.77 м | ![R18 · station-portal](../evidence/r19/before/station-portal.webp) | ![R19 · station-portal](../evidence/r19/after/station-portal.webp) |
| Вход на фото Artekimus · 3.6 м | ![R18 · station-match](../evidence/r19/before/station-match.webp) | ![R19 · station-match](../evidence/r19/after/station-match.webp) |
| Рельеф фриза · 1.77 м | ![R18 · station-relief](../evidence/r19/before/station-relief.webp) | ![R19 · station-relief](../evidence/r19/after/station-relief.webp) |
| Грекова, 8 · 1.68 м | ![R18 · grekova-eight](../evidence/r19/before/grekova-eight.webp) | ![R19 · grekova-eight](../evidence/r19/after/grekova-eight.webp) |
| Грекова, 5 · 1.65 м | ![R18 · grekova-five](../evidence/r19/before/grekova-five.webp) | ![R19 · grekova-five](../evidence/r19/after/grekova-five.webp) |
| 79 · Грекова · 1.7 м | ![R18 · bus-grekova](../evidence/r19/before/bus-grekova.webp) | ![R19 · bus-grekova](../evidence/r19/after/bus-grekova.webp) |
| Под навесом · 1.68 м | ![R18 · bus-platform](../evidence/r19/before/bus-platform.webp) | ![R19 · bus-platform](../evidence/r19/after/bus-platform.webp) |
| 95 · Железнодорожный переход · 1.8 м | ![R18 · bus-rail95](../evidence/r19/before/bus-rail95.webp) | ![R19 · bus-rail95](../evidence/r19/after/bus-rail95.webp) |
| Перед павильоном · 1.73 м | ![R18 · rail-detail](../evidence/r19/before/rail-detail.webp) | ![R19 · rail-detail](../evidence/r19/after/rail-detail.webp) |

[Параметры и хэши R18](../evidence/r19/before/manifest.json) · [Параметры и хэши R19](../evidence/r19/after/manifest.json) · [Изменения по пикселям](../evidence/r19/delta.json) · [Сравнение](../evidence/r19/comparison.json)

## Две стороны улицы

В домах №5 и №8 входы находятся на дворовой стороне согласно узлам OSM. Остекление заглублено, появились откосы, козырьки и цоколи. [Проверка по исходной выгрузке](../evidence/r19/osm-facades.json) охватывает 953 жилых контура, включая 315 без подтверждённых входов. Тип штукатурки, оконные переплёты и высота карнизов требуют адресных фотографий.

## Путь к платформе

[Павильон со стороны дороги](../evidence/r19/map/platform.png) · [Карта маршрута](../evidence/r19/map/route.png) · [Проверяемые подписи](../evidence/r19/access.json)

От вокзала до тротуара у остановки на Подлесной получилось 11 157 м. Проход через железнодорожные пути в этот маршрут не включён. Положение павильона оценочное. Прогон автобуса №95 есть у соседней «Парниковой». Пешеходный граф там имеет отдельную компоненту из пяти узлов. Линию через газон не проводили.

## Повторная съёмка

После сборки в отдельной копии проекта запустите из network с установленным Chromium для Playwright или с переменной MW_CHROMIUM.

~~~sh
MW_R18=../../Minsk-Walk-R18.html node tools/network/qa19.cjs
node tools/network/qa19.cjs
node tools/network/photo19.cjs
~~~

Источником координат и топологии служит локальный срез © [участники OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0. В архиве есть исходная выгрузка и тесты. В ветке с демонстрацией хранятся отобранные производные данные.
