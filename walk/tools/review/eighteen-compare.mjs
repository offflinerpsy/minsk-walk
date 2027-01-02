import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {frames18 as frames} from '../../network/tools/network/stops18.js'

const notes=Object.fromEntries(frames.map(r=>[r[0],r[5]]))
assert.equal(frames.length,9)
const ids=frames.map(f=>f[0])
assert.equal(new Set(ids).size,9)
const paths=['before','after'].map(d=>'evidence/r18/'+d+'/')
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
const motion=JSON.parse(readFileSync('evidence/r18/motion.json','utf8'))
function embedded(path,kind,digest){
 const b=readFileSync('evidence/'+path)
 assert.equal(sha(b),digest)
 return 'data:image/'+kind+';base64,'+b.toString('base64')
}
const timeline=[
 ['arrive','incoming','Подъезд после повтора · 10,29 м до остановки'],
 ['boarding','open','Посадка и выход · двери открыты'],
 ['closed','closed','Перед отправлением · двери закрыты'],
 ['pull-away','moving','Отправление · 8,64 м от остановки']
].map(([name,key,text])=>`<figure><img alt="${text}" src="${embedded('r18/map/'+name+'.webp','webp',motion[key].sha256)}"><figcaption>${text}</figcaption></figure>`).join('')
const sources=[
 ['annex-east','r18/annex-east.jpg','253aef6cc0447c8d3050f2f8f186b5ec33d88c9d2179db9dba35f62b47e0122b','Вазы и веерные фрамуги','Gruszecki · 2010 · <a href="https://commons.wikimedia.org/wiki/File:Minsk_Town_Hall3.JPG">Minsk Town Hall3.JPG</a> · общественное достояние, PD-self'],
 ['annex-west','r18/annex-west.jpg','9600191d59ca62edb017a1bdff9075ae8a633b05a4584ece13468a6fc4e444a9','Тёмная ниша между проёмами','DBatura · 2024 · <a href="https://commons.wikimedia.org/wiki/File:Мінская_ратуша2024.jpg">Мінская ратуша2024.jpg</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>'],
 ['annex-corner','r16/hall-vedenei.jpg','29e6e8a3cfe47986fa8b8f1242baa30908c96e1080168370f2a100c4f5840c0f','Угол со стороны сквера','Vedenei · Raccoon, © 2015 Raccoon Power · <a href="https://commons.wikimedia.org/wiki/File:Менская_ратуша.jpg">Менская ратуша.jpg</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>']
].map(([id,path,digest,title,credit])=>`<h3>${title}</h3><div class="duo"><figure><img loading="lazy" alt="${title} · фотография" src="${embedded(path,'jpeg',digest)}"><figcaption>${credit}. Изображение без изменений.</figcaption></figure><figure><img loading="lazy" alt="${title} · R18" src="${records.find(r=>r.id===id).images[1]}"><figcaption>R18 · WebGL 2 · Высота камеры 1,67 м. ${notes[id]}</figcaption></figure></div>`).join('')
const font=file=>readFileSync(new URL('../../node_modules/@fontsource-variable/manrope/'+file,import.meta.url))
const faces=['latin','cyrillic'].map(lang=>`@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${font('files/manrope-'+lang+'-wght-normal.woff2').toString('base64')}) format("woff2");unicode-range:${lang==='latin'?'U+0000-00FF,U+2000-206F,U+2190-21FF':'U+0400-052F'}}`).join('')
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Минск · Сравнение R17 и R18</title>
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
<header><div class="brand"><svg width="34" height="32" viewBox="0 0 34 32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 29h32M4 26V15l13-5 13 5v11M13 11V6l4-4 4 4v5M8 18h18M10 21v5m7-5v5m7-5v5"/></svg>Прогулка по Минску</div><span class="mono">R17 → R18</span></header>
<div class="grid"><section>
<select id="picker" aria-label="Ракурс"></select>
<div class="bar"><h1 id="title" aria-live="polite"></h1><div class="switch" role="group" aria-label="Показать версию">
<button data-mode="0" title="Клавиша 1">R17</button><button data-mode="1" title="Клавиша 2">Сравнить</button><button data-mode="2" title="Клавиша 3">R18</button>
</div></div>
<div id="stage">
<img id="after" alt=""><img id="before" alt="">
<span id="left" class="tag">R17</span><span id="right" class="tag right">R18</span>
<div id="grip" aria-hidden="true"></div>
<input id="split" type="range" min="0" max="100" value="50" aria-label="Доля кадра R17 слева">
</div>
<div class="caption"><div><p id="note"></p><div id="tech"></div></div>
<div class="nav"><button id="prev" aria-label="Предыдущий ракурс">←</button><span class="mono" id="count"></span><button id="next" aria-label="Следующий ракурс">→</button></div></div>
</section><aside id="gallery"  aria-label="Все ракурсы"></aside></div>
<div class="foot"><span><kbd>←</kbd> <kbd>→</kbd> ракурсы　 <kbd>1</kbd> R17　 <kbd>2</kbd> сравнение　 <kbd>3</kbd> R18</span><span>Перемещайте разделитель по кадру</span></div>
<details><summary>Как сняты кадры и что условно</summary>
<p>Положение и направление камеры, освещение и оптика внутри каждой пары совпадают. Время сцены зафиксировано на 4,2 с. В исходную R17 перед съёмкой добавлены только недостающие точки осмотра. Снимки WebGL 2 встроены без повторного сжатия.</p>
<p>Платформы и участки двух маршрутов взяты из OpenStreetMap. Показана модель движения на отрезках длиной 119 и 175 м. Расписание, облик конкретного павильона и выпуск машин на линию не подтверждены. Автобус и люди смоделированы в Three.js.</p>
<p>Данные © <a href="https://www.openstreetmap.org/copyright">участники OpenStreetMap</a>, ODbL 1.0. <a href="https://www.openstreetmap.org/relation/9322214">Маршрут №79</a>.</p></details>
<section class="more">
<h2>«Грекова» · движение автобуса №79</h2>
<div class="duo">${timeline}</div>
<p>Четыре кадра с одной камеры. Для съёмки подъезда использована кнопка «К прибытию».</p>
</section>
<section class="more">
<h2>Ратуша · фотографии и виды с уровня глаз</h2>
<p>По этим снимкам проверялись стороны пристройки и расположение деталей. Съёмка охватывает здание шире, чем камеры у входа. Точные размеры, формы ваз и высота ступеней требуют обмера.</p>
${sources}
</section>
<!-- Manrope · ${readFileSync('licenses/manrope.txt','utf8').replaceAll('--','—')} -->
</main><script>
const rows=${JSON.stringify(records).replaceAll('<','\\u003c')}
const $=id=>document.getElementById(id),modes=[...document.querySelectorAll('[data-mode]')]
let current=0,mode=1
const fmt=n=>n.toLocaleString('ru-RU'),num=n=>String(n).padStart(2,'0')
const buttons=rows.map((row,i)=>{
const section={"bus-grekova":"Остановки и пассажиры","annex-east":"Минская ратуша"}[row.id]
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
const file='dist/Minsk-Walk-R18-Compare.html'
mkdirSync('dist',{recursive:true})
writeFileSync(file,html)
console.log(JSON.stringify({file,pairs:records.length,verifiedFrames:records.length*2,resolution:[960,640],
  identicalPairs:records.filter(x=>x.same).map(x=>x.id),webpBytes:bytes,htmlBytes:Buffer.byteLength(html),sha256:sha(html)},null,2))
