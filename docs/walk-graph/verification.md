# Контрольная и итоговая сборки

Оба артефакта получены локально через npm run build. База: e9c43e75ee9b2eb7f4756a231c21072d0e93bb36, то же устройство и версия Chromium. Индекс, публикуемый из main, не менялся.

- Основная ветка: 44 538 666 байт; SHA-256 `44fa8b21fe2103208a336a96115cdd3a8c90576413a49dfd5efddfa97ef6d0f6`.
- Ветка №81: 44 770 542 байт; SHA-256 `3b3b1aa86b0b54511ad231aa993e67c410611fe150d2360ecd21102d92cbd840`.
- Новый офлайн-слой: 219 611 байт; SHA-256 `884686f464cc607b0fc1263e020ab37cea4e10642e6992717257705bf2dfa658`.

Значения в ячейках: **main → №81**. Первое управление: миллисекунды от начала навигации до появления меню маршрутов после автоматического клика. JS heap: один снимок после 30 межкадровых интервалов, в MiB; не измерение пиков.

| Профиль | Первое управление, мс | RAF p95, мс | Средние draw calls/кадр | JS heap, MiB | Браузер |
|---|---:|---:|---:|---:|---|
| 390-static | 3 759,1 → 2 944,1 | 16,7 → 16,8 | 0 → 0 | 104,55 → 106,41 | [main](qa/390-static-main.json) · [№81](qa/390-static.json) |
| 390-webgl | 41 882,2 → 41 948,6 | 7 332,9 → нет данных | 60,9 → нет данных | 276,32 → нет данных | [main](qa/390-webgl-main.json) · [№81](qa/390-webgl.json) |
| 1350-static | 4 191,7 → 3 277,9 | 33,3 → 33,4 | 0 → 0 | 105,01 → 107,07 | [main](qa/1350-static-main.json) · [№81](qa/1350-static.json) |
| 1350-webgl | 29 561,8 → 33 684,7 | 10 266,3 → нет данных | 86,77 → нет данных | 276,09 → нет данных | [main](qa/1350-webgl-main.json) · [№81](qa/1350-webgl.json) |

Всё измерено в отдельных профилях настольного Headless Chromium 159 при DPR=1; 390×844 эмулирует только размеры. Это не физический Android/iOS и не контрольный эксперимент для вывода о скорости в городе: SwiftShader и конкуренция за CPU заметно влияют на числа. В статичном режиме ноль draw calls — ожидаемое отсутствие WebGL, а не пропуск. R2 повторно прошёл четыре браузерных профиля, но непрерывные ряды кадров WebGL в этом точечном прогоне не перемерялись: исходные замеры графа R1 находятся в [390](qa/bridge-before/390-webgl.json) и [1350](qa/bridge-before/1350-webgl.json).

## Посмотреть кадры (день / ночь)

В R2 повторно сняты все статичные и оба WebGL-вида моста. WebGL-кадры двух других маршрутов приведены из R1 и не заменяют повторные проверки действия и камеры, записанные в новых браузерных журналах.

| Вид | 390 без GL | 1350 без GL | 390 WebGL | 1350 WebGL |
|---|---|---|---|---|
| Вокзал → Ворота | [день](qa/390-static-station-day.webp) / [ночь](qa/390-static-station-night.webp) | [день](qa/1350-static-station-day.webp) / [ночь](qa/1350-static-station-night.webp) | [день](qa/390-webgl-station-day.webp) / [ночь](qa/390-webgl-station-night.webp) | [день](qa/1350-webgl-station-day.webp) / [ночь](qa/1350-webgl-station-night.webp) |
| Верхний город → набережная | [день](qa/390-static-town-hall-day.webp) / [ночь](qa/390-static-town-hall-night.webp) | [день](qa/1350-static-town-hall-day.webp) / [ночь](qa/1350-static-town-hall-night.webp) | [день](qa/390-webgl-town-hall-day.webp) / [ночь](qa/390-webgl-town-hall-night.webp) | [день](qa/1350-webgl-town-hall-day.webp) / [ночь](qa/1350-webgl-town-hall-night.webp) |
| Горбатый мост → остров | [день](qa/390-static-bridge-day.webp) / [ночь](qa/390-static-bridge-night.webp) | [день](qa/1350-static-bridge-day.webp) / [ночь](qa/1350-static-bridge-night.webp) | [день](qa/390-webgl-bridge-day.webp) / [ночь](qa/390-webgl-bridge-night.webp) | [день](qa/1350-webgl-bridge-day.webp) / [ночь](qa/1350-webgl-bridge-night.webp) |

Сводка геометрии и источников: [метод и ограничения](README.md), [6 трасс, координаты и повороты](routes.json).
