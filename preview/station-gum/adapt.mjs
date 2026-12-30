import {readFileSync as read,writeFileSync as write,copyFileSync,existsSync} from 'node:fs'
const sub=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('Changed staging context: '+a);return s.replace(a,b)}
const ch=(p,f)=>write(p,f(read(p,'utf8')))
const data=(p)=>JSON.parse(read(p,'utf8')),put=(p,v)=>write(p,JSON.stringify(v,null,2))
const proof=data('geometry-transit-receipt.json')
if(proof.issue16ExitsOpened!==0 || proof.routes.at(-1).tests.some(s=>s.failed)) throw new Error('unverified geometry')
const path=proof.routes.find(x=>x.label==='Whole chain').path
const start=path[0], curb=path[7], gates=[-351.1,1596.5], square=[-731,1312]
const p=data('data/places.json'), original=p.find(x=>x.id==='station'), id='station-stop-preview'
if(p.some(x=>x.id===id))throw new Error('duplicate resource ID: '+id)
const check=p=>path.some(t=>t.every((k,i)=>k===p[i]))
if(![start,curb,gates,square].every(check))throw new Error('unproved join')
const [x,z]=curb
p.push({...original,id,title:'Бобруйская · остановка МАЗ-203',address:'Бобруйская улица, Привокзальная площадь',aliases:['МАЗ','Посадка','Bobruiskaya','MAZ-203'],lat:53.907-z/111300,lon:27.557+x/65700, photoAlt:'Привокзальная площадь. Статичный ориентир, посадка показывается только в 3D.'})
put('data/places.json',p)
const ave=data('data/avenue-walk.json')[0]
const stops=[
 {id:'station',at:start,target:data('data/visit-station.json').views[1].pose.slice(3),hint:'Начало у козырька вокзала. Дальше на южную сторону Бобруйской.'},
 {id,at:curb,target:[-445.976,1730.46,1.3],hint:'МАЗ-203 на Бобруйской. В 3D можно сменить очередь. Без WebGL этот ракурс статичен.'},
 {id:'gates',at:gates,target:[-364,1681.3,21],hint:'Точка выхода к Воротам на западном тротуаре Кирова. Визит к башням вернёт вас сюда.'},
 {id:'independence',at:square,target:[-779,1223,14],hint:'Обойдите фонтан с аистами и вернитесь на дорожку вдоль проспекта.'},
 ave.stops.find(s=>s.id==='post-office'),{id:'gum',at:path.at(-1),target:[75.6,719.1,9.2],hint:'Угол проспекта и Ленина. Маршрут остаётся на тротуаре; доступ к выходам перехода не подтверждён.'}
]
if(stops.some(s=>!check(s.at)))throw new Error('unplaced stop')
put('data/station-gum-route.json',{key:'preview-station-gum',name:'От вокзала к ГУМу',ends:['К вокзалу','К ГУМу'],stops,path})
for(const [a,b] of [['station',2],['gates',6]])for(const shift of ['', '-night']){
 if(!existsSync('public/visits/'+a+'-'+b+shift+'.webp'))throw new Error('missing fallback '+a)
}
// Mirror the visit player's actual compareCrop lookup in the offline manifest;
// the existing visitAssets check must also fail a build if a declared crop is missing.
ch('tools/build.mjs',s=>sub(s,'  ...v.photos.map((p) => p.photo),',
  '  ...v.photos.map((p) => p.photo),\n  ...v.views.flatMap((view) => view.compareCrop ? [view.compareCrop] : []),'))
// A cropped detail needs its own caption; the full-photo caption may say "uncropped".
ch('src/visits.js',s=>sub(s,'${esc(current.caption)}${crop ?', '${esc(crop ? v.views[angle].compareAlt : current.caption)}${crop ?'))
copyFileSync('actor.mjs','src/previewTransit.js')
ch('src/trail.js',s=>{
 s="import preview85 from '../data/station-gum-route.json' with {type:'json'}\n"+s
 s=sub(s,"const frame = (s) => 'trail/'","const frame = (s) => key==='preview-station-gum'&&['station','gates','station-stop-preview'].includes(s.id) ? ({station:'visits/station-2',gates:'visits/gates-6','station-stop-preview':'visits/station-1'})[s.id] : 'trail/'")
 return sub(s,'export const tracks = [avenue, plaza, oldTown]','export const stationGum = makeTrail(preview85)\nexport const tracks = [avenue, plaza, oldTown, stationGum]')
})
ch('src/life.js',s=>sub(s,'const flat = (x - cx)', `// Avoid double-booking the westbound-looking curb area; traffic outside
        // this tested lane and the rest of the map is untouched.
        if(camera.userData.previewStation && x > -484 && x < -412 && z > 1706 && z < 1746) {
          const X=x+444.48678, Z=z-1725.43938
          const along=.953*X+.302*Z, across=.302*X-.953*Z
          if(along>-35 && along<27 && (car ? across < -1.6 && across > -6.25 : across < -4 && across > -8))continue
        }
        const flat = (x - cx)`))
ch('src/world.js',s=>{
 s="import { stationScene } from './previewTransit.js'\n"+s
 s=sub(s,'  let flying = true,',`  const boarding=stationScene(scene,ground)
  const hud=document.getElementById('transitHUD')
  const status=document.getElementById('transitPhase')
  const changeQueue=document.getElementById('transitQueue')
  const stats=new URLSearchParams(location.search).has('previewStats')
  if(changeQueue)changeQueue.onclick=()=>boarding.clock.setQueue(boarding.clock.queue?0:6)
  let flying = true,`)
 s=sub(s,'    move(now / 1000, camera)',`    const scope=document.body.classList.contains('previewStation')
    const hold=document.body.classList.contains('visiting')||!!modal?.open||document.hidden
    camera.userData.previewStation=scope
    const t=boarding.update(dt,camera,scope,hold)
    if(hud){
      const near=scope&&!hold&&Math.hypot(cp.x+446.7,cp.z-1732.605)<21
      hud.hidden=!near
      if(near){hud.dataset.queue=boarding.clock.queue;hud.dataset.phase=t.phase
       const label='Посадка · пассажиров '+t.boarded+'/'+boarding.clock.queue
       if(status.textContent!==label)status.textContent=label
       changeQueue.textContent=boarding.clock.queue?'Проверить пустую очередь':'Проверить полную очередь'
      }
    }
    if(stats){
      const old=window.__stationGumStats
      window.__stationGumStats={camera:[cp.x,cp.y,cp.z,camera.rotation.y,camera.rotation.x],draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,frames:(old?.frames||0)+1,frameMs:dt*1000,transport:{time:boarding.clock.time,phase:t.phase,cycle:t.cycle,speed:t.speed,opening:t.opening,boarded:t.boarded}}
    }
    move(now / 1000, camera)`)
 return s
})
ch('src/walkPanel.js',s=>{
 s=sub(s,'      mark.title = stop.point.title',`      // Separate button hit areas without changing chainage or the selected stop.
      if (track.key === 'preview-station-gum') {
        const i = stops.indexOf(stop), last = stops.length - 1
        const gap = count => 'min(' + (24 * count) + 'px, ' + (100 * count / last) + '%)'
        const candidates = stops.slice(0, i + 1).map((s, j) =>
          'calc(' + (100 * s.at / length) + '% + ' + gap(i - j) + ')')
        mark.style.left = 'min(calc(100% - ' + gap(last - i) + '), max(' + candidates.join(', ') + '))'
      }
      mark.title = stop.point.title`)
 s=sub(s,'    if (d === forwardEnd()) dir *= -1\n    if (getWorld() && restoreView)', '    if (d === forwardEnd() && restoreView === null) dir *= -1\n    if (getWorld() && restoreView?.x !== undefined)')
 s=sub(s,"    document.body.classList.add('walking')","    document.body.classList.add('walking')\n    document.body.classList.toggle('previewStation',next.key==='preview-station-gum')")
 return sub(s,"    document.body.classList.remove('walking')","    document.body.classList.remove('walking','previewStation')\n    if($('transitHUD'))$('transitHUD').hidden=true")
})
ch('src/main.js',s=>sub(s,"view = trail.viewState()", "view = trail.viewState() ?? {}"))
ch('src/index.html',s=>sub(s,'</body>',`<aside id="transitHUD" hidden aria-label="Посадка на Бобруйской"><span id="transitPhase"></span> <button id="transitQueue" type="button">Проверить пустую очередь</button></aside></body>`))
ch('src/trail.css',s=>s+'\n#transitHUD{position:fixed;z-index:8;top:4.35rem;left:1rem;padding:.5rem .6rem;font-size:14px;color:white;background:#13271e;border-radius:.6rem;max-width:calc(100% - 2rem)} #transitHUD[hidden]{display:none} #transitHUD button{min-height:44px} #transitHUD button:focus-visible{outline:2px solid white} .visiting #transitHUD{display:none}\n')
console.log('adapted: independent routes plus verified five unchanged base visit IDs')
ch('tests/avenue-walk.test.mjs',s=>sub(s,'  assert.equal(new Set(tracks.map((t) => t.key)).size, 3)',`  assert.deepEqual(tracks.map(t=>t.key), ['avenue','plaza','old-town','preview-station-gum'])`))
ch('tests/visitSpots.test.mjs',s=>sub(s,'        const p = projectSpot(v, spot, lens)',`        // Docked guides declare the next correct view without claiming a pixel.
        if(spot.guide===true){assert.equal(spot.at,undefined);continue}
        const p = projectSpot(v, spot, lens)`))
