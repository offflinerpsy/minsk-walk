// Isolate actual static street batches for deterministic pre/post equality.
// Does not substitute for measured full-scene browser rendering.
import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]||'.'),out=process.argv[3], dir=fs.mkdtempSync(path.join(os.tmpdir(),'mw82-i-'))
try{
 const file=path.join(root,'src/landscape.js')
 const s=fs.readFileSync(file,'utf8').replace(/  let \{ image, planted \} = drawMap\(true\),[\s\S]*?(?=  const r = rand\(475\))/, '')
 .replace(/  installUnderpasses\(scene, night\)[\s\S]*?(?=  for \(const \[k, width, b, path)/,'')
 .replace(/  return \{\n    tick\(t, pos, moving\)[\s\S]*$/,'  return scene\n}')
 const after=s.includes('furniture.seal()')
 const instrument=s+`
 import {createHash} from 'node:crypto';
 const scene=new T.Scene();landscape(scene);
 let layer=scene.children.filter(m=>m.isInstancedMesh&&${after?"m.name.startsWith('street-furniture:')":"[26000,4500].includes(m.instanceMatrix.count)"})
 const records=[], totals={}
 for(const m of layer){let tag=m.geometry.type, total=totals[tag]||={n:0,capacity:0,groups:0},color=new T.Color(), matrix=new T.Matrix4();total.groups++;total.n+=m.count;total.capacity+=m.instanceMatrix.count;
   for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);m.getColorAt(i,color);records.push(tag+':'+Buffer.from(new Float32Array([...matrix.elements,...color]).buffer).toString('hex'))}
 }
 const hash=createHash('sha256').update(records.sort().join('\\n')).digest('hex')
 const camera=new T.PerspectiveCamera(55,1,.18,1370)
 const profiles=[]
 for(const [label,w,h] of [['mobile',390,844],['desktop',1350,875]]){
   camera.aspect=w/h;camera.fov=w<750?68:55;camera.updateProjectionMatrix()
   for(const [id,x,z,u,v] of [['kerb',47.5,769,72,744],['alley',-158,-126,-122,-162],['reverse',-125,-312,-71,-297],['outside',-394,1771,-391,1810]]){
    camera.position.set(x,ground(x,z)+1.77,z);camera.lookAt(u,ground(u,v)+2,v);camera.updateMatrixWorld()
    const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let groups=0,n=0,tris=0
    for(const m of layer){if(!f.intersectsObject(m))continue;groups++;n+=m.count;tris+=m.count*m.geometry.index.count/3}
    profiles.push({label,id,groups,n,tris})
   }
 }
 export default {totals,geometryAndColorHash:hash,records:records.length,profiles};`
 const dest=path.join(dir,'check.mjs');await build({stdin:{contents:instrument,resolveDir:path.join(root,'src')},bundle:true,platform:'node',format:'esm',outfile:dest,logLevel:'silent'})
 const data=(await import(pathToFileURL(dest))).default;console.log(JSON.stringify(data,null,2))
 if(out)fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
