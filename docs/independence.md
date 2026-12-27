# Площадь Независимости с уровня пешехода

## Геометрия и источники

В [avenue.js](../src/avenue.js) сохранены повороты и опорные точки исходной [модели площади](avenue.md). Основа плана — © [участники OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0. Для этой версии заново проверены [контур костёла](https://www.openstreetmap.org/way/100418249), [план Дома правительства](https://www.openstreetmap.org/way/100041810), [западный](https://www.openstreetmap.org/way/1149711522) и [восточный](https://www.openstreetmap.org/way/1149711523) световые фонари по данным карты в репозитории. Малую пластику, направления подсветки и высоту декора восстановили приблизительно.

* Фотография [главного входа](https://commons.wikimedia.org/wiki/File:Main_entrance_of_the_Church_of_Saints_Simon_and_Helena,_Minsk.jpg) показывает одну бронзовую дверь под аркой. С обеих сторон от неё видны по три витражных окна с белыми колонками. В модели есть перила, ступени и небольшой фронтон над дверью. Пластика дверных створок и рельефа передана условно.
* На [боковом ракурсе](https://commons.wikimedia.org/wiki/File:2026.10.30_Church_of_Saints_Simon_and_Helena_Minsk_Belarus.jpg) видны круглое окно в стене большой башни, небольшие пристройки и орнамент из белых ромбов. Форму [галереи](https://commons.wikimedia.org/wiki/File:Red_Church.jpg) уточнили по окнам, центральному фронтону и торцу.
* Вид [со стороны площади](https://commons.wikimedia.org/wiki/File:House_of_Government_%28Minsk%29_20190502.jpg) помог уточнить пропорции оконных переплётов и остекление лестниц. [Ночной кадр](https://commons.wikimedia.org/wiki/File:Belarus-Minsk-House_of_Government-1.jpg) показывает более холодную подсветку центра фасада и тёплые пятна на крыльях.
* На [виде сверху](https://commons.wikimedia.org/wiki/File:Miensk_-_Plac_Niezale%C5%BEna%C5%9Bci.jpg) видны двухцветное мощение и высокие мачты. У [малых куполов](https://commons.wikimedia.org/wiki/File:Church_of_Saints_Simon_and_Helena_on_Independence_Square,_Minsk.jpg) различимы каменный цоколь, рельефная полоса и клумбы. На [фонтане](https://commons.wikimedia.org/wiki/File:Fountain_Niezalie%C5%BEnasci_Square_Minsk.JPG) заметны тонкие переплёты и бронзовые крылья птиц.

## Реализация

[Материалы](../src/independenceLight.js) используют исходный цвет вершины для выбора отделки после объединения геометрии. Швы кирпича и диагональной плитки затухают на расстоянии в зависимости от размера проекции пикселя. Стекло отражает панораму неба, пропускание света через витражи и купола имитируется шейдером. Для окон Дома правительства тёплый свет выбирается на уровне целой панели.

В группе red-church 67 092 треугольника, в группе independence 73 284. Обе группы используют общий материал города. Проверки геометрии, доступности подходов и атрибуции запускаются командой `node --test tests/independence.test.mjs tests/prospect.test.mjs`.

## Фотографии для галереи

[Каталог](../data/independence-gallery.json) содержит авторов, год съёмки, лицензии и ссылки на страницы файлов Wikimedia Commons. Локальные JPEG представляют собой исходные миниатюры Commons шириной 960 пикселей без дополнительной обработки. На фотографии распространяются указанные для них лицензии.

| Файл | Автор | Лицензия |
| --- | --- | --- |
| red-belfry.jpg | Mila Chibireva | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| red-portal.jpg | Wowan1978 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| square-skylights.jpg | Wowan1978 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| square-storks.jpg | Herbert wie | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| government-facade.jpg | Suicasmo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

## Вода

В [анимации фонтана](../src/fountain.js) 48 сопел разбрызгивают воду двумя короткими дугами. Высота капли меняется по параболе. Движущийся блик на воде рассчитан в материале площади. Для уменьшения нагрузки распыление отключается дальше 180 м. Расположение и число струй условны.
