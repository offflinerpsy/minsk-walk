// Distances stay on the original graph. Never skip a stop at 64x.
export function nextGuidedStop(stops,from,to){
  if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from)return
  return stops?.find(s=>s.at>from+1e-6&&s.at<=to+1e-6)
}
export function currentGuidedStop(stops,distance){
  return stops?.find(s=>Math.abs(s.at-distance)<1e-6)
}
