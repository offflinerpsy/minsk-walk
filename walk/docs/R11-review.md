# Проверка R11 в GitHub

Откройте [инструкцию сборки](../README.md) и [карту изменений](../network/docs/streets11.md). Все кадры из автономного HTML сняты в Chromium с WebGL 2 и программным рендерером SwiftShader. Положение камеры, фокусное увеличение, время сцены 4,2 с и размер кадра 960 × 640 совпадают между сборками. Для R10 добавлены только точки осмотра в список выбора. Параметры и SHA-256 снимков есть в [манифесте R10](../evidence/r11/before/manifest.json) и [манифесте R11](../evidence/r11/after/manifest.json).

| Вид | R10 | R11 |
| --- | --- | --- |
| Бордюр и переход | ![R10](../evidence/r11/before/zebra-west.webp) | ![R11](../evidence/r11/after/zebra-west.webp) |
| Велопереезд | ![R10](../evidence/r11/before/bike-junction.webp) | ![R11](../evidence/r11/after/bike-junction.webp) |
| Подход к перекрёстку | ![R10](../evidence/r11/before/street-junction.webp) | ![R11](../evidence/r11/after/street-junction.webp) |
| Над перекрёстком | ![R10](../evidence/r11/before/west-flight.webp) | ![R11](../evidence/r11/after/west-flight.webp) |
| Во дворе | ![R10](../evidence/r11/before/courtyard.webp) | ![R11](../evidence/r11/after/courtyard.webp) |
| Между кварталами | ![R10](../evidence/r11/before/canopy-flight.webp) | ![R11](../evidence/r11/after/canopy-flight.webp) |
| Портик со стороны площади | ![R10](../evidence/r11/before/hall-front.webp) | ![R11](../evidence/r11/after/hall-front.webp) |
| Ступени и двери | ![R10](../evidence/r11/before/hall-entry.webp) | ![R11](../evidence/r11/after/hall-entry.webp) |
| Аркада и окна | ![R10](../evidence/r11/before/hall-side.webp) | ![R11](../evidence/r11/after/hall-side.webp) |
| Торец ратуши | ![R10](../evidence/r11/before/hall-end.webp) | ![R11](../evidence/r11/after/hall-end.webp) |
| С обратной стороны | ![R10](../evidence/r11/before/hall-rear.webp) | ![R11](../evidence/r11/after/hall-rear.webp) |
| Угол у сквера | ![R10](../evidence/r11/before/hall-east.webp) | ![R11](../evidence/r11/after/hall-east.webp) |
| Башня и часы | ![R10](../evidence/r11/before/hall-spire.webp) | ![R11](../evidence/r11/after/hall-spire.webp) |
| Знак и ограждение | ![R10](../evidence/r11/before/west-sign.webp) | ![R11](../evidence/r11/after/west-sign.webp) |
| Скамейка и голуби | ![R10](../evidence/r11/before/flower-bed.webp) | ![R11](../evidence/r11/after/flower-bed.webp) |

## Очередь

[Приоритеты](../data/visual-queue.json) и [реестр деталей](../data/landmark-detail.json) охватывают весь проект. Для предыдущих кадров и части галереи нужен архив соответствующей версии. Источники ратуши перечислены [отдельно](hall11.md). Сохраняются открытые вопросы по символике, точности фасадов, направлениям движения, развязкам, воде, коллизиям и мобильным устройствам. Все посадки по правилам и декоративная мебель остаются визуальной интерпретацией.
