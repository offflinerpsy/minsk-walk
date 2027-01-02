import test from 'node:test'
import assert from 'node:assert/strict'
import { ShaderChunk, ShaderLib } from 'three'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import catalog from '../data/materials.json' with { type: 'json' }
import { bindGround, bindWalls, bindBank } from '../src/minskMaterials.js'
import { asphaltFunctions } from '../src/roadSurface.js'
import { coverField14, lawnUV14, lawnFinish14 } from '../src/groundCover15.js'

test('Lambert bindings share the field and preserve the scan budget, tar repair and light inputs', () => {
  const make = () => ({ uniforms: {}, fragmentShader: asphaltFunctions + ShaderLib.lambert.fragmentShader })
  const shader = make()
  bindGround(shader)
  const source = shader.fragmentShader
  bindGround(shader)
  assert.equal(shader.fragmentShader, source)
  assert.ok(source.includes(coverField14))
  assert.ok(source.includes(lawnUV14) && source.includes(lawnFinish14))
  assert.ok(source.includes('return length(vViewPosition);'))
  const declarations = source.replace('#include <lights_lambert_pars_fragment>',ShaderChunk.lights_lambert_pars_fragment)
  assert.ok(declarations.includes('varying vec3 vViewPosition;'))
  assert.ok(declarations.indexOf('varying vec3 vViewPosition;') < declarations.indexOf('return length(vViewPosition);'))
  assert.equal(source.match(/texture2D\(mws/g).length, 6)
  assert.equal(Object.keys(shader.uniforms).length, 7)
  assert.ok(source.indexOf('+.46*grade14') < source.indexOf('float phase=fract(p.x'))
  assert.ok(source.includes('min(abs(phase-.118),abs(phase-.743))'))
  for (const bind of [bindWalls, bindBank]) {
    const other = make()
    bind(other)
    assert.ok(!other.fragmentShader.includes(coverField14))
  }
})

// Independent CPU companion. Distances use the camera axis of each R13 view.
// Here we sample mathematical fields only, without visibility, shadows or GPU mipmaps.
const mix = (a,b,t) => a+(b-a)*t
function smooth(a,b,x) {
  const f = Math.max(0,Math.min(1,(x-a)/(b-a)))
  return f*f*(3-2*f)
}
function knot(x,z) {
  let h = Math.imul(x,2246822519)^Math.imul(z,3266489917)^668265263
  h = Math.imul(h^(h>>>16),2146121005)
  h = Math.imul(h^(h>>>15),2221713035)
  h ^= h>>>16
  return [(h&65535)/65535-.5,(h>>>16)/65535-.5]
}
function field(x,z) {
  const i = Math.floor(x), j = Math.floor(z)
  const u = smooth(0,1,x-i), v = smooth(0,1,z-j)
  const a = knot(i,j), b = knot(i+1,j), c = knot(i,j+1), d = knot(i+1,j+1)
  return [0,1].map(k=>mix(mix(a[k],b[k],u),mix(c[k],d[k],u),v))
}
function cover(x,z,distance) {
  const [a,b] = field((.8*x-.6*z)*.102,(.6*x+.8*z)*.154)
  const [u,v] = field((.6*x+.8*z)*.39+1.45*a,(-.8*x+.6*z)*.48+1.45*b)
  const close = 1-smooth(12,54,distance), mid = 1-smooth(48,166,distance)
  const growth = a+.46*v // scan contrast held at its mean
  const dry = smooth(.095,.355,growth), dense = smooth(.04,.32,-growth)
  const red = (1+.54*dry-.47*dense)*(1+.21*u*close)
  return [x+.79*b+.16*u,z+.79*a+.16*v,mix(1,red,mid)]
}

test('negative cells join smoothly, warp stays fixed through LOD and avoids folded UVs', () => {
  for (let i=-32;i<=32;i++) {
    const a = field(i-1e-5,.372*i), b = field(i+1e-5,.372*i)
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-8)
  }
  for (let i=0;i<10000;i++) {
    const x = i*1.829-9100, z = (i*413.09)%18000-9000, h = .001
    const [a,b] = cover(x,z,0)
    assert.deepEqual(cover(x,z,200),[a,b,1])
    const [u,v] = cover(x+h,z,0), [p,q] = cover(x,z+h,0)
    const det = ((u-a)*(q-b)-(v-b)*(p-a))/(h*h)
    assert.ok(det>.45 && det<1.7)
  }
})

const views = {
  tivali:[-5855.02,-592.44,-5854.91,-598.52],
  medvezhino:[-7576.08,1300.63,-7581.76,1303.02],
  botanical:[3774.2,-772.6,3778.05,-777.4],
  'october-park':[-4614.11,-1280.39,-4612.35,-1288.67],
}
const mean = arr => arr.reduce((a,b)=>a+b,0)/arr.length
function correlation(a,b) {
  const x = mean(a), y = mean(b)
  let xx=0, yy=0, xy=0
  for (let k=0;k<a.length;k++) {
    xx += (a[k]-x)**2
    yy += (b[k]-y)**2
    xy += (a[k]-x)*(b[k]-y)
  }
  return xy/Math.sqrt(xx*yy)
}

test('real grass scan loses one-period correlation in all four view corridors', async t => {
  const { color, metres } = catalog.find(m=>m.id==='Grass')
  const side = 128
  const pixels = await sharp(fileURLToPath(new URL('../public/'+color.file,import.meta.url)))
    .resize(side,side).greyscale().raw().toBuffer()
  const index = x => Math.floor((x/metres-Math.floor(x/metres))*side)
  const scan = (x,z) => pixels[index(z)*side+index(x)]
  for (const [id,[x,z,a,b]] of Object.entries(views)) {
    const L = Math.hypot(a-x,b-z), u=(a-x)/L, v=(b-z)/L
    const prev=[], repeat=[], warped=[], shifted=[], red=[]
    for (let d=3;d<26;d+=.25) for (let l=-.6*d;l<=.6*d;l+=.25) {
      const X=x+d*u-l*v, Z=z+d*v+l*u
      const [p,q,r]=cover(X,Z,d), [s,y]=cover(X+metres,Z,d)
      prev.push(scan(X,Z))
      repeat.push(scan(X+metres,Z))
      warped.push(scan(p,q))
      shifted.push(scan(s,y))
      const second=cover(.79*(.78*X-.63*Z),.79*(.63*X+.78*Z),d)
      red.push(mix(r,second[2],.34))
    }
    const before=correlation(prev,repeat), after=correlation(warped,shifted)
    red.sort((a,b)=>a-b)
    const low=red[Math.floor(red.length*.1)], high=red[Math.floor(red.length*.9)]
    t.diagnostic(id+' r='+before.toFixed(3)+' → '+after.toFixed(3)+', red p10/p90='+low.toFixed(2)+'/'+high.toFixed(2))
    assert.ok(before>.99 && Math.abs(after)<.4)
    assert.ok(high-low>.21 && Math.abs(mean(red)-1)<.24)
  }
})

test('asphalt keeps displaced seams covered while breaking its own UV period', () => {
  const { metres } = catalog.find(m=>m.id==='Asphalt')
  const seamDistance = t=>Math.min(Math.abs(t-.118),Math.abs(t-.743))
  const displacements = []
  let hidden=0
  for (let i=-5000;i<5000;i++) {
    const x=i*.027, z=i*.11
    const grade=X=>field((.96*X-.28*z)*.21,(.28*X+.96*z)*.33)
    const [u,v]=grade(x), [p,q]=grade(x+metres)
    displacements.push(.46*Math.hypot(p-u,q-v))
    const phase=(x+.46*u)/metres
    const d=seamDistance(phase-Math.floor(phase))
    if(d<.034) {
      assert.equal(1-smooth(.034,.094,d),1)
      const displaced=phase+.277
      assert.ok(seamDistance(displaced-Math.floor(displaced))>.034)
      hidden++
    }
  }
  assert.ok(hidden>1000)
  assert.ok(mean(displacements)>.09)
})
