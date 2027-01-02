import * as T from 'three'
import { clamp, rand } from './geo.js'

// One repeatable linear-data tile. R is the reflectance of the aggregate,
// GB are the central differences of its relief. A is a separate matted
// grass fibre layer. Wrapping every splat keeps mip levels seam-free.
export function streetTile() {
  const n = 512, mask = n - 1, random = rand(0xeff034), size = n * n
  const pixel = (x, y) => (x & mask) + (y & mask) * n
  const height = new Float32Array(size), data = new Uint8ClampedArray(size * 4)
  for (let i = 0; i < size; i++) {
    data[i * 4] = 72 + random() * 72
    data[i * 4 + 3] = 62 + random() * 60
    height[i] = random() * 0.23
  }
  // Angular, cleaved faces with a thin dark binder at their edges.
  for (let i = 0; i < 33000; i++) {
    const x = random()*n, y = random()*n, angle = random()*6.283
    const c = Math.cos(angle), s = Math.sin(angle), r = 1 + 3.7*random()**2
    const w = r*(.45 + .55*random()), tone = 65 + 158*random(), lift = .25 + .65*random()
    for (let j = Math.floor(y-r); j <= y+r; j++)
      for (let k = Math.floor(x-r); k <= x+r; k++) {
        const u = ((k-x)*c + (j-y)*s)/r, v = ((j-y)*c - (k-x)*s)/w
        const edge = Math.max(Math.abs(u), Math.abs(v), .73*Math.abs(u+v), .64*Math.abs(u-v))
        if (edge > 1) continue
        const a = pixel(k, j), bevel = Math.min(1, (1-edge)*4)
        data[a*4] = (tone + 15*v)*(.53 + .47*bevel)
        height[a] = lift*bevel
      }
  }
  // Curved, tapered, overlapping blades and their occluded roots, seen from above.
  for (let i = 0; i < 20000; i++) {
    const x = random()*n, y = random()*n, angle = random()*6.283
    const c = Math.cos(angle), s = Math.sin(angle), length = 6 + random()*18
    const bend = random()-.5, shade = 90+random()*128
    for (let j = 0; j < length; j++) {
      const t = j/length, d = bend*t*j
      const k = Math.round(x+c*j-s*d), l = Math.round(y+s*j+c*d)
      data[4*pixel(k,l)+3] = shade*(.49+.66*t)
      if (t < .58) data[4*pixel(k+Math.round(s),l-Math.round(c))+3] = shade*.67
    }
  }
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = 4*pixel(x,y)
    data[i+1] = 128 + 121*(height[pixel(x-1,y)]-height[pixel(x+1,y)])
    data[i+2] = 128 + 121*(height[pixel(x,y-1)]-height[pixel(x,y+1)])
  }
  const tile = new T.DataTexture(new Uint8Array(data.buffer), n, n)
  tile.name = 'Crushed granite / cut grass'
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.anisotropy = 4
  tile.generateMipmaps = tile.needsUpdate = true
  return tile
}

// Paint in actual carriageway space, before the road paint and staircase
// cutouts. The seed is independent of culling order and camera position.
export function wheelWear(c, roads, x, z, radius) {
  c.save()
  c.lineCap = 'butt'
  const stroke = (width, color) => {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  for (const [kind, width, bridge, path, name, lanes] of roads) {
    if (kind < 2 || bridge || width < 3) continue
    const count = clamp(lanes || Math.round(width/3.45), 1, 8), span = width/count
    const limit = radius + width/2
    for (let i=2; i<path.length; i+=2) {
      const a=path[i-2], b=path[i-1], X=path[i], Z=path[i+1]
      if (Math.min(a,X)>x+limit || Math.max(a,X)<x-limit ||
          Math.min(b,Z)>z+limit || Math.max(b,Z)<z-limit) continue
      const len=Math.hypot(X-a,Z-b)
      if (len<1.2) continue
      const u=(X-a)/len, v=(Z-b)/len
      const random = rand(Math.imul(Math.round(a*10), 278921) ^ Math.imul(Math.round(b*10), 70237) ^ i)
      c.save()
      c.transform(u,v,-v,u,a,b)
      // Oil-darkened margin, more pronounced along the gutter.
      for (const sign of [-1,1]) {
        c.beginPath()
        const d = sign*(width/2-.18)
        c.moveTo(0,d)
        c.lineTo(len,d)
        stroke(.35,'#30292238')
        stroke(.11,'#211f1a56')
      }
      for (let j=0;j<count;j++) {
        const center = (j+.5)*span-width/2, gauge = Math.min(.79,.282*span)
        const shift = (random()-.5)*Math.min(.5,len*.04)
        // A pair of broad, soft polished wheel paths. Drift together.
        if (name!=='Бобруйская улица' && span>1.95) {
          c.beginPath()
          for (const sign of [-1,1]) {
            const d = center+sign*gauge
            c.moveTo(0,d)
            c.bezierCurveTo(len*.34,d+shift,len*.72,d+shift,len,d)
          }
          stroke(.76,'#28242719')
          stroke(.43,'#29242123')
          stroke(.21,'#24252319')
        }
        // Occasional overbanded transverse cracks, split at the old hot joint.
        for (let t=2+random()*27;t<len-1;t+=14+random()*42) {
          c.beginPath()
          let k=t
          for (let l=0;l<=16;l++) {
            k += (random()-.5)*.18
            const d = center+(l/16-.5)*span*.93
            if (!l) c.moveTo(k,d)
            else c.lineTo(k,d)
            if (l===10) {
              c.lineTo(k+.23,d+.12)
              c.lineTo(k+.41,d+.07)
              c.moveTo(k,d)
            }
          }
          stroke(.093,'#3a353349')
          stroke(.047,'#161517bb')
        }
        // Sawn, hand-finished patch with a bituminous perimeter.
        for (let t=1+random()*47;t<len-4;t+=35+random()*55) {
          const d=center+(random()-.5)*span*.39, h=span*(.12+random()*.16), w=1+random()*2.7
          c.beginPath()
          c.moveTo(t,d-h)
          c.lineTo(t+w-.05,d-h-.03)
          c.lineTo(t+w,d+h)
          c.lineTo(t+.06,d+h+.04)
          c.closePath()
          c.fillStyle=random()<.68?'#34363a84':'#b2a79248'
          c.fill()
          stroke(.075,'#212021ba')
        }
      }
      c.restore()
    }
  }
  c.restore()
}
