# Минск в деталях

[Шесть ракурсов за минуту](https://offflinerpsy.github.io/minsk-walk/?walk=street#gum) · [Вечерний свет](https://offflinerpsy.github.io/minsk-walk/?walk=street&time=night#gum) · [Девять фотографий](https://offflinerpsy.github.io/minsk-walk/?photos=street#town-hall)

Короткий обзор соединяет отдельные сцены на проспекте, у Ратуши и на берегу Свислочи. В каждом кадре камера движется десять секунд на высоте 1,77 м. В режиме уменьшенного движения выберите вид стрелками. В 3D кнопка «Свободно» оставляет вас в точке съёмки. Чтобы пройти непрерывно по улицам, нажмите R и выберите один из трёх пешеходных маршрутов.

## Сравнение с одной точки

Левый столбец отрисован из [исходников версии 0.6](https://github.com/offflinerpsy/minsk-walk/tree/f69064cd68c82b7b3b6e7ada88273afa02459669). В обоих столбцах одни и те же координаты [камер](../src/streetShots.js), время анимации 4,2 с, дневное освещение и размер 1280 × 800. Нажмите название, чтобы попасть в сцену.

| Место | 0.6 | 0.7 |
| --- | --- | --- |
| [Центральный книжный](https://offflinerpsy.github.io/minsk-walk/?view=book-shop#gum) | ![Дом 19 прежде](compare-06/book-shop.webp) | ![Витрины книжного](../public/square/book-shop.webp) |
| [У остановки](https://offflinerpsy.github.io/minsk-walk/?view=kerb#gum) | ![Тротуар прежде](compare-06/kerb.webp) | ![Борт, решётки и плитка](../public/square/kerb.webp) |
| [Улица Ленина](https://offflinerpsy.github.io/minsk-walk/?view=boulevard#gum) | ![Перекрёсток прежде](compare-06/boulevard.webp) | ![Машины на красном](../public/square/boulevard.webp) |
| [Универсам](https://offflinerpsy.github.io/minsk-walk/?view=central-market#gum) | ![Дом 23 прежде](compare-06/central-market.webp) | ![Арочный портал и стекло](../public/square/central-market.webp) |
| [Галерея Ратуши](https://offflinerpsy.github.io/minsk-walk/?view=linden#town-hall) | ![Кроны прежде](compare-06/linden.webp) | ![Кора и листья вблизи](../public/square/linden.webp) |
| [Троицкое](https://offflinerpsy.github.io/minsk-walk/?view=riverside#trinity) | ![Берег прежде](compare-06/riverside.webp) | ![Тени на набережной](../public/square/riverside.webp) |

## Из чего собрана улица

- [Витрины](shops.md) привязаны к трём входам в домах 19 и 23 по проспекту Независимости. Вывески, книги, прилавки, столики и козырьки смоделированы вручную в коде. Отражение противоположного фасада рассчитано приближённо. Через дверь пройти пока нельзя.
- [Мощение](curbs.md) включает 2,94 км отдельных бордюрных камней в сумме по сторонам улиц. У входов в переходы и остановок предусмотрены разрывы. Участки у тротуара не меняют высоту шага. Улица получила 124 решётки, 83 люка и 28 скамеек с отдельными планками и металлическими опорами. Места люков и решёток условные.
- [Прохожие и машины](people07.md) движутся по упрощённым траекториям. Четыре подхода у ГУМа работают по придуманному циклу в 36 секунд. На других перекрёстках общего регулятора нет. Подземный переход доступен игроку. Автоматического движения прохожих по лестницам пока нет.
- [Деревья](trees.md) меняют форму под ветром. Направление света в пределах кадра сохраняется. На ходу камера поднимается и опускается максимум на 1,7 см, затухание начинается при остановке. При включённом уменьшении движения этот эффект выключен.

## Как проверить

После установки зависимостей выполните команды с путём к Chromium Headless Shell в переменной CHROME.

```sh
npm test
node tests/tree-benchmark.mjs
for name in street old-town plaza avenue; do
  TRAIL="$name" node tools/old-town-clearance.mjs
done
npm run build
node tools/check-guide.mjs
node tools/check-guide.mjs --mobile
node tools/check-guide.mjs --webgl --mobile
node tools/check-guide.mjs --webgl
```

Проверка на пересечения берёт точки на высоте 0,55, 1,12 и 1,77 м с шагом до 20 см. На шести отдельных проездах камеры проверена 621 точка, на маршруте через Верхний город 20 601, на коротком проходе через площадь 3 573, на длинном маршруте по проспекту 21 906. Во всех четырёх случаях ближайшая проверенная статическая геометрия оставалась за пределами допуска 36 см. Движущиеся объекты и состояние реальных лестниц требуют отдельных проверок.

Чтобы обновить резервные кадры для браузеров без WebGL 2, запустите сборку в два прохода.

```sh
SQUARE=street PHASE=0 node tools/postcards.mjs
SQUARE=street PHASE=2 node tools/postcards.mjs
npm run build
```
