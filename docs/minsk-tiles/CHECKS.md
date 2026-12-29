# №80 · результаты локальных проверок

Проверена собранная копия, не опубликованный сайт. Все SHA и первичные серии — в [summary.json](evidence/summary.json). Номера в именах — ширина CSS viewport. Устройства эмулированы; WebGL — программный SwiftShader, не GPU физического телефона. Обычный центр: 44538666 байт; отдельный режим (включая все данные и фото): 1348824 байт.

|Размер и режим|Сборка|До первого управления, мс|p95 кадра, мс|Вызовов GL/кадр|JS heap в серии, МиБ|Кадры / развороты на стыке|
|---|---|---:|---:|---:|---:|---:|
|390-webgl|[baseline](evidence/390-webgl-baseline.json)|44543.3|4862.3|58.5|289.92–289.92|0 / 0|
|390-webgl|[route](evidence/390-webgl-route.json)|2673.2|20.1|4|132.56–132.56|564 / 8|
|390-fallback|[baseline](evidence/390-fallback-baseline.json)|3346|21.5|н/п|103.95–103.95|0 / 0|
|390-fallback|[route](evidence/390-fallback-route.json)|417.7|37.7|н/п|117.3–117.3|564 / 8|
|1350-webgl|[baseline](evidence/1350-webgl-baseline.json)|43828.9|11519.6|76.2|289.92–289.92|0 / 0|
|1350-webgl|[route](evidence/1350-webgl-route.json)|528.2|471.2|4|159.26–159.26|564 / 8|
|1350-fallback|[baseline](evidence/1350-fallback-baseline.json)|2389.6|21|н/п|110.63–110.63|0 / 0|
|1350-fallback|[route](evidence/1350-fallback-route.json)|594.6|113.9|н/п|256.54–256.54|564 / 8|

Один холодный контекст на профиль и сборку; 60 кадров движения в серии. Это сравнение двух разных сцен на одном стенде, а не общий прирост скорости и не измерение p95 на парке устройств. Бакеты Chromium JS heap не равны общей памяти, GPU-памяти или её пику. Время центра от Navigation Start до скрытия загрузки, демо — до доступной камеры после чтения локального участка. Ускоренные обходы фиксируются отдельно; они не входят в p95.

Независимые [измерения стыков](evidence/seams.json), [ошибки HTTP/байтов и безопасный возврат](evidence/io-faults.json), [npm test](evidence/test.log), [npm run build](evidence/build.log), [точки, направления и ссылки](survey.json).

## Кадры с одной сборки

**west** · 390-webgl: [день](evidence/390-webgl-west-day.jpg) / [ночь](evidence/390-webgl-west-night.jpg) · 390-fallback: [день](evidence/390-fallback-west-day.jpg) / [ночь](evidence/390-fallback-west-night.jpg) · 1350-webgl: [день](evidence/1350-webgl-west-day.jpg) / [ночь](evidence/1350-webgl-west-night.jpg) · 1350-fallback: [день](evidence/1350-fallback-west-day.jpg) / [ночь](evidence/1350-fallback-west-night.jpg)
**first-seam** · 390-webgl: [день](evidence/390-webgl-first-seam-day.jpg) / [ночь](evidence/390-webgl-first-seam-night.jpg) · 390-fallback: [день](evidence/390-fallback-first-seam-day.jpg) / [ночь](evidence/390-fallback-first-seam-night.jpg) · 1350-webgl: [день](evidence/1350-webgl-first-seam-day.jpg) / [ночь](evidence/1350-webgl-first-seam-night.jpg) · 1350-fallback: [день](evidence/1350-fallback-first-seam-day.jpg) / [ночь](evidence/1350-fallback-first-seam-night.jpg)
**curb** · 390-webgl: [день](evidence/390-webgl-curb-day.jpg) / [ночь](evidence/390-webgl-curb-night.jpg) · 390-fallback: [день](evidence/390-fallback-curb-day.jpg) / [ночь](evidence/390-fallback-curb-night.jpg) · 1350-webgl: [день](evidence/1350-webgl-curb-day.jpg) / [ночь](evidence/1350-webgl-curb-night.jpg) · 1350-fallback: [день](evidence/1350-fallback-curb-day.jpg) / [ночь](evidence/1350-fallback-curb-night.jpg)
**academy** · 390-webgl: [день](evidence/390-webgl-academy-day.jpg) / [ночь](evidence/390-webgl-academy-night.jpg) · 390-fallback: [день](evidence/390-fallback-academy-day.jpg) / [ночь](evidence/390-fallback-academy-night.jpg) · 1350-webgl: [день](evidence/1350-webgl-academy-day.jpg) / [ночь](evidence/1350-webgl-academy-night.jpg) · 1350-fallback: [день](evidence/1350-fallback-academy-day.jpg) / [ночь](evidence/1350-fallback-academy-night.jpg)
**east** · 390-webgl: [день](evidence/390-webgl-east-day.jpg) / [ночь](evidence/390-webgl-east-night.jpg) · 390-fallback: [день](evidence/390-fallback-east-day.jpg) / [ночь](evidence/390-fallback-east-night.jpg) · 1350-webgl: [день](evidence/1350-webgl-east-day.jpg) / [ночь](evidence/1350-webgl-east-night.jpg) · 1350-fallback: [день](evidence/1350-fallback-east-day.jpg) / [ночь](evidence/1350-fallback-east-night.jpg)

Журналы кадров: [390-webgl](evidence/390-webgl-frames.json.gz) · [390-fallback](evidence/390-fallback-frames.json.gz) · [1350-webgl](evidence/1350-webgl-frames.json.gz) · [1350-fallback](evidence/1350-fallback-frames.json.gz). Формат: [время, событие, S, X, Y, Z, курс, ID участка].
