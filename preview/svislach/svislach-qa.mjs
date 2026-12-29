// Stage-only QA. Real view projection/geometry/functions, deterministic minimal
// DOM for structural accessibility tests. Actual keyboard/touch uses the browser.
import assert from 'node:assert/strict'
import * as T from 'three'
import { city, ground } from '../src/geo.js'
import { musicLaneElevation } from '../src/musicLane.js'
import { placeSpots } from '../src/visitSpots.js'

export function acceptedMusicFacades(id) {
  assert.equal(id, 25327511)
  const b = city.buildings.find(row => row[0] === id)
  const outline = b[1][0]
  const selected = [], edges = []
  for (let k = 0; k < outline.length - 2; k += 2) {
    const [x, z, X, Z] = outline.slice(k, k + 4)
    const y = ground(b.cx, b.cz)
    const facade = musicLaneElevation(id, x, z, X, Z, y)
    if (!facade) continue
    edges.push([x, z, X, Z])
    // Precisely the placement the renderer's blocks.js makes.
    facade.position.set((x + X) / 2, y, (z + Z) / 2)
    facade.rotation.y = Math.atan2(Z - z, x - X)
    facade.updateMatrixWorld(true)
    let faces = 0
    facade.traverse(p => {
      if (!p.isMesh) return
      assert.ok(p.matrixWorld.elements.every(Number.isFinite))
      const a = p.geometry.attributes.position
      assert.ok(a.count >= 3 && a.array.every(Number.isFinite))
      faces += (p.geometry.index?.count ?? a.count) / 3
    })
    assert.ok(faces >= 250 && faces < 15000, id + ' deliberate façade relief')
    assert.ok(facade.position.toArray().every(Number.isFinite))
    selected.push(facade)
  }
  assert.equal(selected.length, 2, 'portal and side both required')
  assert.deepEqual(edges.map(x=>x.join(',')).sort(), ['157.1,186.6,174.1,200.5','174.1,200.5,163,214'])
  assert.notDeepEqual(new T.Box3().setFromObject(selected[0]), new T.Box3().setFromObject(selected[1]))
  return selected
}

class Element {
  constructor(t, doc, width=1350, height=700) {
    this.tag=t;this.doc=doc;this.children=[];this.style={};this.dataset={};this.attributes={};this.clientWidth=width;this.clientHeight=height;
  }
  append(e) {
    assert.ok(e instanceof Element)
    e.parent=this
    this.children.push(e)
  }
  appendChild(e) { this.append(e); return e }
  replaceChildren(...children) { this.children=[]; for (const e of children) this.append(e) }
  setAttribute(k,v) {this.attributes[k]=String(v)}
  querySelector(s) {
    for(const c of this.children){
      if((s.startsWith('.') && c.className===s.slice(1)) || c.tag===s)return c
      const match=c.querySelector(s);if(match)return match
    }
    return null
  }
  matches(s) { return s===':focus-visible' && this.doc.activeElement===this && this.doc.keyboard }
  focus() {this.doc.activeElement=this}
}
function dock(v,index,lens,span,action=()=>{}) {
  const previous=globalThis.document
  const d={keyboard:true,createElement(t){return new Element(t,this)},getElementById(){return this.frame}}
  const host=new Element('div',d,span[0],span[1]);d.frame=new Element('frame',d)
  globalThis.document=d
  try {
    placeSpots(host,v,index,lens,action)
    return {d,host,controls:host.querySelector('.vSpotDock')?.children??[]}
  } finally { if (previous) globalThis.document=previous; else delete globalThis.document }
}
export function requireSameDock(spots,v,index,lens) {
  if (!spots.some(s=>s.guide)) return
  // The accepted vendor data puts each set either inside the 3D scene OR in
  // the guide; mixing is not supported by the wrapper (host changes slots).
  assert.ok(spots.every(s=>s.guide))
  for(const span of [[390,844],[1350,875]])for(const view of [null,lens]){
    const {host,controls}=dock(v,index,view,span)
    assert.equal(controls.length,spots.length)
    assert.equal(host.children.length,1)
    assert.equal(host.children[0].className,'vSpotDock')
    assert.equal(host.querySelector('.vSpot'),null,'no phantom projected hit target')
    assert.deepEqual(controls.map(x=>x.dataset.spot),spots.map(x=>x.to))
  }
}
export function assertGuideDock(spots,v,index,lens,spot) {
  const out=[]
  const o=dock(v,index,lens,[390,844],i=>out.push(i))
  const b=o.controls.find(x=>x.dataset.spot===spot.to)
  assert.ok(b && b.tag==='button' && b.parent.className==='vSpotDock')
  assert.equal(b.className,'vSpotLink')
  assert.equal(b.attributes['aria-label'],spot.label+' · '+v.views[spot.to-1].title)
  assert.equal(b.textContent,spot.label+' →')
  assert.deepEqual(b.style,{},'dock button must not fall back to projected CSS pixel offset')
  b.focus()
  const saved=globalThis.document
  globalThis.document=o.d
  try {
    b.onclick()
    assert.deepEqual(out,[spot.to-1])
    assert.equal(o.d.activeElement,b,'keyboard activation leaves usable focus')
  } finally { if(saved)globalThis.document=saved;else delete globalThis.document }
  // In contrast to a pin, an ordinary nav button must still work when the
  // visitor looks behind them. No invalid position can hide the control.
  const backwards=lens.clone()
  backwards.rotateY(Math.PI);backwards.updateMatrixWorld()
  assert.ok(dock(v,index,backwards,[1350,875]).controls.some(x=>x.dataset.spot===spot.to))
}
