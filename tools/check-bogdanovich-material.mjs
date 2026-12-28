// One-off local GPU audit. Compile our real baked-material shader with the
// 36 actual sign vertices, not a surrogate plane; vary ONLY sky or lamps.
// Usage: CHROME=/path/to/chrome-headless-shell node tools/check-bogdanovich-material.mjs
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

const src=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';import {bakeLandmark,landmarkMaterial,museumMatteFinish} from './src/blocks.js';
import {makeElevation,museumID,elevation} from './src/oldfront.js';import{city,ground}from'./src/geo.js';
try{
const b=city.buildings.find(b=>b[0]===museumID),r=b[1][0];let g;
for(let i=0;i<r.length-2;i+=2){const [x,z,X,Z]=r.slice(i,i+4),w=Math.hypot(X-x,Z-z),u=(X-x)/w,v=(Z-z)/w;
 if(elevation(museumID,w,u,v)!=='museum')continue;
 g=makeElevation('museum',w);g.position.set((x+X)/2,ground(b.cx,b.cz)+.46,(z+Z)/2);g.rotation.y=Math.atan2(v,-u);break;}
const ren=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),target=new T.WebGLRenderTarget(33,33);
ren.setSize(33,33);ren.setRenderTarget(target);
const make=(n)=>{const tex=new T.DataTexture(new Uint8Array([n,n,n,255]),1,1);tex.needsUpdate=true;return tex;};
const dark=make(0),white=make(255),sky={value:dark},phase={value:2},mat=landmarkMaterial(sky,phase,{value:0}),scene=new T.Scene();
scene.add(new T.AmbientLight(0xffffff,.12));bakeLandmark(scene,g,mat);
const geo=scene.children.at(-1).geometry, attr=geo.attributes.finishType, ix=Array.from(attr.array.keys()).filter(i=>attr.getX(i)===museumMatteFinish);
if(ix.length!==36 || ix[35]-ix[0]!==35) throw Error('missing or non-contiguous sign geometry');
geo.setDrawRange(ix[0],36);
const plate=g.getObjectByName('museum-sign-background'),center=plate.getWorldPosition(new T.Vector3()),fw=new T.Vector3(0,0,1).applyAxisAngle(new T.Vector3(0,1,0),g.rotation.y),side=new T.Vector3(fw.z,0,-fw.x);
const camera=new T.PerspectiveCamera(31,1,.01,100),store=mat.userData.museumLamps.map(v=>v.clone()),px=new Uint8Array(4);
function sample(frontal,nite,lit,tex,finish=256) {
 camera.position.copy(center).addScaledVector(fw,1.45).addScaledVector(side,frontal?0:1.7);camera.lookAt(center);camera.updateMatrixWorld();
 sky.value=tex;phase.value=nite?2:0;
 mat.userData.museumLamps.forEach((v,i)=>lit?v.copy(store[i]):v.set(0,-9000,0));
 for(const i of ix)attr.setX(i,finish);attr.needsUpdate=true;
 ren.render(scene,camera);ren.readRenderTargetPixels(target,16,16,1,1,px);return [...px.slice(0,3)];
}
const records=[];
for(const front of [true,false]) {
 const reset=sample(front,true,true,dark),skyWhite=sample(front,true,true,white),lampsAway=sample(front,true,false,dark),day=sample(front,false,true,dark);
 const controlBlack=sample(front,false,true,dark,254),controlWhite=sample(front,false,true,white,254);
 if(reset.some((n,i)=>n!==skyWhite[i]) || reset[0]<=lampsAway[0] || reset[0]<=day[0] || controlWhite[0]<=controlBlack[0]+5)
   throw Error('lighting probes failed '+JSON.stringify({reset,skyWhite,lampsAway,day,controlBlack,controlWhite}));
 records.push({view:front?'direct':'oblique',signNightBlackSky:reset,signNightWhiteSky:skyWhite,nightLampsMovedAway:lampsAway,dayLightsOff:day,windowControlBlackSky:controlBlack,windowControlWhiteSky:controlWhite});
}
document.querySelector('pre').textContent=JSON.stringify({ok:true,context:ren.getContext().getParameter(ren.getContext().VERSION),batchCount:attr.count,signVertices:ix.length,signCode:museumMatteFinish,attributeType:attr.array.constructor.name,records});
}catch(e){document.querySelector('pre').textContent=JSON.stringify({error:String(e)});}
`},bundle:true,format:'iife',write:false,minify:true})
const path=mkdtempSync(join(tmpdir(),'bogdanovich-light-'))
try{
 writeFileSync(join(path,'gpu.html'),'<pre>loading</pre><script>'+src.outputFiles[0].text+'</script>')
 const proc=spawnSync(process.env.CHROME||'chromium',['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--user-data-dir='+join(path,'profile'),'--dump-dom','file://'+join(path,'gpu.html')],{encoding:'utf8',timeout:100000,maxBuffer:24*1024*1024})
 const value=proc.stdout?.match(/<pre>([^<]+)<\/pre>/)?.[1];let report
 try{report=JSON.parse(value)}catch{}
 if(!report?.ok)throw Error(value||proc.error?.message||proc.stderr?.slice(-600)||'no GPU result')
 console.log(JSON.stringify(report,null,2))
}finally{rmSync(path,{recursive:true,force:true,maxRetries:4})}
