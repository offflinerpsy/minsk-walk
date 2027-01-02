import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {frames22 as frames,hall22,gate22,verge22,trees22,cycle22} from '../../network/tools/network/stops22.js'
import {annexPhotos22,annexCameras22} from '../../network/tools/network/annexPhotos22.js'

const places=new Map()
for(const [group,place] of [[hall22,'Минская ратуша'],[gate22,'Минский зоопарк'],[verge22,'Радиальная улица'],[trees22,'Парк Янки Купалы'],[cycle22,'Денисовская улица']]){
  assert.equal(group.length,3)
  for(const [id] of group)places.set(id,place)
}
assert.equal(places.size,15)

const notes=Object.fromEntries(frames.map(r=>[r[0],r[5]]))
assert.equal(frames.length,15)
const ids=frames.map(f=>f[0])
assert.equal(new Set(ids).size,15)
const paths=['before','after'].map(d=>'evidence/r22/'+d+'/')
const manifests=paths.map(path=>{
  const data=JSON.parse(readFileSync(path+'manifest.json','utf8'))
  assert.deepEqual(Object.keys(data).sort(),[...ids].sort(),path+' — неполный набор кадров')
  return data
})
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const sources=[readFileSync('evidence/r22/base.sha256','utf8').trim(),readFileSync('evidence/r22/tested-build.txt','utf8').split(' ')[0]]
for(const digest of sources) assert.match(digest,/^[a-f0-9]{64}$/)
assert.notEqual(...sources)
const digests=new Set()
const records=[],metrics=[]
let bytes=0
for(const [id,label,pose,zoom,sun,,ms] of frames){
  assert.match(id,/^[a-z0-9-]+$/)
  assert.ok(places.has(id)&&label&&notes[id]&&pose.length===6&&pose.every(Number.isFinite)&&Number.isFinite(zoom)&&zoom>0&&Number.isInteger(ms)&&ms>0)
  const images=[],pixels=[]
  for(const [i,manifest] of manifests.entries()){
    const path=paths[i]+id+'.webp'
    const {sha256,source,...camera}=manifest[id]
    assert.equal(source,sources[i])
    assert.deepEqual(camera,{id,label,pose,zoom,sun,width:960,height:640,ms,gl:0},path+' — параметры камеры')
    const data=readFileSync(path)
    assert.equal(sha(data),sha256,path+' — SHA-256')
    assert.ok(!digests.has(sha256),'Повторный кадр '+path)
    digests.add(sha256)
    const {format,width,height}=await sharp(data).metadata()
    assert.deepEqual([format,width,height],['webp',960,640],path)
    pixels.push(await sharp(data,{failOn:'warning'}).removeAlpha().raw().toBuffer())
    bytes+=data.length
    images.push('data:image/webp;base64,'+data.toString('base64'))
  }
  let changed=0,sum=0
  for(let i=0;i<pixels[0].length;i+=3){
    const r=Math.abs(pixels[0][i]-pixels[1][i])
    const g=Math.abs(pixels[0][i+1]-pixels[1][i+1])
    const b=Math.abs(pixels[0][i+2]-pixels[1][i+2])
    if(Math.max(r,g,b)>=12)changed++
    sum+=r+g+b
  }
  assert.ok(changed>=200,'Менее 200 изменённых пикселей '+id)
  metrics.push({id,changedPixelsAtMaxChannel12:changed,meanAbsoluteRGB:sum/pixels[0].length})
  records.push({id,label,place:places.get(id),note:notes[id],changed,h:pose[2],zoom,sun,ms,images})
}
const path='evidence/r22/'
const archive={
 'annex-east.jpg':['r18','253aef6cc0447c8d3050f2f8f186b5ec33d88c9d2179db9dba35f62b47e0122b','Восточная сторона','Проследите дугу над дверями и кромку каждой ступени.'],
 'annex-west.jpg':['r18','9600191d59ca62edb017a1bdff9075ae8a633b05a4584ece13468a6fc4e444a9','Со стороны кареты','В западной нише видно светлое обрамление тёмной вставки. Её содержимое по снимку определить нельзя.'],
 'hall-vedenei.jpg':['r16','29e6e8a3cfe47986fa8b8f1242baa30908c96e1080168370f2a100c4f5840c0f','Садовый угол','Сравните силуэты ваз на соседних стенах и верхний выступ гранитного цоколя.']
}
const photos=[]
for(const [frame] of hall22){
  const photo=annexPhotos22.find(p=>p.id===annexCameras22[frame])
  assert.ok(photo&&photo.credit&&photo.license&&photo.alt&&photo.year,frame)
  for(const url of [photo.source,photo.licenseUrl])assert.equal(new URL(url).protocol,'https:')
  const [folder,digest,title,hint]=archive[photo.photo]
  const data=readFileSync('evidence/'+folder+'/'+photo.photo)
  assert.equal(sha(data),digest,photo.photo)
  const {format,width,height}=await sharp(data,{failOn:'warning'}).metadata()
  assert.ok(format==='jpeg'&&width>=640&&height>=480)
  photos.push({...photo,title,hint,frame,src:'data:image/jpeg;base64,'+data.toString('base64')})
}
assert.equal(new Set(photos.map(p=>p.photo)).size,3)
const safe=data=>JSON.stringify(data).replaceAll('<','\\u003c')
const font=file=>readFileSync(new URL('../../node_modules/@fontsource-variable/manrope/'+file,import.meta.url))
const faces=['latin','cyrillic'].map(lang=>`@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${font('files/manrope-'+lang+'-wght-normal.woff2').toString('base64')}) format("woff2");unicode-range:${lang==='latin'?'U+0000-00FF,U+2000-206F,U+2190-21FF':'U+0400-052F'}}`).join('')
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Минск · Сравнение R21P и R22</title>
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
aside{padding-top:4px}
h2{margin:9px 0 5px 8px;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:var(--sub)}
.card{display:flex;align-items:center;gap:10px;background:none;padding:3px 8px;width:100%;font-size:13px;text-align:left;line-height:1.25;margin-bottom:2px}
.card img{width:49px;aspect-ratio:3/2;border-radius:4px}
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

a{color:var(--mint);text-underline-offset:4px}
header a{font-size:13px;margin-left:auto}
#place{margin:0 0 4px;text-transform:uppercase;font-size:11px}
#gallery h2{letter-spacing:.1em}
#gallery h2.active{color:var(--mint)}
#gallery h2:not(:first-child){border-top:1px solid var(--rule);padding-top:8px}
.more h3{font-size:18px;line-height:1.3;margin:0 0 13px}
.more>p{max-width:85ch;font-size:15px}
.study{margin:24px 0;padding-top:20px;border-top:1px solid var(--rule)}
.study button{display:block;position:relative;width:100%;padding:0;background:#0a1012;cursor:zoom-in;border-radius:12px}
.study button img{aspect-ratio:3/2;object-fit:contain}
.study button:after{content:'⤢';font:22px Arial;position:absolute;right:8px;bottom:8px;padding:3px 8px;background:#102125df;border-radius:6px}
.study b{color:#f5f3ec}
dialog{color:#f5f3ec;background:#12191b;border:none;border-radius:10px;padding:10px;max-width:97vw;max-height:96dvh}
dialog::backdrop{background:#000c}
dialog img{display:block;width:90vw;height:76dvh;object-fit:contain}
dialog form{display:flex;justify-content:space-between;align-items:center;gap:10px}
dialog button{color:var(--mint)}
#stage{touch-action:pan-y}
@media(max-width:650px){.duo{grid-template-columns:1fr;gap:6px}.switch button{padding:0 6px;min-height:40px}}
@media(max-width:490px){header{flex-wrap:wrap;gap:8px}header a{order:3;width:100%}.brand+.mono{margin-left:auto}}
</style></head>
<body><main>
<header><div class="brand"><svg width="34" height="32" viewBox="0 0 34 32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 29h32M4 26V15l13-5 13 5v11M13 11V6l4-4 4 4v5M8 18h18M10 21v5m7-5v5m7-5v5"/></svg>Минск в деталях</div><a href="#archive">Фото ратуши ↓</a><span class="mono">R21P → R22</span></header>
<div class="grid"><section>
<select id="picker" aria-label="Ракурс"></select>
<div class="bar"><div aria-live="polite"><div class="mono" id="place"></div><h1 id="title"></h1></div><div class="switch" role="group" aria-label="Показать версию">
<button data-mode="0" title="Клавиша 1">R21P</button><button data-mode="1" title="Клавиша 2">Сравнить</button><button data-mode="2" title="Клавиша 3">R22</button>
</div></div>
<div id="stage">
<img id="after" alt=""><img id="before" alt="">
<span id="left" class="tag">R21P</span><span id="right" class="tag right">R22</span>
<div id="grip" aria-hidden="true"></div>
<input id="split" type="range" min="0" max="100" value="50" aria-label="Доля кадра R21P слева">
</div>
<div class="caption"><div><p id="note"></p><div id="tech"></div></div>
<div class="nav"><button id="prev" aria-label="Предыдущий ракурс">←</button><span class="mono" id="count"></span><button id="next" aria-label="Следующий ракурс">→</button></div></div>
</section><aside id="gallery" aria-label="Все ракурсы"></aside></div>
<div class="foot"><span><kbd>←</kbd> <kbd>→</kbd> ракурсы　 <kbd>1</kbd> R21P　 <kbd>2</kbd> сравнение　 <kbd>3</kbd> R22</span><span>Перемещайте разделитель по кадру</span></div>
<details><summary>Как сняты кадры и что условно</summary>
<p>В каждой паре совпадают положение камеры, поле зрения, освещение и время сцены. В галерее 15 пар по 960 × 640 пикселей. Кадры WebGL 2 встроены без повторного сжатия. Доля изменений показывает, где хотя бы один канал RGB изменился на 12 уровней из 255 или больше. На неё влияют и тени, и движение в кадре.</p>
<p>На Радиальной профиль борта и лотка расчётный. В парке размещение отдельных деревьев приблизительное. У зоопарка карта подтверждает положение калитки, её нынешний режим работы неизвестен. Фазы светофоров на Денисовской условны.</p>
<p>Геоданные © <a href="https://www.openstreetmap.org/copyright">участники OpenStreetMap</a>, ODbL 1.0.</p>
</details>
<section class="more" id="archive">
<h2>Ратуша на фотографиях и в прогулке</h2>
<p>На архивных снимках в кадр попадает большая часть здания. В прогулке камера стоит ближе к пристройке. Точку съёмки и фокусное расстояние оригинала мы не воспроизводили, поэтому масштаб деталей и перспектива различаются. Сопоставляйте форму арок, ступеней и ваз с одной стороны здания. Нажмите на изображение, чтобы рассмотреть его крупнее.</p>
</section>
<dialog id="zoom" aria-labelledby="zoomTitle"><form method="dialog"><strong id="zoomTitle"></strong><button>Закрыть</button></form><img id="full" alt=""></dialog>
<!-- Manrope · ${readFileSync('licenses/manrope.txt','utf8').replaceAll('--','—')} -->
</main><script>
const rows=${safe(records)},photos=${safe(photos)}
const $=id=>document.getElementById(id),modes=[...document.querySelectorAll('[data-mode]')]
let current=0,mode=1
const fmt=n=>n.toLocaleString('ru-RU'),num=n=>String(n).padStart(2,'0')
const headings=[]
let group
const buttons=rows.map((row,i)=>{
  if(row.place!==rows[i-1]?.place){
    const h=document.createElement('h2')
    h.textContent=row.place
    $('gallery').append(h)
    headings.push(h)
    group=document.createElement('optgroup')
    group.label=row.place
    $('picker').append(group)
  }
  const b=document.createElement('button'),img=new Image(),small=document.createElement('small')
  img.alt='';img.src=row.images[1];small.textContent=num(i+1)
  b.className='card';b.append(img,row.label,small);b.onclick=()=>show(i)
  $('gallery').append(b)
  group.append(new Option(num(i+1)+' · '+row.label,i))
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
  $('note').textContent=row.note
  $('place').textContent=row.place
  for(const h of headings)h.classList.toggle('active',h.textContent===row.place)
  $('tech').textContent='Высота камеры '+fmt(row.h)+' м　·　Увеличение '+fmt(row.zoom)+'×　·　'+['день','закат','ночь','утро'][row.sun]+'　·　'+fmt(row.ms/1000)+' с · Изменено '+(row.changed/6144).toFixed(2).replace('.',',')+' % пикселей'
  buttons.forEach((b,k)=>b.setAttribute('aria-current',String(k===current)))
  ;['before','after'].forEach((id,k)=>{
    $(id).src=row.images[k]
    $(id).alt=row.label+' · '+['R21P','R22'][k]
  })
}
$('picker').onchange=e=>show(e.target.selectedIndex)
$('split').oninput=wipe
$('prev').onclick=()=>show(current-1)
$('next').onclick=()=>show(current+1)
modes.forEach((b,i)=>b.onclick=()=>setMode(i))
document.addEventListener('keydown',e=>{
  if($('zoom').open||e.altKey||e.metaKey||e.ctrlKey||e.target===$('picker'))return
  if(['1','2','3'].includes(e.key))setMode(Number(e.key)-1)
  else if(e.target!==$('split')&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();show(current+(e.key==='ArrowRight'?1:-1))
  }else if(['PageUp','PageDown'].includes(e.key)){
    e.preventDefault();show(current+(e.key==='PageDown'?1:-1))
  }
})
function link(url,text){
  const a=document.createElement('a')
  a.href=url;a.textContent=text;a.target='_blank';a.rel='noopener noreferrer'
  return a
}
function figure(src,alt,title,...credits){
  const fig=document.createElement('figure'),button=document.createElement('button'),img=new Image()
  img.src=src;img.alt=alt
  button.setAttribute('aria-label','Увеличить · '+title)
  button.append(img)
  button.onclick=()=>{
    $('full').src=src;$('full').alt=alt;$('zoomTitle').textContent=title
    $('zoom').showModal()
  }
  const cap=document.createElement('figcaption'),b=document.createElement('b')
  b.textContent=title
  cap.append(b,' · ',...credits)
  fig.append(button,cap)
  return fig
}
for(const p of photos){
  const row=rows.find(r=>r.id===p.frame)
  const article=document.createElement('article'),h=document.createElement('h3'),duo=document.createElement('div')
  article.className='study';article.dataset.frame=p.frame
  h.textContent=p.title;duo.className='duo'
  duo.append(figure(p.src,p.alt,'Фото '+p.year,p.credit,' · ',link(p.source,'Wikimedia Commons'),' · ',link(p.licenseUrl,p.license),'. '+p.alt),
    figure(row.images[1],row.label+' · '+p.title,'R22 · WebGL 2',row.label+'. '+p.hint))
  article.append(h,duo)
  $('archive').append(article)
}
setMode(1);show(0)
</script></body></html>`
const file='dist/Minsk-Walk-R22-Compare.html'
mkdirSync('dist',{recursive:true})
writeFileSync(file,html)
writeFileSync(path+'comparison.json',JSON.stringify({sources,metrics},null,2)+'\n')
console.log(JSON.stringify({file,pairs:records.length,verifiedFrames:records.length*2,resolution:[960,640],
  locations:5,photos:photos.length,webpBytes:bytes,htmlBytes:Buffer.byteLength(html),sha256:sha(html)},null,2))

