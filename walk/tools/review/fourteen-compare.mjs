import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {station13} from '../../network/tools/network/stops13.js'
import {parkWalk} from '../../network/tools/network/stops12.js'
const frames=[...parkWalk,station13[0]]

const notes=Object.fromEntries(frames.map(r=>[r[0],r[5]]))
assert.equal(frames.length,10)
const ids=frames.map(f=>f[0])
assert.equal(new Set(ids).size,10)
const paths=['before','after'].map(d=>'evidence/r14/'+d+'/')
const manifests=paths.map(path=>{
  const data=JSON.parse(readFileSync(path+'manifest.json','utf8'))
  assert.deepEqual(Object.keys(data).sort(),[...ids].sort(),path+' — неполный набор кадров')
  return data
})
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const records=[]
let bytes=0
for(const [id,label,pose,zoom,sun] of frames){
  assert.match(id,/^[a-z0-9-]+$/)
  assert.ok(notes[id]&&pose.length===6&&pose.every(Number.isFinite)&&Number.isFinite(zoom)&&zoom>=.9)
  const images=[]
  for(const [i,manifest] of manifests.entries()){
    const path=paths[i]+id+'.webp'
    const {sha256,build,woods,...camera}=manifest[id]
    assert.equal(build,readFileSync('evidence/r14/'+(i?'capture':'baseline')+'.sha256','utf8').trim())
    if(i&&id!=='station-door')assert.ok(Number(woods)>0)
    assert.deepEqual(camera,{id,label,pose,zoom,sun,width:960,height:640,ms:4200,gl:0},path+' — параметры камеры')
    const data=readFileSync(path)
    assert.equal(sha(data),sha256,path+' — SHA-256')
    const {format,width,height}=await sharp(data).metadata()
    assert.deepEqual([format,width,height],['webp',960,640],path)
    await sharp(data,{failOn:'warning'}).raw().toBuffer()
    bytes+=data.length
    images.push('data:image/webp;base64,'+data.toString('base64'))
  }
  const legacy=id==='station-door'?'evidence/r13/before/':'evidence/r12/after/'
  const old=JSON.parse(readFileSync(legacy+'manifest.json'))[id]
  const prev=readFileSync(legacy+id+'.webp')
  assert.equal(sha(prev),old.sha256)
  for(const field of ['pose','sun','zoom','width','height','ms','gl'])assert.deepEqual(old[field],manifests[1][id][field])
  const [a,b]=await Promise.all(images.map(url=>sharp(Buffer.from(url.split(',')[1],'base64')).removeAlpha().raw().toBuffer()))
  let changed=0
  for(let i=0;i<a.length;i+=3)if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>=12)changed++
  const park=id!=='station-door'
  const note=park?'Сравните подлокотники и рейки, затем посмотрите на траву и молодые побеги у стволов.':'Контрольный вид. На фотографии слева от входа больше свободного места. В модели ступени занимают больше кадра, отражения упрощены.'
  records.push({id,label,note,h:pose[2],zoom,sun,images,changed,legacy:'data:image/webp;base64,'+prev.toString('base64'),same:images[0]===images[1]})
}
const photos=Object.fromEntries([...JSON.parse(readFileSync('data/visit-station.json')).photos,...JSON.parse(readFileSync('data/kupala13.json'))]
 .filter(p=>['station-entrance'].includes(p.id)).map(p=>[p.id,{...p,src:'data:image/jpeg;base64,'+readFileSync('public/'+p.photo).toString('base64')}]))
const font=file=>readFileSync(new URL('../../node_modules/@fontsource-variable/manrope/'+file,import.meta.url))
const faces=['latin','cyrillic'].map(lang=>`@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${font('files/manrope-'+lang+'-wght-normal.woff2').toString('base64')}) format("woff2");unicode-range:${lang==='latin'?'U+0000-00FF,U+2000-206F,U+2190-21FF':'U+0400-052F'}}`).join('')
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Минск · Сравнение R13 и R14</title>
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
#sources{margin-top:16px;padding:13px 0;border-top:1px solid #ffffff25}
#sources h2{margin:0 0 10px}
#ref{display:block;max-height:455px;max-width:100%;margin:12px auto}
#sources a{color:var(--mint)}
#sources p{font-size:13px;margin:5px 0;line-height:1.6}
</style></head>
<body><main>
<header><div class="brand"><svg width="34" height="32" viewBox="0 0 34 32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 29h32M4 26V15l13-5 13 5v11M13 11V6l4-4 4 4v5M8 18h18M10 21v5m7-5v5m7-5v5"/></svg>Прогулка по Минску</div><span class="mono">Парки · R14</span></header>
<div class="grid"><section>
<label style="display:block;margin:0 0 12px;cursor:pointer"><input id="legacy" type="checkbox"> Сравнить с архивом R12</label><select id="picker" aria-label="Ракурс"></select>
<div class="bar"><h1 id="title" aria-live="polite"></h1><div class="switch" role="group" aria-label="Показать версию">
<button data-mode="0" title="Клавиша 1">R13</button><button data-mode="1" title="Клавиша 2">Сравнить</button><button data-mode="2" title="Клавиша 3">R14</button>
</div></div>
<div id="stage">
<img id="after" alt=""><img id="before" alt="">
<span id="left" class="tag">R13</span><span id="right" class="tag right">R14</span>
<div id="grip" aria-hidden="true"></div>
<input id="split" type="range" min="0" max="100" value="50" aria-label="Доля кадра R13 слева">
</div>
<div class="caption"><div><p id="note"></p><div id="tech"></div></div>
<div class="nav"><button id="prev" aria-label="Предыдущий ракурс">←</button><span class="mono" id="count"></span><button id="next" aria-label="Следующий ракурс">→</button></div></div>
<div id="sources" hidden><h2>Фото для сверки</h2><p>Сопоставьте пропорции и детали с оригиналом. Точки съёмки и фокусные расстояния определены приблизительно.</p><img id="ref" alt=""><p><a id="photographer" target="_blank" rel="noreferrer"></a> · <a id="licence" target="_blank" rel="noreferrer"></a></p></div>
</section><aside id="gallery"  aria-label="Все ракурсы"></aside></div>
<div class="foot"><span><kbd>←</kbd> <kbd>→</kbd> ракурсы　 <kbd>1</kbd> R13　 <kbd>2</kbd> сравнение　 <kbd>3</kbd> R14</span><span>Перемещайте разделитель по кадру</span></div>
<details><summary>Как сняты кадры и что условно</summary>
<p>В каждой паре совпадают положение камеры, точка обзора, увеличение и время сцены (4,2 с). Слева по умолчанию локальная сборка R13. Переключатель R12 показывает архивные виды до изменения клумб и входа в вокзал. Для архивного вида вокзала в меню R12 добавили камеру. Исходные кадры WebP размером 960 × 640 встроены без повторного сжатия.</p>
<p>Это виды 3D-модели. Часть скамеек и урн привязана к объектам OSM, остальные размещены вдоль дорожек по правилам. Насаждения и тактильные плиты смоделированы. Фотография вокзала датирована 2020 годом. Точного фотосовмещения парков нет. По кадрам нельзя судить о точных местах входов, доступности переходов или количестве реальных деревьев.</p>
<p>Данные карты © OpenStreetMap contributors · ODbL 1.0</p></details>
<!-- Manrope · ${readFileSync('licenses/manrope.txt','utf8').replaceAll('--','—')} -->
</main><script>
const photos=${JSON.stringify(photos).replaceAll('<','\\u003c')}
const rows=${JSON.stringify(records).replaceAll('<','\\u003c')}
const $=id=>document.getElementById(id),modes=[...document.querySelectorAll('[data-mode]')]
let current=0,mode=1
const fmt=n=>n.toLocaleString('ru-RU'),num=n=>String(n).padStart(2,'0')
const buttons=rows.map((row,i)=>{
  const section={'station-door':'У вокзала','kupala-03':'Янка Купала','loshitsa':'Парки и скверы','bike-west':'Переходы'}[row.id]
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
$('legacy').onchange=()=>show(current)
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
  const ref=photos[{'station-door':'station-entrance','station-name':'station-entrance','station-handles':'station-entrance','kupala-03':'kupala-03','kupala-04':'kupala-04'}[row.id]]
  $('sources').hidden=!ref
  if(ref){
    $('ref').src=ref.src;$('ref').alt=ref.alt
    $('photographer').href=ref.source;$('photographer').textContent=ref.credit+(ref.year?' · '+ref.year:'')
    $('licence').href=ref.licenseUrl;$('licence').textContent=ref.license
  }
  $('picker').selectedIndex=current
  $('title').textContent=row.label
  $('count').textContent=num(current+1)+' / '+rows.length
  $('note').textContent=row.note
  $('tech').textContent='Высота камеры '+fmt(row.h)+' м　·　Увеличение '+fmt(row.zoom)+'×　·　'+['день','закат','ночь','утро'][row.sun]
  buttons.forEach((b,k)=>b.setAttribute('aria-current',String(k===current)))
  const gallery=$('gallery'),b=buttons[current]
  if(b.offsetTop<gallery.scrollTop||b.offsetTop+b.offsetHeight>gallery.scrollTop+gallery.clientHeight)gallery.scrollTop=b.offsetTop-gallery.clientHeight*.45
  ;['before','after'].forEach((id,k)=>{
    const legacy=$('legacy').checked
    $('left').textContent=legacy?'R12':'R13'
    modes[0].textContent=$('left').textContent
    $(id).src=k===0&&legacy?row.legacy:row.images[k]
    $(id).alt=row.label+' · R'+(k===0&&legacy?12:13+k)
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
const file='dist/Minsk-Walk-R14-Compare.html'
mkdirSync('dist',{recursive:true})
writeFileSync(file,html)
console.log(JSON.stringify({file,pairs:records.length,verifiedFrames:records.length*2,resolution:[960,640],
  changedPixelsAt12:Object.fromEntries(records.map(x=>[x.id,x.changed])),identicalPairs:records.filter(x=>x.same).map(x=>x.id),webpBytes:bytes,htmlBytes:Buffer.byteLength(html),sha256:sha(html)},null,2))
