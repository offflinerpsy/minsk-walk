// Local station-to-station search. Example:
// node tools/network/transit-demo.mjs 'Площадь Победы' 'Немига'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createRouter } from './route.mjs'

export function createMetroPlanner(data) {
  const nodes = new Map(data.nodes.map(n=>[n.id,n]))
  const areas = data.metroAreas.map(a=>({...a,name:nodes.get(a.stops[0]).name}))
  const route = createRouter({nodes:data.nodes,lines:data.lines.filter(l=>l.mode==='metro'),walk:data.walk})
  const normalize = name => name.trim().toLowerCase().replaceAll('ё','е')
  function resolve(query) {
    const matches = areas.filter(a => a.id===query || a.stops.some(id=>{
      const {name,nameBe,sourceName}=nodes.get(id)
      return [name,nameBe,sourceName].some(n=>n && normalize(n)===normalize(String(query)))
    }))
    if(matches.length!==1) throw new RangeError('Неоднозначная или неизвестная станция «'+query+'»')
    return matches[0]
  }
  return (origin,destination,options={}) => {
    const fromArea=resolve(origin),toArea=resolve(destination)
    // Compare actual directional stop nodes in each OSM station area. No
    // free links between platforms are introduced in the routing graph.
    let best=null
    for(const from of fromArea.stops) for(const to of toArea.stops) {
      const trip=route(from,to,options)
      if(trip.found && (!best || trip.totalSeconds<best.totalSeconds ||
         (trip.totalSeconds===best.totalSeconds && trip.transfers<best.transfers))) best=trip
    }
    if(!best) return {found:false,reason:'NO_PATH',fromArea,toArea,legs:[]}
    for(const leg of best.legs) {
      if(leg.type==='ride') {
        leg.stationNames=leg.stops.map(id=>nodes.get(id).name)
        leg.warnings=data.lines.find(l=>l.id===leg.lineId).warnings
      }
      if(leg.type==='walk') {
        leg.groups=leg.nodes.slice(1).map((next,i)=>data.walk.find(edge=>
          (edge.from===leg.nodes[i] && edge.to===next) ||
          (edge.to===leg.nodes[i] && edge.from===next && !edge.oneWay)).stopAreaGroup)
        leg.instruction='Переход от «'+nodes.get(leg.from).name+'» к «'+nodes.get(leg.to).name+
          '», около '+Math.round(leg.meters)+' м по прямой. Длина коридоров неизвестна.'
      }
    }
    return {...best,fromArea,toArea}
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const data=JSON.parse(readFileSync(new URL('../../data/transit.json',import.meta.url),'utf8'))
  const [start='Площадь Победы',end='Немига']=process.argv.slice(2)
  try {
    const trip=createMetroPlanner(data)(start,end)
    console.log(start+' → '+end)
    if (!trip.found) {
      console.log('В этом наборе данных путь не найден.')
      process.exitCode=1
    } else {
      for(const leg of trip.legs) {
        const reference = leg.type==='ride' ? ' · OSM relation '+leg.lineId
          : leg.type==='walk' ? ' · OSM stop_area_group '+leg.groups.join(', ') : ''
        console.log(leg.instruction+' · '+Math.round(leg.seconds)+' с'+reference)
        if(leg.warnings?.length) console.log('Предупреждение OSM: '+leg.warnings.join(', '))
      }
      console.log('Оценка времени без ожидания поездов ≈ '+Math.round(trip.totalSeconds/60)+
        ' мин. Пересадок '+trip.transfers+'.')
      console.log('Без расписания. Модель использует прямые расстояния, скорость поезда '+
        data.model.estimatedMetersPerSecond.metro+' м/с, шаг 1,35 м/с и 180 с на смену линии.')
    }
    console.log(data.source.attribution+' · '+data.source.license+' · '+data.source.replicationTimestamp)
  } catch(error) {
    if (!(error instanceof RangeError)) throw error
    console.error(error.message)
    process.exitCode=2
  }
}
