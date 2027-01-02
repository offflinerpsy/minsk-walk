import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {frames19 as frames} from '../../network/tools/network/stops19.js'

const notes=Object.fromEntries(frames.map(r=>[r[0],r[5]]))
assert.equal(frames.length,9)
const ids=frames.map(f=>f[0])
assert.equal(new Set(ids).size,9)
const paths=['before','after'].map(d=>'evidence/r19/'+d+'/')
const manifests=paths.map(path=>{
  const data=JSON.parse(readFileSync(path+'manifest.json','utf8'))
  assert.deepEqual(Object.keys(data).sort(),[...ids].sort(),path+' — неполный набор кадров')
  return data
})
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const records=[]
let bytes=0
for(const [id,label,pose,zoom,sun,,ms] of frames){
  assert.match(id,/^[a-z0-9-]+$/)
  assert.ok(notes[id]&&pose.length===6&&pose.every(Number.isFinite)&&Number.isFinite(zoom)&&zoom>=.9)
  const images=[]
  for(const [i,manifest] of manifests.entries()){
    const path=paths[i]+id+'.webp'
    const {sha256,...camera}=manifest[id]
    assert.deepEqual(camera,{id,label,pose,zoom,sun,width:960,height:640,ms,gl:0},path+' — параметры камеры')
    const data=readFileSync(path)
    assert.equal(sha(data),sha256,path+' — SHA-256')
    const {format,width,height}=await sharp(data).metadata()
    assert.deepEqual([format,width,height],['webp',960,640],path)
    await sharp(data,{failOn:'warning'}).raw().toBuffer()
    bytes+=data.length
    images.push('data:image/webp;base64,'+data.toString('base64'))
  }
  records.push({id,label,note:notes[id],h:pose[2],zoom,sun,ms,images,same:images[0]===images[1]})
}
const path='evidence/r19/'
const photo=JSON.parse(readFileSync(path+'photo.json','utf8'))
const access=JSON.parse(readFileSync(path+'access.json','utf8'))
const osm=JSON.parse(readFileSync(path+'osm-facades.json','utf8'))
assert.equal(photo.id,'station-match')
assert.equal(photo.zoom,1.16)
assert.equal(photo.gl,0)
assert.deepEqual(photo.pose,frames.find(row=>row[0]===photo.id)[2])
assert.equal(photo.photoSHA256,'6ef621885f2363fed4e7cc8debc897c30543a0573a35ba22813ad05474d3dd6e')
assert.equal(osm.entrances,1294)
function embedded(name,kind,digest){
 const b=readFileSync(name)
 if(digest)assert.equal(sha(b),digest)
 return 'data:image/'+kind+';base64,'+b.toString('base64')
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const font=file=>readFileSync(new URL('../../node_modules/@fontsource-variable/manrope/'+file,import.meta.url))
const faces=['latin','cyrillic'].map(lang=>`@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${font('files/manrope-'+lang+'-wght-normal.woff2').toString('base64')}) format("woff2");unicode-range:${lang==='latin'?'U+0000-00FF,U+2000-206F,U+2190-21FF':'U+0400-052F'}}`).join('')
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Минск · Сравнение R18 и R19</title>
<!-- ${font('LICENSE').toString().replaceAll('--','—')} -->
<style>
${faces}
*{box-sizing:border-box}
body{background:#12191b;color:#f5f3ec;font:500 14px/1.5 Manrope,Arial,sans-serif;margin:0;--mint:#adedd1;--sub:#b2bec1;--rule:#354145}
main{width:min(1280px,96%);margin:0 auto;padding:20px 0 28px}
header,.bar,.switch,.nav,.caption,.foot{display:flex;align-items:center;gap:12px}
header{justify-content:space-between;padding-bottom:15px;border-bottom:1px solid var(--rule)}
.brand{display:flex;align-items:center;gap:12px;font-size:20px;font-weight:800;letter-spacing:-.5px}
svg{color:var(--mint)}.mono,.tag,kbd{font:600 12px/1.25 ui-monospace,monospace;letter-spacing:.06em}
.mono{color:var(--mint)}
.grid{display:grid;grid-template-columns:minmax(0,960px) minmax(258px,1fr);gap:24px}
.bar{min-height:76px;justify-content:space-between}
h1{font-size:clamp(19px,2vw,28px);letter-spacing:-.03em;line-height:1.2;margin:0}
button,select{font:inherit;font-weight:700;cursor:pointer;background:#233033;border:0;color:inherit;border-radius:8px;min-height:40px;padding:0 14px}
button:hover{background:#324245}button:focus-visible,select:focus-visible{outline:3px solid #ffc46c;outline-offset:2px}
.switch{gap:2px;padding:3px;background:#233033;border-radius:10px}
.switch button{min-height:34px;font-size:13px;padding:0 12px;white-space:nowrap}
button[aria-pressed=true]{background:var(--mint);color:#11342d}
#stage{position:relative;aspect-ratio:3/2;background:#233033;overflow:hidden;border-radius:12px;--split:50%;user-select:none;isolation:isolate}
#stage img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#before{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
.tag{position:absolute;top:14px;padding:7px 10px;background:#102125de;border-radius:6px;left:14px}
.tag.right{right:14px;left:auto;background:var(--mint);color:#102722}
#grip{position:absolute;inset:0 auto 0 var(--split);width:2px;background:white;box-shadow:0 0 5px #142027;transform:translateX(-50%)}
#grip:after{content:"‹  ›";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:white;border-radius:50%;width:42px;height:42px;font:700 24px/39px Arial;color:#162728;text-align:center;white-space:pre;box-shadow:0 2px 10px #1226}
#split{appearance:none;-webkit-appearance:none;position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}
#split::-webkit-slider-thumb{appearance:none;width:1px;height:40px}
#split::-moz-range-thumb{width:1px;border:none}
#stage:has(:focus-visible){outline:3px solid #ffc46c;outline-offset:3px}
.caption{align-items:flex-start;justify-content:space-between;margin:16px 0;gap:24px}
.caption p{margin:0;max-width:64ch;font-size:15px}
.nav{gap:8px}.nav button{font-size:20px;min-width:44px}.nav span{white-space:nowrap}
#tech,.foot,details{color:var(--sub);font-size:13px}
#tech{margin-top:6px}
aside{padding-top:10px}
h2{margin:14px 0 6px 8px;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:var(--sub)}
.card{display:flex;align-items:center;gap:10px;background:none;padding:5px 8px;width:100%;font-size:13px;text-align:left;line-height:1.25;margin-bottom:2px}
.card img{width:54px;aspect-ratio:3/2;border-radius:4px}
.card[aria-current=true]{background:#29423e;color:var(--mint);box-shadow:inset 3px 0 var(--mint)}
.card small{margin-left:auto;color:var(--sub);font-variant-numeric:tabular-nums}
#picker{display:none}
.foot{border-top:1px solid var(--rule);padding-top:15px;justify-content:space-between;flex-wrap:wrap}
kbd{border:1px solid #475559;border-radius:4px;padding:2px 5px;color:#eee}
details{margin-top:12px;max-width:94ch}summary{cursor:pointer;color:var(--mint)}
details p{margin:8px 0}
@media(max-width:980px){
main{width:min(94%,800px);padding:14px 0}.grid{display:block}aside{display:none}#picker{display:block;width:100%;margin:14px 0;padding:0 8px}
.bar{min-height:52px;margin-bottom:8px}.brand{font-size:17px}.foot span:first-child{display:none}
}
@media(max-width:600px){
header{padding-bottom:10px}.brand{font-size:15px;gap:7px}.brand svg{width:24px}.mono{font-size:11px}
.bar{flex-wrap:wrap;gap:10px;margin:12px 0}.switch{width:100%}.switch button{flex:1}
.caption{flex-direction:column-reverse;gap:10px;margin-top:12px}.nav{width:100%;justify-content:space-between}.tag{top:8px;left:8px}.tag.right{right:8px}
#grip:after{width:35px;height:35px;line-height:33px;font-size:19px}.caption p{font-size:14px}.nav button{min-width:60px}
}

.more{margin-top:28px;border-top:1px solid var(--rule);padding-top:22px}
.more h2{font-size:clamp(18px,2.2vw,26px);letter-spacing:-.03em;margin:0 0 12px;line-height:1.3;text-transform:none;color:#f5f3ec}
.more a{color:var(--mint)}.more p,.more figcaption{font-size:13px;line-height:1.6;color:var(--sub)}
.more figure{min-width:0;margin:0}.more figcaption{padding:8px 0}
.duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.more figure img{border-radius:12px;display:block;width:100%;height:auto}
@media(max-width:650px){.duo{grid-template-columns:1fr;gap:6px}}
</style></head>
<body><main>
<header><div class="brand"><svg width="34" height="32" viewBox="0 0 34 32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 29h32M4 26V15l13-5 13 5v11M13 11V6l4-4 4 4v5M8 18h18M10 21v5m7-5v5m7-5v5"/></svg>Прогулка по Минску</div><span class="mono">R18 → R19</span></header>
<div class="grid"><section>
<select id="picker" aria-label="Ракурс"></select>
<div class="bar"><h1 id="title" aria-live="polite"></h1><div class="switch" role="group" aria-label="Показать версию">
<button data-mode="0" title="Клавиша 1">R18</button><button data-mode="1" title="Клавиша 2">Сравнить</button><button data-mode="2" title="Клавиша 3">R19</button>
</div></div>
<div id="stage">
<img id="after" alt=""><img id="before" alt="">
<span id="left" class="tag">R18</span><span id="right" class="tag right">R19</span>
<div id="grip" aria-hidden="true"></div>
<input id="split" type="range" min="0" max="100" value="50" aria-label="Доля кадра R18 слева">
</div>
<div class="caption"><div><p id="note"></p><div id="tech"></div></div>
<div class="nav"><button id="prev" aria-label="Предыдущий ракурс">←</button><span class="mono" id="count"></span><button id="next" aria-label="Следующий ракурс">→</button></div></div>
</section><aside id="gallery"  aria-label="Все ракурсы"></aside></div>
<div class="foot"><span><kbd>←</kbd> <kbd>→</kbd> ракурсы　 <kbd>1</kbd> R18　 <kbd>2</kbd> сравнение　 <kbd>3</kbd> R19</span><span>Перемещайте разделитель по кадру</span></div>
<details><summary>Как сняты кадры и что условно</summary>
<p>Положение и направление камеры, освещение и оптика внутри каждой пары совпадают. Время сцены зафиксировано на 4,2 с. В исходную R18 перед съёмкой добавлены только недостающие точки осмотра. Снимки WebGL 2 встроены без повторного сжатия.</p>
<p>На улице Грекова сверены общие узлы подъездов и стен домов №5 и №8. Отделка, число окон и их профиль условны. При отсутствии данных об окраске цвет задаёт модель. Для сверки разметки фасадов использованы сведения об ${osm.outlines} контурах и ${osm.entrances} входах. Доступ в дома не предполагается.</p>
<p>Данные © <a href="https://www.openstreetmap.org/copyright">участники OpenStreetMap</a>, ODbL 1.0. <a href="https://www.openstreetmap.org/way/25428177">Грекова, 5</a> · <a href="https://www.openstreetmap.org/way/25428140">Грекова, 8</a> · <a href="https://www.openstreetmap.org/relation/3779572">Маршрут №95</a>.</p>
</details>
<section class="more">
<h2>Вокзал · главный вход с площади</h2>
<div class="duo">
<figure><img alt="Фотография входа на вокзал" src="${embedded('public/gallery/station-entrance.jpg','jpeg',photo.photoSHA256)}"><figcaption>Artekimus, 2020 · <a href="https://commons.wikimedia.org/wiki/File:UvahodNaVakzal_MienskPasajirski.jpg">UvahodNaVakzal MienskPasajirski.jpg</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Уменьшенная копия из путеводителя.</figcaption></figure>
<figure><img alt="Камера на уровне фотографии" src="${embedded(path+'map/station-photo.webp','webp',photo.sha256)}"><figcaption>R19 · WebGL 2 · 720 × 436. Камера на высоте 3,6 м, приближение 1,16. Сверьте обе опоры, оси проходов и переплёты.</figcaption></figure>
</div>
<p>Ракурс подобран по 19 ориентирам на снимке. Среднеквадратичное отклонение по одной координате составило 4,81 пикселя. Видны расхождения по лестнице, отражениям и внутреннему пространству. В верхней галерее ракурс №2 шире, чтобы вписаться в формат 3∶2.</p>
</section>
<section class="more">
<h2>К остановке «Железнодорожный переход»</h2>
<div class="duo">
<figure><img alt="Платформа на Подлесной" src="${embedded(path+'map/platform.png','png')}"><figcaption>Кнопка «Идти сюда» задаёт точку Б на пешеходной дорожке.</figcaption></figure>
<figure><img alt="Путь с вокзала до остановки" src="${embedded(path+'map/route.png','png')}"><figcaption>${esc(access.route).split('\n').join(' · ')}</figcaption></figure>
</div>
<p>${esc(access.notice)}. Путь заканчивается перед павильоном. Рельсы переходить не требуется. Соседняя остановка «Парниковая» отделена от графа, добавить непрерывный путь по исходным данным пока нельзя.</p>
</section>
<!-- Manrope · ${readFileSync('licenses/manrope.txt','utf8').replaceAll('--','—')} -->
</main><script>
const rows=${JSON.stringify(records).replaceAll('<','\\u003c')}
const $=id=>document.getElementById(id),modes=[...document.querySelectorAll('[data-mode]')]
let current=0,mode=1
const fmt=n=>n.toLocaleString('ru-RU'),num=n=>String(n).padStart(2,'0')
const buttons=rows.map((row,i)=>{
const section={"station-portal":"Вокзал","grekova-eight":"Жилые фасады","bus-rail95":"Остановка на Подлесной"}[row.id]
  if(section){
    const h=document.createElement('h2')
    h.textContent=section
    $('gallery').append(h)
  }
  const b=document.createElement('button'),img=new Image(),small=document.createElement('small')
  img.alt='';img.src=row.images[1];small.textContent=num(i+1)
  b.className='card';b.append(img,row.label,small);b.onclick=()=>show(i)
  $('gallery').append(b)
  $('picker').add(new Option(num(i+1)+' · '+row.label,i))
  return b
})
function wipe(){
  const value=mode===1?Number($('split').value):mode===0?100:0
  $('stage').style.setProperty('--split',value+'%')
  $('left').hidden=value<15
  $('right').hidden=value>85
  $('grip').hidden=$('split').hidden=mode!==1
}
function setMode(n){
  mode=n
  modes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===n)))
  wipe()
}
function show(i){
  current=(i+rows.length)%rows.length
  const row=rows[current]
  $('picker').selectedIndex=current
  $('title').textContent=row.label
  $('count').textContent=num(current+1)+' / '+rows.length
  $('note').textContent=row.same?'В этой паре кадры идентичны.':row.note
  $('tech').textContent='Высота камеры '+fmt(row.h)+' м　·　Увеличение '+fmt(row.zoom)+'×　·　'+['день','закат','ночь','утро'][row.sun]+'　·　'+fmt(row.ms/1000)+' с'
  buttons.forEach((b,k)=>b.setAttribute('aria-current',String(k===current)))
  const gallery=$('gallery'),b=buttons[current]
  if(b.offsetTop<gallery.scrollTop||b.offsetTop+b.offsetHeight>gallery.scrollTop+gallery.clientHeight)gallery.scrollTop=b.offsetTop-gallery.clientHeight*.45
  ;['before','after'].forEach((id,k)=>{
    $(id).src=row.images[k]
    $(id).alt=row.label+' · R'+(11+k)
  })
}
$('picker').onchange=e=>show(e.target.selectedIndex)
$('split').oninput=wipe
$('prev').onclick=()=>show(current-1)
$('next').onclick=()=>show(current+1)
modes.forEach((b,i)=>b.onclick=()=>setMode(i))
document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.target===$('picker'))return
  if(['1','2','3'].includes(e.key))setMode(Number(e.key)-1)
  else if(e.target!==$('split')&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();show(current+(e.key==='ArrowRight'?1:-1))
  }else if(['PageUp','PageDown'].includes(e.key)){
    e.preventDefault();show(current+(e.key==='PageDown'?1:-1))
  }
})
setMode(1);show(0)
</script></body></html>`
const file='dist/Minsk-Walk-R19-Compare.html'
mkdirSync('dist',{recursive:true})
writeFileSync(file,html)
console.log(JSON.stringify({file,pairs:records.length,verifiedFrames:records.length*2,resolution:[960,640],
  identicalPairs:records.filter(x=>x.same).map(x=>x.id),webpBytes:bytes,htmlBytes:Buffer.byteLength(html),sha256:sha(html)},null,2))
