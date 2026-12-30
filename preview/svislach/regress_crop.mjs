// Narrow CPU regression against stage outputs, not a browser or geometry test.
// Run: node regress_crop.mjs STAGE PINNED-ORACLE.json before|after
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const [stage,fixture,which]=process.argv.slice(2), fixed=which==='after'
assert.ok(fixed||which==='before')
const read=f=>readFileSync(join(stage,f),'utf8'), src=read('src/visits.js'), build=read('tools/build.mjs')
const cases=JSON.parse(readFileSync(fixture,'utf8')).cases
const cut=(s,a,b)=>{assert.equal(s.split(a).length,2);const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(end>start);return s.slice(start,end)}
const display=cut(src,'  function display(reset = true) {','  function step(direction)')
const packing=cut(build,'const visitAssets =','for (let f of [')
const keys=new Set(cases.flatMap(c=>[c.asset,c.original]))
const ASSETS=Object.fromEntries([...keys].map(k=>[k,'file:'+k]))
const noop=()=>{}, report={source:which,scope:'Actual stage display and pack-list logic in a small fixture; not rendering',paired:[],unpaired:[],excludedFileBuildErrors:[]}
for(const c of cases){
 const angle=c.ordinal-1, other=cases.find(q=>q.original!==c.original)
 const view={title:c.title,match:c.original,compareCrop:c.asset,compareAlt:c.alt}
 const v={id:c.id,views:Array.from({length:angle+1},()=>view),photos:[c,other].map(k=>({photo:k.original,caption:'Caption '+k.original,alt:'Original '+k.original,title:'Title',credit:'Credit'}))}
 for(let index=0;index<2;index++){
  const e={},$=id=>e[id]??=(Object.assign({setAttribute:noop},{}))
  const api={state:{v,angle,photo:index},ASSETS,$,getWorld:()=>null,shell:{querySelectorAll:()=>[]},photo:()=>true,doc:()=>false,body:{toggle:noop},
    icon:()=>'',getPhase:()=>0,esc:s=>s,link:(s,l)=>l,count:()=>'',pairedView:()=>angle,poster:()=>'',pin:noop,address:noop}
  vm.runInNewContext(display+'\ndisplay(false)',api,{timeout:1000})
  const expectCrop=fixed&&index===0,expected=expectCrop?c.asset:v.photos[index].photo
  assert.equal(e.vImage.src,'file:'+expected);assert.equal(e.vImage.alt,expectCrop?c.alt:v.photos[index].alt)
  assert.equal(e.vCounter.textContent.startsWith('Фрагмент фото'),expectCrop);assert.equal(e.vCredit.innerHTML.includes(c.alt),expectCrop)
  assert.ok(e.vCredit.innerHTML.includes(v.photos[index].caption))
  report[index?'unpaired':'paired'].push({id:c.id,view:c.ordinal,resource:expected,cropCaption:expectCrop})
 }
 const env={visits:[v],visitPoster:()=>'',existsSync:k=>k!=='public/'+c.asset}
 let absent=null
 try{vm.runInNewContext(packing,env,{timeout:1000})}catch(e){absent=String(e.message)}
 assert.equal(absent,fixed?'Missing visit asset '+c.asset:null)
 report.excludedFileBuildErrors.push(absent)
}
console.log(JSON.stringify(report,null,2))
