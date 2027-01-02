import station from '../../../data/station-gallery.json' with {type:'json'}
import hall from '../../../data/visit-town-hall.json' with {type:'json'}
import street from '../../../data/street-gallery.json' with {type:'json'}
// A front view must never be used as a proxy for the back of the tower.
const byStop={'station-time':'tower-clock','dial-square':'hall-clock','dial-side':'hall-clock','hall-front':'hall-facade','hall-entry':'hall-right','hall-side':'hall-columns','hall-end':'hall-columns','hall-spire':'hall-clock'}
export const referenceFor=id=>[...hall.photos,...street,...station].find(p=>p.id===byStop[id])
export function createTours(container,hud,button,groups,choices,select,routeToPark){
 const reference=document.createElement('div'),photo=document.createElement('img'),source=document.createElement('a'),rights=document.createElement('a')
 reference.className='refPhoto';reference.hidden=true
 for(const link of [source,rights]){link.target='_blank';link.rel='noopener noreferrer'}
 reference.append(photo,source,rights)
 const nav=document.createElement('div'),progress=document.createElement('span')
 nav.className='stopNav';nav.hidden=true
 let rows,index,auto=false,deadline
 function advance(direction){
   show(rows[(index+direction+rows.length)%rows.length][0])
 }
 function setAuto(value){
  auto=value;deadline=undefined
  run.textContent=auto?'Пауза':'Автотур'
  run.setAttribute('aria-pressed',auto)
 }
 function show(id){
  select(id)
  if(!id)return
  rows=groups.find(g=>g[1].some(v=>v[0]===id))[1]
  index=rows.findIndex(v=>v[0]===id)
  nav.hidden=false
  toggle.hidden=!referenceFor(id)
  route.hidden=rows!==groups[4][1]||!routeToPark
  reference.hidden=true
  toggle.textContent='Фото'
  progress.textContent=(index+1)+' / '+rows.length
  deadline=undefined
 }
 function togglePhoto(){
  if(reference.hidden){
   setAuto(false)
   const row=referenceFor(choices.value)
   if(!row)return
   photo.alt=row.alt;photo.src=ASSETS[row.photo]
   source.textContent=row.credit+' · '+row.year;source.href=row.source
   rights.textContent=row.license;rights.href=row.licenseUrl
  }
  reference.hidden=!reference.hidden
  toggle.textContent=reference.hidden?'Фото':'Скрыть'
 }
 const prev=button('‹',()=>advance(-1)),next=button('›',()=>advance(1)),run=button('Автотур',()=>{reference.hidden=true;toggle.textContent='Фото';setAuto(!auto)}),toggle=button('Фото',togglePhoto)
 prev.setAttribute('aria-label','Предыдущая остановка');next.setAttribute('aria-label','Следующая остановка')
 const route=button('Идти сюда',()=>routeToPark(choices.value))
 route.id='routeToPark'
 route.title='Поставить финиш на аллее парка и показать маршрут на карте'
 route.hidden=true
 nav.append(prev,progress,next,run,toggle,route)
 hud.append(nav)
 container.append(reference)
 choices.onchange=()=>{setAuto(false);show(choices.value)}
 return {
  start(city){setAuto(false);show(groups[city==='parks'?4:city?3:0][1][0][0])},
  clear(){nav.hidden=reference.hidden=true;setAuto(false)},
  pause(){setAuto(false)},
  update(now){
   if(!auto)return
   deadline??=now+7500
   if(now>=deadline){
    if(index+1===rows.length)setAuto(false)
    else advance(1)
   }
  },
  dispose(){reference.remove()}
 }
}
