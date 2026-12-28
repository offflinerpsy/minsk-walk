// Project actual window vertices through the final WebGL matrices and compare
// the resulting viewport rectangles with the CSS bounds measured by Chromium.
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {city,ground} from '../src/geo.js'
import {neighbourElevation} from '../src/bogdanovichDetails.js'
const file=process.argv.slice(2);if(!file.length)throw Error('Pass final webgl browser JSON trace(s)')
const b=city.buildings.find(b=>b[0]===25327515),r=b[1][0];let g
for(let j=0;j+3<r.length;j+=2){
 const [x,z,X,Z]=r.slice(j,j+4),w=Math.hypot(X-x,Z-z),h=neighbourElevation(b[0],w,(X-x)/w,(Z-z)/w)
 if(!h?.getObjectByName('9a-perforated-gable'))continue
 h.position.set((x+X)/2,ground(b.cx,b.cz),(z+Z)/2);h.rotation.y=Math.atan2(Z-z,x-X);h.updateMatrixWorld(true);g=h;break
}
if(!g)throw Error('No 9A gable')
const out=[]
for(const f of file){const d=JSON.parse(readFileSync(f,'utf8'));if(!d.success||d.renderer!=='webgl')throw Error('Expected completed live-renderer trace')
 for(const row of d.runs.filter(r=>[1,7].includes(+r.angle))){const a=row.toolbar;if(!a)throw Error('Trace lacks DOM bounds')
  const [x,y,w,h]=row.stage;const vp=new T.Matrix4().fromArray(row.projectionMatrix).multiply(new T.Matrix4().fromArray(row.viewMatrix)),wins=[]
  for(let bay=1;bay<=4;bay++){let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity
   for(const m of g.children.filter(m=>m.name.startsWith('9a-window-')&&m.userData.bay===bay)){
    const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){
     const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).applyMatrix4(vp)
     const X=x+(1+v.x)*w/2,Y=y+(1-v.y)*h/2;lo=Math.min(lo,X);hi=Math.max(hi,X);top=Math.min(top,Y);bottom=Math.max(bottom,Y)
    }
   }
   if(!Number.isFinite(lo)||lo< -1e-3||hi>x+w+1e-3||top<y||bottom>y+h)throw Error('Window outside capture: '+JSON.stringify({bay,lo,hi,top,bottom}))
   const gap=Math.max(lo-a.right,a.left-hi);if(gap<=0)throw Error('Tool strip overlaps a window in X')
   const round=n=>Math.round(n*100)/100;wins.push({bay,x:[round(lo),round(hi)],y:[round(top),round(bottom)],edgeGapPx:round(gap)})
  }
  out.push({screen:[d.width,d.height],angle:+row.angle,phase:row.phase,tools:a,windows:wins,minHorizontalGapPx:Math.min(...wins.map(q=>q.edgeGapPx))})
 }
}
console.log(JSON.stringify(out,null,2))
