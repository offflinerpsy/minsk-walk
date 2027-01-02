function start({parkStops,landmarks,graphData,map,transit,walks,entrances}){
 window.minskLayers={map,graphData,busDestinations:new Set(parkStops.filter(r=>r.bus).map(r=>r.key))}
 const $=id=>document.getElementById(id),canvas=$('mapCanvas'),ctx=canvas.getContext('2d')
 const xy=([x,y])=>[(x-27.557)*65700,(53.907-y)*111300]
 const nodes=new Map(transit.nodes.map(n=>[n.id,{...n,xy:xy([n.lon,n.lat])}]))
 const at=id=>nodes.get(id).xy,name=id=>nodes.get(id).name
 const pointNames=new Map([...nodes.values()].map(n=>[n.xy,n.name]))
 const metro=transit.lines.filter(t=>t.mode==='metro'),planner=createMetroPlanner(transit)
 const places=walks.places.map(p=>({...p,xy:xy([p.lon,p.lat])}))
 const stations=transit.metroAreas.map(z=>[name(z.stops[0]),at(z.stops[0])])
 const stationAreas=new Map(transit.metroAreas.map(z=>[z.id,name(z.stops[0])]))
 let handoff=null
 const byPlatform=new Map(entrances.paths.map(p=>[p.platform,p]))
 const entrancesByStation=new Map()
 for(const p of entrances.paths){
   if(!entrancesByStation.has(p.station))entrancesByStation.set(p.station,[])
   entrancesByStation.get(p.station).push(p)
 }
 const a=$('a'),b=$('b'),district=$('district'),route=$('route')
 const colors={1:'#2079bc',2:'#d44452',3:'#17845d'}
 let mode,lines=[],itinerary=[],zoom=1,W,H,cx=0,cy=0,frame=0,fitTo=map.outline.flat()
 let graph,picking='',custom=[],tap
 const linked=new Map([...landmarks,...parkStops].map(row=>[row.key,row]))
 const project=([x,y])=>[(x-cx)*zoom+W/2,(y-cy)*zoom+H/2]
 const updateMarker=()=>player.locate(project)
 const player=createPlayer($,([x,y],focus)=>{
   // Keep the symbol moving at display rate even on software-rendered maps.
   if(!focus&&Math.abs(x-cx)*zoom<W*.20&&Math.abs(y-cy)*zoom<H*.16)return updateMarker()
   cx=x;cy=y
   if(focus)zoom=focus==='walk'?1.5:.36
   paint()
 },paint,updateMarker,()=>arm(''),id=>{
   clearTour()
   if(places.some(p=>p.id===id)){
     if(mode!=='virtual')switchMode('virtual',false)
     if(a.value===id)a.value=b.value!==id?b.value:id==='station'?'town-hall':'station'
     b.value=id;arm('');show()
     $('pinNotice').textContent='Финиш у ориентира рядом с достопримечательностью.'
     $('play').focus({preventScroll:true})
     return
   }
   const key=id.startsWith('bus-')?id:'park-'+id
   if(!linked.has(key))return
   if(mode!=='virtual')switchMode('virtual',false)
   const idOf=el=>linked.get(el.value)?.node??
     (el.value.startsWith('custom')?custom[+(el.value==='customB')]?.id:undefined)
   const node=linked.get(key).node
   if(idOf(a)===node)a.value=idOf(b)===node?'station':b.value
   b.value=key;arm('');show()
   const place=linked.get(key)
   $('pinNotice').textContent=place.bus?'Финиш на тротуаре · '+place.offset+' м от павильона «'+place.title+'»':'Финиш на аллее · '+place.title
   $('play').focus({preventScroll:true})
 },progress)
 // The current tour is separate from the gallery. Leaving it does not
 // overwrite a hand-picked A/B pair with a graphical connector.
 const presets=cityWalkPresets(),citySelect=$('cityWalk'),stopSelect=$('cityStop')
 for(const [id,title] of presets)citySelect.add(new Option(title,id))
 let tour=null,current=0,travelled=0
 function clearTour(){
   tour=null;citySelect.value='';stopSelect.replaceChildren();$('cityStops').hidden=true
 }
 function progress(distance){
   if(!tour)return
   travelled=distance;current=0
   while(current+1<tour.stops.length&&tour.stops[current+1].at<=distance+.001)current++
   if(stopSelect.selectedIndex!==current)stopSelect.selectedIndex=current
   $('lastStop').disabled=distance<.001
   $('nextStop').disabled=current===tour.stops.length-1
 }
 function jump(index){
   const stop=tour?.stops[index]
   if(stop)player.jump(stop.at)
 }
 stopSelect.onchange=()=>jump(stopSelect.selectedIndex)
 $('lastStop').onclick=()=>jump(travelled-tour.stops[current].at>.25?current:current-1)
 $('nextStop').onclick=()=>jump(current+1)
 function applyTour(plan){
   tour=plan
   stopSelect.replaceChildren()
   tour.stops.forEach(({title},i)=>stopSelect.add(new Option((i+1)+' · '+title,String(i))))
   $('cityStops').hidden=false
   a.value=tour.stops[0].key;b.value=tour.stops.at(-1).key
   arm('');show()
 }
 citySelect.onchange=()=>{
   const entry=presets.find(row=>row[0]===citySelect.value)
   if(!entry){clearTour();arm('');show();return}
   const g=footGraph()
   const targets=entry[2].map(key=>{
     const p=places.find(place=>place.id===key)
     const near=p&&g.nearest(approachXY(p))
     return near&&{key,id:near.id,title:p.title}
   })
   const plan=joinCityWalk(g,targets)
   if(!plan){
     clearTour();show()
     $('pinNotice').textContent='Не удалось связать все места по пешеходной сети.'
     return
   }
   applyTour(plan)
 }
 function arm(side){
   picking=side
   for(const k of ['A','B'])$('pin'+k).setAttribute('aria-pressed',k===side)
   canvas.classList.toggle('picking',!!side)
   $('pinNotice').textContent=side?'Нажмите на карту, чтобы поставить '+(side==='A'?'А (старт)':'Б (финиш)')+'.':'Выберите А или Б для изменения точки.'
 }
 for(const k of ['A','B'])$('pin'+k).onclick=()=>{
   $('exit3d').click();player.pause();player.release()
   arm(picking===k?'':k)
 }
 function footGraph(){
   if(!graph){
     graph=createFootGraph(splitParkSegments(Uint8Array.from(atob(graphData),c=>c.charCodeAt(0)),parkStops))
     graphData=null
   }
   return graph
 }
 function pick(x,y){
   if(mode!=='virtual'||!picking)return
   const point=footGraph().nearest([(x-W/2)/zoom+cx,(y-H/2)/zoom+cy])
   if(!point){$('pinNotice').textContent='В радиусе 100 м нет узла сети. Выберите точку ближе к дорожке.';return}
   const first=picking==='A',el=first?a:b
   const key=(first?b:a).value==='customA'?'customB':'customA'
   custom[+(key==='customB')]=point
   const text='Метка '+(53.907-point.xy[1]/111300).toFixed(4)+', '+(27.557+point.xy[0]/65700).toFixed(4)+' · сдвиг '+Math.round(point.offset)+' м'
   choose(el,key,text)
   arm(first?'B':'')
   show(!first)
 }
 function choose(el,key,text){
   clearTour()
   for(const sel of [a,b]){
     const old=Array.from(sel.options).find(o=>o.value===key)
     if(old)old.text=text
     else sel.add(new Option(text,key))
   }
   el.value=key
 }
 const clean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9іў]+/g,' ').trim()
 const categories={memorial:'Мемориал',monument:'Памятник',artwork:'Арт-объект',viewpoint:'Смотровая площадка',museum:'Музей',theatre:'Театр',attraction:'Достопримечательность',place_of_worship:'Храм',gallery:'Галерея'}
 function approachNote(r){
   const gap=r.offset?'До входа по OSM ещё ≈ '+r.offset+' м'+(r.track?', часть по проезду':''):'У входа по OSM'
   return gap+' · без маршрута внутри'+(r.fee?' · платный вход':'')
 }
 const catalogRows=[...parkStops.map(r=>({...r,park:true,type:r.bus?'автобус остановка маршрут':'парк прогулка'})),...landmarks].map(r=>({...r,q:clean([r.title,r.key,categories[r.type]||r.type,r.site,r.gate,...(r.aliases||[])].join(' '))}))
 const modal=$('landmarkPicker'),placeQuery=$('placeQuery'),matches=$('matches')
 function findPlaces(){
   const tokens=clean(placeQuery.value).split(' ')
   const rows=catalogRows.filter(r=>tokens.every(t=>r.q.includes(t)))
   $('placeCount').textContent=rows.length?'Найдено '+rows.length+' из '+catalogRows.length+'. Для территорий показан подход ко входу.':'Нет совпадений среди ориентиров и подходов.'
   matches.replaceChildren();matches.scrollTop=0
   function more(start){
     for(const r of rows.slice(start,start+20)){
       const article=addText(matches,'article','')
       addText(article,'strong',r.title)
       addText(article,'small',r.site?approachNote(r)+' · OSM '+r.aliases.join(', '):r.bus?'Тротуар · '+r.offset+' м от павильона':r.park?'Парк · остановка на аллее':(categories[r.type]||r.type)+' · OSM '+r.key+' · '+r.offset+' м')
       for(const el of [a,b]){
         const button=addText(article,'button',el===a?'А · Отсюда':'Б · Сюда')
         button.onclick=()=>{
           modal.close();choose(el,r.key,r.site?r.title:r.bus?r.title+' · тротуар':r.park?r.title+' · прогулка':r.title+' · '+r.offset+' м до метки · '+r.key)
           arm('');show()
         }
       }
     }
     if(rows.length>start+20){
       const next=addText(matches,'button','Ещё ориентиры ↓')
       next.onclick=()=>{next.remove();more(start+20)}
     }
   }
   more(0)
 }
 $('catalog').onclick=()=>{player.pause();placeQuery.value='';findPlaces();modal.showModal();placeQuery.focus()}
 $('closeCatalog').onclick=()=>modal.close()
 placeQuery.oninput=findPlaces
 function showVirtual(){
   const g=footGraph()
   const [u,v]=[a,b].map(el=>linked.has(el.value)?{id:linked.get(el.value).node}:el.value.startsWith('custom')?custom[+(el.value==='customB')]:g.nearest(approachXY(places.find(p=>p.id===el.value))))
   const approaches=tour?[]:[a,b].map(el=>linked.get(el.value)).filter(r=>r?.site)
   const path=tour||(u&&v&&g.route(u.id,v.id))
   if(!path)output('b','Путь не найден. Измените точку.')
   else if(!path.meters){output('b',approaches.length?'Один и тот же подход к территории':'Вы уже на месте');lines.push([path.path,'#bc4e1e'])}
   else{
     lines.push([path.path,'#bc4e1e'])
     output('b',Math.round(path.meters).toLocaleString('ru-RU')+' м пешком · ≈ '+Math.ceil(path.meters/84)+' мин')
     output('div','А · '+a.selectedOptions[0].text)
     output('div','Б · '+b.selectedOptions[0].text)
     if(tour){
       output('div',tour.stops.length+' мест по пешеходной сети')
       $('pinNotice').textContent='Стрелки под выбором режима ведут к остановкам прогулки.'
     }
   }
   if(approaches.length){
     for(const row of approaches)output('div',approachNote(row))
     return 'Маршрут ограничен внешними подходами. Доступ на территорию и часы работы не проверены.'
   }
   return 'Ближайшие узлы связной сети OSM внутри МКАД, до 100 м от метки. Возможны ступени и закрытые участки. Вертолёт летит над тем же путём.'
 }
 const layers={}
 for(const [id,title,tint,count,checked] of [
   ['interchanges','Развязки и мосты','#b05a15',map.structures.counts.special,false],
   ['metroLines','Станции метро','#1b77be',stations.length,true],
   ['stops','Узлы остановок','#7254a8',map.stops.length,false],
   ['zebra','Зебра · по разметке','#86511b',map.marked.zebra.length,false],
   ['unmarked','Без разметки','#755b9c',map.marked.unmarked.length,false],
   ['bikeCrossings','Велопереезды','#00866d',map.marked.bikeCrossings.length,false],
   ['bikeDesignatedCrossings','Переходы с велодвижением','#4c7e18',map.marked.bikeDesignatedCrossings.length,false],
   ['bikePaths','Велопути и общие пути','#187582',map.marked.bikePaths.length,false],
   ['bikeLanes','Велополосы · оси улиц','#9e4160',map.marked.bikeLanes.length,false],
   ['bike','Велопути и полосы','#128469',map.counts.bike,false],
   ['crossings','Узлы переходов','#e47a13',map.counts.crossings,false],
   ['signals','Узлы светофоров','#c32756',map.counts.signals,false],
   ['places','Достопримечательности','#9b4c15',places.length,false]
 ]){
   const lab=document.createElement('label')
   lab.innerHTML='<input type="checkbox" id="'+id+'"><i></i>'+title+'<span>'+count.toLocaleString('ru-RU')+'</span>'
   lab.querySelector('i').style.background=tint
   $('layers').append(lab);layers[id]=tint;$(id).checked=checked;$(id).onchange=paint
 }
 const toPath=rows=>{
   const path=new Path2D()
   for(const r of rows)if(r.length){path.moveTo(...r[0]);for(let i=1;i<r.length;i++)path.lineTo(...r[i])}
   return path
 }
 const structures=map.structures,roadSwitch=$('interchanges'),junction=$('junction')
 const roadColors={link:'#c35a12',bridge:'#116a70',tunnel:'#794a91'}
 for(const [k,label] of [['link','Съезды и соединения'],['bridge','Мосты и эстакады'],['tunnel','Тоннели и проезды']]){
   const row=addText($('structureLegend'),'div',label+' · '+structures.counts[k])
   const swatch=document.createElement('i');swatch.style.borderColor=roadColors[k];row.prepend(swatch)
 }
 structures.focus.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}))
 for(const [i,item] of structures.focus.entries())junction.add(new Option(item.name,i))
 const generic='Числа показывают участки OSM. Один участок может быть и съездом, и мостом. Направление движения не показано.'
 $('structureInfo').textContent=generic
 roadSwitch.onchange=()=>{
   $('structureKey').hidden=!roadSwitch.checked
   if(!roadSwitch.checked){junction.value='';$('structureInfo').textContent=generic}
   paint()
 }
 junction.onchange=()=>{
   const item=structures.focus[junction.value]
   if(!item){$('structureInfo').textContent=generic;return}
   if(!$('scene3d').hidden)$('exit3d').click()
   player.pause();arm('');district.value=''
   roadSwitch.checked=true;roadSwitch.onchange()
   $('structureInfo').textContent=item.name+'. Сверху OSM '+item.upper+', снизу OSM '+item.lower+'. '+generic
   const [x,y]=item.xy
   fit([[x-330,y-260],[x+330,y+260]])
 }
 let roadGroups
 function drawStructures(stroke){
   if(!roadGroups){
     // Composite by layer first. Within a layer paint elevated outlines last.
     const groups=new Map()
     for(const r of structures.roads){
       const rank=r.z*100+(r.tunnel?0:r.bridge?20:10)+(r.link?1:0)
       if(!groups.has(rank))groups.set(rank,{rank,rows:[],bridge:r.bridge,link:r.link,tunnel:r.tunnel})
       groups.get(rank).rows.push(...r.paths)
     }
     roadGroups=Array.from(groups.values()).sort((a,b)=>a.rank-b.rank)
     for(const group of roadGroups){group.path=toPath(group.rows);delete group.rows}
   }
   const width=Math.min(12,1.35+zoom*8)
   ctx.save();ctx.lineCap='butt'
   for(const {path,link,bridge,tunnel} of roadGroups){
     const w=link?width*.78:width
     if(tunnel){
       stroke(path,'#f6edf8',w+2)
       ctx.setLineDash([6/zoom,3/zoom]);stroke(path,roadColors.tunnel,w);ctx.setLineDash([])
     }else{
       stroke(path,bridge?roadColors.bridge:link?'#fff8ee':'#c8bda7',w+(bridge?3:1))
       stroke(path,link?roadColors.link:bridge?'#b3dfd9':'#fff5db',w)
     }
   }
   ctx.restore()
 }
 const base=Object.fromEntries(Object.entries(map.base).map(([k,l])=>[k,toPath(l)]))
 const trailTiles=new Map(),houseTiles=new Map()
 function drawNeighborhood(stroke,fill){
   if(!trailTiles.size){
     const g=footGraph()
     g.pairs((a,b)=>{
       const [x,y]=g.coord(a),[u,v]=g.coord(b)
       const key=Math.floor((x+u)/600)+','+Math.floor((y+v)/600)
       if(!trailTiles.has(key))trailTiles.set(key,new Path2D())
       const path=trailTiles.get(key)
       path.moveTo(x,y);path.lineTo(u,v)
     })
   }
   const rx=W/zoom/2+350,ry=H/zoom/2+350
   for(let i=Math.floor((cx-rx)/300);i<=Math.floor((cx+rx)/300);i++){
     for(let j=Math.floor((cy-ry)/300);j<=Math.floor((cy+ry)/300);j++){
       const key=i+','+j,rows=window.minskShell?.tiles[key]
       if(rows&&!houseTiles.has(key)){
         const houses=new Path2D()
         for(const [,,,,pts] of rows){
           houses.moveTo(pts[0]/10,pts[1]/10)
           for(let k=2;k<pts.length;k+=2)houses.lineTo(pts[k]/10,pts[k+1]/10)
           houses.closePath()
         }
         houseTiles.set(key,houses)
       }
       if(rows){fill(houseTiles.get(key),'#ddd8c8');stroke(houseTiles.get(key),'#c5c1ad',.6)}
       if(trailTiles.has(key))stroke(trailTiles.get(key),'#92ae9d',Math.min(2,zoom+.42))
     }
   }
 }
 const markedPaths=Object.fromEntries(Object.entries(map.marked).map(([k,rows])=>[k,toPath(rows.map(r=>r.points))]))
 const ring=toPath(map.outline),bike=toPath(map.bike),crossing=toPath(map.crossWays)
 map.districts.sort((x,y)=>x[0].localeCompare(y[0],'ru'))
 map.districts.forEach(([n],j)=>district.add(new Option(n,j)))
 function fit(list){
   player.release();fitTo=list
   let l=Infinity,r=-Infinity,t=Infinity,d=-Infinity
   for(const [x,y] of list){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y)}
   if(mode==='entrances'){
     // Reserve space for both markers, the floating toolbar, scale and credits.
     const insetLeft=W<520?46:98,insetRight=W<520?66:98
     const spanX=Math.max(24,W-insetLeft-insetRight),spanY=Math.max(32,H-176)
     zoom=Math.min(spanX/Math.max(24,r-l),spanY/Math.max(24,d-t),5)
     cx=(l+r)/2+(insetRight-insetLeft)/(2*zoom)
     cy=(t+d)/2-5/zoom
     paint()
     return
   }
   zoom=Math.max(.0001,Math.min((W-68)/Math.max(100,r-l),(H-(mode==='trip'?146:126))/Math.max(100,d-t),2.4))
   cx=(l+r)/2;cy=(t+d)/2-10/zoom;paint()
 }
 function resize(){
   W=canvas.clientWidth;H=canvas.clientHeight
   const scale=Math.min(2,devicePixelRatio)
   canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)
   fit(fitTo)
 }
 function paint(){
   if(frame)return
   frame=requestAnimationFrame(draw)
 }
 function draw(){
   frame=0
   const s=canvas.width/W
   ctx.setTransform(s,0,0,s,0,0);ctx.clearRect(0,0,W,H)
   ctx.save()
   ctx.translate(W/2,H/2);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy)
   ctx.lineJoin='round';ctx.lineCap='round'
   const stroke=(path,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w/zoom;ctx.stroke(path)}
   const fill=(path,c)=>{ctx.fillStyle=c;ctx.fill(path,'evenodd')}
   function dot([x,y],color,r,border=0){
     if(Math.abs(x-cx)*zoom>W/2+20||Math.abs(y-cy)*zoom>H/2+20)return
     ctx.beginPath();ctx.arc(x,y,r/zoom,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
     if(border){ctx.strokeStyle='#fff';ctx.lineWidth=border/zoom;ctx.stroke()}
   }
   fill(ring,'#f5f4e9')
   if(district.value!=='')fill(toPath(map.districts[+district.value][1]),'#f5dfb9')
   fill(base.park,'#c1dcbb');fill(base.lake,'#a4cfe2')
   stroke(base.river,'#8ec4d5',Math.max(1.6,zoom*15))
   fill(base.svislach,'#a4cfe2')
   if(zoom>.095){
     stroke(base.paths,'#d8d8c9',Math.min(3,zoom*2+.5))
     if(mode==='virtual'&&zoom>.15)drawNeighborhood(stroke,fill)
     fill(base.buildings,'#ddd8c8')
     stroke(base.buildings,'#c5c1ad',.65)
   }
   stroke(base.lane,'#fff',Math.min(6,.65+zoom*4))
   if(roadSwitch.checked)drawStructures(stroke)
   else{
   stroke(base.road,'#d2cfbd',Math.min(10,1.2+zoom*8))
   stroke(base.road,'#ffffff',Math.min(8,.6+zoom*6))
   stroke(base.main,'#c4b79e',Math.min(18,1.7+zoom*13))
   stroke(base.main,'#fff5db',Math.min(15,.85+zoom*10))
   }
   ctx.setLineDash([4/zoom,4/zoom])
   for(const [,edges] of map.districts)stroke(toPath(edges),'#678b817e',.8)
   ctx.setLineDash([]);stroke(ring,'#5d7e78',2.6);stroke(ring,'#f5faf8',.8)
   if($('bike').checked)stroke(bike,layers.bike,1.7)
   if($('crossings').checked)stroke(crossing,layers.crossings,1.3)
   for(const [k,p] of Object.entries(markedPaths))if($(k).checked){
     stroke(p,'#fffff2',4.7)
     if(k==='unmarked'||k==='bikeLanes')ctx.setLineDash([3/zoom,3/zoom])
     stroke(p,layers[k],2.8)
     ctx.setLineDash([])
   }
   for(const k of ['crossings','signals','stops'])if($(k).checked){
     for(const item of map[k])dot(k==='stops'?at(item):item,layers[k],zoom>.18?3:zoom>.06?1.8:1.05)
   }
   if($('metroLines').checked){
     for(const l of metro)stroke(toPath([l.stops.map(at)]),colors[l.ref],2.8)
     for(const [,pt] of stations)dot(pt,'#164558',3.2,1)
   }
   if($('places').checked)for(const p of places)dot(p.xy,layers.places,4,1.5)
   for(const [pts,color,dash] of lines){
     const path=toPath([pts]);stroke(path,'#fff',8)
     if(dash)ctx.setLineDash([5/zoom,4/zoom])
     stroke(path,color,4.5);ctx.setLineDash([])
     if(mode!=='virtual'&&mode!=='foot'&&mode!=='entrances')for(const pt of pts)dot(pt,color,3.5,1.2)
   }
   ctx.restore()
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
   const used=[]
   const label=(pt,n,size,col,dy=0)=>{
     let x=(pt[0]-cx)*zoom+W/2,y=(pt[1]-cy)*zoom+H/2+dy
     if(x<0||x>W||y<0||y>H)return
     ctx.font='600 '+size+'px system-ui'
     const hw=ctx.measureText(n).width/2+3
     if(mode==='entrances'){
       if(hw>W/2-6)return
       x=Math.min(W-hw-5,Math.max(hw+5,x))
     }
     if(used.some(([u,v,w])=>Math.abs(x-u)<hw+w && Math.abs(y-v)<size+4))return
     used.push([x,y,hw]);ctx.strokeStyle='#fffffaf0';ctx.lineWidth=3.8
     ctx.strokeText(n,x,y);ctx.fillStyle=col;ctx.fillText(n,x,y)
   }
   if(mode==='entrances' && itinerary.length){
     const p=byPlatform.get(+b.value)
     label(itinerary[0],p.stop,12,'#153d40',-23)
     label(itinerary.at(-1),'Вход в метро',12,'#153d40',23)
   }
   if(mode==='trip' && itinerary.length){
     label(itinerary[0],name(ends.from),12,'#153d40',-23)
     label(itinerary.at(-1),name(ends.to),12,'#153d40',23)
     for(const [pts,color] of lines.slice(1))label(pts[0],'⇅ '+pointNames.get(pts[0]),12,color,-16)
   }
   if((mode==='foot'||mode==='virtual') && itinerary.length && zoom>=.08){
     label(itinerary[0],a.selectedOptions[0].text.split(' · ')[0],12,'#7c3e22',-23)
     label(itinerary.at(-1),b.selectedOptions[0].text.split(' · ')[0],12,'#7c3e22',23)
   }
   if(tour&&mode==='virtual'){
     const marks=[project(itinerary[0]),project(itinerary.at(-1))]
     for(let i=1;i<tour.stops.length-1;i++){
       const [x,y]=project(tour.stops[i].xy)
       if(x<0||x>W||y<0||y>H||marks.some(([u,v])=>Math.hypot(x-u,y-v)<23))continue
       marks.push([x,y])
       ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fillStyle='#995014';ctx.fill()
       ctx.lineWidth=1.5;ctx.strokeStyle='#fff';ctx.stroke()
       ctx.font='bold 10px system-ui';ctx.fillStyle='white';ctx.fillText(i+1,x,y)
       if(zoom>1)label(tour.stops[i].xy,tour.stops[i].title,11,'#733911',-20)
     }
   }
   if(zoom<.16)for(const [n,,pt] of map.districts)label(pt,n,W<580?9:12,'#526f6b')
   if(zoom>=.085&&$('metroLines').checked)for(const [n,pt] of stations)label(pt,n,12,'#164558',-15)
   if(zoom>.5&&$('places').checked)for(const p of places)label(p.xy,p.title,11,'#834928',12)
   if(itinerary.length){
     for(const [letter,pt] of [['А',itinerary[0]],['Б',itinerary.at(-1)]]){
       const x=(pt[0]-cx)*zoom+W/2,y=(pt[1]-cy)*zoom+H/2
       ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fillStyle='#123f3c';ctx.fill()
       ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke()
       ctx.font='700 13px system-ui';ctx.fillStyle='white';ctx.fillText(letter,x,y)
     }
   }
   updateMarker()
   const step=[5000,2000,1000,500,200,100,50,20,10,5].find(n=>n*zoom<112)||1
   $('scale').style.width=step*zoom+'px';$('scale').textContent=step>=1000?step/1000+' км':step+' м'
 }
 function toFit(){district.value='';fit(itinerary.length?itinerary:map.outline.flat())}
 $('fit').onclick=toFit
 $('home').onclick=()=>{district.value='';fit(map.outline.flat())}
 district.onchange=()=>fit(district.value===''?map.outline.flat():map.districts[+district.value][1].flat())
 function adjust(f,x=W/2,y=H/2){
   const z=Math.max(.007,Math.min(8,zoom*f))
   cx+=(x-W/2)*(1/zoom-1/z);cy+=(y-H/2)*(1/zoom-1/z);zoom=z;paint()
 }
 $('plus').onclick=()=>adjust(1.65);$('minus').onclick=()=>adjust(1/1.65)
 canvas.onwheel=e=>{e.preventDefault();adjust(Math.exp(-.0016*e.deltaY),e.offsetX,e.offsetY)}
 const pointers=new Map()
 canvas.onpointerdown=e=>{tap=!pointers.size&&e.button===0?[e.offsetX,e.offsetY]:null;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.offsetX,e.offsetY])}
 canvas.onpointerup=e=>{
   pointers.delete(e.pointerId)
   if(tap&&Math.hypot(e.offsetX-tap[0],e.offsetY-tap[1])<6)pick(...tap)
   tap=null
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
 canvas.onpointermove=e=>{
   const prev=pointers.get(e.pointerId)
   if(!prev)return
   const x=e.offsetX,y=e.offsetY
   if(tap&&Math.hypot(x-tap[0],y-tap[1])<6)return
   tap=null;player.release()
   pointers.set(e.pointerId,[x,y])
   if(pointers.size===2){
     const [u,v]=[...pointers].find(([k])=>k!==e.pointerId)[1]
     adjust(Math.max(1,Math.hypot(x-u,y-v))/Math.max(1,Math.hypot(prev[0]-u,prev[1]-v)),(u+x)/2,(v+y)/2)
   }else{cx-=(x-prev[0])/zoom;cy-=(y-prev[1])/zoom;paint()}
 }
 canvas.onkeydown=e=>{
   if(e.key==='+'||e.key==='=')adjust(1.6)
   else if(e.key==='-')adjust(1/1.6)
   else if(e.key.startsWith('Arrow')){
     player.release();cx+=((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*75/zoom
     cy+=((e.key==='ArrowDown')-(e.key==='ArrowUp'))*75/zoom;paint()
   }else return
   e.preventDefault()
 }
 function output(tag,str){
   const v=document.createElement(tag);v.textContent=str;route.append(v);return v
 }
 // The two IDs are deliberately retained when reversing. Choosing a different
 // position with the same name would silently change the user's request.
 const ends={from:6283352367,to:2886735818}
 const captions={from:'А · Откуда',to:'Б · Куда'}
 let stopSearch,planTrip,side,rows
 const picker=$('picker'),query=$('query'),results=$('results')
 function addText(parent,tag,text){
   const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
 }
 function more(offset=0){
   for(const row of rows.slice(offset,offset+32)){
     const button=addText(results,'button','')
     button.dataset.id=row.id
     addText(button,'strong',row.name)
     for(const str of row[side+'Text'])addText(button,'small',str)
     addText(button,'small','OSM '+row.id)
     button.onclick=()=>{ends[side]=row.id;picker.close();show()}
   }
   if(rows.length>offset+32){
     const next=addText(results,'button','Ещё остановки ↓')
     next.onclick=()=>{
       next.remove();more(offset+32)
       results.children[offset+32].focus()
     }
   }
 }
 function refresh(){
   rows=stopSearch.find(query.value,side,$('vehicle').value)
   $('hits').textContent=rows.length?'Найдено '+rows.length+' · '+(side==='from'?'→ следующая остановка':'← предыдущая остановка'):
     'Совпадений нет. Измените запрос или вид транспорта.'
   results.replaceChildren();results.scrollTop=0;more()
 }
 query.oninput=$('vehicle').onchange=refresh
 query.onkeydown=e=>{
   if(e.isComposing)return
   const first=results.firstElementChild
   if(e.key==='ArrowDown'&&first){e.preventDefault();first.focus()}
   if(e.key==='Enter'&&first){e.preventDefault();first.click()}
 }
 results.onkeydown=e=>{
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     e.preventDefault()
     const target=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling||query
     target?.focus()
   }
 }
 $('closePicker').onclick=()=>picker.close()
 for(const k of Object.keys(ends))$(k).onclick=()=>{
   side=k;query.value='';$('vehicle').value=''
   $('pickerTitle').textContent=captions[k]+(k==='from'?' · посадка':' · выход')
   refresh();picker.showModal();query.focus()
 }
 function showTrip(){
   stopSearch??=createStopSearch(transit)
   planTrip??=createRouter(transit)
   for(const k of Object.keys(ends)){
     const row=stopSearch.index.get(ends[k]),el=$(k)
     el.replaceChildren();el.dataset.id=row.id
     addText(el,'small',captions[k])
     addText(el,'strong',row.name)
     addText(el,'small','OSM '+row.id)
   }
   if(ends.from===ends.to){output('b','Вы уже на месте');return ''}
   const trip=planTrip(ends.from,ends.to)
   if(!trip.found){
     output('b','Нет подтверждённого пути')
     const from=stopSearch.index.get(ends.from),to=stopSearch.index.get(ends.to)
     output('div',!from.from.length?'На первой остановке нет посадки.':!to.to.length?'На конечной нет высадки.':
       from.from.some(l=>l.mode==='metro')!==to.to.some(l=>l.mode==='metro')?
       'В данных нет переходов между метро и наземными остановками.':
       'Проверьте направление и выберите другую позицию остановки.')
     return 'Поиск учитывает точные позиции OSM. Совпадение названий и близость остановок не подтверждают пересадку.'
   }
   output('b','≈ '+Math.ceil(trip.totalSeconds/60)+' мин · пересадок '+trip.transfers)
   let n=0
   for(const leg of trip.legs){
     if(leg.type==='transfer'){
       output('div',leg.instruction+' · '+leg.seconds/60+' мин').className='change'
       continue
     }
     const walk=leg.type==='walk',pts=(leg.nodes||leg.stops).map(at)
     const color=walk?'#655944':['#00756b','#8141ab','#bc5220','#1b5aab'][n++%4]
     lines.push([pts,color,walk])
     const button=output('button','');button.className='segment';button.style.borderLeftColor=color
     const title=walk?'Пешком · ≈ '+Math.round(leg.meters)+' м по прямой':
       labels[leg.mode]+' '+(leg.mode==='metro'?'· линия ':'№ ')+leg.lineName
     addText(button,'strong',title)
     if(!walk)addText(button,'small','В сторону «'+leg.direction+'»')
     addText(button,'span',name(leg.from)+' → '+name(leg.to))
     addText(button,'small',(walk?'':'Перегонов '+(leg.stops.length-1)+' · ')+'Показать на карте')
     button.onclick=()=>{district.value='';fit(pts)}
   }
   return 'Схема по порядку остановок. Расчёт по прямым расстояниям без расписания и ожидания, 3 мин на пересадку. Переходы в метро показаны условно.'
 }
 // Platform and entrance are connected only by the exported OSM footpath.
 // Neither the station centre nor an underground train is a destination here.
 function platformOptions(preferred){
   const rows=entrancesByStation.get(a.value).slice().sort((u,v)=>u.meters-v.meters)
   list(b,rows.map(p=>[p.platform,p.stop+' · '+Math.round(p.meters)+' м']),preferred)
 }
 // Only the entrance's audited stop_area memberships authorize this UI
 // transition. No coordinates, walking edges or costs enter the rail graph.
 function gateNotice(p){
   const g=entrances.gateEvidence
   if(g&&g.entrance===p.entrance&&p.stopAreas.includes(g.area)){
     const message=output('div','За входом на пути к платформе отмечены запертые ворота (OSM '+g.gate+'). Проход не подтверждён.')
     message.className='warning';message.id='gateWarning'
   }
 }
 function showHandoff(){
   const {path,area}=handoff
   const box=output('section','')
   box.id='approachContext'
   addText(box,'strong',path.stop+' → вход '+path.entrance+' · '+Math.round(path.meters)+' м')
   addText(box,'small','OSM · платформа '+path.platform+' · stop_area '+area).className='source'
   const back=addText(box,'button','← Вернуться к подходу')
   back.id='returnApproach'
   back.onclick=()=>{
     switchMode('entrances',true,{path,area,destination:b.value})
     route.scrollIntoView({block:'nearest'})
   }
   gateNotice(path)
   output('div','Время поездки ниже не включает подход и проход от входа до поезда.').className='separateTrip'
 }
 function showEntrance(){
   const p=byPlatform.get(+b.value)
   if(!p||a.value!==p.station){output('b','Путь не найден');return ''}
   lines.push([p.coords.map(xy),'#00756b'])
   output('b',Math.round(p.meters)+' м пешком до входа')
   output('div','А · '+p.stop)
   output('div','Б · Вход в метро «'+p.station+'»')
   if(p.steps)output('div','Лестница на пути').className='warning'
   if(p.crossing)output('div','В OSM отмечен переход')
   output('small','OSM · платформа '+p.platform+' → вход '+p.entrance).className='source'
   gateNotice(p)
   const options=p.stopAreas.filter(id=>stationAreas.has(id))
   if(options.length){
     output('div',options.length>1?'Общий вход. Выберите станцию для отдельной схемы метро.':'Отдельная схема метро от станции').className='separateTrip'
     for(const area of options){
       const station=stationAreas.get(area)
       const button=output('button',station+' → Метро')
       button.className='metroLink';button.dataset.area=area
       button.onclick=()=>{
         const destination=handoff?.area===area&&handoff.path===p?handoff.destination:null
         switchMode('metro',true,{path:p,area,destination})
         $('lb').scrollIntoView({block:'start'})
       }
     }
   }
   return '277 путей к входам 35 станций по данным OSM. Проход до поезда и доступность на месте не проверены.'
 }
 function show(auto=true){
   route.replaceChildren();lines=[];let hint=''
   if(mode==='metro'&&handoff)showHandoff()
   if(mode==='virtual')hint=showVirtual()
   else if(mode==='trip')hint=showTrip()
   else if(mode==='entrances')hint=showEntrance()
   else if(mode!=='lines'&&a.value===b.value){output('b','Вы уже на месте')}
   else if(mode==='metro'){
     const trip=planner(handoff?.area??a.value,b.value)
     if(!trip.found)output('b','Нет подтверждённого пути')
     else{
       output('b','≈ '+Math.ceil(trip.totalSeconds/60)+' мин · пересадок '+trip.transfers)
       if(handoff){
         const ride=trip.legs.find(leg=>leg.type==='ride')
         if(ride){
           const boarding=output('div','Первая посадка по схеме · '+name(ride.from)+' → '+ride.direction)
           boarding.id='boarding'
           addText(boarding,'small','OSM · остановка поезда '+ride.from+' · маршрут '+ride.lineId).className='source'
         }else output('div','По схеме только переход между станциями, без посадки.')
       }
       for(const leg of trip.legs){
         if(leg.type==='transfer')continue
         const walk=leg.type==='walk'
         lines.push([(leg.nodes||leg.stops).map(at),walk?'#5d594b':colors[leg.lineName],walk])
         output('div',leg.instruction+(walk?'':' · перегонов '+(leg.stops.length-1)))
       }
     }
     hint='Схема по порядку станций. Оценка без ожидания поезда. На смену линии добавлены 3 минуты. Расписания и входы не проверены.'
   }else if(mode==='foot'){
     const path=walks.paths.find(p=>p.from===a.value&&p.to===b.value)
     if(!path)output('b','Проход не подтверждён')
     else{
       lines.push([path.coordinates.map(xy),'#bc4e1e'])
       output('b',Math.round(path.meters).toLocaleString('ru-RU')+' м пешком')
       for(const [i,id] of [a.value,b.value].entries()){
         const q=places.find(p=>p.id===id)
         output('div',(i?'Б':'А')+' · '+q.title+' · '+Math.round(q.distanceToLandmark)+' м до метки')
       }
     }
     hint='Маршрут между точками на пешеходной сети рядом с объектами. Расстояние до меток не входит в длину. Возможны лестницы.'
   }else{
     const l=transit.lines.find(l=>l.id===+b.value)
     lines=[[l.stops.map(at),'#75439d']]
     output('b','№ '+l.ref+' · остановок '+l.stops.length)
     output('div',name(l.stops[0])+' → '+name(l.stops.at(-1)))
     const d=output('details',''),title=document.createElement('summary'),ol=document.createElement('ol')
     title.textContent='Все остановки';d.append(title,ol)
     for(const id of l.stops){const li=document.createElement('li');li.textContent=name(id);ol.append(li)}
     hint='Линия соединяет остановки по порядку, включая участки вне МКАД. Это схема направления без точной траектории и расписания. В выборке есть пригородные рейсы.'
   }
   $('hint').textContent=hint
   itinerary=lines.flatMap(l=>l[0])
   player.load(['virtual','foot','entrances'].includes(mode)?itinerary:null,mode==='virtual'?tour?.stops:null)
   if(auto)toFit();else paint()
 }
 function list(el,items,def){
   el.replaceChildren()
   for(const [v,n] of items)el.add(new Option(n,v))
   if(def!==undefined)el.value=def
 }
 function surface(){
   const rows=transit.lines.filter(l=>l.mode===a.value).sort((x,y)=>x.ref.localeCompare(y.ref,'ru',{numeric:true}))
   list(b,rows.map(l=>[l.id,'№ '+l.ref+' · '+name(l.stops[0])+' → '+name(l.stops.at(-1))]))
 }
 function switchMode(id,auto=true,connection=null){
   clearTour()
   handoff=connection
   mode=id
   document.body.classList.toggle('exploring',id==='virtual')
   $('pins').hidden=id!=='virtual'
   arm(id==='virtual'?'A':'')
   if(id==='virtual')document.querySelector('aside').scrollTop=0
   $('endpoints').hidden=id!=='trip'
   $('la').hidden=$('lb').hidden=id==='trip'
   for(const m of ['metro','lines','foot','trip','entrances','virtual'])$(m).setAttribute('aria-pressed',id===m)
   $('la').firstElementChild.textContent=id==='lines'?'Вид транспорта':'Откуда'
   $('lb').firstElementChild.textContent=id==='lines'?'Маршрут и направление':'Куда'
   $('flip').hidden=id==='lines'||id==='entrances'
   if(id==='entrances'){
     $('la').firstElementChild.textContent='Станция метро'
     $('lb').firstElementChild.textContent='От остановки'
     const sorted=[...entrancesByStation.keys()].sort((u,v)=>u.localeCompare(v,'ru'))
     list(a,sorted.map(n=>[n,n]),handoff?.path.station??'Немига')
     platformOptions(handoff?.path.platform??4742615771)
     return show(auto)
   }
   if(id==='trip')return show(auto)
   if(id==='lines'){
     list(a,[['bus','Автобус'],['tram','Трамвай'],['trolleybus','Троллейбус']]);surface()
   }else{
     const isMetro=id==='metro'
     const choices=isMetro?stations.map(([n])=>[n,n]):places.map(p=>[p.id,p.title])
     if(id==='virtual')for(const stop of parkStops)choices.push([stop.key,stop.title+(stop.bus?' · тротуар':' · прогулка')])
     choices.sort((x,y)=>x[1].localeCompare(y[1],'ru'))
     if(isMetro&&handoff){
       const origin=stationAreas.get(handoff.area)
       list(a,choices,origin)
       list(b,choices,handoff.destination??(origin==='Немига'?'Площадь Победы':'Немига'))
     }else{
       list(a,choices,isMetro?'Площадь Победы':'station');list(b,choices,isMetro?'Немига':'town-hall')
     }
   }
   show(auto)
 }
 for(const id of ['metro','foot','lines','trip','entrances','virtual'])$(id).onclick=()=>switchMode(id)
 $('flip').onclick=()=>{
   if(tour){applyTour(reverseCityWalk(tour));return}
   if(mode==='metro')handoff=null
   if(mode==='virtual')arm('')
   if(mode==='trip')[ends.from,ends.to]=[ends.to,ends.from]
   else{const t=a.value;a.value=b.value;b.value=t}
   show()
 }
 a.onchange=()=>{clearTour();handoff=null;if(mode==='lines')surface();if(mode==='entrances')platformOptions();show()};b.onchange=()=>{clearTour();show()}
 resize();if(!location.hash||location.hash==='#virtual'){
   switchMode('virtual')
   window.addEventListener('load',()=>requestAnimationFrame(()=>document.querySelector('aside').scrollTop=0),{once:true})
 }else switchMode('metro',false)
 new ResizeObserver(resize).observe(canvas)
}
