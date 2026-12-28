# Дом Ваньковичей · Интернациональная, 33А

Самое важное здесь видно не с проезжей части. Пройдя ограду, посетитель оставляет флигели у улицы и подходит к низкому дому за округлой клумбой. Восемь колонн образуют семь промежутков. В центральном находится дверь, а по сторонам от неё за колоннами видны шесть окон. Полукруглое окно находится **в тимпане**, а не непосредственно над дверной коробкой.

## Сверка модели

Прямые ссылки ниже приведены для **локально запущенной сборки этой ветки**, не для ещё не обновлённого публичного сайта. Из корня репозитория выполните `npm ci && SITE=1 npm run build && python3 -m http.server 8080 --directory dist`. Без сервера работает автономный `dist/index.html` после обычного `npm run build`: добавьте указанные параметры к его адресу. Без WebGL открываются те же ракурсы в виде подготовленных кадров; свободного движения в этом режиме нет.

|Ракурс|Ссылка на сравнение|Фото автора|Реальный рендер днём|Реальный рендер ночью|
|---|---|---|---|---|
|1. С Интернациональной|[день](http://localhost:8080/?visit=vankovich&angle=1) · [ночь](http://localhost:8080/?visit=vankovich&angle=1&time=night) · [фото](http://localhost:8080/?visit=vankovich&angle=1&tab=photos&image=3)|[![Уличный вход](../public/gallery/vank-setback.jpg)](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%86%D0%BD%D1%82%D1%8D%D1%80%D0%BD%D0%B0%D1%86%D1%8B%D1%8F%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F,_%D0%BA%D1%80%D0%B0%D1%81%D0%B0%D0%B2%D1%96%D0%BA_2020_(19).jpg)|![День 1](../public/visits/vankovich-1.webp)|![Ночь 1](../public/visits/vankovich-1-night.webp)|
|2. По участку|[день](http://localhost:8080/?visit=vankovich&angle=2) · [ночь](http://localhost:8080/?visit=vankovich&angle=2&time=night) · [фото](http://localhost:8080/?visit=vankovich&angle=2&tab=photos&image=6)|[![Дом из сада](../public/gallery/vank-front.jpg)](https://commons.wikimedia.org/wiki/File:Mi%C5%84sk_Dw%C3%B3r_Wa%C5%84kowicz%C3%B3w_01.jpg)|![День 2](../public/visits/vankovich-2.webp)|![Ночь 2](../public/visits/vankovich-2-night.webp)|
|3. Вдоль колонн|[день](http://localhost:8080/?visit=vankovich&angle=3) · [ночь](http://localhost:8080/?visit=vankovich&angle=3&time=night) · [фото](http://localhost:8080/?visit=vankovich&angle=3&tab=photos&image=4)|[![Вдоль портика](../public/gallery/vank-side.jpg)](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%92%D0%B5%D1%80%D1%85%D0%BD%D1%96_%D0%B3%D0%BE%D1%80%D0%B0%D0%B4_(%D0%B6%D0%BD%D1%96%D0%B2%D0%B5%D0%BD%D1%8C_2019)_(16).jpg)|![День 3](../public/visits/vankovich-3.webp)|![Ночь 3](../public/visits/vankovich-3-night.webp)|
|4. Полукруглый свет|[день](http://localhost:8080/?visit=vankovich&angle=4) · [ночь](http://localhost:8080/?visit=vankovich&angle=4&time=night) · [фото](http://localhost:8080/?visit=vankovich&angle=4&tab=photos&image=5)|[![Вход прямо перед нами](../public/gallery/vank-detail.jpg)](https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B8%D0%BD%D1%81%D0%BA,_%D0%98%D0%BD%D1%82%D0%B5%D1%80%D0%BD%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F_%D1%83%D0%BB%D0%B8%D1%86%D0%B0,_33%D0%B0_(1).jpg)|![День 4](../public/visits/vankovich-4.webp)|![Ночь 4](../public/visits/vankovich-4-night.webp)|
|5. Наличник и свес|[день](http://localhost:8080/?visit=vankovich&angle=5) · [ночь](http://localhost:8080/?visit=vankovich&angle=5&time=night) · [фото](http://localhost:8080/?visit=vankovich&angle=5&tab=photos&image=4)|[![Вдоль портика](../public/gallery/vank-side.jpg)](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%92%D0%B5%D1%80%D1%85%D0%BD%D1%96_%D0%B3%D0%BE%D1%80%D0%B0%D0%B4_(%D0%B6%D0%BD%D1%96%D0%B2%D0%B5%D0%BD%D1%8C_2019)_(16).jpg)|![День 5](../public/visits/vankovich-5.webp)|![Ночь 5](../public/visits/vankovich-5-night.webp)|
|6. Назад к улице|[день](http://localhost:8080/?visit=vankovich&angle=6) · [ночь](http://localhost:8080/?visit=vankovich&angle=6&time=night) · [фото](http://localhost:8080/?visit=vankovich&angle=6&tab=photos&image=2)|[![Граница усадьбы](../public/gallery/vank-gate.jpg)](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%86%D0%BD%D1%82%D1%8D%D1%80%D0%BD%D0%B0%D1%86%D1%8B%D1%8F%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F,_%D0%BA%D1%80%D0%B0%D1%81%D0%B0%D0%B2%D1%96%D0%BA_2020_(18).jpg)|![День 6](../public/visits/vankovich-6.webp)|![Ночь 6](../public/visits/vankovich-6-night.webp)|

№1 и №6 сравнивают по стойкам и соседней застройке, а не обещают одинаковую точку съёмки. Для №6 авторский кадр сделан снаружи, а камера смотрит наружу. Для №5 фото №3 повторено как источник расположения наличников и карниза: это не крупноплановый обмер.

## Как читать участок

[Контур здания, OSM](https://www.openstreetmap.org/way/25327517) и тропы существующего импорта привязывают модель к городу. От модели уличного входа (241,8; 262,7) до фронта (205,5; 222,6) по прямой около 54,1 м. Это расстояние **в модели**, не натурный замер или кадастровая граница. Проход огибает посадки по дуге до площадки у крыльца. Границы за флигелями не замыкались. Прутчатая ограда и светлые опоры сверены с датированными фото; проём в модели оставлен открытым для движения, это не утверждение о сегодняшнем доступе. Задний двор, содержание вывесок и интерьер не воссоздавались. У короткой лестницы разная отделка: на прямом снимке января 2018 года боковых перил не видно, на косом снимке августа 2019 года они видны. Модель следует раннему виду; сегодняшний вид перил не проверен. Прошлые или сегодняшние точные насаждения, профиль карниза, высоты и детали лепнины не заявлены.

## Что было в музее

[Музейный альбом, Наталья Сычова, 2012, с. 17 PDF](https://knihi-online.com/assets/files/24/04/valiencij-vankovic-slavutyja-mastaki-z-bielarusi.pdf#page=17) отличает художника от хозяина дома: Валентий навещал здесь двоюродного брата Эдварда. В описании экспозиции встречаются факсимиле работ и документов художника и подлинные картины его современников. Не утверждаем, что в 2026 году открыта та же выставка. Иллюстрации альбома не копировали. [Исследователи Дзяніс Філіпчык и Антон Петрухин, с. 176](https://assets.amsterdammuseum.nl/downloads/Reproduction-in-museum-construction-of-belarusian-national-and-cultural-identity_Dzianis-Filipchyk-and-Anton-Petrukhin-1753812639.pdf#page=19) также описывают репродукции и восстановление дома на сохранившемся фундаменте, но иначе говорят о продолжительности пребывания художника. Поэтому длительность и постоянное проживание не утверждаем.

[Авторская прогулка EVA Beauty, май 2026, 01:41](https://rutube.ru/video/b2379406d65f658ccfbf9e1418932250/?t=101): дорожка к одноэтажному дому, справа взрослое дерево. [01:45](https://rutube.ru/video/b2379406d65f658ccfbf9e1418932250/?t=105): камера поворачивается через газон, видны кривая дорожка и ствол. Видеоряд проверен, не перепубликован.

## Права и оригиналы

Изменения локальных фотографий: пропорциональное уменьшение до 1024 px по ширине и JPEG-сжатие, без обрезки. Сохраняются лицензии авторов; компьютерные виды не являются снимками реального Минска.
- Граница усадьбы · Чаховіч Уладзіслаў, 2020-04-07 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [страница](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%86%D0%BD%D1%82%D1%8D%D1%80%D0%BD%D0%B0%D1%86%D1%8B%D1%8F%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F,_%D0%BA%D1%80%D0%B0%D1%81%D0%B0%D0%B2%D1%96%D0%BA_2020_(18).jpg) · [оригинал](https://upload.wikimedia.org/wikipedia/commons/1/1a/%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%86%D0%BD%D1%82%D1%8D%D1%80%D0%BD%D0%B0%D1%86%D1%8B%D1%8F%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F%2C_%D0%BA%D1%80%D0%B0%D1%81%D0%B0%D0%B2%D1%96%D0%BA_2020_%2818%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original).
- Уличный вход · Чаховіч Уладзіслаў, 2020-04-07 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [страница](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%86%D0%BD%D1%82%D1%8D%D1%80%D0%BD%D0%B0%D1%86%D1%8B%D1%8F%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F,_%D0%BA%D1%80%D0%B0%D1%81%D0%B0%D0%B2%D1%96%D0%BA_2020_(19).jpg) · [оригинал](https://upload.wikimedia.org/wikipedia/commons/9/99/%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%86%D0%BD%D1%82%D1%8D%D1%80%D0%BD%D0%B0%D1%86%D1%8B%D1%8F%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F%2C_%D0%BA%D1%80%D0%B0%D1%81%D0%B0%D0%B2%D1%96%D0%BA_2020_%2819%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original).
- Вдоль портика · Чаховіч Уладзіслаў, 2019-08-31 · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [страница](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%92%D0%B5%D1%80%D1%85%D0%BD%D1%96_%D0%B3%D0%BE%D1%80%D0%B0%D0%B4_(%D0%B6%D0%BD%D1%96%D0%B2%D0%B5%D0%BD%D1%8C_2019)_(16).jpg) · [оригинал](https://upload.wikimedia.org/wikipedia/commons/e/e9/%D0%9C%D1%96%D0%BD%D1%81%D0%BA._%D0%92%D0%B5%D1%80%D1%85%D0%BD%D1%96_%D0%B3%D0%BE%D1%80%D0%B0%D0%B4_%28%D0%B6%D0%BD%D1%96%D0%B2%D0%B5%D0%BD%D1%8C_2019%29_%2816%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original).
- Вход прямо перед нами · This is Andy, 2018-01-04 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [страница](https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B8%D0%BD%D1%81%D0%BA,_%D0%98%D0%BD%D1%82%D0%B5%D1%80%D0%BD%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F_%D1%83%D0%BB%D0%B8%D1%86%D0%B0,_33%D0%B0_(1).jpg) · [оригинал](https://upload.wikimedia.org/wikipedia/commons/0/06/%D0%9C%D0%B8%D0%BD%D1%81%D0%BA%2C_%D0%98%D0%BD%D1%82%D0%B5%D1%80%D0%BD%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0%D1%8F_%D1%83%D0%BB%D0%B8%D1%86%D0%B0%2C_33%D0%B0_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original).
- Дом из сада · Zala, 2018-09-20 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [страница](https://commons.wikimedia.org/wiki/File:Mi%C5%84sk_Dw%C3%B3r_Wa%C5%84kowicz%C3%B3w_01.jpg) · [оригинал](https://upload.wikimedia.org/wikipedia/commons/b/b3/Mi%C5%84sk_Dw%C3%B3r_Wa%C5%84kowicz%C3%B3w_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original).

Обложка из исходной версии: [Hanna Zelenko, 16 августа 2005](https://commons.wikimedia.org/wiki/File:Belarus-Minsk-Manor_of_Vankovich_Family_in_Upper_Town-1.jpg), [оригинал](https://upload.wikimedia.org/wikipedia/commons/e/ec/Belarus-Minsk-Manor_of_Vankovich_Family_in_Upper_Town-1.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Существующий локальный JPEG не заменялся.

## Как повторить проверку

`npm test` включает проход по линии от тротуара мимо клумбы до крыльца и обратно (по 739 шагов длиной не более 9 см, 65,98 м в каждом направлении). Проверяются также закрытые участки ограды, открытый вход, недоступность внутренних помещений, положение всех шести камер вне стен и клумбы, число колонн и доступность остановок из вокзала. Это проверка геометрии модели, не паспорт безбарьерной среды.

После сборки задайте `CHROME` и `PLAYWRIGHT_CORE` (путь к Chromium с поддержкой SwiftShader и установленному Playwright). `node tools/check-vankovich.mjs` проверяет широкий экран без WebGL; добавьте `--webgl` для WebGL2, `--mobile` для 390×844, либо оба параметра. По умолчанию читается автономный HTML; `TEST_ORIGIN=http://127.0.0.1:8080/index.html` выбирает вариант для сайта. В WebGL2 проверяется точная матрица камеры после поворота на обратном маршруте; без WebGL проверяется возврат на поддерживаемую остановку, а не произвольная позиция в метрах.

На фото улицы видно большое дерево у ограды и белый флигель с небольшим балконом и отдельным фронтоном. В модели они отделены от главного дома: у флигеля другое основание OSM (way 78411542). Положения дерева и стоек, секция флигеля и его отделка приближены по фото. Далёкая городская застройка остаётся обобщённой.

## Кадры с работающей камерой

Слева источник, в центре дневной WebGL2, справа ночной WebGL2. Сделаны на 1350×875. Имена авторов и лицензии указаны под иллюстрациями; полные ссылки выше. В ZIP дополнительно все кадры, в том числе 390×844 и оба экрана без WebGL.

![С Интернациональной](evidence/vankovich-1-live.jpg)

![По участку](evidence/vankovich-2-live.jpg)

![Вдоль колонн](evidence/vankovich-3-live.jpg)

![Полукруглый свет](evidence/vankovich-4-live.jpg)

![Наличник и свес](evidence/vankovich-5-live.jpg)

![Назад к улице](evidence/vankovich-6-live.jpg)

## Повторная проверка крыльца (R2)

Крыльцо стоит на поперечном уклоне. Верх площадки оставлен на уровне входа; у нижнего конца видна более высокая **вертикальная стенка основания**, а не просвет. Каждая из четырёх ступеней имеет своё сплошное основание. Иллюстрация ниже показывает именно эту сборку с уровня пешехода; координаты камер [сохранены отдельно](evidence/manor-r2/poses.json).

![С уровня дорожки: левый торец, правый торец, нижняя ступень; слева день, справа ночь](evidence/manor-r2/porch-inspection.jpg)

| Что проверено | Результат в модели |
|---|---|
| Опора платформы | Пересечение нижней грани с сеткой рельефа на обоих торцах: слева 1,180 м, справа 0,085 м (минимумы, округлены). В двух точках рецензента (8,24; 3,46) и (8,24; 0,82) низ теперь **ниже** грунта на 14,19 и 8,59 см соответственно. Зазор не найден. |
| Основания лестницы | 1 701 замер на каждом из пяти объектов (8 505 всего). Минимальное заглубление каждого основания 0,085 м. Верх **нижней** проступи выше грунта по всей ширине на 0,089–0,227 м. |
| Восемь колонн | К каждой подходили с двух сторон по 20 раз, шаг считался от последней принятой позиции. Поперёк: 10 шагов приняты, 10 остановлены. Вдоль: 9 приняты, 11 остановлены; расстояние от центра пешехода до оси не меньше 0,495 м. Во всех восьми ранее проходимых подходах (z=3,2 → 3,1) шаг теперь блокируется. Между колоннами проход сохранён. |
| До двери и обратно | От новой уличной камеры через ворота и в обход клумбы до верха лестницы: 69,87 м и 1 403 шагов **в каждом направлении**. Самый большой перепад за шаг 0,150 м. Высокий бок площадки не позволяет перепрыгнуть на неё или свалиться с неё. |
| Камера и городской транспорт | Камера смотрит под углом через обе входные стойки, а не прямо на них из ворот. Новая позиция на 1,792 м снаружи ближней кромки дороги. За 45 секунд модельного движения (181 отсчёт) машины действительно проходили рядом: 52 наблюдения транспортных экземпляров в радиусе 9 м, ближайший центр в 3,69 м. Ни один объём автомобиля не пересёк ближний кадр, направленный на вход. Это тест этой сцены, не утверждение о расписании реального движения. |

Замеры выполнены трассировкой верхних и нижних граней модели относительно треугольников отрисованного рельефа; не расценивайте геометрию как обмер реального здания. Повторить числа: `node --test tests/manor-footing.test.mjs`. Ракурсы с уровня дорожки: `QA_VIEWS=docs/evidence/manor-r2/poses.json FRAMES=out PHASE=0 node tools/postcards.mjs`, затем та же команда с `PHASE=2`; укажите `CHROME` с поддержкой SwiftShader.
