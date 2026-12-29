import {pathToFileURL} from 'node:url';
const dir=process.argv[2],st=0.05;
const imp=(p)=>import(pathToFileURL(dir+'/'+p));
const geo=await imp('src/geo.js'),T=await imp('node_modules/three/build/three.module.js'),{createTradeUnions,at}=await imp('src/additions/trade-unions.js');
let g=createTradeUnions();g.position.y=geo.ground(g.position.x,g.position.z);g.updateMatrixWorld(true);
let t=[];g.traverse(o=>{if(/^continuous step /.test(o.name))t.push(o)});if(t.length!==8)throw Error('steps='+t.length);
const ray=new T.Raycaster(),P=new T.Vector3(),down=new T.Vector3(0,-1,0);let rows=[];
for(const u of [-19,-16,-10,-4,0,4,10,16,19]){
let [x,z]=at(u,10),y=geo.surface(x,z),inside=0,eyes=0,blocked=0,target=null,max=0;
for(let j=1;j<=220;j++){
 const v=10-st*j,[X,Z]=at(u,v),Y=geo.walkStep(x,z,y,X,Z);if(Y===null){blocked++;break;}
 x=X;z=Z;y=Y;ray.set(P.set(x,100,z),down);let top=ray.intersectObjects(t,false)[0]?.point.y;
 if(Number.isFinite(top)){if(y<top-0.0001)inside++;if(y+1.77<top-.0001)eyes++;max=Math.max(max,top-y);if(j===185)target={x,z,y,eye:y+1.77,step:top,distance:y+1.77-top};}
}rows.push({u,inside,eyes,blocked,max,target});}
console.log(JSON.stringify(rows,null,1));
