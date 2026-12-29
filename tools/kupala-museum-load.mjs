import {performance} from 'node:perf_hooks'
import {spawnSync} from 'node:child_process'
if(process.argv[2]==='--trial'){
 const {prospect}=await import('../src/prospect.js'),{ground}=await import('../src/geo.js');
 const include=process.argv[3]==='with',t=performance.now();let groups=0,meshes=0,triangles=0,materials=new Set(),geometryBytes=0,buffers=new Set();
 for(const model of prospect.filter(p=>include||p.id!=='kupala-museum')){
  const obj=model.make();if(!obj)continue;groups++;obj.updateMatrixWorld(true);obj.traverse(o=>{if(!o.isMesh)return;meshes++;let g=o.geometry;
  triangles+=(g.index?.count||g.attributes.position.count)/3;for(const m of [].concat(o.material))materials.add(m.uuid);
  for(const a of [...Object.values(g.attributes),g.index].filter(Boolean)){const buf=a.array.buffer;if(!buffers.has(buf)){buffers.add(buf);geometryBytes+=buf.byteLength}}})
 }
 console.log(JSON.stringify({ms:performance.now()-t,groups,meshes,triangles,materials:materials.size,geometryBytes}));process.exit(0)
}
const data={method:"Interleaved fresh Node processes on this machine. All authored city additions created; same object list, excluding only the museum in baseline. Unmerged geometry cost, not GPU frame time or physical phone spec.",node:process.version,trials:[]};
for(let i=0;i<3;i++)for(const mode of i%2?['with','without']:['without','with']){
 const r=spawnSync(process.execPath,[import.meta.filename,'--trial',mode],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);
 data.trials.push({mode,...JSON.parse(r.stdout)})
}
console.log(JSON.stringify(data,null,2))
