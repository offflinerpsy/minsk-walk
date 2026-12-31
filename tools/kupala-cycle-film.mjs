// Live Three.js actors and signal heads at identical world coordinates, isolated from the distant city
// for a continuous 321-frame check. Full-city eye-level evidence is separate (cards and cycles/).
import {build} from 'esbuild'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'; import {join} from 'node:path';import {spawnSync} from 'node:child_process'
const dir=mkdtempSync(join(tmpdir(),'mw75-film-'));try{
const out=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';import {installKupala} from './src/additions/kupala-crossing.js';
import {at,length,signals,actors} from './src/additions/kupala-crossing-logic.js';import {crossingBase as floor} from './src/geo.js';
const size=[608,320],rend=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});rend.setSize(...size);rend.setPixelRatio(1);
const scene=new T.Scene();scene.background=new T.Color(0xd8e0e5);const sky=new T.HemisphereLight(0xfff6e9,0xaab5c5,2);scene.add(sky);
const sun=new T.DirectionalLight(0xfff1d9,2.4);sun.position.set(360,180,140);scene.add(sun);
function surface(s0,s1,n0,n1,c){const pts=[],ix=[],a=14,b=32;for(let i=0;i<=a;i++)for(let j=0;j<=b;j++){const [x,z]=at(s0+(s1-s0)*i/a,n0+(n1-n0)*j/b);pts.push(x,floor(x,z)-.004,z)}for(let i=0;i<a;i++)for(let j=0;j<b;j++){const k=i*(b+1)+j,l=k+b+1;ix.push(k,k+1,l,k+1,l+1,l)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ix);g.computeVertexNormals();scene.add(new T.Mesh(g,new T.MeshLambertMaterial({color:c,side:T.DoubleSide})))}
surface(-36,-6,-70,70,0x839a68);surface(-6,0,-70,70,0xc8bbac);surface(0,length,-70,70,0x505357);surface(length,length+7,-70,70,0xc8bbac);surface(length+7,length+55,-70,70,0x839a68);
const update=installKupala(scene,floor,true),camera=new T.PerspectiveCamera(47,size[0]/size[1],.1,250);
const eye=at(-18,-28),f=at(length*.52,.3);camera.position.set(eye[0],floor(...eye)+21,eye[1]);camera.lookAt(f[0],floor(...f)+.8,f[1]);
const frame=document.createElement('canvas');frame.width=608;frame.height=366;const c=frame.getContext('2d');window.capture=t=>{
 update(t,camera.position);rend.render(scene,camera);c.fillStyle='#19272c';c.fillRect(0,0,608,366);c.drawImage(rend.domElement,0,0);
 c.font='bold 14px sans-serif';c.fillStyle='#fff';const l=signals(t),st=l.enter?'ПЕШЕХОДАМ ЗЕЛЁНЫЙ':l.clear?'ПЕШЕХОДЫ ЗАВЕРШАЮТ ПЕРЕХОД':l.car?'МАШИНАМ ЗЕЛЁНЫЙ':l.amber?'МАШИНАМ ЖЁЛТЫЙ':'ОБЩИЙ ЗАЩИТНЫЙ ИНТЕРВАЛ';c.fillText('Цикл '+Math.min(2,1+Math.floor(t/80))+'/2   '+t.toFixed(1)+' с   '+st,10,338);c.font='12px sans-serif';c.fillStyle='#d8e1e6';c.fillText('Масштаб времени ×10. Изолированные модели сборки; длительность фаз условная.',10,357);
 return frame.toDataURL('image/jpeg',.86).split(',')[1]};
window.ready=true;`},bundle:true,minify:true,format:'iife',write:false})
const p=join(dir,'player.html');writeFileSync(p,'<body><script>'+out.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body>')
const r=spawnSync('python',['tools/kupala-cycle-film.py',process.argv[2],p],{stdio:'inherit'});if(r.status!==0)process.exitCode=1
}finally{rmSync(dir,{recursive:true,force:true})}
