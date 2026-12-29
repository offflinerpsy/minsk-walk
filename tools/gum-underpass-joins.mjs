// Create a review-only diagram from audited OpenStreetMap fixture coordinates.
// No projected aerial photos, external rendering services or map requests.
import { writeFileSync } from 'node:fs'
import evidence from '../docs/evidence/gum-underpass/station-join.json' with {type:'json'}
import { avenue, plaza } from '../src/trail.js'
const overview = ([x,z]) => [42 + (x+810)*.42, 96+(z-470)*.43]
const detail = ([x,z]) => [605 + (x+616)*6.8, 399 + (z-1195)*6.3]
const path = (list,f) => list.map((p,i) => `${i?'L':'M'} ${f(p).map(x=>x.toFixed(2)).join(' ')}`).join(' ')
const line = (route, f, color, width=3, dash='') =>
  `<path d="${path(route,f)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round"/>`
const tag = ([x,z], f, color, label, dx=8, dy=-5, align='start') => {
  const [X,Y]=f([x,z])
  return `<circle cx="${X}" cy="${Y}" r="5.2" fill="${color}" stroke="#fff" stroke-width="1.6"/><text x="${X+dx}" y="${Y+dy}" text-anchor="${align}" fill="#173344" font-size="14">${label}</text>`
}
const station = evidence.review.avenue1, stitch = evidence.review.plazaToAvenue
const edges = station.edgeWays.map((w,i)=>[w,station.coords.slice(i,i+2)])
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="735" viewBox="0 0 960 735" role="img" aria-labelledby="title desc">
<title id="title">Minsk Walk: стыки Вокзал — ГУМ — Октябрьская</title>
<desc id="desc">Круги показывают камеры. На первом плане четыре условно оранжевых подземных ребра отсутствуют в модели. На втором плане видна проверенная локальная связь между двумя ракурсами у Красного костёла.</desc>
<rect width="960" height="735" fill="#f3f0e6"/>
<g font-family="sans-serif">
<text x="30" y="37" fill="#142b36" font-size="29" font-weight="bold">Где сходятся камеры, а где путь пока обрывается</text>
<text x="31" y="65" fill="#344953" font-size="15">Локальная проверка №16 · север вверху · схема не для навигации на улице</text>
<rect x="23" y="83" width="535" height="628" rx="14" fill="#fcfaf4" stroke="#d4c7aa"/>
<rect x="575" y="83" width="362" height="628" rx="14" fill="#fcfaf4" stroke="#d4c7aa"/>
${line(avenue.path,overview,'#245b70',4)}
${line(plaza.path,overview,'#6b5690',3)}
${edges.map(([w,l])=>line(l,overview,station.under.includes(w)?'#a54317':'#63707b',station.under.includes(w)?5:2)).join('')}
${line([station.start,station.coords[0]],overview,'#63707b',1,'3 3')}
${line([station.coords.at(-1),station.end],overview,'#63707b',1,'3 3')}
${tag(station.start,overview,'#63707b','Вокзал',12,5)}
${tag(avenue.path[0],overview,'#245b70','Площадь Независимости',-15,-8,'start')}
${tag(stitch.end,overview,'#6b5690','Красный костёл',8,-12)}
${tag(avenue.path[avenue.stops.find(s=>s.id==='gum').index],overview,'#245b70','ГУМ',-8,18,'end')}
${tag(avenue.path.at(-1),overview,'#245b70','Октябрьская',-10,8,'end')}
<g fill="#152c35" font-size="14">
<text x="600" y="118" font-size="20" font-weight="bold">Разрыв от вокзала</text>
<text x="601" y="145">854,510 м по актуальному графу OSM</text>
<rect x="601" y="163" width="32" height="4" fill="#63707b"/><text x="645" y="169">Рёбра OSM</text>
<rect x="601" y="190" width="32" height="4" fill="#a54317"/><text x="645" y="197">4 подземных ребра не реализованы</text>
<rect x="601" y="216" width="32" height="4" fill="#245b70"/><text x="645" y="222">Действующая экскурсия по проспекту</text>
<rect x="601" y="242" width="32" height="4" fill="#6b5690"/><text x="645" y="248">Малый маршрут по площади</text>
<text x="601" y="283" font-size="20" font-weight="bold">Стык у Красного костёла</text>
<text x="601" y="309">39,607 м по OSM + 0,968 и 11,208 м</text>
<text x="601" y="330">до виртуальных камер. Пройден туда</text>
<text x="601" y="351">и обратно, без новых переходов.</text>
</g>
<path d="M590 369 H921" stroke="#cbbd9f"/>
${line(stitch.coords,detail,'#14664b',4)}
${line([stitch.start,stitch.coords[0]],detail,'#63707b',2,'4 4')}
${line([stitch.coords.at(-1),stitch.end],detail,'#63707b',2,'4 4')}
${tag(stitch.start,detail,'#6b5690','Камера «Площадь»',14,-10)}
${tag(stitch.end,detail,'#245b70','Камера «Проспект»',14,16)}
<text x="602" y="688" fill="#344953" font-size="12">© Участники OpenStreetMap, ODbL 1.0 · координаты Minsk Walk</text>
</g>
</svg>\n`
writeFileSync(new URL('../docs/evidence/gum-underpass/joins.svg',import.meta.url),svg)
