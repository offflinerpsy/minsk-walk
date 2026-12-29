# №80 · повторная проверка стыков

Исходная редакция: `906d7b4d5778631726f6245a96cb18540833458d`. Воспроизведённый сбой на 1350×875 без WebGL: на 650 м при yaw 110° одинаковая камера, но при подходе с 575 м — 1 031 объект, по старой прямой ссылке — 607. После исправления — 1 031 в обоих случаях. Снимки прямой ссылки сделаны до любого разворота.

|Профиль|Сравнения (подход / ссылка)|Реальные покадровые шаги|Введённые ошибки HTTP|
|---|---:|---:|---:|
|[390-fallback](evidence/r2/390-fallback.json)|10|60|16|
|[1350-fallback](evidence/r2/1350-fallback.json)|10|60|16|
|[390-webgl](evidence/r2/390-webgl.json)|10|60|16|
|[1350-webgl](evidence/r2/1350-webgl.json)|10|60|16|

На всех сравнениях совпадают XYZ, курс, свет, набор ID тайлов и объектов, число треугольников. Автоматическое сравнение JPEG исключает верхнюю и нижнюю полосы с HUD; пиксели центральной области совпадают. Снимки приведены в одинаковом размере. Положительное и отрицательное боковое положение проверено двумя реальными нажатиями A/D в каждом профиле и отдельно до ±1,6 м в модульном тесте. Старые ссылки сохраняют прежнее положение на оси.

По 15 последовательных шагов от реального перетаскивания (максимум 0,24 м между записанными кадрами), в каждом направлении обоих стыков. После паузы координаты сохранены; кнопка «Разворот» меняет курс, повторный жест идёт назад. При фактическом HTTP 404, изменённых байтах JSON/PNG или задержанном HTTP-ответе непрочитанный участок не пересекается, а жест после разворота отводит на проверенную сторону. После отхода за полосу подгрузки запоздавший ответ отброшен.

[Тесты: 162/162](evidence/r2/npm-test.log) · [сборка](evidence/r2/npm-build.log) · [SHA и разница кадров](evidence/r2/summary.json) · [ограничения и источники](README.md). Автономный центр сохранил 44 538 666 байт и исходный SHA-256, публикации не было. Это эмуляция размеров в Chromium; WebGL использует SwiftShader. Модель схематическая, не фотограмметрия.

## Снимки

### 390-fallback

- academy650, day: [подход](evidence/r2/390-fallback-academy650-day-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-academy650-day-direct.jpg)
- academy650, night: [подход](evidence/r2/390-fallback-academy650-night-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-academy650-night-direct.jpg)
- 2400-west, day: [подход](evidence/r2/390-fallback-2400-west-day-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2400-west-day-direct.jpg)
- 2400-west, night: [подход](evidence/r2/390-fallback-2400-west-night-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2400-west-night-direct.jpg)
- 2400-east, day: [подход](evidence/r2/390-fallback-2400-east-day-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2400-east-day-direct.jpg)
- 2400-east, night: [подход](evidence/r2/390-fallback-2400-east-night-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2400-east-night-direct.jpg)
- 2680-west, day: [подход](evidence/r2/390-fallback-2680-west-day-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2680-west-day-direct.jpg)
- 2680-west, night: [подход](evidence/r2/390-fallback-2680-west-night-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2680-west-night-direct.jpg)
- 2680-east, day: [подход](evidence/r2/390-fallback-2680-east-day-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2680-east-day-direct.jpg)
- 2680-east, night: [подход](evidence/r2/390-fallback-2680-east-night-approach.jpg) / [открытие ссылки](evidence/r2/390-fallback-2680-east-night-direct.jpg)

### 1350-fallback

- academy650, day: [подход](evidence/r2/1350-fallback-academy650-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-academy650-day-direct.jpg)
- academy650, night: [подход](evidence/r2/1350-fallback-academy650-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-academy650-night-direct.jpg)
- 2400-west, day: [подход](evidence/r2/1350-fallback-2400-west-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2400-west-day-direct.jpg)
- 2400-west, night: [подход](evidence/r2/1350-fallback-2400-west-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2400-west-night-direct.jpg)
- 2400-east, day: [подход](evidence/r2/1350-fallback-2400-east-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2400-east-day-direct.jpg)
- 2400-east, night: [подход](evidence/r2/1350-fallback-2400-east-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2400-east-night-direct.jpg)
- 2680-west, day: [подход](evidence/r2/1350-fallback-2680-west-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2680-west-day-direct.jpg)
- 2680-west, night: [подход](evidence/r2/1350-fallback-2680-west-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2680-west-night-direct.jpg)
- 2680-east, day: [подход](evidence/r2/1350-fallback-2680-east-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2680-east-day-direct.jpg)
- 2680-east, night: [подход](evidence/r2/1350-fallback-2680-east-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-fallback-2680-east-night-direct.jpg)

### 390-webgl

- academy650, day: [подход](evidence/r2/390-webgl-academy650-day-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-academy650-day-direct.jpg)
- academy650, night: [подход](evidence/r2/390-webgl-academy650-night-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-academy650-night-direct.jpg)
- 2400-west, day: [подход](evidence/r2/390-webgl-2400-west-day-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2400-west-day-direct.jpg)
- 2400-west, night: [подход](evidence/r2/390-webgl-2400-west-night-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2400-west-night-direct.jpg)
- 2400-east, day: [подход](evidence/r2/390-webgl-2400-east-day-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2400-east-day-direct.jpg)
- 2400-east, night: [подход](evidence/r2/390-webgl-2400-east-night-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2400-east-night-direct.jpg)
- 2680-west, day: [подход](evidence/r2/390-webgl-2680-west-day-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2680-west-day-direct.jpg)
- 2680-west, night: [подход](evidence/r2/390-webgl-2680-west-night-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2680-west-night-direct.jpg)
- 2680-east, day: [подход](evidence/r2/390-webgl-2680-east-day-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2680-east-day-direct.jpg)
- 2680-east, night: [подход](evidence/r2/390-webgl-2680-east-night-approach.jpg) / [открытие ссылки](evidence/r2/390-webgl-2680-east-night-direct.jpg)

### 1350-webgl

- academy650, day: [подход](evidence/r2/1350-webgl-academy650-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-academy650-day-direct.jpg)
- academy650, night: [подход](evidence/r2/1350-webgl-academy650-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-academy650-night-direct.jpg)
- 2400-west, day: [подход](evidence/r2/1350-webgl-2400-west-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2400-west-day-direct.jpg)
- 2400-west, night: [подход](evidence/r2/1350-webgl-2400-west-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2400-west-night-direct.jpg)
- 2400-east, day: [подход](evidence/r2/1350-webgl-2400-east-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2400-east-day-direct.jpg)
- 2400-east, night: [подход](evidence/r2/1350-webgl-2400-east-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2400-east-night-direct.jpg)
- 2680-west, day: [подход](evidence/r2/1350-webgl-2680-west-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2680-west-day-direct.jpg)
- 2680-west, night: [подход](evidence/r2/1350-webgl-2680-west-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2680-west-night-direct.jpg)
- 2680-east, day: [подход](evidence/r2/1350-webgl-2680-east-day-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2680-east-day-direct.jpg)
- 2680-east, night: [подход](evidence/r2/1350-webgl-2680-east-night-approach.jpg) / [открытие ссылки](evidence/r2/1350-webgl-2680-east-night-direct.jpg)
