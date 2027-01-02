// A tour stores only the order of places. Every leg comes from the same
// filtered graph as a direct walk, including its split park and stop edges.
export function cityWalkPresets(){
 const rows=[
  ['station-quarter','От вокзала до ГУМа',['station','gates','independence','red-church','post-office','gum']],
  ['old-town','Верхний город',['october','freedom','town-hall','mary','gostiny-dvor','holy-spirit','joseph','music','vankovich','zybitskaya']],
  ['river','Вдоль Свислочи к опере',['zybitskaya','bogdanovich','trinity','bridge','island','opera']],
  ['poet','Парк и музей Янки Купалы',['victory','kupala-park','kupala-museum','kupala-crossing']]
 ]
 const all=Array.from(new Set(rows.flatMap(row=>row[2])))
 return [...rows,['whole','Все 25 мест пешком',all]]
}
export function joinCityWalk(graph,targets){
 if(targets.length<2||targets.some(t=>!t||!Number.isInteger(t.id)||t.id<0||t.id>=graph.n))return null
 const path=[],ids=[],stops=[]
 let meters=0
 for(let i=0;i<targets.length;i++){
  const anchor=targets[i]
  if(!i){
   ids.push(anchor.id)
   path.push(graph.coord(anchor.id))
  }else{
   const leg=graph.route(targets[i-1].id,anchor.id)
   if(!leg||!leg.meters||leg.ids.length<2||leg.ids[0]!==ids.at(-1)||leg.ids.at(-1)!==anchor.id)return null
   for(let j=1;j<leg.ids.length;j++){
    const a=path.at(-1),b=leg.path[j]
    const d=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(!Number.isFinite(d))return null
    ids.push(leg.ids[j]);path.push(b);meters+=d
   }
  }
  stops.push({...anchor,xy:path.at(-1),at:meters,index:path.length-1})
 }
 return {path,ids,meters,stops}
}
export function reverseCityWalk(walk){
 const {stops,meters,path,ids}=walk
 return {path:path.slice().reverse(),ids:ids.slice().reverse(),meters,
  stops:stops.slice().reverse().map(s=>({...s,index:path.length-1-s.index,at:meters-s.at}))}
}
