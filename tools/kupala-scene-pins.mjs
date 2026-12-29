// Assemble the same city meshes in Chromium without WebGL; no placeholder scene.
// Match the first visible surface hit against independently identified detail vertices.
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const output=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {blocks} from './src/blocks.js'
import {landscape} from './src/landscape.js'
import {addLife} from './src/life.js'
import {installKupala} from './src/additions/kupala-crossing.js'
import {city,surface,ground,crossingBase} from './src/geo.js'
import visit from './data/visit-kupala-crossing.json'
const scene=new T.Scene(),land=landscape(scene);blocks(scene,[new T.Texture(),new T.Texture()]);
const life=addLife(scene,city,surface),you=installKupala(scene,crossingBase,true),set=([x,z,h])=>new T.Vector3(x,ground(x,z)+h,z);
const rays=[];
for(const i of [2,3,4,5])for(const time of [6,11,22,47.967,71]){
 const row=visit.views[i-1],eye=set(row.pose),aim=set(row.spot.at),d=aim.distanceTo(eye);
 const cam=new T.PerspectiveCamera();cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld();
 land.tick(time,cam.position,false);life(time,cam);you(time,cam.position);scene.updateMatrixWorld(true);
 const ray=new T.Raycaster(eye,aim.clone().sub(eye).normalize(),.15,d+.06),opaque=[];
 scene.traverseVisible(o=>{if(o.isMesh&&!(Array.isArray(o.material)?o.material:o.material&&[o.material]).every(m=>m.transparent&&m.opacity<.5)&&o.material?.depthWrite!==false)opaque.push(o)});
 const r=ray.intersectObjects(opaque,false)[0];
 const error=r?r.point.distanceTo(aim):null, hit=r?.object.name||(r?.object.isInstancedMesh?'city instance':r?.object.geometry.type);
 if(error===null||error>.02)throw Error(JSON.stringify({i,time,expected:aim.toArray(),first:r?.point.toArray(),error,hit}));
 rays.push({view:i,modelSeconds:time,target:row.spot.at,distanceM:d,firstHitErrorM:error,object:hit||'baked arena city mesh',cityOpaqueMeshes:opaque.length});
}
window.result={engine:'Same landscape, city buildings, terrain, plant instances, signal actors and ambient traffic, assembled in Chromium with CPU raycasting; no fabricated image.',rays};
`},bundle:true,write:false})
const temp=mkdtempSync(join(tmpdir(),'mw75-city-ray-'))
try{
 const page=join(temp,'world.html');writeFileSync(page,'<meta charset="utf-8"><script>'+output.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
 const code=`
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-gpu','--disable-webgl','--disable-background-networking'])
 page=b.new_page()
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(Path(sys.argv[2]).as_uri(),wait_until='load',timeout=120000)
 assert not errors,errors
 value=page.evaluate('window.result')
 assert len(value['rays'])==20
 Path('docs/evidence/kupala-crossing/pin-full-city.json').write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\\n')
 print(len(value['rays']),max(x['firstHitErrorM'] for x in value['rays']))
 b.close()
 `
 const r=spawnSync('python',['-c',code,process.argv[2],page],{stdio:'inherit'});process.exitCode=r.status??1
}finally{rmSync(temp,{recursive:true,force:true})}
