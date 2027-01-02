import {facades15} from './facades15.js'
import {traffic15} from './traffic15.js'
import {clockWalk,parkWalk,avenues} from './stops12.js'
export {facades15,traffic15}
const clock=clockWalk.find(row=>row[0]==='station-time')
const watch=[...clock.slice(0,5),'Противовес минутной стрелки удлинён по пропорции с фото. Диаметр циферблата требует отдельной сверки.',4200]
export const ground14=[...parkWalk,...avenues].filter(row=>['botanical','tivali','puddle-west'].includes(row[0])).map(row=>[...row.slice(0,5),'Сравните фактуру покрытия у камеры и распределение крупных пятен в глубине кадра.',4200])
export const frames15=[...facades15,watch,...ground14,...traffic15]
