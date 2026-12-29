import {TileWalk,clamp,restoreView,shareView} from './core.js';
import {View} from './view.js';
(async()=>{
 const $=s=>document.getElementById(s),p=new URLSearchParams(location.search),fail=p.get('fault'),faultTile=Number(p.get('tile')??1),delay=+p.get('delay')||0;
 const manifest=await fetch('./data/manifest.json').then(r=>r.json()),hist=[];
 async function read(row){const tick=performance.now();if(delay&&row.id===faultTile)await new Promise(r=>setTimeout(r,delay));
  if(row.id===faultTile&&fail==='missing')throw Error('нет локального файла');
  const r=await fetch('./data/'+row.file);if(!r.ok)throw Error('HTTP '+r.status);
  const bytes=new Uint8Array(await r.arrayBuffer());if(row.id===faultTile&&fail==='corrupt')bytes[bytes.length-2]^=1;
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==row.sha256)throw Error('Контрольная сумма не совпала');
  const sr=await fetch('./data/'+row.surface.file);if(!sr.ok)throw Error('Нет покрытия');const bb=await sr.arrayBuffer(),sh=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bb))].map(x=>x.toString(16).padStart(2,'0')).join('');if(sh!==row.surface.sha256)throw Error('Повреждено покрытие');
  const im=await createImageBitmap(new Blob([bb],{type:'image/png'})),scratch=document.createElement('canvas');scratch.width=im.width;scratch.height=im.height;const cx=scratch.getContext('2d',{willReadFrequently:true});cx.drawImage(im,0,0);im.close();const pixels=cx.getImageData(0,0,scratch.width,scratch.height);
  hist.push({id:row.id,bytes:bytes.length,ms:performance.now()-tick});return {...JSON.parse(new TextDecoder().decode(bytes)),atlas:{surface:scratch,data:pixels.data,w:scratch.width,h:scratch.height,scale:row.surface.scale}};}
 const w=new TileWalk(manifest,read);restoreView(w,p);w.schedule(w.facing());await w.settle();w.preserveLink();
 const view=new View($('scene'),w,p.has('nogl'));let t0=performance.now(),frames=[],running=true,keys=new Set(),returnPose=null;
 const academy=manifest.skyline.find(f=>f.id==='w25528665'),target=academy.p.slice(0,-1).reduce((r,[x,z])=>[r[0]+x/(academy.p.length-1),r[1]+z/(academy.p.length-1)],[0,0]);
 const say=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
 const n=(value,digits=3)=>value.toFixed(digits).replace('.',',');
 const reason=e=>!e?'Файл ещё не проверен.':e==='HTTP 404'||e==='нет локального файла'?'Файл участка не найден ('+e+').':e.includes('Контрольная')||e.includes('повреждено')||e.includes('Повреждено')||e.startsWith('invalid')?'Файл участка повреждён или не соответствует версии ('+e+').':e+'.';
 function details(){
  const a=w.pose(),ok=w.usable(),saved=w.savedFailure,dx=target[0]-a.x,dz=target[1]-a.z,theta=Math.atan2(dx,-dz)*180/Math.PI,rel=((theta-a.heading+540)%360)-180;
  document.body.classList.toggle('no-support',!ok);$('bearing').hidden=!ok;
  say('bearing','НАН · '+Math.round(Math.hypot(dx,dz))+' м · '+(['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(rel/45)+8)%8]));
  say('status',ok?Math.round(a.s)+' / '+Math.round(w.line.length)+' м · '+Math.round(a.heading)+'° · участок '+(w.tileAt(a.x)+1)+'/3':'Камера не установлена: участок из ссылки не прочитан.');
  say('warn',ok?w.barrier||'':'');$('retry').hidden=!saved&&w.errors.size===0;$('retry').disabled=w.restoring;
  $('help').disabled=!ok;$('map').disabled=!ok;$('night').disabled=!ok;say('night',w.day?'Ночь':'День');
  $('recovery').hidden=!saved;if(!saved)return;
  const b=w.availableBoundary();$('available').hidden=ok||!b;$('available').disabled=w.restoring;
  say('recovery-title',ok?'Вы в доступной части':'Сохранённый вид пока недоступен');
  say('recovery-saved','Точка из ссылки: '+n(saved.s)+' м · курс '+n(saved.heading,1)+'° · смещение '+n(saved.offset)+' м · '+(saved.day?'день':'ночь')+'.');
  say('recovery-reason',w.restoring?'Проверяю сохранённый участок…':reason(w.errors.get(saved.tile)));
  say('recovery-boundary',b?'Точка у границы X='+Math.round(b.seam)+' м: '+n(b.s,1)+' м пути, участок '+(b.tile+1)+'/3 ('+(b.dir<0?'назад по маршруту':'вперёд по маршруту')+').':'Прочитанной соседней части пока нет.');
  say('recovery-tip',ok?'«Перечитать» вернёт вид из ссылки после проверки файлов.':(b?'К границе можно перейти только кнопкой. ':'')+'«Перечитать» откроет точку из ссылки, если файлы восстановлены.');
 }
 function next(dt){if($('info').open||!w.usable()||w.restoring)return;
  const fb=(keys.has('w')||keys.has('ArrowUp')?1:0)-(keys.has('s')||keys.has('ArrowDown')?1:0),side=Number(keys.has('d'))-Number(keys.has('a'));
  if(keys.has('ArrowLeft'))w.yaw-=dt*68;if(keys.has('ArrowRight'))w.yaw+=dt*68;
  if(fb||side)w.move(fb*2*dt,side*dt);
 }
 function frame(now){const dt=now-t0;t0=now;if(dt>0){frames.push(dt);if(frames.length>260)frames.shift();}next(Math.min(.075,dt/1000));view.render();details();if(running)requestAnimationFrame(frame);}
 function down(e){const k=e.key.length===1?e.key.toLowerCase():e.key;if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)&&!$('info').open){e.preventDefault();if(e.type==='keydown'&&w.usable()&&!w.restoring)keys.add(k);else keys.delete(k);}}
 addEventListener('keydown',down);addEventListener('keyup',down);addEventListener('blur',()=>keys.clear());addEventListener('resize',()=>view.resize());
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>keys.delete(b.dataset.key));b.addEventListener('click',e=>{if(e.detail===0){keys.add(b.dataset.key);setTimeout(()=>keys.delete(b.dataset.key),220);}});}
 let drag=null;$('scene').onpointerdown=e=>{if(!w.usable()||w.restoring)return;drag=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId);};$('scene').onpointermove=e=>{if(!drag||!w.usable()||w.restoring)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];w.yaw+=dx*.28;if(Math.abs(dy)>1)w.move(clamp(-dy*.03,-2,2));drag=[e.clientX,e.clientY];};$('scene').onpointerup=$('scene').onpointercancel=()=>drag=null;
 $('turn').onclick=()=>{if(!w.usable()||w.restoring)return;w.yaw=(w.yaw+180)%360;w.schedule(w.facing());};$('night').onclick=()=>{w.day=!w.day;};
 $('available').onclick=()=>{keys.clear();drag=null;const moved=w.goToAvailable();details();if(moved){view.render();$('scene').focus({preventScroll:true});}};
 $('retry').onclick=async()=>{
  keys.clear();drag=null;
  if(!w.savedFailure){w.retry();w.barrier='';return;}
  const done=w.retrySaved();details();
  const restored=await done;details();if(restored){view.render();$('scene').focus({preventScroll:true});}
 };
 const make=(n,html)=>{returnPose=JSON.stringify(w.pose());keys.clear();$('dt').textContent=n;$('dc').innerHTML=html;$('info').showModal();$('close').focus();};
 $('close').onclick=()=>$('info').close();
 $('help').onclick=()=>make('Прогулка вдоль проспекта','<p>Идите кнопками, клавишами ↑ ↓ или W S. A D смещают на тротуаре. Поворачивайте взгляд ← → или перетаскиванием. Кнопка «Разворот» меняет направление. Сохраните <a id="same">этот ракурс</a>.</p><p>Старый предел управления: X=2260 м; предел данных центра: X=2400 м. Показан коридор, а не весь Минск. Длина и высоты зданий не являются натурным обмером.</p><p>Карта © участники OpenStreetMap, ODbL 1.0; рельеф Mapzen / EU-DEM / USGS. Ни одна внешняя карта не запрашивается.</p><p><a href="../index.html">Открыть неизменённый автономный центр</a></p>');$('help').addEventListener('click',()=>{$('same').href=shareView(w,view.canvas2d);});
 $('photo').onclick=()=>make('Национальная академия наук','<img src="./data/academy.webp" alt="Историческая фотография главного корпуса Национальной академии наук Беларуси"><p>Архивная фотография главного корпуса, не подтверждение сегодняшнего состояния или точного азимута. Sckeeter, 15.09.2012, CC BY-SA 3.0. Изменения: ориентация EXIF, уменьшение и WebP.</p><p><a target="_blank" rel="noreferrer" href="https://commons.wikimedia.org/wiki/File:Акадэмія_навук_4.jpg">Оригинал (требует сети)</a> · <a target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-sa/3.0/">Условия лицензии</a></p>');
 $('bearing').onclick=()=>$('photo').click();
 function map(){const a=w.pose(),grid=walkx=>walkx-1980,z=z=>z+2090;let poly='';
  for(const f of w.features().values())if(f.k==='building'||f.k==='road'){const pts=f.p.map(p=>grid(p[0]).toFixed(1)+','+z(p[1]).toFixed(1)).join(' ');poly+='<polyline points="'+pts+'" fill="'+(f.k==='building'?'#bfab8c':'none')+'" stroke="'+(f.k==='building'?'#867b67':'#8d9590')+'" stroke-width="'+(f.k==='building'?1:f.w)+'"/>';}
  const path=manifest.route.map(n=>grid(n.p[0])+','+z(n.p[1])).join(' '),seam=[2260,2400,2680].map((x,i)=>'<path d="M '+grid(x)+' 0 v1000" stroke="'+(i?'#a56746':'#81856b')+'" stroke-dasharray="8 6" stroke-width="4"/>').join('');
  make('Тротуар и два стыка','<svg aria-label="Схема привязанного к OSM тротуара" viewBox="0 0 1120 1000" style="background:#d9ddbf">'+poly+seam+'<polyline points="'+path+'" fill="none" stroke="#126d62" stroke-width="7"/><circle cx="'+grid(a.x)+'" cy="'+z(a.z)+'" r="12" fill="#b23928"/></svg><p>Красная точка: вы. Зелёная линия: действительная сеть дорожек OSM. Пунктир: прежний предел и два стыка. Контуры относятся к локально прочитанным участкам.</p>');}
 $('map').onclick=map;
 view.render();details();const readyMs=performance.now();window.tileDemo={w,view,hist,readyMs,frames,getReturn:()=>returnPose,render(){view.render();details();},stop(){running=false},resume(){if(running)return;running=true;t0=performance.now();requestAnimationFrame(frame)}};requestAnimationFrame(frame);
})().catch(e=>{document.getElementById('warn').textContent='Не удалось открыть локальный режим: '+e.message;console.error(e);});
