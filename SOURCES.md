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

## Виртуальные визиты 0.8

Авторские тексты трёх карточек распространяются под [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Фотографии и архивный чертёж](PHOTO-CREDITS.md#виртуальные-визиты-08) сохраняют условия оригиналов. Кадры в `public/visits` отрисованы в Three.js по моделям проекта на карте © [участники OpenStreetMap](https://www.openstreetmap.org/copyright). Видео открываются на каналах издателей в YouTube. В репозитории хранятся только ссылки на них.

### Красный костёл

[Карточка](data/visit-red-church.json) · [Модель и её ограничения](docs/red08.md)

[Владимир Денисов, история костёла, 1996, с. 6](<https://knihi-online.com/kasciel-sv-symona-i-sv-alieny.html>) · [Снимок освящения в Tygodnik Wileński, 1911, № 2](<https://commons.wikimedia.org/wiki/File:Kosciol_Sw_Szymona_i_Sw_Heleny_Minsk_1910_1.jpg>) · [Monumental.by о витражах Гавриила Ващенко](<https://monumental.by/ru/point/kostyel-svyatykh-simona-i-eleny/>) · [Роза со стороны нефа, Wowan1978, 2022](<https://commons.wikimedia.org/wiki/File:Interior_of_the_Church_of_Saints_Simon_and_Helena_in_Minsk_with_a_rose_window_and_stained_glass.jpg>).

[msj. by · история костёла в рассказе ксендза Юрия Санько, 25 мин 51 с](<https://www.youtube.com/watch?v=O6TkBZrCvZ8>).

### Минская ратуша

[Карточка](data/visit-town-hall.json) · [Модель и её ограничения](docs/hall08.md)

[Музей истории города Минска, фотографии залов и экспонатов](<https://minskmuseum.by/minskaya-gorodskaya-ratusha#exposition>) · [Тэадор Крамэр, чертёж 1800 года, РГВИА](<https://commons.wikimedia.org/wiki/File:Mienskaja_ratu%C5%A1a._%D0%9C%D0%B5%D0%BD%D1%81%D0%BA%D0%B0%D1%8F_%D1%80%D0%B0%D1%82%D1%83%D1%88%D0%B0_%28T._Kramer,_1800%29_%284%29.jpg>) · [Музейный снимок ключа от города](<https://minskmuseum.by/images/ratusha_pic/picture-2.jpg>) · [Caparol о фасадах и восстановлении ратуши](<https://www.caparol.by/obekty/istoricheskie-i-religiozno-kultovye-sooruzhenija/minskaja-gorodskaja-ratusha-g-minsk-2010-g-i-2017-g>).

[Беларусь 1 · «Маршрут построен», глава о ратуше с 06:11](<https://www.youtube.com/watch?v=G1a2Ztpiub0&t=371s>).

### Большой театр Беларуси

[Карточка](data/visit-opera.json) · [Модель и её ограничения](docs/opera08.md)

[Сообщение Большого театра об открытии здания](<https://t.me/bolshoibelarus/29136>) · [Анатолий Шабалин, «Улучшить и сохранить…»](<https://ais.by/story/2322>) · [Историческая справка Ассоциации музыкальных театров](<https://amuzteatr.ru/gosudarstvennyj-teatr-opery-i-baleta-respubliki-belarus/>).

[Киностудия «Беларусьфильм» · «Большой театр. Республика Беларусь», 5 мин](<https://www.youtube.com/watch?v=ilWF9ja3xwI>) · [Vladimir Vladimir · экскурсия по театру и в закулисье, 6 мин 53 с](<https://www.youtube.com/watch?v=YIj3twOfkz4>).

## Виртуальные визиты 0.9

Тексты и подписи ссылаются на материалы ниже. [Фотографии и лицензии](PHOTO-CREDITS.md#виртуальные-визиты-09) указаны отдельно. Видеозаписи открываются на страницах публикаторов. Мы не встраиваем плееры и не включаем копии видео в сборку.

### Вокзал Минск-Пассажирский

[Как построена модель](docs/station09.md) · [Сценарий и привязка к снимкам](data/visit-station.json)

- [Белорусская железная дорога · первый поезд в Вильно и история станции](<https://t.me/belrw_official/29689>)
- [Виленский вокзал · оригинал почтовой открытки на Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Vilenski_vakza%C5%82,_Miensk,_Bie%C5%82aru%C5%9B.jpg>)
- [Архитектор Владимир Даниленко · проекты и конкурсы 1974 и 1992 годов](<https://ais.by/story/1336>)
- [Белорусская железная дорога · к 25-летию открытия нового вокзала](<https://t.me/belrw_official/28834>)
- [БелТА · сообщение от 28 декабря 2000 года в архиве АФН](<https://afn.by/news/i/4879>)
- [Railwayz.info · история станции Минск-Пассажирский и переходов к метро](<https://railwayz.info/news/2621>)

**Видео**

- [Прогулка по вокзалу и залу ожидания](<https://www.youtube.com/watch?v=BEPOkrM8EpA>) · Kate BY · 2021
- [От вокзала до Центрального автовокзала](<https://www.youtube.com/watch?v=iMSidG3Yv0A>) · NewMinskCity videowalks · 2024
- [День рождения вокзала · 29 секунд](<https://t.me/belrw_official/28836>) · СБ. Беларусь сегодня · в канале Белорусской железной дороги

### Ворота Минска

[Как построена модель](docs/gates09.md) · [Сценарий и привязка к снимкам](data/visit-gates.json)

- [Caparol в Беларуси · архитектура и отделка башен на Привокзальной площади](<https://www.caparol.by/obekty/pamjatniki-arkhitektury/quotvorota-gorodaquot-na-privokzalnoi-ploshchadi-g-minsk-2004-g>)
- [Arzamas · Борис Рубаненко и скульпторы ансамбля](<https://arzamas.academy/mag/1374-minsk>)
- [«Новый город» · размеры башенных часов и минутной стрелки](<https://k-ng.ru/chasy-na-bashne-vorot-minska/>)
- [Александр Лычавко, CityDog · фотографии и история восстановления скульптур](<https://citydog.io/post/bystro-ehkskursiya-skulptury/>)
- [«Спадчына» · историческое изображение проекта площади с фонтаном](<https://t.me/spadczyna/10482>)
- [CityDog · каким мог быть выход к башням с вокзала](<https://citydog.io/post/zaden-vokzal-proekt/>)

**Видео**

- [Ворота Минска · белорусские башни-близнецы](<https://www.youtube.com/watch?v=IyZkAa9t_qk>) · Андрей Захаренко · 2025

## Аллеи парка Горького (#72)

- [Вид на ворота из парка](<https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B8%D0%BD%D1%81%D0%BA-%D0%91%D0%B5%D0%BB%D0%B0%D1%80%D1%83%D1%81%D1%8C-FASHION-000497-2025-08-08-FUJIFILM-X-T5-SIGMA_56mm_F1.4_DC_DN_-_Contemporary_018.jpg>) · EwgeniyK, 2025-08-08 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/b/bb/%D0%9C%D0%B8%D0%BD%D1%81%D0%BA-%D0%91%D0%B5%D0%BB%D0%B0%D1%80%D1%83%D1%81%D1%8C-FASHION-000497-2025-08-08-FUJIFILM-X-T5-SIGMA_56mm_F1.4_DC_DN_-_Contemporary_018.jpg>). Ориентация EXIF, уменьшение до 1440 px, RGB JPEG quality 89, без ретуши и обрезки.
- [Путь под кронами](<https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%90%D0%B4_%D0%BF%D0%BB._%D0%9D%D0%B5%D0%B7%D0%B0%D0%BB%D0%B5%D0%B6%D0%BD%D0%B0%D1%81%D1%86%D1%96_%D0%B4%D0%B0_%D0%97%D0%B0%D0%BB%D0%B0%D1%82%D0%BE%D0%B9_%D0%93%D0%BE%D1%80%D0%BA%D1%96_(63).jpg>) · Чаховіч Уладзіслаў, 2019-05-17 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/6/67/%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%90%D0%B4_%D0%BF%D0%BB._%D0%9D%D0%B5%D0%B7%D0%B0%D0%BB%D0%B5%D0%B6%D0%BD%D0%B0%D1%81%D1%86%D1%96_%D0%B4%D0%B0_%D0%97%D0%B0%D0%BB%D0%B0%D1%82%D0%BE%D0%B9_%D0%93%D0%BE%D1%80%D0%BA%D1%96_%2863%29.jpg>). Ориентация EXIF, вписано в 1152×900 без обрезки, JPEG q87; без ретуши.
- [Граница дорожки и газона](<https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%90%D0%B4_%D0%BF%D0%BB._%D0%9D%D0%B5%D0%B7%D0%B0%D0%BB%D0%B5%D0%B6%D0%BD%D0%B0%D1%81%D1%86%D1%96_%D0%B4%D0%B0_%D0%97%D0%B0%D0%BB%D0%B0%D1%82%D0%BE%D0%B9_%D0%93%D0%BE%D1%80%D0%BA%D1%96_(64).jpg>) · Чаховіч Уладзіслаў, 2019-05-17 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/8/84/%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%90%D0%B4_%D0%BF%D0%BB._%D0%9D%D0%B5%D0%B7%D0%B0%D0%BB%D0%B5%D0%B6%D0%BD%D0%B0%D1%81%D1%86%D1%96_%D0%B4%D0%B0_%D0%97%D0%B0%D0%BB%D0%B0%D1%82%D0%BE%D0%B9_%D0%93%D0%BE%D1%80%D0%BA%D1%96_%2864%29.jpg>). Ориентация EXIF, вписано в 1152×900 без обрезки, JPEG q87; без ретуши.
- [Островок между дорожками](<https://commons.wikimedia.org/wiki/File:Central_childrens_park_(park_Horkaha,_Minsk)_p17.jpg>) · Homoatrox, 2019-11-16 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/6/66/Central_childrens_park_%28park_Horkaha%2C_Minsk%29_p17.jpg>). Ориентация EXIF, вписано в 1152×900 без обрезки, JPEG q87; без ретуши.
- [Кромка дорожки и металлическая ограда](<https://commons.wikimedia.org/wiki/File:Central_childrens_park_(park_Horkaha,_Minsk)_p03.jpg>) · Homoatrox, 2019-11-16 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/1/11/Central_childrens_park_%28park_Horkaha%2C_Minsk%29_p03.jpg>). Ориентация EXIF, вписано в 1152×900 без обрезки, JPEG q87; без ретуши.
- [Линия деревьев вдоль аллеи](<https://commons.wikimedia.org/wiki/File:Central_childrens_park_(park_Horkaha,_Minsk)_p16.jpg>) · Homoatrox, 2019-11-16 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/1/13/Central_childrens_park_%28park_Horkaha%2C_Minsk%29_p16.jpg>). Ориентация EXIF, вписано в 1152×900 без обрезки, JPEG q87; без ретуши.
- [Колесо между деревьями](<https://commons.wikimedia.org/wiki/File:Central_childrens_park_(park_Horkaha,_Minsk)_p13.jpg>) · Homoatrox, 2019-11-16 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) · [Оригинал](<https://upload.wikimedia.org/wikipedia/commons/3/3a/Central_childrens_park_%28park_Horkaha%2C_Minsk%29_p13.jpg>). Ориентация EXIF, вписано в 1152×900 без обрезки, JPEG q87; без ретуши.
