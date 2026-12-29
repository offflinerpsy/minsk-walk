// Citywide reader stays separate from the 3D atlas. No camera/jump function is passed to it.
import manifest from '../data/coverage79/manifest.json' with {type:'json'}
import chunks from './coverage79Chunks.js'
export const kinds=['Улица','Пешеходный отрезок','Переход','Сквер / площадь','Парк','Ориентир']
export const normalize=v=>String(v??'').normalize('NFKC').toLocaleLowerCase().replace(/[ё]/g,'е').replace(/[ў]/g,'у').replace(/[і]/g,'и').replace(/[«»“”„"'().,–—-]/g,' ').replace(/\s+/g,' ').trim()
export const coord=r=>[27.35+r[3]/100000,53.77+r[4]/100000]
export const title=r=>r[6]||r[7]||r[5]||kinds[r[1]]+' · '+r[0]
export const state=r=>r[9]?'closed':manifest.visits.includes(r[0].slice(6))&&r[0].startsWith('visit:')?'published':Object.hasOwn(manifest.accepted,r[0].slice(6))&&r[0].startsWith('visit:')?'accepted':'mapped'
const statuses={published:'Визит в открытой сборке',accepted:'Визит принят, не опубликован',closed:'OSM: доступ ограничен',mapped:'Нанесено на карту'}
export const matches=(r,q,d,k,s)=> (d<0||Boolean(r[2]&(1<<d)))&&(k<0||r[1]===k)&&(!s||state(r)===s)&&(!q||(r.terms??normalize([r[0],r[5],r[6],r[7],...r[8],r[10]].join(' '))).includes(q))
export const inScene=([lon,lat])=>Math.max(Math.abs((lon-27.557)*65700),Math.abs((53.907-lat)*111300))<=2260
let pending=null
export function getRows(){
 return pending??=(async()=>{const rows=[];for(const encoded of chunks){
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const text=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 rows.push(...JSON.parse(text))}for(const r of rows){r.terms=normalize([r[0],r[5],r[6],r[7],...r[8],r[10]].join(' '));r.rank=(r[0].startsWith('visit:')?0:r[6]||r[7]||r[5]?1:2)}rows.sort((a,b)=>a.rank-b.rank||a[1]-b[1]||a[0].localeCompare(b[0]));return rows})().catch(e=>{pending=null;throw e})
}
const element=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e}
const km=m=>(m/1000).toLocaleString('ru',{maximumFractionDigits:2})
export function createCityCoverage(openVisit){
 const dlg=document.querySelector('#city79'),map=dlg.querySelector('canvas'),ctx=map.getContext('2d'), ui=Object.fromEntries([...dlg.querySelectorAll('[data-c]')].map(e=>[e.dataset.c,e]));
 const add=(s,label,value)=>{const a=element('option',label);a.value=value;s.append(a)}
 add(ui.district,'Весь Минск',-1);manifest.districts.forEach((d,i)=>add(ui.district,d.ru||d.native,i))
 add(ui.kind,'Все объекты',-1);kinds.forEach((v,i)=>add(ui.kind,v,i));add(ui.state,'Любой статус','');Object.entries(statuses).forEach(([k,v])=>add(ui.state,v,k))
 let rows=null,selected=null,origin=null,view=null,frame=null,pointer=null,zoom=1,offset=0
 const chosen=(d)=>d<0?manifest.cityRings:manifest.districts[d].rings
 function fit(rings){const x=[],y=[];for(const poly of rings)for(const ring of poly)for(let i=0;i<ring.length;i+=2){x.push(ring[i]);y.push(ring[i+1])}
  let l=Math.min(...x),r=Math.max(...x),t=Math.max(...y),b=Math.min(...y);return [(l+r)/2,(t+b)/2,Math.max(100,r-l),Math.max(100,t-b)]}
 function home(){view=fit(chosen(+ui.district.value));zoom=1;schedule()}
 function schedule(){if(!frame&&dlg.open)frame=requestAnimationFrame(()=>{frame=null;draw()})}
 function draw(){
 if(!view||!dlg.open)return;const w=map.clientWidth,h=map.clientHeight,dp=Math.min(2,devicePixelRatio||1);if(!w||!h)return
 if(map.width!==Math.round(w*dp)||map.height!==Math.round(h*dp)){map.width=Math.round(w*dp);map.height=Math.round(h*dp)}ctx.setTransform(dp,0,0,dp,0,0)
 const s=Math.min((w-36)/(view[2]*.59),(h-32)/view[3])*zoom, X=u=>w/2+(u-view[0])*s*.59,Y=v=>h/2-(v-view[1])*s
 map.dataset.scale=s;ctx.fillStyle='#e8ede7';ctx.fillRect(0,0,w,h)
 const outline=(r)=>{ctx.beginPath();for(const ring of r){for(let i=0;i<ring.length;i+=2)(i?ctx.lineTo.bind(ctx):ctx.moveTo.bind(ctx))(X(ring[i]),Y(ring[i+1]));ctx.closePath()}}
 manifest.districts.forEach((d,j)=>{for(const p of d.rings){outline(p);ctx.fillStyle=+ui.district.value===j?'#bdd9c7':j%2?'#dbe5d9':'#e1e8dc';ctx.fill('evenodd');ctx.strokeStyle='#637970';ctx.lineWidth=1;ctx.stroke()}})
 if(rows){const district=+ui.district.value;for(const r of rows){
 if(district>=0&&!(r[2]&(1<<district)))continue
 const k=r[1];if((k===1||k===2)&&s<.32)continue
 const paths=r[11];if(!paths.length)continue
 if(k!==0&&k!==1&&k!==3&&k!==4)continue
 if(k===1&&s<.4)continue
 if(Math.abs(X(r[3])-w/2)>w*.8+100*s||Math.abs(Y(r[4])-h/2)>h*.8+100*s)continue
 ctx.strokeStyle=['#8c9a91','#adafa2','','#80a383','#80a383'][k];ctx.lineWidth=k===0?(s>.55?1.25:.55):.6
 for(const a of paths){if(!a.length)continue;ctx.beginPath();let visible=false;for(let i=0;i<a.length;i+=2){const x=X(a[i]),y=Y(a[i+1]);if(x>-30&&x<w+30&&y>-30&&y<h+30)visible=true;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}
 if(visible){if(k===3||k===4){ctx.fillStyle='#aac8a1';ctx.fill()}ctx.stroke()}}
 }}
 if(selected){let x=X(selected[3]),y=Y(selected[4]);ctx.fillStyle='#a63d27';ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke()}
 }
 function info(r){selected=r;const [lon,lat]=coord(r);const ds=manifest.districts.filter((_,i)=>r[2]&(1<<i)).map(d=>d.ru||d.native)
 ui.detail.replaceChildren(element('strong',title(r)),element('span',ds.join(' · ')+' | '+kinds[r[1]]),element('span',statuses[state(r)]+(r[9]?' ('+r[9]+')':'')),element('span',(inScene([lon,lat])?'В пределах сцены, проходимость отдельно':'Вне 3D-прогулки')+' · камера не перемещена'),element('small',lat.toFixed(5)+', '+lon.toFixed(5)+' · '+r[0]+(r[7]&&r[7]!==title(r)?' · '+r[7]:'')))
 if(state(r)==='accepted'){const id=r[0].slice(6);ui.detail.append(element('small','Принятая версия PR №'+manifest.accepted[id]+' · '+manifest.acceptedHeads[id]))}
 const loc=new URL(location.href);loc.searchParams.set('cityObject',r[0]);const share=element('a','Ссылка на эту точку');share.href=loc;ui.detail.append(share)
 if(state(r)==='published'){const a=element('a','Открыть проверенный визит');const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('visit',r[0].slice(6));a.href=url;a.onclick=(e)=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();dlg.close();openVisit(r[0].slice(6))};ui.detail.append(a)}
 view=[r[3],r[4],5200,4100];zoom=1;schedule()
 }
 function results(reset=true){
 if(!rows)return;if(reset){offset=0;selected=null;ui.detail.replaceChildren()}
 const d=+ui.district.value, k=+ui.kind.value, s=ui.state.value,q=ui.query.value.trim()
 const phrase=normalize(q),list=rows.filter(r=>matches(r,phrase,d,k,s))
 ui.count.textContent=list.length?'Найдено: '+list.length.toLocaleString('ru')+' · показано '+(offset+1)+'–'+Math.min(list.length,offset+24):'Совпадений нет. Проверьте название или фильтры.'
 ui.list.replaceChildren();for(const r of list.slice(offset,offset+24)){const b=element('button');b.type='button';b.append(element('strong',title(r)),element('small',kinds[r[1]]+' · '+statuses[state(r)]));b.dataset.id=r[0];b.onclick=()=>info(r);ui.list.append(b)}
 ui.prev.disabled=offset===0;ui.next.disabled=offset+24>=list.length
 const slots=rows.filter(r=>r[0].startsWith('visit:')&&(d<0||r[2]&(1<<d))).length
 const visitCounts=(accepted,published)=>'Принятые неопубликованные визиты: '+accepted+'/'+slots+'; визиты публичной сборки: '+published+'/'+slots+'.'
 if(d<0)ui.stats.textContent='9 районов · '+manifest.totalStreetKeys.toLocaleString('ru')+' уникальных названий улиц на карте · срез 26.12.2026. '+visitCounts(Object.keys(manifest.accepted).length,manifest.visits.length)+' Указатель не гарантирует проходимость.'
 else{const a=manifest.districts[d].stats;ui.stats.textContent=a.streets+' названий улиц из '+manifest.totalStreetKeys+' городских; маршруты модели, проверенные в обе стороны: '+km(a.walkM)+' км (прочие участки не проверены). Пешеходная сеть OSM: '+km(a.footM)+' км (не вся пройдена). Совпали переходы модели и пройденной линии: '+a.crossProof+' из '+a.osmFeatures[2]+'. '+visitCounts(a.accepted.length,a.open.length)+' Координата по OSM не подтверждает доступ.'}
 schedule()
 }
 ui.prev.onclick=()=>{offset=Math.max(0,offset-24);results(false)};ui.next.onclick=()=>{offset+=24;results(false)}
 ui.district.onchange=()=>{home();results()};ui.kind.onchange=ui.state.onchange=()=>results();ui.query.oninput=()=>results()
 ui.overview.onclick=home;ui.plus.onclick=()=>{zoom=Math.min(32,zoom*1.6);schedule()};ui.minus.onclick=()=>{zoom=Math.max(.65,zoom/1.6);schedule()}
 map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY,...view]};map.onpointermove=e=>{if(pointer){const s=+map.dataset.scale;view[0]=pointer[2]-(e.clientX-pointer[0])/(s*.59);view[1]=pointer[3]+(e.clientY-pointer[1])/s;schedule()}};map.onpointerup=map.onpointercancel=()=>{pointer=null}
 ui.close.onclick=()=>dlg.close();dlg.addEventListener('keydown',e=>e.stopPropagation());dlg.addEventListener('close',()=>origin?.focus({preventScroll:true}));new ResizeObserver(schedule).observe(map)
 async function open(q='',id=''){if(dlg.open)return;origin=document.activeElement;dlg.showModal();ui.query.value=q;ui.district.value='-1';ui.kind.value='-1';ui.state.value='';ui.count.textContent='Читаем локальный индекс…';home();ui.query.focus({preventScroll:true});try{rows??=await getRows();results();if(id){const found=rows.find(r=>r[0]===id);if(found)info(found);else ui.detail.textContent='Объект не найден в этом срезе. Камера не перемещена.'}}catch(e){ui.count.textContent='Локальный индекс не открылся. Карта прогулки доступна.'}}
 document.querySelector('#openCity79').onclick=()=>open();const requested=new URLSearchParams(location.search).get('cityObject');if(requested){const ready=()=>{if(!document.querySelector('#loading').hidden){requestAnimationFrame(ready);return}open(requested,requested)};requestAnimationFrame(ready)}return {open}
}
