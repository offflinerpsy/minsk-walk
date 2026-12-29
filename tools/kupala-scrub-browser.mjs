// Compile the actual walk panel and installed car geometry into an otherwise empty
// browser fixture. With --baseline each app import comes from the named Draft HEAD.
import {build} from 'esbuild'
import {execFileSync, spawnSync} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {relative,join} from 'node:path'
import {tmpdir} from 'node:os'
const legacy=process.argv.includes('--baseline'), chromium=process.argv[2]
const base='7aa4c0564fc5621815746e38c9b974c4bce07702'
const load=p=>legacy?execFileSync('git',['show',base+':'+p],{encoding:'utf8',maxBuffer:18e6}):readFileSync(p,'utf8')
const output=await build({
 stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {walkPanel} from './src/walkPanel.js'
 import {crossingWalk as track} from './src/trail.js'
 import {installKupala} from './src/additions/kupala-crossing.js'
 import {crossingBase} from './src/geo.js'
 const baseline=${legacy};
 const duration=80, dt=1/60, home=[track.stops[1].at,track.stops[2].at],edge=[track.marks[4]-.9,track.marks[7]+.9],test=(result,reason)=>{if(!result)throw Error(JSON.stringify(reason))}
 const log=[]
 function fresh(t0){
  let callback=null, serial=0, now=t0, sim=null, visitor=null,camera=null,visited=[];
  window.requestAnimationFrame=f=>{callback=f;return ++serial};window.cancelAnimationFrame=()=>{callback=null};
  Object.defineProperty(performance,'now',{configurable:true,value:()=>now*1000});
  const scene=new T.Scene(),tick=installKupala(scene,crossingBase),cars=[0,1].map(i=>scene.getObjectByName('signal-car-'+i));
  const bounds=cars.map(car=>{const original=car.position.clone();car.position.set(0,0,0);const bb=new T.Box3().setFromObject(car,true);car.position.copy(original);return bb});
  const world={walkAt(look){camera={...look};visited.push({x:look.x,z:look.z})},crossingClock:()=>sim,
    crossingPedestrian(p){visitor=p&&{x:p.x,z:p.z}},reset(){}};
  const panel=walkPanel({getWorld:()=>world,map:{follow(){},update(){},show(){}},openPhoto(){},changePlace(){},night:()=>false,dusk:()=>false,before(){},after(){}});
  function frame(t,free=true){
   now=t;
   if(camera||visitor)sim=tick(now,camera??visitor,visitor??(free?camera:null));
   if(callback){const f=callback;callback=null;f(now*1e3)}
  }
  function measure(){
   scene.updateMatrixWorld(true);
   return cars.map((g,i)=>{
    const xp=g.worldToLocal(new T.Vector3(camera.x,0,camera.z)),bb=bounds[i],cx=Math.max(bb.min.x-xp.x,xp.x-bb.max.x,0),cz=Math.max(bb.min.z-xp.z,xp.z-bb.max.z,0);
    const dx=camera.x-g.position.x,dz=camera.z-g.position.z;
    return {gap:Math.hypot(cx,cz)-.29,centre:Math.hypot(dx,dz),visible:g.visible,x:g.position.x,z:g.position.z};
   });
  }
  function event(n){const bar=document.getElementById('trailBar');bar.value=String(n);bar.dispatchEvent(new Event('input',{bubbles:true}));return +bar.value}
  return {panel,frame,measure,event,bounds,get sim(){return sim},get camera(){return camera},measureBounds:()=>bounds.map(b=>({lo:b.min.toArray(),hi:b.max.toArray()})),setCamera:(p)=>{camera=p},get visitor(){return visitor}}
 }
 for(const bank of [0,1])for(const lane of [74,87]){
  const r=fresh(47);r.panel.start(null,!!bank,home[bank],track);r.frame(47);
  const before=r.measure(),d=r.event(lane),after=r.measure();
  test(before.every((a,i)=>a.x===after[i].x&&a.z===after[i].z),'input moved car');
  if(!baseline)test(Math.abs(d-edge[bank])<1e-6,['scrub shoulder',bank,lane,d,edge[bank]]);
  let closest=Infinity,atReview=null,maxJump=0,impact=0,prev=before,groups=0;
  for(let i=1;i<=duration*2/dt;i++){
   r.frame(47+i*dt);const shot=r.measure();
   if(i===58)atReview=shot.map(x=>x.centre)
   for(let j=0;j<2;j++)if(shot[j].visible){
    groups++;closest=Math.min(closest,shot[j].gap);impact+=Number(shot[j].gap<=0);
    if(prev[j].visible)maxJump=Math.max(maxJump,Math.hypot(shot[j].x-prev[j].x,shot[j].z-prev[j].z));
   }
   prev=shot;
  }
  if(baseline)test(impact>0,['did not reproduce',bank,lane,closest,atReview]);
  else test(closest>1.9&&maxJump<=.126,['post-fix sweep',bank,lane,closest,maxJump]);
  log.push({bank:bank?'park':'circus',lane,requestedAt:47,actualDistance:d,minimumClearanceM:closest,collisionFrames:impact,visibleBoxComparisons:groups,centerDistancesAt47_967:atReview,maxVisibleFrameTravelM:maxJump,meshLocalBounds:r.measureBounds()});
 }
 const extra=[];
 if(!baseline){
  for(const bank of [0,1])for(const lane of [74,87])for(const t of [1,9,11.999,12,42.99,43,44,47,70,75.01,79.99]){
   const r=fresh(t);r.panel.start(null,!!bank,lane,track);r.frame(t);
   test(Math.abs(r.panel.position().d-edge[bank])<1e-6,['deep link initial',bank,lane,t,r.panel.position()]);
   r.panel.reverse();test(Math.abs(r.event(lane)-edge[bank])<1e-6,['reverse then scrub',bank,lane,t]);
   r.event(home[1-bank]);test(Math.abs(r.event(lane)-edge[1-bank])<1e-6,['opposite bank then rewind',bank,lane,t]);
   extra.push({bank,lane,t,coldLink:true,reverseSeek:true,rewindAcrossDryBanks:true});
  }
  const r=fresh(8.15);r.panel.start(null,false,home[0],track);r.frame(8.15);
  r.event(74);document.getElementById('trailPlay').click();let requestedPauseAt=null, paused=null;
  for(let i=1;i<4600;i++){
   r.frame(8.15+i*dt);const d=r.panel.position().d;
   if(d>78&&d<83&&requestedPauseAt===null){
    document.getElementById('trailPlay').click();requestedPauseAt=i;paused=r.panel.snapshot();
    r.panel.leave({retainCrossing:true});r.setCamera({x:620,z:238})
   }
   if(requestedPauseAt!==null&&i===requestedPauseAt+59*60){
    test(r.sim===43,['retained reservation did not hold all red',r.sim]);
    r.panel.start(null,false,paused.d,track,paused);
    test(r.panel.position().d===paused.d&&r.camera.x===paused.look.x&&r.camera.heading===paused.look.heading,'snapshot came back at wrong pose');
    r.panel.reverse();test(r.panel.position().d===paused.d,'reverse changed distance');
    extra.push({reserveThroughVisit:true,exactSnapshot:true,reverseAtHeldSignal:true,modelSeconds:r.sim,withheldSeconds:59});
    break
   }
  }
  test(extra.length===45,'missing rewind/visit cases');
  for(const bank of [0,1]){
   const r=fresh(10);r.panel.start(null,!!bank,home[bank],track);r.frame(10);
   r.event(74);document.getElementById('trailPlay').click();
   for(let i=1;i<=12;i++)r.frame(10+i*dt);
   document.getElementById('trailPlay').click();
   const resumeFrom=r.panel.position().d;
   test(bank?resumeFrom>track.marks[7]&&resumeFrom<edge[bank]:resumeFrom<track.marks[4]&&resumeFrom>edge[bank],['missing approach buffer',resumeFrom]);
   for(let i=13;i<=37*60;i++)r.frame(10+i*dt);
   document.getElementById('trailPlay').click();
   for(let i=37*60+1;i<39*60;i++)r.frame(10+i*dt);
   const stayed=r.panel.position().d;
   test(bank?stayed>track.marks[7]:stayed<track.marks[4],['late resume crossed on red',bank,stayed]);
   extra.push({pausedInApproachBuffer:true,bank,resumeFrom,stayed,modelSeconds:r.sim});
  }
 }
 window.receipt={description:'Chromium DOM input; real track controller, installed Three.js group positions/visibility and car-body bounds, two 80-second cycles at 60 Hz. Visitor disc radius 0.29 m. Separate fixture uses no GPU; public assembled UI is checked in four other browser runs.',baseline,log,extra};
 `},
 bundle:true,write:false,plugins:[{name:'exact-draft',setup(b){if(legacy)b.onLoad({filter:/\.(js|json)$/},a=>{
  const p=relative(process.cwd(),a.path);if(!/^(src|data)\//.test(p))return;
  return{contents:load(p),loader:p.endsWith('.json')?'json':'js'}
 })}}]
})
const tmp=mkdtempSync(join(tmpdir(),'mw75-dom-scrub-'))
try{
 const shell=load('src/index.html').replace('/*APP*/','const ASSETS={};'+output.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('id="loading"','id="loading" hidden')
 writeFileSync(join(tmp,'play.html'),shell)
 const r=spawnSync('python',['tools/kupala-scrub-browser.py',chromium,join(tmp,'play.html')],{stdio:'inherit'})
 if(r.status!==0)process.exitCode=r.status??1;
}finally{rmSync(tmp,{recursive:true,force:true})}
