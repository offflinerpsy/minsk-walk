// Owned local route admission: the absence of a connector must stop movement.
export const p86Boundaries={
 'preview-avenue':{
  west:{title:'Стоп · у перехода ГУМа',reason:'Путь к ГУМу пока не соединён: выходы №16 не сверены.'},
  east:{title:'Стоп · за углом аркад',reason:'Продолжение до площади Победы не открыто. Уровень настила и движение на переходах ещё проверяются.'},
 },
 'victory-rim':{
  west:{title:'Стоп · внешний тротуар',reason:'Нет открытого маршрута от проспекта. Отсюда можно вернуться вдоль площади.'},
  east:{title:'Стоп · у оси проспекта',reason:'Нет открытого маршрута к цирку. Осмотр монумента отдельный, через дорогу не ведём.'},
 }
}
export function guardedEnd(key,d,length){
 if(!Number.isFinite(d)||!Number.isFinite(length)||length<=0)return null
 const side=d<=1e-8?'west':length-d<=1e-8?'east':null
 if(!side||!Object.hasOwn(p86Boundaries,key))return null
 return {...p86Boundaries[key][side],side,inwardDir:side==='west'?1:-1}
}

// A photo detour in a live walkthrough must not round an exact chainage to a frame.
// Explicit seeks retain the existing attraction to a nearby stop; fallback stays discrete.
export function snapToStop(distance,stopMetres,hasLiveWorld,preserveExactChainage=false){
 if(!hasLiveWorld)return true
 const delta=Math.abs(distance-stopMetres)
 return preserveExactChainage ? delta<=1e-8 : delta<3
}
