function createPlayer($,center,paint,updateMarker,onStart,routeToPark,progress=()=>{}){
  let track,playing=false,distance=0,vehicle='walk',scene,follow=false,last=0,raf=0
  let stations,guide=false
  const guideButton=$('guideStops')
  function guided(on){
    guide=!!on
    guideButton.setAttribute('aria-pressed',String(guide))
  }
  function inspect(stop){
    if(!stop||!scene||!guide)return
    pause()
    distance=Math.min(track.total,stop.at)
    render()
    scene?.visitStop(stop.key)
  }
  guideButton.onclick=()=>{
    if(!stations?.length)return
    if(guide){guided(false);scene?.followRoute();render();return}
    if(!scene)$('view3d').click()
    if(!scene)return
    guided(true)
    inspect(currentGuidedStop(stations,distance))
  }
  const marker=document.createElement('div')
  marker.style.cssText='position:absolute;top:0;left:0;pointer-events:none;width:48px;height:48px;filter:drop-shadow(0 2px 3px #1236)'
  $('mapCanvas').after(marker)
  const person='<circle cx="24" cy="24" r="19" fill="#0b5958" stroke="white" stroke-width="2"/><circle cx="25" cy="13" r="3" fill="#ffc580"/><path stroke="#fff" stroke-width="3.2" stroke-linecap="round" fill="none" d="M25 19l-3 8m-5-3 3-4 5-1 3 5h4M22 27l6 4 1 5M22 27l-3 6-4 2"/>'
  const copter='<g stroke="#153d40" stroke-width="2" stroke-linejoin="round"><path fill="#ffc158" d="M4 18h4l4 4h9v4h-9l-4 4H4z"/><ellipse cx="29" cy="24" rx="14" ry="9" fill="#ffb45e"/><path d="M35 18q11 6 0 12z" fill="#206972"/><path d="M19 13h15M19 35h15"/></g><g id="rotor" stroke="#163941" stroke-width="3"><path d="M7 24h38M26 5v38"/><circle cx="26" cy="24" r="3" fill="#fff"/></g>'
  function icon(){
    marker.innerHTML='<svg viewBox="0 0 48 48">'+(vehicle==='walk'?person:copter)+'</svg>'
    for(const k of ['walk','fly'])$(k).setAttribute('aria-pressed',k===vehicle)
  }
  function locate(project){
    if(!track||scene||!(distance||playing)){marker.hidden=true;return}
    const {position,heading}=track.sample(distance),[x,y]=project(position)
    marker.hidden=false
    const angle=vehicle==='fly'?heading:.12*Math.sin(distance*4)
    marker.style.transform='translate('+(x-24)+'px,'+(y-24)+'px) rotate('+angle+'rad)'
    if(vehicle==='fly')$('rotor').setAttribute('transform','rotate('+distance*10+' 26 24)')
  }
  function release(){follow=false;$('follow').setAttribute('aria-pressed',false)}
  function close(){
    guided(false)
    const old=scene;scene=null
    $('scene3d').hidden=$('exit3d').hidden=true
    $('view3d').setAttribute('aria-pressed',false)
    $('follow').disabled=false
    try{old?.close()}catch(err){$('sceneError').textContent=err.message}finally{$('scene3d').replaceChildren();paint()}
  }
  function failed(err){
    close()
    $('sceneError').textContent='Не удалось открыть 3D. '+err.message
  }
  const rate=()=>+ $('speed').value*(vehicle==='walk'?1.4:18)
  function render(focus=false){
    if(!track)return
    const {position,heading}=track.sample(distance),total=track.total
    progress(distance)
    $('seek').value=1000*distance/total
    $('distance').textContent=Math.round(distance)+' / '+Math.round(total)+' м'
    const secs=Math.ceil((total-distance)/rate())
    $('eta').textContent=secs?'Осталось '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'):'Финиш'
    $('play').textContent=playing?'Ⅱ Пауза':distance===total?'↻ Сначала':distance?'▶ Дальше':'▶ Старт'
    $('follow').setAttribute('aria-pressed',follow)
    if(scene){
      marker.hidden=true
      try{scene.update({path:track.path,position,heading,total,distance,playing,vehicle})}catch(err){failed(err)}
    }else if(follow)center(position,focus?vehicle:null)
    else updateMarker()
  }
  function tick(now){
    if(!playing)return
    if(last&&(!scene||scene.readyForTravel())){
      const next=Math.min(track.total,distance+Math.min(.25,(now-last)/1000)*rate())
      const target=guide&&scene&&nextGuidedStop(stations,distance,next)
      if(target){inspect(target);return}
      distance=next
    }
    last=now
    if(distance>=track.total)playing=false
    render()
    if(playing)raf=requestAnimationFrame(tick)
  }
  function pause(){
    playing=false;cancelAnimationFrame(raf);last=0
  }
  $('play').onclick=()=>{
    if(playing)pause()
    else{
      onStart()
      if(distance===track.total)distance=0
      playing=true;last=0;raf=requestAnimationFrame(tick)
      if(!distance)follow=true
    }
    render(!distance)
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();render()}})
  $('follow').onclick=()=>{follow=!follow;render(follow)}
  $('seek').oninput=()=>{distance=track.total*(+$('seek').value/1000);render()}
  $('speed').onchange=()=>render()
  for(const k of ['walk','fly'])$(k).onclick=()=>{vehicle=k;icon();render(true)}
  $('exit3d').onclick=()=>{close();render()}
  $('view3d').onclick=()=>{
    if(scene)return $('exit3d').click()
    onStart()
    $('sceneError').textContent=''
    $('scene3d').hidden=$('exit3d').hidden=false
    $('view3d').setAttribute('aria-pressed',true)
    $('follow').disabled=true
    try{scene=window.createVirtual3D($('scene3d'),close,()=>{pause();render()},routeToPark);render()}catch(err){failed(err)}
  }
  for(const [id,city] of [['hallTour','hall'],['cityTour','city'],['parkTour','parks'],['busTour','buses']])$(id).onclick=()=>{
    if(!scene)$('view3d').click()
    guided(false)
    scene?.startTour(city)
  }
  $('hallTour').parentElement.hidden=$('view3d').hidden=typeof window.createVirtual3D!=='function'
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&scene)$('exit3d').click()})
  function load(path,stops){
    stations=stops
    guideButton.hidden=typeof window.createVirtual3D!=='function'||!stops?.length
    pause();close();release();distance=0
    $('sceneError').textContent=''
    track=path?.length>1?measureWalk(path):null
    $('player').hidden=!track
    icon();render()
  }
  function jump(at){
    if(!track||!Number.isFinite(at))return
    pause()
    distance=Math.min(track.total,Math.max(at,0))
    if(scene)scene.followRoute?.()
    follow=true
    render(true)
    if(guide)inspect(currentGuidedStop(stations,distance))
  }
  return {load,jump,release,locate,pause:()=>{pause();render()}}
}
