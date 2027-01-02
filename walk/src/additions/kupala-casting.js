import * as T from 'three'
import {bindBank} from '../minskMaterials.js'

// Lofts above the granite top. Each loop is height, half-width, depth, x, z.
function sections(rows,n,shape=()=>0){
 return loft(rows.map(([h,w,d,c=0,f=0])=>Array.from({length:n},(_,i)=>{
   const t=i*Math.PI*2/n,k=1+shape(t,h)
   return [c+Math.sin(t)*w*k,h,f+Math.cos(t)*d*k]
 })))
}
function loft(rows){
 const p=[],idx=[],n=rows[0].length
 for(const [j,row] of rows.entries()){
  for(let i=0;i<n;i++){
   p.push(...row[i])
   const a=j*n+i,b=j*n+(i+1)%n
   if(j)idx.push(a-n,b-n,a,a,b-n,b)
  }
 }
 for(let i=1;i<n-1;i++){
  const end=(rows.length-1)*n
  idx.push(0,i+1,i,end,end+i,end+i+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
// Run the plate across the granite. Include every change of slope in the
// underside so no triangle bridges a valley, even underneath the shoes.
function shoePlate(outline,offset){
 const cuts=[-.536,-.521,-.488,-.438,-.37,-.28,-.16,0,.16,.28,.37,.438,.488,.521,.536]
 for(const [u] of outline)if(Math.abs(u)<.536&&!cuts.includes(u))cuts.push(u)
 return loft(cuts.sort((a,b)=>a-b).map(u=>{
   const i=outline.findIndex(([v])=>v>=u)
   const [a,ha]=outline[i-1],[b,hb]=outline[i]
   const base=offset+ha+(hb-ha)*(u-a)/(b-a)
   const span=.419*Math.cbrt(1-Math.abs(u/.54)**3)
   const front=.038+span,back=.038-span
   return [[u,base,back],[u,.054,back],[u,.068,back+.012],[u,.072,back+.022],
    [u,.072,front-.022],[u,.068,front-.012],[u,.054,front],[u,base,front]]
 }))
}

// Cross sections from heel to toe. The medial waist narrows at the arch,
// then opens at the ball before rounding toward the big toe.
function shoe(add,s,f,bronze,crease){
 const yaw=s*(s<0?.094:.165),sn=Math.sin(yaw),cs=Math.cos(yaw)
 const point=(u,h,v)=>[s*.21+cs*u+sn*v,h,f+cs*v-sn*u]
 // depth, half breadth, lateral offset, sole bottom, crown
 const last=[
  [-.146,.03,0,.105,.181],[-.139,.067,0,.105,.224],[-.115,.094,0,.105,.257],
  [-.074,.104,0,.105,.274],[.021,.099,.002,.105,.292],[.056,.094,.009,.103,.287],
  [.092,.092,.014,.096,.263],[.135,.101,.009,.081,.234],[.175,.114,.003,.072,.209],
  [.202,.122,0,.072,.187],[.216,.124,0,.072,.193],[.238,.125,-.002,.072,.177],
  [.25,.124,-.003,.072,.182],[.285,.119,-.008,.072,.171],[.316,.108,-.012,.074,.167],
  [.342,.091,-.017,.077,.161],[.36,.063,-.021,.081,.151],[.371,.032,-.024,.086,.138],
  [.374,.011,-.024,.089,.127]]
 function sole(rows){
  add(loft(rows.map(([v,w,c,b,h])=>[
   [.92,b],[1,b+.006],[1,h-.006],[.94,h],[-.94,h],[-1,h-.006],[-1,b+.006],[-.92,b]
  ].map(([k,y])=>point(s*c+w*k,y,v)))),crease)
 }
 sole([[-.14,.032],[-.128,.074],[-.092,.096],[.016,.093],[.027,.083]]
  .map(([v,w])=>[v,w,0,.072,.109]))
 sole(last.map(([v,w,c,b])=>[v,w,c,b,b+.029]))
 add(loft(last.map(([v,w,c,b,h])=>{
   const base=b+.026
   const row=[ [.84,0],[.925,.12],[.937,.3],[.86,.54],[.72,.74],[.49,.90],[.25,.973],
    [0,1],[-.25,.973],[-.49,.90],[-.72,.74],[-.86,.54],[-.937,.3],[-.925,.12],[-.84,0] ]
   return row.map(([k,t])=>point(s*c+w*(k-s*.09*t),base+(h-base)*t,v))
 })),bronze)
}
// A single bent sheet with closed, stitched edges. Normals follow the
// drape even as it wraps around the back of the shoulders.
function cloth(rows,steps,thickness,pleat){
 const points=[],indices=[],stride=steps+1
 for(const [j,row] of rows.entries()){
  const spline=new T.CatmullRomCurve3(row.map(q=>new T.Vector3(...q)))
  for(let i=0;i<=steps;i++){
   const p=spline.getPoint(i/steps)
   const tangent=spline.getTangent(i/steps)
   const relief=pleat(i/steps,j/(rows.length-1))
   p.x+=tangent.z*relief;p.z-=tangent.x*relief
   points.push(p)
  }
 }
 const n=points.length,positions=new Float32Array(n*6)
 const stitch=(a,b)=>indices.push(a,a+n,b,b,a+n,b+n)
 for(let k=0;k<n;k++){
  const i=k%stride,j=Math.floor(k/stride),pt=points[k]
  const across=points[i===steps?k:k+1].clone().sub(points[i?k-1:k])
  const up=points[j===rows.length-1?k:k+stride].clone().sub(points[j?k-stride:k])
  const normal=across.cross(up).normalize().multiplyScalar(thickness*.5)
  pt.clone().add(normal).toArray(positions,3*k)
  pt.clone().sub(normal).toArray(positions,3*(k+n))
  if(i&&j){
   const a=k-stride-1,b=k-stride,c=k-1
   indices.push(a,b,c,c,b,k,n+a,n+c,n+b,n+c,n+k,n+b)
  }
  if(i&&!j)stitch(k-1,k)
  if(i&&j===rows.length-1)stitch(k,k-1)
  if(j&&!i)stitch(k,k-stride)
  if(j&&i===steps)stitch(k-stride,k)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

// Stagger the hem across the calves. The front corners turn inward beneath
// the elbows. Both faces of the mantle share the same curved lower edge.
export function mantle(){
 const rows=[
  [[-.456,.89,.084],[-.508,.888,-.114],[-.437,.838,-.315],[-.2,.821,-.377],[.09,.808,-.395],[.363,.833,-.345],[.533,.881,-.24],[.58,.918,-.054],[.526,.95,.067]],
  [[-.471,.974,.093],[-.527,.969,-.11],[-.451,.921,-.305],[-.205,.9,-.386],[.106,.887,-.404],[.381,.91,-.356],[.55,.953,-.242],[.597,.991,-.047],[.539,1.02,.08]],
  [[-.535,1.33,.139],[-.585,1.285,-.084],[-.475,1.28,-.323],[-.231,1.25,-.405],[.125,1.24,-.427],[.396,1.26,-.39],[.604,1.286,-.252],[.652,1.315,-.02],[.57,1.34,.147]],
  [[-.598,1.7,.255],[-.644,1.693,-.04],[-.501,1.684,-.346],[-.222,1.671,-.458],[.114,1.67,-.462],[.423,1.68,-.371],[.636,1.693,-.221],[.68,1.713,.02],[.552,1.742,.224]],
  [[-.616,2.064,.275],[-.688,2.06,.004],[-.5,2.051,-.298],[-.237,2.051,-.407],[.07,2.05,-.412],[.392,2.05,-.317],[.607,2.05,-.157],[.645,2.059,.084],[.51,2.079,.278]],
  [[-.439,2.359,.208],[-.532,2.355,.039],[-.422,2.36,-.199],[-.208,2.365,-.266],[.042,2.362,-.294],[.261,2.36,-.251],[.462,2.35,-.151],[.501,2.348,.054],[.417,2.359,.193]],
  [[-.23,2.474,.136],[-.321,2.467,.037],[-.214,2.479,-.139],[-.117,2.49,-.197],[.02,2.494,-.196],[.166,2.48,-.184],[.292,2.473,-.081],[.306,2.469,.046],[.229,2.477,.144]]
 ]
 for(const row of rows.slice(0,2))for(const point of row)point[1]-=.068
 return cloth(rows,64,.054,(t,h)=>(.033-.021*h)*(Math.sin(35*t+1.2*h)+.41*Math.sin(61*t-2*h)))
}

export function casting({part,x,Y,z,bronze,coat,crease,outline,y}){
 const light=bronze,hair=0x42473e
 const add=(g,c)=>part(g,c,x,Y,z)
 const oval=(c,u,h,v,w,r,d,rz=0)=>part(new T.SphereGeometry(1,16,10).scale(w,r,d),c,x+u,Y+h,z+v,0,0,rz)
 function cord(c,r,points){
   const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
   add(new T.TubeGeometry(path,Math.max(8,points.length*3),r,6,false),c)
 }
 add(shoePlate(outline,y-Y),crease)
 for(const s of [-1,1]){
  const f=s<0?.018:-.11
  shoe(add,s,f,bronze,crease)
  add(sections([[.183,.13,.152,s*.21,f],[.22,.143,.157,s*.21,f+.016],
   [.265,.124,.143,s*.21,f],[.31,.136,.149,s*.21,f],[.36,.12,.134,s*.211,f],
   [.59,.142,.164,s*.21,f-.02],[.74,.134,.152,s*.216,f+.014],[.81,.147,.171,s*.215,f+.035],
   [.87,.16,.177,s*.21,f+.042],[1.03,.173,.199,s*.193,f+.033],
   [1.32,.193,.21,s*.17,f*.42],[1.53,.19,.21,s*.17,0]],26,
   (t,y)=>.043*Math.sin(t*6+s*y*2.3)+.021*Math.sin(t*9+y*5)),bronze)
  cord(light,.012,[[s*.21,.235,f+.157],[s*.214,.56,f+.144],[s*.21,.85,f+.22],[s*.19,1.24,f+.228]])
 }
 // Shallow diagonal folds on the tunic follow its surface. Detached
 // tubular trim at the hip caused an artificial line in the grip view.
 const waist=[[1.26,.438,.306,0,.027],[1.30,.45,.314,0,.027],[1.44,.431,.312,0,.03],
  [1.64,.398,.269,0,.031],[1.71,.387,.264,0,.04],[1.75,.388,.285,0,.04],
  [1.81,.358,.25,0,.04],[1.94,.393,.265,0,.035],[2.19,.45,.304,0,.021],
  [2.36,.505,.294,0,0],[2.425,.471,.272,0,0],[2.47,.303,.226,0,.018],
  [2.5,.206,.182,0,.02]]
 const tunic=[waist[0]]
 for(let i=1;i<waist.length;i++){
  const steps=i<5?6:1
  for(let k=1;k<=steps;k++)tunic.push(waist[i].map((v,j)=>T.MathUtils.lerp(waist[i-1][j],v,k/steps)))
 }
 add(sections(tunic,48,(t,h)=>{
  const a=Math.atan2(Math.sin(t),Math.cos(t))
  const q=(h-1.393+.113*a-.087*a*a)/.048
  const drape=.083*Math.exp(-((a+.35)**2)/.63)*(Math.exp(-q*q)-.7*Math.exp(-((q-1.5)**2)))
  return drape+.024*Math.sin(8*t+3*h)+.021*Math.sin(14*t-7*h)
 }),bronze)
 add(mantle(),coat)
 // Broad lapel lying over the upper arm, rolled out near the neck.
 add(cloth([
  [[-.729,1.738,.406],[-.619,1.769,.466],[-.516,1.804,.402],[-.415,1.851,.289]],
  [[-.749,1.818,.342],[-.613,1.856,.437],[-.504,1.879,.349],[-.348,1.913,.294]],
  [[-.734,2.028,.238],[-.557,2.032,.354],[-.414,2.048,.333],[-.238,2.081,.331]],
  [[-.649,2.25,.19],[-.471,2.253,.302],[-.304,2.26,.327],[-.144,2.277,.353]],
  [[-.477,2.432,.052],[-.354,2.434,.236],[-.219,2.416,.31],[-.083,2.424,.329]],
  [[-.29,2.49,.03],[-.219,2.515,.159],[-.116,2.491,.232],[-.061,2.485,.245]]
 ],20,.044,(t,h)=>.012*Math.sin(11*t-2*h)),coat)
 cord(light,.021,[[-.182,2.426,.173],[-.037,2.38,.305],[.169,2.409,.225]])
 for(const side of [-1,1]){
  add(cloth([
   [[.042*side,2.433,.284],[.155*side,2.399,.319],[.338*side,2.411,.267]],
   [[.054*side,2.478,.254],[.164*side,2.484,.293],[.295*side,2.459,.22]],
   [[.088*side,2.52,.204],[.164*side,2.556,.204],[.24*side,2.546,.116]]
  ],12,.028,(t,h)=>.006*Math.sin(7*t+h)),coat)
 }
 add(sections([[2.43,.19,.18,0,.029],[2.56,.154,.148,0,.016],[2.77,.15,.16,0,.023]],24),bronze)
 // Raised collar and open neck of the cloak.
 add(sections([[2.4,.271,.225,0,.039],[2.515,.232,.195,0,.041],[2.578,.202,.177,0,.016]],26),coat)
 cord(crease,.017,[[-.188,2.556,.108],[0,2.504,.235],[.184,2.551,.109]])
 // Brow, temples, eye sockets, cheekbones and jaw.
 const rows=[]
 const profile=[[2.649,.074,.136,.075],[2.685,.127,.177,.067],[2.764,.173,.192,.045],
  [2.856,.194,.21,.028],[2.961,.205,.205,.019],[3.065,.204,.203,.017],
  [3.136,.19,.19,.014],[3.2,.133,.139,.018],[3.237,.045,.07,.012]]
 for(let j=1;j<profile.length;j++)for(let k=0;k<(j===profile.length-1?5:4);k++){
   const [h,w,d,f]=profile[j].map((n,i)=>profile[j-1][i]+(n-profile[j-1][i])*k/4)
   rows.push([h,w,d,0,f])
 }
 const bulge=(x,w)=>Math.exp(-(x*x)/(w*w))
 add(sections(rows,52,(a,h)=>{
   const t=Math.min(a,2*Math.PI-a)
   return bulge(t-.395,.27)*(.142*bulge(h-2.981,.035)-.17*bulge(h-2.931,.032))
    +.084*bulge(t-.59,.29)*bulge(h-2.866,.05)+.07*bulge(t,.3)*bulge(h-2.694,.038)
 }),bronze)
 for(const s of [-1,1]){
   oval(bronze,s*.196,2.88,.006,.036,.073,.05,-s*.16)
   oval(crease,s*.078,2.929,.19,.046,.013,.015,-s*.065)
   cord(light,.013,[[s*.018,2.965,.222],[s*.08,2.994,.222],[s*.145,2.982,.157]])
   cord(hair,.017,[[0,2.818,.241],[s*.051,2.814,.233],[s*.099,2.787,.205]])
 }
 add(sections([[2.834,.037,.026,0,.235],[2.855,.046,.049,0,.247],[2.894,.033,.048,0,.228],
   [2.962,.025,.032,0,.212],[3.008,.021,.022,0,.205]],12),light)
 cord(crease,.009,[[-.076,2.765,.223],[0,2.77,.245],[.069,2.766,.222]])
 oval(hair,0,3.101,-.034,.21,.158,.204)
 for(let i=-4;i<=4;i++){
   const a=i*.038,r=Math.sqrt(1-(a/.218)**2)
   cord(i%3?hair:bronze,.026,[[a,3.106+r*.013,.186*r],[a-.036,3.103+r*.124,.101*r],
    [a-.014,3.112+r*.143,-.028],[a+.027,3.075+r*.097,-.16*r]])
 }
}
export function finishCasting(m,isRock){
 m.metalness=isRock?.01:.37
 m.roughness=isRock?.89:.58
 if(isRock)m.color.setHex(0xb69e93)
 else m.color.multiplyScalar(1.4)
 // Local variations remain stable when the raster map recentres.
 m.customProgramCacheKey=()=>isRock?'kupala-granite-v1':'kupala-oxide-v1'
 m.onBeforeCompile=s=>{
  if(isRock)bindBank(s)
  s.vertexShader='varying vec3 castP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncastP=position;')
  s.fragmentShader=`
    varying vec3 castP;
    float ksHash(vec3 a){
      vec3 p=fract(a*.1031);p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float ksNoise(vec3 q){
      vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
      vec2 st=vec2(0.,1.);
      return mix(mix(mix(ksHash(i),ksHash(i+st.yxx),f.x),mix(ksHash(i+st.xyx),ksHash(i+st.yyx),f.x),f.y),
       mix(mix(ksHash(i+st.xxy),ksHash(i+st.yxy),f.x),mix(ksHash(i+st.xyy),ksHash(i+1.),f.x),f.y),f.z);
    }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 pCast=castP-vec3(628.29567,0.,139.93949);
      float relief=ksNoise(pCast*4.5)*.60+ksNoise(pCast*13.)*.28+ksNoise(pCast*39.)*.12;
      float fleck=(ksNoise(pCast*148.)-.5)*(1.-smoothstep(.006,.035,length(fwidth(pCast))));
      ${isRock?`
        vec3 planeNormal=abs(normalize(cross(dFdx(pCast),dFdy(pCast))));
        vec2 plane=planeNormal.y>.65?pCast.xz:(planeNormal.x>.65?pCast.zy:pCast.xy);
        vec3 aggregate=mwStone(plane*1.95);
        diffuseColor.rgb*=mix(vec3(.68,.62,.57),vec3(1.34,1.27,1.23),relief)
          *max(vec3(.28),aggregate*1.47-.47)*(1.+fleck*.96);
        float line=pCast.x+.029*(relief-.5)+.037*pCast.y;
        float seam=abs(fract(line*1.31+.28)-.5);
        diffuseColor.rgb*=1.-.49*(1.-smoothstep(.003,.011+fwidth(line)*.56,seam));
      `:`
        diffuseColor.rgb*=mix(vec3(.69,.59,.47),vec3(1.22,1.51,1.49),smoothstep(.19,.77,relief))*(1.+fleck*.55);
      `}
    `)
 }
}
