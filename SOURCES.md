# Данные и права

Код и оригинальные модели проекта распространяются под MIT. Это условие не заменяет лицензии сторонних материалов.

- Карта, геометрия улиц и зданий, адреса, береговые линии, пути, переходы, места фонарей и скамеек в [data/city.json](data/city.json) © [участники OpenStreetMap](https://www.openstreetmap.org/copyright). База и её производные доступны под [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Геометрия из [BBBike Minsk](https://download.bbbike.org/osm/bbbike/Minsk/) на 26.12.2026. Сгенерированные крыши и недостающие высоты являются приближением.
- Рельеф [data/heights.json](data/heights.json) рассчитан из [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (N53E027, 27.12.2026). Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. [Attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Высоты сглажены, берег выровнен по границе воды из OSM. Производный слой распространяется под ODbL 1.0.
- Фотографии мест из Wikimedia Commons и источники координат перечислены в [PHOTO-CREDITS.md](PHOTO-CREDITS.md). Оригинальные тексты в data/places.json доступны под [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Каждый снимок сохраняет собственную лицензию.
- Небо в 3D-сцене из Poly Haven под [CC0](https://polyhaven.com/license). [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) и [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky) уменьшены до 3072×1536. Это освещение сцены, не фото Минска.
- [Three.js](licenses/three.txt) под MIT, [Manrope](licenses/manrope.txt) под SIL OFL.
- Для [перил моста](docs/bridge.md), [деталей Ворот](docs/gate.md) и [арки Главпочтамта](docs/post-office.md) использована [Sculta](https://github.com/wrong-nebula/sculta/tree/6b63c235f32a2a57ebeb0b914f04cd6b4e669208) (CLI sculta-3d 0.5.1, [GPL-3.0-or-later](https://github.com/wrong-nebula/sculta/blob/6b63c235f32a2a57ebeb0b914f04cd6b4e669208/LICENSE)). В сайт входит геометрия из нашего исходника. Для запуска города и обычной сборки Sculta не требуется.

Геометрия [МАЗа](docs/maz203.md) и [фонарей](docs/avenue-lamp.md) построена для проекта по указанным в документации материалам. Изученные подходы к отрисовке перечислены в [описании освещения](docs/lighting.md).

## Маршрут Ратуша — Остров слёз

Линия в [данных маршрута](data/old-town-walk.json) получена из выгрузки Минска BBBike. Геоданные © [участники OpenStreetMap](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Пешеходные узлы, способ построения и ограничения указаны в [описании](docs/old-town-walk.md). Кадры в public/trail отрисованы из сцены и основаны на тех же геоданных. [Фотографии фасадов](docs/oldfront.md) служили ориентирами для моделирования. Расстановка [светильников](docs/leaf-light.md) условная.

## Площадь Независимости и проспект

Две [пешеходные линии](data/avenue-walk.json) и [подземные участки](docs/underpass.md) основаны на данных © [участников OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0, выгрузка BBBike Minsk. Оси и входы подогнаны к геометрии сцены. [Архитектурные исследования площади](docs/independence.md) и [фасадов проспекта](docs/avenue-detail.md) отделены от [каталога фотографий](PHOTO-CREDITS.md). Авторы и лицензии показываются и в самой галерее.

## Улица и фотографии в версии 0.7

Источники сгруппированы по задаче. [Книжный и универсам](docs/shops.md) сверены по уличным снимкам и трём точкам входов. [Тротуары](docs/curbs.md) опираются на фотографии проспекта и места остановок. [Перекрёсток](docs/people07.md) использует четыре узла светофоров из выгрузки OpenStreetMap. Длительность сигналов и траектории условны. Фотографии с указанием лицензий перечислены в [PHOTO-CREDITS.md](PHOTO-CREDITS.md). Остальные изображения из внешних источников использовались для визуальной сверки. [Контрольные кадры](docs/street.md) отрисованы в Three.js.
