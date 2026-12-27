# Independence Avenue at eye level

The relief at numbers 11 and 13 follows six exterior edges of the existing OpenStreetMap buildings (ways 25387608 and 25434674). Width and outward normal must agree with the survey. If an edit splits an edge, that edge gets the ordinary procedural frontage until the matching rules in `src/avenueBuildings.js` are updated. The original roofs, yards, collision outlines and pedestrian routes are retained.

## Photographic references

| Site | Features checked | Reference photographs |
| --- | --- | --- |
| Hotel Minsk, 11 | Two-tone walls, projecting upper bays, semicircular glazing, barrel canopy, two roof signs, globe on the corner | [Belarus Hotels](https://www.belarushotels.by/ru/hotels/minsk/minsk) · [Homoatrox, 2019](https://commons.wikimedia.org/wiki/File:Hotel_Minsk_(Minsk,_Belarus).jpg) |
| Central cinema, 13 | Rusticated base, courtyard arch beside four recessed bays, turquoise inner wall, alternating balconies, red lettering | [Street photograph by IKS, 2015](https://commons.wikimedia.org/wiki/File:Дом_па_праспекце_Незалежнасці,_13.jpg) · [Cinema entrance](https://www.tripadvisor.es/Attraction_Review-g294448-d10729153-Reviews-Cinema_Tsentralny-Minsk_Minsk_Region.html) |
| GUM, 21 | Three display windows either side of the doors, brass lettering, sconces, planters, paired orders, round attic windows and pediments | [Overall elevation](https://findit.city/en/belarus/minsk/leisure/tourism/sights/state-universal-store/photos) · [Entrance](https://completecityguides.com/minsk/things-to-do/gum-building) · [Svetlov Artem, 2014](https://commons.wikimedia.org/wiki/File:Minsk,_Belarus_-_panoramio_(504).jpg) |

The three Commons JPEGs are 960 px derivatives supplied by Wikimedia. The individual authors, dates, source pages and Creative Commons licenses are recorded in `data/prospect-gallery.json`. Other photographs informed the modelling only. No external photography is streamed into the scene.

Geometry above the pavement is estimated from the images. The signs are drawn as strokes. Window displays, posters and room occupancy are illustrative. The arch beside the cinema depicts a courtyard seen through a gate and does not open a traversable passage. The simulation does not reproduce a particular year's tenant or advertising inventory.

## Reproducing the views

The pose arrays used by the browser renderer give camera x, z, eye height, followed by target x, z and height. Both heights are relative to local ground in metres.

| View | Pose |
| --- | --- |
| Hotel entrance | `[-416, 1161, 1.76, -431.2, 1154.7, 7.5]` |
| Roof lettering viewed from the square | `[-466, 1184, 1.76, -442, 1160, 9]` |
| Cinema arcade | `[-271, 1064, 1.76, -290, 1042, 6]` |
| Department store entrance | `[84.3, 746.3, 1.76, 73.8, 733.5, 4.5]` |

`src/avenueDetail.js` supplies the glass, stone and lamp treatments. The southern avenue and northern historic centre share a single byte of finish data, separated at z = 500. All six new elevations are folded into the existing architectural batch. Geometry, gallery size and credits are covered by `node --test tests/avenue-detail.test.mjs`.
