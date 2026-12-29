# Независимая проверка: trade-unions

Браузер: Chromium 159.0.8154.112, настоящий WebGL2 либо принудительно отключённый WebGL. Конкретные нативные драйверы и документ указаны для каждого профиля в протоколе. Автономный HTML сборки имеет SHA‑256 `5b5f9c658bbba95f6962157fb511a1f6e64513bf8a5ac3ac0bc336234e4a925d`. Вторая форма этого же локального билда имеет SHA‑256 `c137816c57c73a87453993040a1e356554c2f790d98bdbc3b334cc67d3a76a48`. [Побайтовая сверка](online-offline-parity.json) подтверждает тождество JS, CSS, текста и всех отдельных активов. Внешняя сеть заблокирована; у веб-формы разрешён только loopback. Использованы действительные кнопки, камера и кадры приложения, а не подмена фона.

| Размер | Режим / HTML | Видов × 2 света | Фотосравнений | Кадров | Возврат |
|---|---|---:|---:|---:|---|
| 390×844 | webgl SwiftShader / web (loopback) | 8 × 2 | 16 | 0 | матрица Δ=0 |
| 390×844 | fallback / offline (file) | 8 × 2 | 16 | 24 | исходный SHA кадра |
| 1350×875 | webgl Mesa / web (loopback) | 8 × 2 | 16 | 0 | матрица Δ=0 |
| 1350×875 | fallback / offline (file) | 8 × 2 | 16 | 24 | исходный SHA кадра |

Холодных прямых ссылок: 16. Zoom → центр → возврат оставляет активным тот же ракурс. Общий маршрут в 3D перед входом поворачивали перетаскиванием мыши; после выхода проверены расстояние, режим и все 16 элементов матрицы. Для статического вида проверены расстояние, адрес и SHA исходного кадра. На полном экране GPU-проверены 32 матрицы: max ΔXYZ = 0.000025 м, max Δнаправления = 0.000002°. Действительные подписи, назначения меток, SHA каждого фото и кадра, фокус ссылки на оригинал — в журналах.

## Доказательства
- [Итог по четырём профилям](independent-validation.json), [позиция и направление камеры](camera-proof.json), [прямые ссылки](direct-urls.json).
- [npm test](npm-test.log), [npm run build](npm-build.log), [побайтовая воспроизводимость](repro.txt).
- 48 полноэкранных кадров основных прогонов собраны в четырёх листах фотопар ниже. Для телефона и настольного при каждом освещении в журнале есть независимые хеши соответствующих файлов.
- Нативные растры области WebGL (если присутствуют) записаны без накладок UI; в JSON указан фактический размер буфера. Они не выдаются за полноэкранный скриншот.
- Фотопары для просмотра (день / фотография либо честно обозначенный ориентир / ночь):
  - [Полноэкранный WebGL: trade-unions-03-day-full-native-1350x875](trade-unions-03-day-full-native-1350x875.jpg)
  - [Полноэкранный WebGL: trade-unions-03-night-full-native-1350x875](trade-unions-03-night-full-native-1350x875.jpg)
  - [trade-unions-fallback-1350-triptychs-1](trade-unions-fallback-1350-triptychs-1.jpg)
  - [trade-unions-fallback-1350-triptychs-2](trade-unions-fallback-1350-triptychs-2.jpg)
  - [trade-unions-fallback-390-triptychs-1](trade-unions-fallback-390-triptychs-1.jpg)
  - [trade-unions-fallback-390-triptychs-2](trade-unions-fallback-390-triptychs-2.jpg)

В каталоге [actual-webgl-native](actual-webgl-native/) сохранены дополнительные подлинные кадры мобильного WebGL (1–5 днём, 1–4 в сравнении) и первый широкий кадр с другого запуска той же автономной сборки. Этот запуск был остановлен с ошибкой compositor; он не подменяет четыре завершённых браузерных протокола.

## Повторение
Понадобятся Node с зависимостями проекта, Python 3, Playwright и Pillow, совместимый настольный Chromium/Chrome for Testing. Не нужны Actions, сеть для работы готового файла или публикация. В переменной ROOT — рабочая копия интегрированного проекта с `dist/index.html` после `npm run build`; в OUT — отдельный каталог.

```bash
export CHROME=/path/to/chrome-headless-shell
# Для профиля Mesa: export QA_GL=mesa EGL_PLATFORM=surfaceless GALLIUM_DRIVER=llvmpipe LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=3
export ROOT=/path/to/local/integrated-project OUT=/tmp/fresh-check
mkdir -p "$OUT"
export ENTRY='?walk=avenue&back=1#october'
python replay/asset-parity.py "$ROOT" "$OUT/online-offline-parity.json"
for w in 390 1350; do for m in fallback webgl; do runner=verify.py; if [ "$m" = webgl ] && [ -f replay/online.py ]; then runner=online.py; fi; python replay/"$runner" "$ROOT" "$OUT" trade-unions "$w" "$m"; done; done
python replay/verify-links.py "$ROOT" "$OUT/direct-urls.json" trade-unions
node replay/verify-camera.mjs "$ROOT" "$OUT" trade-unions > "$OUT/camera-proof.json"
node replay/ray.mjs "$ROOT" > "$OUT/ray.json"
node replay/secondary-final.mjs "$ROOT" > "$OUT/secondary-final.json"
node replay/world-slide.mjs "$ROOT" > "$OUT/world-slide.json"
node replay/arc-views.mjs "$ROOT" > "$OUT/arc-views.json"
```

Значения относятся к геометрии и текстам этой конкретной сборки. Офлайн-проверка не подтверждает доступность внешних лицензированных оригиналов, неутверждённые архитектурные обмеры или видимость сквозь листву на местности.
