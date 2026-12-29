# №80 · восстановление сохранённого вида при отказе текущего тайла

Исправление [замечания к Draft PR №95](https://github.com/offflinerpsy/minsk-walk/pull/95#issuecomment-8197007171). На прежнем HEAD при 650 м с отсутствующим tile 2 и при настоящем HTTP 404 tile 1 на 630 м соседняя геометрия уже была прочитана (486 и 607 объектов), но камера не имела высоты, а интерфейс выдавал сохранённые координаты за текущие. [Исходная запись](evidence/r3/repro-before.json).

Теперь позиция из ссылки помечена как недоступная. Экран объясняет причину, показывает сохранённые координату, курс, боковое смещение и режим света, а также проверенную точку на соседней стороне стыка, если она доступна. Обычные жесты и клавиши не передвигают камеру из этой заглушки. Только «К доступной границе» устанавливает камеру на реальном тротуаре. Неудачное «Перечитать» не сбрасывает последнее доступное положение, удачное восстанавливает первоначальный вид. Если не прочитан ни один сосед, кнопки перехода нет, но повторное чтение доступно.

|Профиль Chromium|Отказы текущего файла|Точное восстановление по файлам и кадру|
|---|---:|---:|
|[390-fallback](evidence/r3/390-fallback.json)|10|10|
|[1350-fallback](evidence/r3/1350-fallback.json)|10|10|
|[390-webgl](evidence/r3/390-webgl.json)|10|10|
|[1350-webgl](evidence/r3/1350-webgl.json)|10|10|

В каждом профиле: настоящий HTTP 404 и повреждённый JSON по обеим сторонам швов X=2400 и X=2680; дополнительно повреждённый PNG на 630 и 650 м. После каждого отказа проверены отсутствие скрытого хода, явный выбор границы, жест в сторону доступного участка, ещё неудачное чтение и точное восстановление s, XYZ, offset, yaw и света после возвращения исходных байтов. Проверены также исходная демонстрационная ссылка и повторное чтение без единого заранее доступного соседа. Отдельная [численная сетка](evidence/r3/recovery-grid.json) из 180 поз проверяет обе стороны двух границ: точка перехода оказалась на 0,292–0,315 м внутри проверенного участка.

После исправления здоровая ссылка на 650 м, yaw=110, даёт те же 1 031 объект и тот же кадр, что подход с 575 м. Во всех парах совпали пиксели видимой сцены вне интерфейса; неподвижный верхний интерфейс и кнопки внизу не входят в сравнение. WebGL использует программный SwiftShader; размеры экранов эмулированы, модель не является фотограмметрией.

[Тесты 165/165](evidence/r3/npm-test.log) · [сборка](evidence/r3/npm-build.log) · [итоговый JSON с SHA и позами](evidence/r3/summary.json). Автономный HTML остался побайтно прежним (44 538 666 байт).

## Реальные кадры

В каждом ряду: сначала причина отказа и предлагаемая безопасная точка; затем камера на доступной стороне после явного выбора и отхода; затем восстановление сохранённой позы. Дневной/ночной режим указан в строке.

### 390-fallback

Действующий вид на 650 м: [подход с 575 м](evidence/r3/390-fallback-academy650-approach.jpg) / [открытие ссылки](evidence/r3/390-fallback-academy650-direct.jpg).
[Ссылка с встроенным отсутствующим тайлом](evidence/r3/390-fallback-demo-650-missing.jpg).

- 306 м, 404, день: [отказ](evidence/r3/390-fallback-306-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-306-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-306-404-restored.jpg).
- 306 м, битый JSON, день: [отказ](evidence/r3/390-fallback-306-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-306-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-306-json-restored.jpg).
- 324 м, 404, ночь: [отказ](evidence/r3/390-fallback-324-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-324-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-324-404-restored.jpg).
- 324 м, битый JSON, ночь: [отказ](evidence/r3/390-fallback-324-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-324-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-324-json-restored.jpg).
- 630 м, 404, день: [отказ](evidence/r3/390-fallback-630-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-630-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-630-404-restored.jpg).
- 630 м, битый JSON, день: [отказ](evidence/r3/390-fallback-630-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-630-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-630-json-restored.jpg).
- 630 м, битый PNG, день: [отказ](evidence/r3/390-fallback-630-png-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-630-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-630-png-restored.jpg).
- 650 м, 404, ночь: [отказ](evidence/r3/390-fallback-650-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-650-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-650-404-restored.jpg).
- 650 м, битый JSON, ночь: [отказ](evidence/r3/390-fallback-650-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-650-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-650-json-restored.jpg).
- 650 м, битый PNG, ночь: [отказ](evidence/r3/390-fallback-650-png-blocked.jpg) / [возврат на тротуар](evidence/r3/390-fallback-650-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-fallback-650-png-restored.jpg).

### 1350-fallback

Действующий вид на 650 м: [подход с 575 м](evidence/r3/1350-fallback-academy650-approach.jpg) / [открытие ссылки](evidence/r3/1350-fallback-academy650-direct.jpg).
[Ссылка с встроенным отсутствующим тайлом](evidence/r3/1350-fallback-demo-650-missing.jpg).

- 306 м, 404, день: [отказ](evidence/r3/1350-fallback-306-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-306-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-306-404-restored.jpg).
- 306 м, битый JSON, день: [отказ](evidence/r3/1350-fallback-306-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-306-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-306-json-restored.jpg).
- 324 м, 404, ночь: [отказ](evidence/r3/1350-fallback-324-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-324-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-324-404-restored.jpg).
- 324 м, битый JSON, ночь: [отказ](evidence/r3/1350-fallback-324-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-324-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-324-json-restored.jpg).
- 630 м, 404, день: [отказ](evidence/r3/1350-fallback-630-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-630-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-630-404-restored.jpg).
- 630 м, битый JSON, день: [отказ](evidence/r3/1350-fallback-630-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-630-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-630-json-restored.jpg).
- 630 м, битый PNG, день: [отказ](evidence/r3/1350-fallback-630-png-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-630-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-630-png-restored.jpg).
- 650 м, 404, ночь: [отказ](evidence/r3/1350-fallback-650-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-650-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-650-404-restored.jpg).
- 650 м, битый JSON, ночь: [отказ](evidence/r3/1350-fallback-650-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-650-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-650-json-restored.jpg).
- 650 м, битый PNG, ночь: [отказ](evidence/r3/1350-fallback-650-png-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-fallback-650-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-fallback-650-png-restored.jpg).

### 390-webgl

Действующий вид на 650 м: [подход с 575 м](evidence/r3/390-webgl-academy650-approach.jpg) / [открытие ссылки](evidence/r3/390-webgl-academy650-direct.jpg).
[Ссылка с встроенным отсутствующим тайлом](evidence/r3/390-webgl-demo-650-missing.jpg).

- 306 м, 404, день: [отказ](evidence/r3/390-webgl-306-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-306-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-306-404-restored.jpg).
- 306 м, битый JSON, день: [отказ](evidence/r3/390-webgl-306-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-306-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-306-json-restored.jpg).
- 324 м, 404, ночь: [отказ](evidence/r3/390-webgl-324-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-324-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-324-404-restored.jpg).
- 324 м, битый JSON, ночь: [отказ](evidence/r3/390-webgl-324-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-324-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-324-json-restored.jpg).
- 630 м, 404, день: [отказ](evidence/r3/390-webgl-630-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-630-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-630-404-restored.jpg).
- 630 м, битый JSON, день: [отказ](evidence/r3/390-webgl-630-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-630-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-630-json-restored.jpg).
- 630 м, битый PNG, день: [отказ](evidence/r3/390-webgl-630-png-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-630-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-630-png-restored.jpg).
- 650 м, 404, ночь: [отказ](evidence/r3/390-webgl-650-404-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-650-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-650-404-restored.jpg).
- 650 м, битый JSON, ночь: [отказ](evidence/r3/390-webgl-650-json-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-650-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-650-json-restored.jpg).
- 650 м, битый PNG, ночь: [отказ](evidence/r3/390-webgl-650-png-blocked.jpg) / [возврат на тротуар](evidence/r3/390-webgl-650-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/390-webgl-650-png-restored.jpg).

### 1350-webgl

Действующий вид на 650 м: [подход с 575 м](evidence/r3/1350-webgl-academy650-approach.jpg) / [открытие ссылки](evidence/r3/1350-webgl-academy650-direct.jpg).
[Ссылка с встроенным отсутствующим тайлом](evidence/r3/1350-webgl-demo-650-missing.jpg).

- 306 м, 404, день: [отказ](evidence/r3/1350-webgl-306-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-306-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-306-404-restored.jpg).
- 306 м, битый JSON, день: [отказ](evidence/r3/1350-webgl-306-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-306-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-306-json-restored.jpg).
- 324 м, 404, ночь: [отказ](evidence/r3/1350-webgl-324-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-324-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-324-404-restored.jpg).
- 324 м, битый JSON, ночь: [отказ](evidence/r3/1350-webgl-324-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-324-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-324-json-restored.jpg).
- 630 м, 404, день: [отказ](evidence/r3/1350-webgl-630-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-630-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-630-404-restored.jpg).
- 630 м, битый JSON, день: [отказ](evidence/r3/1350-webgl-630-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-630-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-630-json-restored.jpg).
- 630 м, битый PNG, день: [отказ](evidence/r3/1350-webgl-630-png-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-630-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-630-png-restored.jpg).
- 650 м, 404, ночь: [отказ](evidence/r3/1350-webgl-650-404-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-650-404-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-650-404-restored.jpg).
- 650 м, битый JSON, ночь: [отказ](evidence/r3/1350-webgl-650-json-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-650-json-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-650-json-restored.jpg).
- 650 м, битый PNG, ночь: [отказ](evidence/r3/1350-webgl-650-png-blocked.jpg) / [возврат на тротуар](evidence/r3/1350-webgl-650-png-returned-to-boundary.jpg) / [точка восстановлена](evidence/r3/1350-webgl-650-png-restored.jpg).
