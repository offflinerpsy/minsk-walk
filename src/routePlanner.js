import {anchors,graph,recoverRoute} from './walkGraph.js'
import {makeTrail} from './trail.js'
import {bridgeWalkWay} from './routeDecor.js'
const $=id=>document.getElementById(id)
const pick=id=>anchors.find(a=>a[0]===id)
const selected=(id)=>pick(id)||anchors[0]
export function trackFor(from,to,mode='walk',recovery=null){
 const a=pick(from),b=pick(to);if(!a||!b||from===to)return {ok:false,reason:'Выберите разные места.'}
 const g=graph(),r=recovery??g.route(a[2],b[2],mode);if(r.path?.length<2||!r.ok)return r
 const seq=r.nodes.map((n,i)=>({found:anchors.find(x=>x[2]===n),index:i})).filter(v=>v.found)
 if(!seq.length||seq[0].index!==0)seq.unshift({found:a,index:0})
 const stops=seq.map(({found:[id,title],index})=>({id,index,hint:title+' · '+Math.round(r.length)+' м по данным OSM'}))
 const track=makeTrail({key:'plan-'+from+'--'+to,name:'Своя прогулка',ends:[a[1],b[1]],path:r.path,stops})
 track.graphMode=true;track.bridgeWalkDetail=r.edges.some(e=>e.kind==='bridge'&&e.way===bridgeWalkWay);track.planner={from,to,mode,resume:r.resume||null};track.staticPhoto=(s,night)=>night?'night/street/'+s.id+'.webp':'street/'+s.id+'.jpg'
 return {...r,track}
}
export function readPlan(params){
 const match=/^plan-([a-z-]+)--([a-z-]+)$/.exec(params.get('walk')||'');if(!match)return null
 const [from,to]=match.slice(1);let base=trackFor(from,to)
 if(base.ok&&params.has('rgx')&&params.has('rgz')){
  const p=['rgx','rgz'].map(k=>Number(params.get(k)))
  const r=recoverRoute(graph(),p,pick(to)[2],'walk',base.edges)
  if(!r.ok)return null
  base=trackFor(from,to,'walk',r)
 }
 return base.ok?base.track:null
}
export function planner({popup,start,previous,position}){
 const a=previous?.from||'station',b=previous?.to||'gates'
 const opts=val=>anchors.map(([id,title])=>'<option value="'+id+'"'+(id===val?' selected':'')+'>'+title+'</option>').join('')
 popup('<section class="planner"><p class="eyebrow">ПЕШКОМ ПО МИНСКУ</p><h2>Своя прогулка</h2><p>Выберите начало и конец. Зелёная линия на карте и путь камеры совпадают.</p><label>Откуда<select id="rgFrom">'+opts(a)+'</select></label><label>Куда<select id="rgTo">'+opts(b)+'</select></label><label><input type="checkbox" id="rgFlat"> Только подтверждённый маршрут без ступеней</label><output id="rgSummary" aria-live="polite"></output><svg id="rgPreview" role="img" aria-label="Схема линии: север сверху"></svg><button id="rgGo">Пройти маршрут</button>'+(previous&&position?'<button id="rgResume">Пересчитать от моего положения</button>':'')+'<p><small>Маршрут виртуальной прогулки, не навигатор. Недоказанные выходы ГУМа не используются. В режиме без WebGL доступны карта и статичные виды ближайших остановок, а не непрерывное движение.</small></p></section>','routes')
 let r
 function draw(result){
  const box=$('rgPreview'),p=result.path||[];box.replaceChildren()
  if(!p.length){box.style.display='none';return}
  box.style.display='block';const xs=p.map(v=>v[0]),zs=p.map(v=>v[1]),x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
  const pad=Math.max(1,w*.04,h*.04);box.setAttribute('viewBox',[x-pad,z-pad,w+2*pad,h+2*pad].join(' '))
  const el=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);box.append(node)}
  el('polyline',{points:p.map(q=>q.join(',')).join(' '),fill:'none',stroke:'#196d5c','stroke-width':3,'vector-effect':'non-scaling-stroke'})
  for(const [i,color] of [[0,'#18493f'],[p.length-1,'#b64622']])el('circle',{cx:p[i][0],cy:p[i][1],r:Math.max(pad*.23,.35),fill:color})
 }
 function update(recover=false){
  const from=$('rgFrom').value,to=$('rgTo').value,mode=$('rgFlat').checked?'step-free':'walk'
  const here=recover?recoverRoute(graph(),position,selected(to)[2],mode,trackFor(previous.from,previous.to,previous.mode).edges||[]):null
  r=trackFor(from,to,mode,here);const ok=r.ok&&r.track
  $('rgGo').disabled=!ok;draw(r)
  $('rgSummary').textContent=ok?Math.round(r.length)+' м · '+r.track.bends.length+' поворотов · '+r.nodes.filter(n=>n!==null).length+' узлов OSM.':(r.reason||'Маршрута нет.')+(r.last?' Последний подтверждённый узел: '+r.last+'.':'')
 }
 for(const id of ['rgFrom','rgTo','rgFlat'])$(id).onchange=()=>update()
 if($('rgResume'))$('rgResume').onclick=()=>update(true)
 $('rgGo').onclick=()=>{if(r?.track)start(r.track)}
 update()
}
