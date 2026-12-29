// Interleaved CPU construction on the same machine (not a claim about device FPS).
import {spawnSync} from 'node:child_process'
if(process.argv[2]){
 const {Scene}=await import('three'),{prospect}=await import('../src/prospect.js'),{installKupalaPark}=await import('../src/additions/kupala-park.js')
 const t=performance.now(),g=new Scene();for(const p of prospect){const o=p.make();if(o)g.add(o)}if(process.argv[2]==='with'){
 const {kupalaMuseum}=await import('../src/additions/kupala-museum.js')
 if(!prospect.some(p=>p.skip.includes(kupalaMuseum.skip[0])))g.add(kupalaMuseum.make())
 installKupalaPark(g)
 }
 let meshes=0,triangles=0,bytes=0,buffers=new Set(),materials=new Set();
 g.traverse(o=>{if(!o.isMesh)return;meshes++;const m=o.geometry;triangles+=(m.index?.count||m.attributes.position.count)/3;for(const a of [...Object.values(m.attributes),m.index].filter(Boolean)){let b=a.array.buffer;if(!buffers.has(b)){bytes+=b.byteLength;buffers.add(b)}}for(const x of [].concat(o.material))materials.add(x.uuid)})
 console.log(JSON.stringify({ms:performance.now()-t,meshes,triangles,bytes,materials:materials.size}));process.exit(0)
}
const trials=[];for(let i=0;i<4;i++)for(const mode of i%2?['with','without']:['without','with']){const x=spawnSync(process.execPath,[import.meta.filename,mode],{encoding:'utf8'});if(x.status!==0)throw Error(x.stderr);trials.push({mode,...JSON.parse(x.stdout)})}
console.log(JSON.stringify({method:'Same native runtime, alternating 4 trials with / without park model. Memory is geometry buffer size, not total process memory. With scene includes the source museum mesh, before its static bake into one draw call. CPU measures object creation, not FPS.',node:process.version,trials},null,2))
