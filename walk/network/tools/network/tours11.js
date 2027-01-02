import {annexPhotos22,annexCameras22} from './annexPhotos22.js'
import {tourIndex} from './tourIndex18.js'
import {guided13} from './guided13.js'
import monument from '../../../data/kupala13.json' with {type:'json'}
import terminal from '../../../data/visit-station.json' with {type:'json'}
import station from '../../../data/station-gallery.json' with {type:'json'}
import hall from '../../../data/visit-town-hall.json' with {type:'json'}
import street from '../../../data/street-gallery.json' with {type:'json'}
// A front view must never be used as a proxy for the back of the tower.
const fountainPhoto={
 id:'wreath20',photo:'gallery/fountain20-full.jpg',year:2014,credit:'Natalia Semenova',
 alt:'Фонтан в парке Янки Купалы, общий вид. Полная композиция, уменьшенная копия.',
 source:'https://commons.wikimedia.org/wiki/File:Фонтан_в_парке_Янки_Купалы_-_panoramio.jpg',
 license:'CC BY 3.0',licenseUrl:'https://creativecommons.org/licenses/by/3.0/'
}
const byStop={...annexCameras22,'fountain-south':'wreath20','station-portal':'station-entrance','station-match':'station-entrance','station-door':'station-entrance','station-handles':'station-entrance','station-name':'station-entrance','kupala-03':'kupala-03','kupala-04':'kupala-04','station-time':'tower-clock','dial-square':'hall-clock','dial-side':'hall-clock','hall-front':'hall-facade','hall-entry':'hall-right','hall-side':'hall-columns','hall-end':'hall-columns','hall-spire':'hall-clock'}
export const referenceFor=id=>[...hall.photos,...street,...station,...terminal.photos,...monument,fountainPhoto,...annexPhotos22].find(p=>p.id===byStop[id])
export function createTours(container,hud,button,groups,choices,select,routeToPark){
 const catalog=tourIndex(groups)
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
  guide.clear()
  select(id)
  if(!id)return
  const view=catalog.entries.get(id)
  rows=view.rows;index=view.index
  nav.hidden=false
  walk.hidden=view.key!=='hall'
  toggle.hidden=!referenceFor(id)
  const bus=view.key==='buses',city=view.key==='city'
  const key=bus?view.rows[index][7]:id
  route.hidden=!routeToPark||!(city||view.key==='parks'||bus&&key&&window.minskLayers.busDestinations.has(key))
  route.title=city?'Рассчитать пеший маршрут к ориентиру рядом с этим местом':bus?'Показать путь к тротуару у остановки':'Поставить финиш на аллее парка и показать маршрут на карте'
  route.dataset.destination=key??''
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
 const route=button('Идти сюда',()=>routeToPark(route.dataset.destination))
 route.id='routeToPark'
 route.title='Поставить финиш на аллее парка и показать маршрут на карте'
 route.hidden=true
 const guide=guided13(container,hud,button,choices,show)
 const walk=button('Обойти',()=>{
   setAuto(false);reference.hidden=nav.hidden=true
   select(choices.value);guide.start(index)
 })
 walk.id='hallCircuit';walk.title='Пройти 212 м вокруг ратуши'
 nav.append(prev,progress,next,walk,run,toggle,route)
 hud.append(nav)
 container.append(reference)
 choices.onchange=()=>{setAuto(false);show(choices.value)}
 return {
  start(key){setAuto(false);show(catalog.first(key))},
  clear(){guide.clear();nav.hidden=reference.hidden=true;setAuto(false)},
  pause(){setAuto(false);guide.pause()},
  step:guide.step,
  update(now){
   if(!auto)return
   deadline??=now+7500
   if(now>=deadline){
    if(index+1===rows.length)setAuto(false)
    else advance(1)
   }
  },
  dispose(){guide.dispose();reference.remove()}
 }
}
