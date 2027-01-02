# R18 · Автобусы у тротуара и пристройка ратуши

В «Прогулке» нажмите «Автобусы». Кнопка «К прибытию» возвращает сцену к подъезду автобуса. Выберите «Идти сюда» на остановке №79, чтобы рассчитать путь до тротуара. В списке ракурсов есть отдельный раздел «Пристройка ратуши».

На обеих улицах пассажир входит через переднюю дверь, второй выходит через заднюю. [Геометрия маршрутов и платформ по OSM](../network/docs/bus18.md) · [Габариты и фото автобусов](../network/docs/cityBus18.md) · [Снимки пристройки с трёх сторон](hallDetails18.md) · [Оставшиеся дефекты](detail18.md).

## Девять пар WebGL 2

Слева R17, справа R18. Высота, координаты камеры, фокусное расстояние и свет в каждой паре совпадают. Момент съёмки 4,2 с. На старой сборке список ракурсов дополнен только положениями камеры. В обеих версиях кадры получены непосредственно из WebGL 2 при отключённой сети.

| Место | R17 | R18 |
| --- | --- | --- |
| 79 · Грекова · 1.7 м | ![До · bus-grekova](../evidence/r18/before/bus-grekova.webp) | ![После · bus-grekova](../evidence/r18/after/bus-grekova.webp) |
| У передней двери · 1.67 м | ![До · bus-enter](../evidence/r18/before/bus-enter.webp) | ![После · bus-enter](../evidence/r18/after/bus-enter.webp) |
| Под навесом · 1.68 м | ![До · bus-platform](../evidence/r18/before/bus-platform.webp) | ![После · bus-platform](../evidence/r18/after/bus-platform.webp) |
| 95 · Парниковая · 1.72 м | ![До · bus-parnikovaya](../evidence/r18/before/bus-parnikovaya.webp) | ![После · bus-parnikovaya](../evidence/r18/after/bus-parnikovaya.webp) |
| Выход у задней двери · 1.67 м | ![До · bus-exit](../evidence/r18/before/bus-exit.webp) | ![После · bus-exit](../evidence/r18/after/bus-exit.webp) |
| Вечер на Парниковой · 1.69 м | ![До · bus-night](../evidence/r18/before/bus-night.webp) | ![После · bus-night](../evidence/r18/after/bus-night.webp) |
| Торец со стороны фонаря · 1.67 м | ![До · annex-east](../evidence/r18/before/annex-east.webp) | ![После · annex-east](../evidence/r18/after/annex-east.webp) |
| Торец со стороны кареты · 1.67 м | ![До · annex-west](../evidence/r18/before/annex-west.webp) | ![После · annex-west](../evidence/r18/after/annex-west.webp) |
| Угол со стороны сквера · 1.67 м | ![До · annex-corner](../evidence/r18/before/annex-corner.webp) | ![После · annex-corner](../evidence/r18/after/annex-corner.webp) |

[Камеры R17](../evidence/r18/before/manifest.json) · [Камеры R18](../evidence/r18/after/manifest.json) · [Изменённые пиксели](../evidence/r18/delta.json) · [Проверка сравнения](../evidence/r18/comparison.json).

## Грекова · 79

| Подъезд после повтора | Двери открыты | Двери закрыты | Отправление |
| --- | --- | --- | --- |
| ![К остановке](../evidence/r18/map/arrive.webp) | ![Посадка](../evidence/r18/map/boarding.webp) | ![Остановлен](../evidence/r18/map/closed.webp) | ![Разгон](../evidence/r18/map/pull-away.webp) |

При повторе по кнопке в 14,4 с автобус находится на 22,706 м от начала отрезка. В 19 с он остановлен на 33 м. На первом проходе в 4,2 с створки открыты. В 9,8 с они закрыты и машина остаётся на месте. В 14,3 с автобус достиг 41,641 м. [Отсчёты](../evidence/r18/motion.json).

[Сцена и управление](../evidence/r18/map/scene.png) · [От вокзала до тротуара у «Грекова»](../evidence/r18/map/route.png). На схеме путь равен 6 496 м. Кнопки галереи теперь ссылаются на имена туров. Раньше после добавления раздела смещались назначения двух кнопок. Сценарий [tour18-test](../network/tools/network/tour18-test.cjs) проверяет оба варианта.

## Точность модели

Показаны отрезки длиной 119 и 175 м. Положение платформ, наличие укрытия, урны и скамьи подтверждены по выгрузке. Форма навесов, шаг пассажиров и вид табло приблизительны. Для Ратуши сопоставлены соответствующие фасады на фотографиях и крупные планы. Точная калибровка объектива фотографов неизвестна. На длинной стене, цоколе и кровле остаются расхождения.

Для повторной съёмки используйте копию. Из network выполните команды с Chromium для Playwright после сборки.

~~~sh
MW_R17=../../Minsk-Walk-R17.html node tools/network/qa18.cjs
node tools/network/qa18.cjs
MW_R17=../../Minsk-Walk-R17.html node tools/network/tour18-test.cjs
node tools/network/tour18-test.cjs
~~~

Если Chromium установлен отдельно, задайте MW_CHROMIUM. Эталонный SHA-256 карты R17 проверяется перед изменением перечня камер. Интернет не требуется для просмотра. Данные © [участники OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0.
