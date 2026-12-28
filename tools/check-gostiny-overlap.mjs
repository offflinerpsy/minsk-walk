import path from 'node:path';import fs from 'node:fs';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url'
const T=createRequire(pathToFileURL(path.resolve('package.json')))('three')
const {city,ground}=await import(pathToFileURL(path.resolve('src/geo.js')))
const {front}=await import(pathToFileURL(path.resolve('src/fronts.js')))
const {visitFor}=await import(pathToFileURL(path.resolve('src/visitData.js')))
const map=fs.readFileSync('src/blocks.js','utf8'),fp=map.match(/\[25387321,\s*\[([^\]]+)\]/)[1].split(',').map(Number),id=25387321,b=city.buildings.find(x=>x[0]===id),fr=front(id)
fr.position.set(fp[0],ground(b.cx,b.cz),fp[1]);fr.rotation.y=fp[2];fr.updateMatrixWorld(true)
const caps=fr.children.filter(n=>n.name==='gostiny-end-dome');if(caps.length!==2)throw new Error('Expected two domes')
const localCapCentres=caps.map(c=>c.position.clone())
// Use the actual signed x of each dome + actual positive depth of the corresponding
// major end projection; does not count intervening trees, labels, traffic or base shell.
const bay=(cx)=>fr.children.filter(o=>Math.abs(o.position.x-cx)<.08)
const v=(x,y,z)=>new T.Vector3(x,y,z)
for (const [i,s] of visitFor('gostiny-dvor').views.entries()){
 const o=fr.worldToLocal(v(s.pose[0],ground(s.pose[0],s.pose[1])+s.pose[2],s.pose[1]));
 const ordered=localCapCentres.slice().sort((a,b)=>a.distanceTo(o)-b.distanceTo(o));
 const [q,f]=ordered,op=fr.localToWorld(o.clone()),rc=new T.Raycaster(),nearB=bay(q.x);
 const farBay=bay(f.x).find(obj=>obj.scale.y>13&&obj.scale.z>1)
 if(!farBay){console.log('no far bay mesh');continue}
 farBay.geometry.computeBoundingBox()
 const L=farBay.geometry.boundingBox, farZ=farBay.position.z+L.max.z*farBay.scale.z, lo=farBay.position.y+L.min.y*farBay.scale.y, hi=farBay.position.y+L.max.y*farBay.scale.y;
 let N=0,hit=0,dome=0,nDome=0
 const check=(pt)=>{const wp=fr.localToWorld(pt.clone()),dr=wp.clone().sub(op);rc.set(op,dr.clone().normalize());rc.near=.005;rc.far=dr.length()-.01;return rc.intersectObjects(nearB,false).length>0}
 for(let x=-1.70;x<=1.70;x+=.17)for(let y=lo+.4;y<hi-.1;y+=.25){N++;if(check(v(f.x+x,y,farZ+.01)))hit++}
 // Sample the far cap's actual scattered indexed vertices, including its full silhouette,
 // but distinguish the test from coverage of visible screen pixels.
 const farCap=caps.find(c=>c.position.x===f.x),p=farCap.geometry.attributes.position;
 for(let j=0;j<p.count;j++){const w=farCap.position.clone().add(v(p.getX(j),p.getY(j),p.getZ(j)));nDome++;if(check(w))dome++}
 console.log(JSON.stringify({view:i+1,bayNearLocalX:q.x,bayFarLocalX:f.x,farBayFacePointsBehindNearEndProjection:hit,faceSampleCount:N,percent:Math.round(hit/N*1000)/10,farCapVerticesBehindNearEnd:dome,capVertexCount:nDome,limits:'ray intersections with actual near-end meshes only, not projected visible pixel area'}))
}
