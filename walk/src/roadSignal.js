import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Mip-filtered LED pictograms. Timing is still owned by the crossing clock.
// A dim field keeps colour legible when the icon spans only a few pixels.
function lensMask(walk) {
  const n=128, data=new Uint8Array(n*n*4)
  const strokes=walk ? [
    [.055,.30,-.07,-.10,.103], [.05,.23,-.22,.12,.059],[-.22,.12,-.31,-.08,.05],
    [.06,.23,.2,.055,.052],[.2,.055,.37,.025,.05],
    [-.07,-.10,-.19,-.33,.073],[-.19,-.33,-.40,-.54,.068],
    [-.06,-.10,.17,-.3,.071],[.17,-.3,.285,-.6,.066],
  ] : [
    [0,.29,0,-.16,.13],[-.19,.255,.19,.255,.058],
    ...[-1,1].flatMap(k=>[[.19*k,.25,.225*k,-.085,.052],[.082*k,-.1,.10*k,-.61,.067]])
  ]
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const x=(2*i+1)/n-1,y=(2*j+1)/n-1
    let hit=Math.hypot(x-(walk ? .12 : 0),y-.54)<.126
    for(const [a,b,c,d,r] of strokes){
      const u=c-a,v=d-b,f=Math.min(1,Math.max(0,((x-a)*u+(y-b)*v)/(u*u+v*v)))
      if((x-a-f*u)**2+(y-b-f*v)**2<r*r)hit=true
    }
    const glow=hit ? 255 : 18+20*y*y
    const value=glow*((i%4===0 || j%4===0) ? .68 : 1)
    data.set([value,value,value,255],(i+j*n)*4)
  }
  const map=new T.DataTexture(data,n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

export function pedestrianHead() {
  const pieces=[]
  function add(g,color,y,z=0,x=0){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    g.translate(x,y,z)
    const rgb=new Float32Array(g.attributes.position.count*3),shade=new T.Color(color)
    for(let i=0;i<rgb.length;i+=3)shade.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    pieces.push(g)
  }
  const post=(r,R,h)=>new T.CylinderGeometry(r,R,h,16)
  add(post(.032,.041,1.79),0x75766e,.84)
  add(post(.062,.085,.23),0x383938,.13)
  add(post(.072,.073,.026),0x67675e,.25)
  add(post(.045,.05,.12),0x343735,1.66)
  add(new RoundedBoxGeometry(.26,.49,.164,2,.023),0x303632,1.94)
  add(new RoundedBoxGeometry(.246,.475,.019,1,.009),0x1c2121,1.94,.084)
  for(const y of [2.055,1.822]){
    add(post(.096,.094,.014).rotateX(Math.PI/2),0x454843,y,.098)
    add(post(.087,.087,.014).rotateX(Math.PI/2),0x171919,y,.107)
    add(new T.CylinderGeometry(.091,.092,.078,24,1,true,Math.PI*.5,Math.PI).rotateX(Math.PI/2),
      0x232727,y,.151)
    for(const x of [-.104,.104])for(const h of [-.090,.090])
      add(new T.CylinderGeometry(.005,.005,.005,6).rotateX(Math.PI/2),0x78776f,y+h,.095,x)
  }
  const body=mergeGeometries(pieces)
  const casing=new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.15,side:T.DoubleSide})
  const lens=new T.CircleGeometry(.080,40)
  const lights=[0xff3221,0x46f989].map((color,i)=>new T.MeshStandardMaterial({
    color:0x202729,roughness:.33,emissive:color,emissiveMap:lensMask(i===1)
  }))
  return holder=>{
    const hardware=new T.Mesh(body,casing)
    hardware.receiveShadow=hardware.castShadow=true
    holder.add(hardware)
    return lights.map((material,i)=>{
      const lamp=new T.Mesh(lens,material)
      lamp.position.set(0,2.055-i*.233,.115)
      holder.add(lamp)
      return lamp
    })
  }
}
