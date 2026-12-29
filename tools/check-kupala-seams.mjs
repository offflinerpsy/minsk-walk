// Only read route data in the supplied neighbour checkouts. Neither is imported into the application.
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {surface,walkStep,pass,wet} from '../src/geo.js';
import {path} from '../src/additions/kupala-crossing-logic.js';
import osm from '../data/kupala-crossing-osm.json' with {type:'json'};
const args=process.argv.slice(2);if(args.length!==2)throw Error('Provide isolated circus and park source checkouts');
const snap=mkdtempSync(join(tmpdir(),'mwcrossing-seam-'));const records=[];
try{
for(const [i,branch,key] of [[0,'circus',1],[1,'kupala-park',-1]]){
 const parent=resolve(args[i]), rel='data/'+branch+'-walk.json',local=join(snap,branch+'.json');copyFileSync(join(parent,rel),local);
 const raw=readFileSync(local),adj=JSON.parse(raw).path,our=i?path.at(-1):path[0],distance=Math.hypot(our[0]-adj[0][0],our[1]-adj[0][1]);assert.ok(distance<.001);
 const id=i?378828710:13395050950,coord=osm.nodes[id],foot=surface(...our),other=surface(...adj[0]);assert.ok(Math.abs(foot-other)<.001);
 // Split walk, around the join; reverse start/start joins as required. At the
 // circus both routes share some pavement and then fork; do not invent a link.
 const side=i?path[path.length-2]:path[1],far=adj[1];
 let probes=0,worst=0;for(const poly of [[side,our,adj[0],far],[far,adj[0],our,side]]){let prev=poly[0],y=surface(...prev);for(let j=0;j<poly.length-1;j++){const a=poly[j],b=poly[j+1],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.05));for(let k=1;k<=n;k++){const next=a.map((x,s)=>x+(b[s]-x)*k/n),y1=walkStep(...prev,y,...next);assert.ok(y1!==null&&pass(...next)&&!wet(...next));worst=Math.max(worst,Math.abs(y1-y));probes++;y=y1;prev=next}}}
 const snapHash=createHash('sha256').update(raw).digest('hex'),tracked=execFileSync('git',['-C',parent,'status','--porcelain','--',rel],{encoding:'utf8'}).trim()==='';
 records.push({id,object:branch,side:'surface, level 0',scope:tracked?'committed neighbouring source':'working-tree snapshot; digest pins the exact route; not an accepted neighbour',file:rel,snapshotSHA256:snapHash,neighbourCommittedHEAD:tracked?execFileSync('git',['-C',parent,'rev-parse','HEAD'],{encoding:'utf8'}).trim():null,wgs84:coord.wgs84,our,neighbour:adj[0],floor:foot,deltaXZmm:distance*1000,deltaFloorMm:Math.abs(foot-other)*1000,forwardAndReverse:probes,maximumStepM:worst});
}
console.log(JSON.stringify(records,null,2));}finally{rmSync(snap,{recursive:true,force:true})}
