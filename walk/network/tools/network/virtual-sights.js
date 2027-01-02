import {hall22,gate22,cycle22,trees22,verge22} from './stops22.js'
import {pedestrians21} from './peopleViews21.js'
import {fountain20,bank20,radial20} from './stops20.js'
import {platform19,homes19,terminal19} from './stops19.js'
import {annex18,busViews} from './stops18.js'
import {frames17} from './stops17.js'
import {districtCars16} from './districtCars16.js'
import {displayWalk} from './stops16.js'
import {facades15,traffic15} from './stops15.js'
import {station13,kupala13,curbs13} from './stops13.js'
import {parkWalk,avenues,frontWalk,clockWalk} from './stops12.js'
import {circuit,neighbourhood} from './stops11.js'
// The same world-space lenses are used for the WebGL comparison and the walk.
// A detour changes only the camera. The A* route and travelled distance are held.
import places from '../../../data/places.json' with {type:'json'}
import {views} from '../../../src/views.js'
import {landing} from '../../../src/geo.js'
import {cityAngles} from '../../../src/cityAngles.js'
export const details = [
 ['zebra-west','Переход · запад Минска',[-7809.45,2498.15,1.77,-7802.3,2496,.45],1],
 ['clock','Ворота · часы',[-417.60,1750.95,1.77,-391.3956,1673.5518,38.982],12],
 ['crest','Ворота · герб БССР',[-362.57,1767.37,1.77,-336.3444,1690.6125,39.0189],12],
 ['flag','Дом правительства · флаг',[-723,1298,1.77,-785.73,1215.43,39.05],31],
 ['fountain','Фонтан «Венок»',[629.6,52.3,1.77,639.9,39.8,.72],1],
 ['rim','Борт фонтана',[632.05,47.9,1.77,638.6,47.5,.66],1.35],
 ['canopy','Свет сквозь деревья',[638.25,154.66,1.77,617.55,165.96,20.9],1],
 ...cityAngles.filter(([k])=>['stone','window','corner29','corner30','street','road','face'].includes(k)),
]
export function sightChoices(){
 const landmarks = places.map(({id,title})=>{
  const [,,,a,b,,, ,k]=views[id]
  const [x,z]=landing(views[id][6],views[id][7])
  return [id,title,[x,z,1.77,a,b,k],1]
 })
 return [['Ратуша · круговой тур',circuit,'hall'],['Детали ратуши',hall22],['Денисовская',cycle22],['Вход в зоопарк',gate22],['Бордюры и газон',verge22],['Деревья у фонтана',trees22],['Люди на улицах',pedestrians21],['Сквер у ратуши',frames17],['Пристройка ратуши',annex18],['Фонтан «Венок»',fountain20],['Берег Свислочи',bank20],['Радиальная улица',radial20],['Вход в вокзал',terminal19],['Дома на улице Грекова',homes19],['Автобусы и остановки',[...busViews,...platform19],'buses'],['Улицы и дворы',neighbourhood],['Крупный план',details],['Город с уровня глаз',landmarks,'city'],['Парки Минска',parkWalk,'parks'],['Свет и переходы',avenues],['Фасады районов',frontWalk],['Часы на ратуше',clockWalk],['Вокзал · у главного входа',station13],['Памятник Янке Купале',kupala13],['Кромка перехода',curbs13],['Входы и витрины',facades15],['Автомобили у цирка',traffic15],['Товары за стеклом',displayWalk],['Машины на улицах города',districtCars16]]
}
