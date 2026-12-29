import {anchors,graph,recoverRoute,locateOnPath} from './walkGraph.js'
import {makeTrail} from './trail.js'
import {bridgeWalkWay} from './routeDecor.js'
const $=id=>document.getElementById(id)
const pick=id=>anchors.find(a=>a[0]===id)
const noResume='Продолжение доступно только для прежнего маршрута. Изменили начало, конец или режим — построится новая прогулка.'
const offRoute='Нет подтверждённого пути от текущей точки. Вернитесь на линию прежней прогулки.'
export function trackFor(from,to,mode='walk'){
 const a=pick(from),b=pick(to)
 if(!a||!b||from===to||!['walk','step-free'].includes(mode))return {ok:false,reason:'Выберите разные места и допустимый режим.'}
 const r=graph().route(a[2],b[2],mode)
 if(!r.ok||r.path?.length<2)return r
 const seq=r.nodes.map((n,i)=>({found:anchors.find(x=>x[2]===n),index:i})).filter(v=>v.found)
 if(seq[0]?.index!==0||seq.at(-1)?.index!==r.path.length-1)return {ok:false,reason:'Начало или конец маршрута не подтверждены.'}
 const stops=seq.map(({found:[id,title],index})=>({id,index,hint:title+' · '+Math.round(r.length)+' м по данным OSM'}))
 const track=makeTrail({key:'plan-'+from+'--'+to,name:'Своя прогулка',ends:[a[1],b[1]],path:r.path,stops})
 track.graphMode=true;track.bridgeWalkDetail=r.edges.some(e=>e.kind==='bridge'&&e.way===bridgeWalkWay);track.planner={from,to,mode};track.staticPhoto=(s,night)=>night?'night/street/'+s.id+'.webp':'street/'+s.id+'.jpg'
 return {...r,track}
}
export function canContinue(previous,from,to,mode){
 return !!previous&&previous.from===from&&previous.to===to&&previous.mode===mode
}
export function continuePlan(previous,from,to,mode,position){
 if(!canContinue(previous,from,to,mode))return {ok:false,reason:noResume}
 const r=trackFor(from,to,mode)
 if(!r.ok||!r.track||!Array.isArray(position)||position.length!==2||!position.every(Number.isFinite))return {ok:false,reason:offRoute}
 const near=locateOnPath(r.path,position)
 // Verify the joining step and level against the previous route edges. Keep the
 // original full route and its real POIs; the camera begins at chainage, not a new stop.
 if(!near||near.off>.22||!recoverRoute(graph(),position,pick(to)[2],mode,r.edges).ok)return {ok:false,reason:offRoute}
 const metres=Math.min(r.track.length,Math.round(near.metres*1e8)/1e8)
 return {...r,resumeMetres:metres,remaining:r.track.length-metres,joinDistance:near.off}
}
function decimal(params,key){
 const value=params.get(key)
 return params.getAll(key).length===1&&/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?[0-9]+)?$/i.test(value??'')?Number(value):NaN
}
export function readPlan(params){
 const match=/^plan-([a-z-]+)--([a-z-]+)$/.exec(params.get('walk')||'');if(!match)return null
 const [from,to]=match.slice(1),mode=params.get('rgmode')??'walk'
 const base=trackFor(from,to,mode)
 if(!base.ok||!base.track)return null
 let d=params.has('metres')?decimal(params,'metres'):null
 if(params.has('rgx')||params.has('rgz')){
  const r=continuePlan(base.track.planner,from,to,mode,['rgx','rgz'].map(k=>decimal(params,k)))
  if(!r.ok)return null
  // R1/R2 links with coordinates encoded progress relative to the clipped path.
  // Canonicalize against the complete path; allow harmless 0.1 m old rounding at its end.
  if(d!==null&&(!Number.isFinite(d)||d<0||d>r.remaining+.05))return null
  d=Math.min(base.track.length,r.resumeMetres+(d??0))
 }
 if(d!==null&&(!Number.isFinite(d)||d<0||d>base.track.length))return null
 base.track.startMetres=d
 return base.track
}
export function planner({popup,start,previous,active,position}){
 const a=previous?.from||'station',b=previous?.to||'gates'
 const opts=val=>anchors.map(([id,title])=>'<option value="'+id+'"'+(id===val?' selected':'')+'>'+title+'</option>').join('')
 popup('<section class="planner"><p class="eyebrow">ПЕШКОМ ПО МИНСКУ</p><h2>Своя прогулка</h2><p>Выберите начало и конец. Зелёная линия на карте и путь камеры совпадают.</p><label>Откуда<select id="rgFrom">'+opts(a)+'</select></label><label>Куда<select id="rgTo">'+opts(b)+'</select></label><label><input type="checkbox" id="rgFlat"> Только подтверждённый маршрут без ступеней</label><output id="rgSummary" aria-live="polite"></output><svg id="rgPreview" role="img" aria-label="Схема линии: север сверху"></svg><button id="rgGo">Пройти маршрут</button>'+(active&&position?'<button id="rgResume" aria-describedby="rgContinueHelp">Продолжить от моей точки</button><p id="rgContinueHelp"><small></small></p>':'')+'<p><small>Маршрут виртуальной прогулки, не навигатор. Недоказанные выходы ГУМа не используются. В режиме без WebGL доступны карта и статичные виды ближайших остановок, а не непрерывное движение.</small></p></section>','routes')
 let r
 function draw(result){
  const box=$('rgPreview'),p=result.path||[];box.replaceChildren()
  if(!p.length){box.style.display='none';return}
  box.style.display='block';const xs=p.map(v=>v[0]),zs=p.map(v=>v[1]),x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
  const pad=Math.max(1,w*.04,h*.04);box.setAttribute('viewBox',[x-pad,z-pad,w+2*pad,h+2*pad].join(' '))
  const el=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);box.append(node)}
  el('polyline',{points:p.map(q=>q.join(',')).join(' '),fill:'none',stroke:'#196d5c','stroke-width':3,'vector-effect':'non-scaling-stroke'})
  if(Number.isFinite(result.resumeMetres)){
   const q=result.track.sample(result.resumeMetres);el('circle',{cx:q[0],cy:q[1],r:Math.max(pad*.35,.55),fill:'#315dba','aria-label':'Текущая точка'});
  }
  for(const [i,color] of [[0,'#18493f'],[p.length-1,'#b64622']])el('circle',{cx:p[i][0],cy:p[i][1],r:Math.max(pad*.23,.35),fill:color})
 }
 function update(resume=false){
  const from=$('rgFrom').value,to=$('rgTo').value,mode=$('rgFlat').checked?'step-free':'walk'
  const compatible=canContinue(active,from,to,mode)
  if($('rgResume')){
   $('rgResume').disabled=!compatible
   $('rgContinueHelp').firstChild.textContent=compatible?'Только для открытой прогулки, в пределах 22 см от подтверждённой линии. Синий круг показывает точку продолжения.':noResume
  }
  r=resume?continuePlan(active,from,to,mode,position):trackFor(from,to,mode)
  const ok=r.ok&&r.track
  $('rgGo').disabled=!ok;draw(r)
  $('rgGo').textContent=Number.isFinite(r.resumeMetres)?'Продолжить прогулку':'Пройти маршрут'
  const suffix=' · '+r.track?.bends.length+' поворотов · '+r.nodes?.filter(n=>n!==null).length+' узлов OSM на всей линии.'
  $('rgSummary').textContent=ok?
   (Number.isFinite(r.resumeMetres)?'От текущей точки на линии '+Math.round(r.remaining)+' м до финиша (пройдено '+Math.round(r.resumeMetres)+' м)'+(r.joinDistance>.001?', возврат на линию '+Math.round(r.joinDistance*100)+' см.':'.'):Math.round(r.length)+' м'+suffix):
   (r.reason||'Маршрута нет.')+(r.last?' Последний подтверждённый узел: '+r.last+'.':'')
 }
 $('rgFlat').checked=previous?.mode==='step-free'
 for(const id of ['rgFrom','rgTo','rgFlat'])$(id).onchange=()=>update()
 if($('rgResume'))$('rgResume').onclick=()=>update(true)
 $('rgGo').onclick=()=>{if(r?.track)start(r.track,r.resumeMetres??null)}
 update()
}
