# №77 · Доказательства из окончательной сборки

> Эта страница описывает R1. [Актуальные доказательства R2](r2/README.md). Хеш ниже и ранние скриншоты принадлежат старому HTML.

Один автономный HTML во всех четырёх режимах: `b9a490d92523936dfd10dc0a6106746e28dce3f439db13eb19d09910ac6ac785`, 51,938,682 байт. 163/163 тестов. [Журнал тестов](npm-test.log) · [Журнал сборки](npm-build.log) · [контроль исходного index.html](build-receipt.json).

## Проверки посетителя

| Режим | Открытие, мс¹ | Все метки, пары и возврат | Полноразмерные кадры: день / ночь |
|--|--:|--|--|
| 390×844, webgl | 43472 | [Протокол](browser-webgl-390.json) · [карта](webgl-390-map.jpg) · [фотопара](webgl-390-reference.jpg) · [закат](webgl-390-dusk.jpg) | [1Д](webgl-390-view-1-day.jpg)/[Н](webgl-390-view-1-night.jpg) · [2Д](webgl-390-view-2-day.jpg)/[Н](webgl-390-view-2-night.jpg) · [3Д](webgl-390-view-3-day.jpg)/[Н](webgl-390-view-3-night.jpg) · [4Д](webgl-390-view-4-day.jpg)/[Н](webgl-390-view-4-night.jpg) · [5Д](webgl-390-view-5-day.jpg)/[Н](webgl-390-view-5-night.jpg) · [6Д](webgl-390-view-6-day.jpg)/[Н](webgl-390-view-6-night.jpg) · [7Д](webgl-390-view-7-day.jpg)/[Н](webgl-390-view-7-night.jpg) |
| 1350×875, webgl | 26801 | [Протокол](browser-webgl-1350.json) · [карта](webgl-1350-map.jpg) · [фотопара](webgl-1350-reference.jpg) · [закат](webgl-1350-dusk.jpg) | [1Д](webgl-1350-view-1-day.jpg)/[Н](webgl-1350-view-1-night.jpg) · [2Д](webgl-1350-view-2-day.jpg)/[Н](webgl-1350-view-2-night.jpg) · [3Д](webgl-1350-view-3-day.jpg)/[Н](webgl-1350-view-3-night.jpg) · [4Д](webgl-1350-view-4-day.jpg)/[Н](webgl-1350-view-4-night.jpg) · [5Д](webgl-1350-view-5-day.jpg)/[Н](webgl-1350-view-5-night.jpg) · [6Д](webgl-1350-view-6-day.jpg)/[Н](webgl-1350-view-6-night.jpg) · [7Д](webgl-1350-view-7-day.jpg)/[Н](webgl-1350-view-7-night.jpg) |
| 390×844, fallback | 4424 | [Протокол](browser-fallback-390.json) · [карта](fallback-390-map.jpg) · [фотопара](fallback-390-reference.jpg) · [закат](fallback-390-dusk.jpg) | [1Д](fallback-390-view-1-day.jpg)/[Н](fallback-390-view-1-night.jpg) · [2Д](fallback-390-view-2-day.jpg)/[Н](fallback-390-view-2-night.jpg) · [3Д](fallback-390-view-3-day.jpg)/[Н](fallback-390-view-3-night.jpg) · [4Д](fallback-390-view-4-day.jpg)/[Н](fallback-390-view-4-night.jpg) · [5Д](fallback-390-view-5-day.jpg)/[Н](fallback-390-view-5-night.jpg) · [6Д](fallback-390-view-6-day.jpg)/[Н](fallback-390-view-6-night.jpg) · [7Д](fallback-390-view-7-day.jpg)/[Н](fallback-390-view-7-night.jpg) |
| 1350×875, fallback | 2340 | [Протокол](browser-fallback-1350.json) · [карта](fallback-1350-map.jpg) · [фотопара](fallback-1350-reference.jpg) · [закат](fallback-1350-dusk.jpg) | [1Д](fallback-1350-view-1-day.jpg)/[Н](fallback-1350-view-1-night.jpg) · [2Д](fallback-1350-view-2-day.jpg)/[Н](fallback-1350-view-2-night.jpg) · [3Д](fallback-1350-view-3-day.jpg)/[Н](fallback-1350-view-3-night.jpg) · [4Д](fallback-1350-view-4-day.jpg)/[Н](fallback-1350-view-4-night.jpg) · [5Д](fallback-1350-view-5-day.jpg)/[Н](fallback-1350-view-5-night.jpg) · [6Д](fallback-1350-view-6-day.jpg)/[Н](fallback-1350-view-6-night.jpg) · [7Д](fallback-1350-view-7-day.jpg)/[Н](fallback-1350-view-7-night.jpg) |

¹ Запуск новой копии Chromium на общей машине; это не прогноз скорости реального телефона. Мобильный размер и касание эмулированы. В WebGL проверено движение 1× в обе стороны и восстановление матрицы после поворота головы. Без WebGL посетитель идёт по статичным остановкам, а не плавно движущейся 3D-сцене. Дополнительно без WebGL декодировано по 42 комбинации режима струй, света и положения в каждом размере.

## Содержимое, геометрия и нагрузка

[Семь сравнений с оригинальными фото](pairs/index.json) · [контактный лист](pairs/contact.jpg) · [65 кадров, размеры и контрольные суммы](capture-manifest.json) · [упрощённая вода](low-on.webp) / [без струй](low-off.webp).

[Привязка к карте и обход](measurements.json) · [запас до деревьев и скамей](corridor.json) · [геометрические тесты](geometry-tests.txt) · [карта и её версия](osm-way.json) · [фото, лицензии и обработка](photo-register.json) · [проверенные фрагменты видео](video-observations.json).

[Сравнение размеров сборок и трёх холодных запусков каждой версии](cold-load.json): на том же Chromium, том же месте, при выключенном WebGL медианы 3599 → 4262 мс; разница размеров +7,400,016 байт. Это загрузка всего приложения до панели, не FPS. [Отдельная оценка геометрии](load.json): +10 пакетов отрисовки, +14 944 треугольника, +525 760 байт массивов, включая отражение.

Оригиналы крупных планов, для которых право на републикацию не установлено, доступны по внешним ссылкам. Локальные указатели не подменяют отсутствующую фотографию с точно той же позиции.

[Проверенная ориентация всех 14 камер WebGL](camera-bearings.json): максимальная разница с направлением проектного ракурса 0.0000016° (значение получено из итоговых матриц отрисовки, не из события нажатия).
