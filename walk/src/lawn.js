import * as T from 'three'
import { rand } from './geo.js'
import { roadHeight } from './curbs.js'

// Read the finished map including paths, river cutouts and stairwells.
export function lawnPixel(data, i) {
  const g = data[i+1]
  return data[i+3] > 245 && g > 1.085*data[i] && g > 1.44*data[i+2] && g > 54
}

function tuftGeometry() {
  const positions = [], colors = [], normals = [], random = rand(4920)
  for (let i=0;i<9;i++) {
    const a=i*2.4, c=Math.cos(a), s=Math.sin(a)
    const radius=.07*random(), reach=.018+.058*random(), h=.044+.066*random()
    const base = random()*.28+.46
    for (const side of [-1,1,0]) {
      const tip = side===0, d=radius+(tip?reach:0), w=side*.011
      positions.push(c*d-s*w,tip?h:-.008,s*d+c*w)
      normals.push(.4*c,.92,.4*s)
      const k = tip ? 1.12+random()*.6 : base
      colors.push(k, k, k*.91)
    }
  }
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}

export function lawnEdges(scene, patch, anchor, small) {
  const g=tuftGeometry(), time={value:0}
  const bins = small ? 48 : 57, spacing = small ? .19 : .16
  const roots=new T.InstancedBufferAttribute(new Float32Array(4*(bins*2+1)**2),4)
  roots.setUsage(T.DynamicDrawUsage)
  g.setAttribute('root',roots)
  const material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze=time
    shader.vertexShader = 'uniform float breeze; attribute vec4 root;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `
        float turn=fract(root.w*117.3)*6.283;
        float cs=cos(turn),sn=sin(turn);
        float fade=1.-smoothstep(5.6,7.4,length(cameraPosition.xz-root.xz));
        float wave=sin(dot(root.xz,vec2(.9,.47))+breeze*1.7);
        vec3 transformed=position;
        transformed.xz=mat2(cs,sn,-sn,cs)*position.xz;
        transformed.y*=.65+fract(root.w*73.)*.72;
        transformed.xz+=max(0.,position.y)*vec2(.18,.07)*wave;
        transformed=transformed*fade+root.xyz;
        vColor.rgb*=mix(vec3(.139,.223,.057),vec3(.322,.378,.094),fract(root.w*11.2))*root.w;
      `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;')
  }
  const blades = new T.Mesh(g,material)
  blades.name = 'Cut grass • near field'
  blades.receiveShadow = true
  blades.frustumCulled = false
  blades.visible = false
  scene.add(blades)
  // Scattered clover patches share the lawn mask. Derive the location,
  // blossom height and colour from the world grid, never from camera time.
  const blossoms=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshLambertMaterial(),small?190:320)
  const stem=new T.Object3D(), tint=new T.Color()
  blossoms.name='Clover • spring clusters'
  blossoms.frustumCulled=false
  blossoms.receiveShadow=true
  blossoms.count=0
  blossoms.visible=false
  scene.add(blossoms)
  let ax,az,lastX,lastZ,sampleX,sampleZ,data
  const scale=patch.canvas.width/256, size=48*scale
  return (t,{x,y,z}) => {
    time.value=t
    if (Math.abs(y-roadHeight(x,z))>11 || Math.max(Math.abs(x-anchor.x),Math.abs(z+anchor.y))>99) {
      blossoms.visible=blades.visible=false
      return
    }
    if (ax!==anchor.x || az!==anchor.y || Math.max(Math.abs(x-sampleX),Math.abs(z-sampleZ))>11) {
      ax=anchor.x
      az=anchor.y
      sampleX=Math.round(x)
      sampleZ=Math.round(z)
      data=patch.getImageData((sampleX-24-ax+128)*scale,(sampleZ-24+az+128)*scale,size,size).data
      lastX=undefined
    }
    if (lastX!==undefined && Math.max(Math.abs(x-lastX),Math.abs(z-lastZ))<.93) {
      blossoms.visible=blossoms.count>0
      blades.visible=g.instanceCount>0
      return
    }
    lastX=x
    lastZ=z
    let count=0,flowers=0
    const cx=Math.round(x/spacing),cz=Math.round(z/spacing)
    for (let j=cz-bins;j<=cz+bins;j++) for (let i=cx-bins;i<=cx+bins;i++) {
      let seed=Math.imul(i,73856093)^Math.imul(j,19349663)
      seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
      const a=(i+((seed&1023)/1024-.5)*1.22)*spacing
      const b=(j+(((seed>>>10)&1023)/1024-.5)*1.22)*spacing
      if ((a-x)**2+(b-z)**2>8.8**2) continue
      const k=4*(Math.floor((a-sampleX+24)*scale)+size*Math.floor((b-sampleZ+24)*scale))
      if (!lawnPixel(data,k) || !lawnPixel(data,k-4) || !lawnPixel(data,k+4)
        || !lawnPixel(data,k-size*4) || !lawnPixel(data,k+size*4)) continue
      const shade=(.70+.48*(seed>>>20)/4096)*(data[k+1]/153)**2
      const floor=roadHeight(a,b)
      roots.setXYZW(count++,a,floor,b,shade)
      const patchiness=Math.sin(1.68*a+.44*b)+Math.cos(2.33*b-1.23*a)
      if(patchiness>1.41 && (seed&7)<3 && flowers<blossoms.instanceMatrix.count){
        const fade=Math.min(1,Math.max(0,(7.45-Math.hypot(a-x,b-z))/1.75))
        const size=fade*(.011+.00055*((seed>>>11)&15))
        if(!size)continue
        stem.position.set(a,floor+(.043+.04*shade)*fade,b)
        stem.rotation.y=(seed&127)*.052
        stem.scale.set(size,size*.86,size)
        stem.updateMatrix()
        blossoms.setMatrixAt(flowers,stem.matrix)
        blossoms.setColorAt(flowers++,tint.set((seed&16)?0xefe7d9:0xe3cfd7).multiplyScalar(shade))
      }
    }
    blossoms.count=flowers
    blossoms.visible=flowers>0
    if(flowers)blossoms.instanceColor.needsUpdate=blossoms.instanceMatrix.needsUpdate=true
    blades.visible=count>0
    g.instanceCount=count
    if (count) {
      roots.clearUpdateRanges()
      roots.addUpdateRange(0,4*count)
      roots.needsUpdate=true
    }
  }
}
