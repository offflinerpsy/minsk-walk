# Независимая проверка: circus

Браузер: Chromium 159.0.8154.112, настоящий WebGL2 либо принудительно отключённый WebGL. Конкретные нативные драйверы и документ указаны для каждого профиля в протоколе. Автономный HTML сборки имеет SHA‑256 `c92970d1a0b1f9a2a064cbf92201b8bdf774bf20f38ee7a273765d27f52c8303`. Вторая форма этого же локального билда имеет SHA‑256 `a5737e9d8e907ed793dec708334c0a7894a48db565b01bc8c9e6313920a79686`. [Побайтовая сверка](online-offline-parity.json) подтверждает тождество JS, CSS, текста и всех отдельных активов. Внешняя сеть заблокирована; у веб-формы разрешён только loopback. Использованы действительные кнопки, камера и кадры приложения, а не подмена фона.

| Размер | Режим / HTML | Видов × 2 света | Фотосравнений | Кадров | Возврат |
|---|---|---:|---:|---:|---|
| 390×844 | webgl Mesa / web (loopback) | 11 × 2 | 22 | 22 | матрица Δ=0 |
| 390×844 | fallback / offline (file) | 11 × 2 | 22 | 33 | исходный SHA кадра |
| 1350×875 | webgl Mesa / web (loopback) | 11 × 2 | 22 | 22 | матрица Δ=0 |
| 1350×875 | fallback / offline (file) | 11 × 2 | 22 | 33 | исходный SHA кадра |

Холодных прямых ссылок: 22. Zoom → центр → возврат оставляет активным тот же ракурс. Общий маршрут в 3D перед входом поворачивали перетаскиванием мыши; после выхода проверены расстояние, режим и все 16 элементов матрицы. Для статического вида проверены расстояние, адрес и SHA исходного кадра. На полном экране GPU-проверены 44 матрицы: max ΔXYZ = 0.000061 м, max Δнаправления = 0.000002°. Действительные подписи, назначения меток, SHA каждого фото и кадра, фокус ссылки на оригинал — в журналах.

## Доказательства
- [Итог по четырём профилям](independent-validation.json), [позиция и направление камеры](camera-proof.json), [прямые ссылки](direct-urls.json).
- [npm test](npm-test.log), [npm run build](npm-build.log), [побайтовая воспроизводимость](repro.txt).
- [66 кадров основных журналов и дополнительные нативные снимки](frames.md) (отпечаток исходного единого архива до разбиения: `3fb41338690fc13ad3520300d82c1dac70982c3e18fb7a4fbf2dc744bdab4ec5`). Для телефона и настольного при каждом освещении в журнале есть независимые хеши соответствующих файлов.
- Нативные растры области WebGL (если присутствуют) записаны без накладок UI; в JSON указан фактический размер буфера. Они не выдаются за полноэкранный скриншот.
- Фотопары для просмотра (день / фотография либо честно обозначенный ориентир / ночь):
  - [Полноэкранный WebGL: circus-03-day-full-native-1350x875](circus-03-day-full-native-1350x875.jpg)
  - [Полноэкранный WebGL: circus-03-day-full-native-390x844](circus-03-day-full-native-390x844.jpg)
  - [Полноэкранный WebGL: circus-03-night-full-native-1350x875](circus-03-night-full-native-1350x875.jpg)
  - [Полноэкранный WebGL: circus-03-night-full-native-390x844](circus-03-night-full-native-390x844.jpg)
  - [circus-fallback-1350-triptychs-1](circus-fallback-1350-triptychs-1.jpg)
  - [circus-fallback-1350-triptychs-2](circus-fallback-1350-triptychs-2.jpg)
  - [circus-fallback-1350-triptychs-3](circus-fallback-1350-triptychs-3.jpg)
  - [circus-fallback-390-triptychs-1](circus-fallback-390-triptychs-1.jpg)
  - [circus-fallback-390-triptychs-2](circus-fallback-390-triptychs-2.jpg)
  - [circus-fallback-390-triptychs-3](circus-fallback-390-triptychs-3.jpg)
  - [circus-native-1350-triptychs-1](circus-native-1350-triptychs-1.jpg)
  - [circus-native-1350-triptychs-2](circus-native-1350-triptychs-2.jpg)
  - [circus-native-1350-triptychs-3](circus-native-1350-triptychs-3.jpg)
  - [circus-native-1350-triptychs-4](circus-native-1350-triptychs-4.jpg)
  - [circus-native-390-triptychs-1](circus-native-390-triptychs-1.jpg)
  - [circus-native-390-triptychs-2](circus-native-390-triptychs-2.jpg)
  - [circus-native-390-triptychs-3](circus-native-390-triptychs-3.jpg)
  - [circus-native-390-triptychs-4](circus-native-390-triptychs-4.jpg)

Подлинные полноэкранные WebGL-кадры всех 11 видов: 11 × день/ночь × 2 размера = **44**. На каждом видны собственные метки и интерфейс, а не постер вместо 3D. [Журнал 390](circus-native-gallery-390.json) · [журнал 1350](circus-native-gallery-1350.json). Эти 44 растра дополнительно проверены с нативными матрицами независимых интерактивных прогонов; фотопары в восьми листах с именем native включают оригинальную панель сравнения.

Для №18 открыты 10 реальных фотопар и одна офлайн-схема, в каждой из четырёх конфигураций днём и ночью. Проверка ссылок в этом случае означает сверку href и видимой подписи, а не загрузку внешнего оригинала. При массовой проверке WebGL неподвижный кадр исходного приложения просчитывался по одному настоящему requestAnimationFrame; для дополнительных полноэкранных снимков использовался обычный непрерывный рендер.
Дополнительный случай 1350×875: на обратном ходу посетитель прошёл 0.272 м от отметки 54.836 м, повернул камеру мышью, и после осмотра вернулся на 54.564 м без смены направления и без привязки к ближайшей остановке.

В ракурсе №7 сравнение открывает офлайн-схему видимой преграды с направлением глаза; это не наземная фотография. Наличие исходных фото с той же точки не заявляется.

## Повторение
Понадобятся Node с зависимостями проекта, Python 3, Playwright и Pillow, совместимый настольный Chromium/Chrome for Testing. Не нужны Actions, сеть для работы готового файла или публикация. В переменной ROOT — рабочая копия интегрированного проекта с `dist/index.html` после `npm run build`; в OUT — отдельный каталог.

```bash
export CHROME=/path/to/chrome-headless-shell
# Для профиля Mesa: export QA_GL=mesa EGL_PLATFORM=surfaceless GALLIUM_DRIVER=llvmpipe LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=3
export ROOT=/path/to/local/integrated-project OUT=/tmp/fresh-check
mkdir -p "$OUT"
export ENTRY='?walk=circus&metres=0#circus'
python replay/asset-parity.py "$ROOT" "$OUT/online-offline-parity.json"
for w in 390 1350; do for m in fallback webgl; do runner=verify.py; if [ "$m" = webgl ] && [ -f replay/online.py ]; then runner=online.py; fi; python replay/"$runner" "$ROOT" "$OUT" circus "$w" "$m"; done; done
python replay/verify-links.py "$ROOT" "$OUT/direct-urls.json" circus
node replay/verify-camera.mjs "$ROOT" "$OUT" circus > "$OUT/camera-proof.json"
node replay/circus-side.mjs "$ROOT" > "$OUT/circus-side.json"
node replay/circus-fittings.mjs "$ROOT" > "$OUT/circus-fittings.json"
node replay/circus-route.mjs "$ROOT" "$ROOT/data/circus-walk.json" > "$OUT/circus-route.json"
node replay/circus-approach.mjs "$ROOT" > "$OUT/circus-approach.json"
# Полная независимая серийная съёмка WebGL и её сверка:
export EGL_PLATFORM=surfaceless GALLIUM_DRIVER=llvmpipe LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=3 QA_GL=mesa
python replay/certify.py "$OUT" circus
for w in 390 1350; do python replay/full-native.py "$ROOT" "$OUT" circus "$w"; done
python replay/attach-native.py "$OUT" circus
```

Значения относятся к геометрии и текстам этой конкретной сборки. Офлайн-проверка не подтверждает доступность внешних лицензированных оригиналов, неутверждённые архитектурные обмеры или видимость сквозь листву на местности.
