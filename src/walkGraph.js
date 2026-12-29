// A router for this model, not navigation advice. All keys include the source node and layer.
// No proximity snapping, and no joins between ways merely because two polylines cross on a map.
import data from '../data/walk-graph.json' with {type:'json'}
import {surface,walkStep,wet,houseAt,blockedSurface,inRiver} from './geo.js'

export const anchors=[
 ['station','У вокзала · северный тротуар',9794669579],
 ['gates','Ворота Минска · у западной башни',1588429934],
 ['town-hall','Верхний город · Ратуша',457815992],
 ['holy-spirit','Площадка у собора',375685799],
 ['trinity','Набережная у Троицкого предместья',278656895],
 ['bridge','Горбатый мост · со стороны предместья',2636502244],
 ['island','Остров · дорожка к мемориалу',704606509],
]
const key=(id,level=0)=>id+'@'+level, epsilon=.07
const config={steps:'лестница',underground:'подземный участок не подтверждён',denied:'нет разрешённого прохода',barrier:'ограда или ограниченный узел',surface:'непроходимо в модели',level:'нет перехода между уровнями',slope:'уклон или съезд не подтверждён'}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function segmentOK(a,b,declaredBridge=true){
 const length=dist(a,b), count=Math.max(1,Math.ceil(length/.3))
 if(wet(...a)||(!declaredBridge&&inRiver(...a))||houseAt(...a)||blockedSurface(...a))return false
 let p=a,y=surface(...a)
 for(let i=1;i<=count;i++){
  const t=i/count,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  const next=walkStep(...p,y,...q)
  if(next===null || Math.abs(next-surface(...q))>epsilon || wet(...q) || (!declaredBridge&&inRiver(...q)) || houseAt(...q)||blockedSurface(...q))return false
  p=q;y=next
 }
 return true
}
export function buildGraph(input=data){
 const bridgeEnds=new Map((input.bridgeEnds||[]).map(([id,...ends])=>[id,ends]))
 const cuts=new Set((input.obstructed||[]).map(([way,a,b])=>way+':'+Math.min(a,b)+':'+Math.max(a,b)))
 const nodes=new Map(input.nodes.map(n=>[n[0],n])), adj=new Map(),edges=[],entries=[],checks=new Map()
 function add(a,b,o){const e={a,b,...o};(adj.get(a)??adj.set(a,[]).get(a)).push(e);(adj.get(b)??adj.set(b,[]).get(b)).push(e);edges.push(e)}
 for(const [way,version,kind,level,closed,accessible,refs] of input.ways){
  for(let i=1;i<refs.length;i++){
   const n=nodes.get(refs[i-1]),m=nodes.get(refs[i])
   if(!n||!m||n===m)continue
   const a=n.slice(1,3),b=m.slice(1,3),length=dist(a,b)
   if(!length)continue
   add(key(n[0],level),key(m[0],level),{way,version,kind,level,closed,accessible,n,m,aPos:a,bPos:b,length,fence:cuts.has(way+':'+Math.min(n[0],m[0])+':'+Math.max(n[0],m[0]))})
  }
  if(kind==='bridge'&&!closed&&level>0)for(const id of (bridgeEnds.get(way)||[]).filter(n=>n===refs[0]||n===refs.at(-1)))entries.push([id,level,way,version,accessible])
 }
 // The same actual OSM node at a terminal of a mapped bridge can join the bank.
 for(const [id,level,way,version,acc] of entries){
  const a=key(id,level),b=key(id)
  if(!adj.has(a)||!adj.has(b))continue
  const n=nodes.get(id),p=n.slice(1,3);add(a,b,{way,version,kind:'abutment',level,closed:0,accessible:acc,n,m:n,aPos:p,bPos:p,length:0})
 }
 function why(e,mode){
  if(e.kind==='underground')return 'underground'
  if(e.closed)return 'denied'
  if(e.fence||e.n[3]||e.m[3])return 'barrier'
  if(mode==='step-free'){
   if(e.kind==='steps')return 'steps'
   if(!e.accessible||[e.n,e.m].some(n=>n[4]&& !['flush','lowered','no'].includes(n[4])))return 'slope'
  }
  if(!checks.has(e))checks.set(e,segmentOK(e.aPos,e.bPos,e.kind==='bridge'||e.kind==='abutment')&&segmentOK(e.bPos,e.aPos,e.kind==='bridge'||e.kind==='abutment'))
  return checks.get(e)?null:'surface'
 }
 function route(from,to,mode='walk'){
  const start=typeof from==='string'?from:key(from),end=key(to),cost=new Map([[start,0]]),prev=new Map(),todo=[[0,start]],rejected=new Set()
  if(!adj.has(start)||!adj.has(end))return {ok:false,path:[],reason:'Нет подтверждённого узла на этом уровне'}
  while(todo.length){
   todo.sort((a,b)=>b[0]-a[0]);const [d,u]=todo.pop()
   if(d!==cost.get(u))continue
   if(u===end)break
   for(const e of adj.get(u)){
    const v=e.a===u?e.b:e.a
    if(d+e.length>=(cost.get(v)??Infinity))continue
    const stop=why(e,mode);if(stop){rejected.add(stop);continue}
    cost.set(v,d+e.length);prev.set(v,[u,e]);todo.push([d+e.length,v])
   }
  }
  if(!cost.has(end)){
   // A disconnected target is not permission to jump a road. Only a connected, actually
   // reachable frontier is eligible, and only for an explicitly mapped closed continuation.
   let closest=start
   if(mode==='walk'){
    let best=Infinity
    for(const e of adj.get(end)){
     const u=e.a===end?e.b:e.a
     if(cost.has(u)&&why(e,mode)&&cost.get(u)<best){closest=u;best=cost.get(u)}
    }
   }
   return {...unwind(closest),ok:false,reason:(mode==='step-free'?'Без ступеней: нет подтверждения уклона и съездов. ':'Подтверждённая линия прерывается. ')+[...rejected].map(k=>config[k]).join('; ')}
  }
  return {...unwind(end),ok:true,reason:null}
  function unwind(u){
   const seq=[u],used=[];while(prev.has(u)){const [v,e]=prev.get(u);used.unshift(e);seq.unshift(v);u=v}
   const path=[],nodeIds=[];for(const k of seq){const id=+k.split('@')[0];if(nodeIds.at(-1)!==id){nodeIds.push(id);path.push(nodes.get(id).slice(1,3))}}
   return {nodes:nodeIds,path,edges:used,length:used.reduce((s,e)=>s+e.length,0),last:nodeIds.at(-1)}
  }
 }
 return {route,why,nodes,adj,edges}
}
let cached
export const graph=()=>cached??=buildGraph()
export function locateOnPath(path,p){
 let best=null,total=0
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],l=dist(a,b);if(!l)continue
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(l*l)))
  const q=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],off=dist(q,p)
  if(!best||off<best.off)best={off,metres:total+l*t,q,index:i};total+=l
 }
 return best
}
// Recalculate only from an actual reachable node; never snap through a wall/water to the nominal line.
export function recoverRoute(g,p,target,mode='walk',allowed=null){
 const fail={ok:false,reason:'Вернитесь на отмеченную линию: подтверждённого соединения с текущего положения нет.'}
 if(!p||p.length!==2||p.some(v=>!Number.isFinite(v))||wet(...p)||houseAt(...p))return fail
 const candidates=[]
 for(const e of allowed??g.edges){
  if(!e.length||g.why(e,mode))continue
  const near=locateOnPath([e.aPos,e.bPos],p)
  if(!near||near.off>.22||!segmentOK(p,near.q))continue
  candidates.push({e,near})
 }
 if(!candidates.length)return fail
 const best=candidates.reduce((a,b)=>a.near.off<b.near.off?a:b),ties=candidates.filter(c=>c.near.off<=best.near.off+.03)
 if(ties.some(c=>c.e.level!==best.e.level&&![c.e.n[0],c.e.m[0]].some(id=>id===best.e.n[0]||id===best.e.m[0])))return fail
 let chosen
 for(const {e,near} of ties)for(const [start,pt] of [[e.a,e.aPos],[e.b,e.bPos]]){
  const r=g.route(start,target,mode);if(!r.ok||!segmentOK(near.q,pt))continue
  const path=[p],ids=[null]
  if(dist(p,near.q)>.001){path.push(near.q);ids.push(null)}
  const d=dist(p,near.q)+dist(near.q,pt)
  if(dist(path.at(-1),r.path[0])<.001){path.pop();ids.pop()}
  const next={...r,length:r.length+d,path:[...path,...r.path],nodes:[...ids,...r.nodes],edges:[e,...r.edges],resume:p}
  if(!chosen||next.length<chosen.length)chosen=next
 }
 return chosen??fail
}
