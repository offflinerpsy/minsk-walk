import {districtCars16} from './districtCars16.js'
import {facades15} from './facades15.js'
import {parkWalk} from './stops12.js'
const camera=(collection,id,caption)=>{
 const row=collection.find(r=>r[0]===id)
 return [...row.slice(0,5),caption,4200]
}
export const displayWalk=[
 ['store-lamps','Светильники',[-9001.842,-1265.816,1.64,-8999.592,-1270.281,1.53],2.4,1,'Посмотрите на оттенки света и абажуры у стекла.',4200],
 ['store-vases','Керамика',[-8997.959,-1265.257,1.64,-8995.709,-1269.722,1.53],2.4,0,'Сравните очертания сосудов в глубине витрины.',4200],
 ['store-books','Книги',[-8992.571,-1264.481,1.64,-8991.826,-1269.163,1.53],2.4,1,'Рассмотрите полки с книгами под углом к плоскости витрины.',4200]
]
export const frames16=[
 camera(facades15,'portal-display','Проследите за полками слева направо. Ближние и дальние секции видны через стекло под разными углами.'),
 ...displayWalk,
 camera(parkWalk,'medvezhino','У клумбы и скамьи видны неровные края посадок. Место выбрано для проверки растительности.'),
 camera(parkWalk,'botanical','Обратите внимание на грунт перед сиденьем и на то, как трава подходит к цветнику.'),
 camera(parkWalk,'tivali','Сравните плотность травы по сторонам скамьи и у тропы.'),
 ...districtCars16
]
