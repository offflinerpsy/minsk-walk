# Троицкое предместье: три контрольных сравнения

Слева фотография источника (поле кадра сохранено). В центре и справа — отдельные кадры настоящей геометрии в игре. Ночное освещение смоделировано и не является документальным.

| Ракурс | Фото | Модель днём | Модель ночью |
|---|---|---|---|
| 3. Старовиленская, 2 | ![Угол дома, Ludvig14](../public/gallery/trinity-2-street.jpg) | ![3 днём](../public/visits/trinity-3.webp) | ![3 ночью](../public/visits/trinity-3-night.webp) |
| 4. Двор музея | ![Наружная лестница, Homoatrox](../public/gallery/trinity-yard-p28.jpg) | ![4 днём](../public/visits/trinity-4.webp) | ![4 ночью](../public/visits/trinity-4-night.webp) |
| 6. С противоположного берега | ![Берег в 2019 году, Homoatrox](../public/gallery/trinity-bank-low.jpg) | ![6 днём](../public/visits/trinity-6.webp) | ![6 ночью](../public/visits/trinity-6-night.webp) |

[Карточки авторов, оригиналы и лицензии](../PHOTO-CREDITS.md#троицкое-предместье--виртуальный-визит). Постоянные прямые ссылки в приложении имеют форму `?visit=trinity&angle=4` и `?visit=trinity&angle=6`; для ночи добавьте `&time=night`.

**Труба.** Положение и высота колпака не менялись. Нижняя кромка шахты продлена в кровлю. Тест берёт реальные вершины пакета дома 25387268 и для каждого из четырёх углов шахты пересекает луч с отрисовываемыми треугольниками скатов. Кровля выше нижней точки на **1,005 / 0,973 / 0,274 / 0,306 м**. При старой высоте два угла не доходили до крыши. [Крупный план с улицы](evidence/trinity-chimney-seat.webp):

![Стык ската и двух сторон основания трубы](evidence/trinity-chimney-seat.webp)

**Двор.** [Геометка музея](https://www.openstreetmap.org/node/281922132) лежит в контуре дома №15. На снимках p28 и p45 в одном порядке видны две лестницы, балкон с тремя светлыми дугами, красный пояс окон и затенённый свод справа. Пропорции оценочные. В глубине ниши не воспроизведены ни дальний вид, ни помещения. Оба исходных снимка сохранены в галерее. Модель не меняет коллизии и не объявляет двор проходным.

**Берег.** Дневной снимок 31.05.2019 показывает воду перед набережной. Камера модели стоит на суше на противоположном берегу, на высоте глаз 1,77 м; луч к фасадам пересекает воду. Сверяются ритм домов, крыши, полоса травы/дорожек. В игре полоса травы тоньше и склон заметно положе, чем на снимке. Выраженные лестничные спуски на фото в этой модели не воспроизведены. Посадки и отдельные крыши также отличаются. Сцену не подменяли фотографией и не изменяли высоты ради совпадения. Старый высотный снимок оставлен для обзора квартала.

Воспроизведение из корня репозитория (`CHROME` указывает на Chromium с программным WebGL2):

```sh
npm ci && npm test && npm run build
VISIT=trinity node tools/postcards.mjs trinity-3 trinity-4 trinity-6
VISIT=trinity PHASE=2 node tools/postcards.mjs trinity-3 trinity-4 trinity-6
VISIT=trinity EVIDENCE=chimney FRAMES=docs/evidence node tools/postcards.mjs trinity-chimney-seat
node tools/check-trinity.mjs --angle=4
node tools/check-trinity.mjs --mobile --angle=6
node tools/check-trinity.mjs --webgl --angle=4
node tools/check-trinity.mjs --webgl --mobile --angle=6
node tools/check-trinity.mjs --webgl --route
node tools/check-trinity.mjs --webgl --route --back
node tools/old-town-clearance.mjs
```
