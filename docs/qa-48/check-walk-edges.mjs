import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { spanPoint, lengthOfSpan as L, surface, walkStep } from '../../src/geo.js'

// Test through the production floor/controller API, independent of rail collider math.
const move=(s,w,S,W)=>{ const a=spanPoint(s,w); return walkStep(...a,surface(...a),...spanPoint(S,W)) }
export function audit() {
  const result={spanMetres:L, original:{s:22.23,from:2.20,to:2.28,startingFloor:surface(...spanPoint(22.23,2.20)),stepResult:move(22.23,2.20,22.23,2.28)},
    sampleIntervals:Math.ceil(L/.08), fullSpan:{stations:0,transverse:0,diagonal:0,reverse:0},
    fiveMetreTransverseRuns:[], tipSweeps:0, freeOutsideTips:0, throughWalks:[], acceptedThroughSteps:0, maxThroughHeightChange:0}
  assert.equal(result.original.stepResult,null)
  for(let i=0;i<=result.sampleIntervals;i++){
    const s=L*i/result.sampleIntervals
    result.fullSpan.stations++
    for(const side of [-1,1]){
      for(const dw of [.08,.18,.36]) {
        assert.equal(move(s,side*2.20,s,side*(2.20+dw)),null,`side ${s} ${side} ${dw}`)
        result.fullSpan.transverse++
      }
      for(const ds of [-.35,-.2,.2,.35]){
        const S=s+ds
        if(S<0 || S>L) continue
        const dw=Math.sqrt(.36**2-ds**2)
        assert.equal(move(s,side*2.20,S,side*(2.20+dw)),null,`diagonal ${s} ${ds} ${side}`)
        result.fullSpan.diagonal++
      }
      // A maximum-length step cannot tunnel into the deck from the far side
      // even when the wet polygon is absent and both endpoints miss the strip.
      assert.equal(move(s,side*2.50,s,side*2.14),null,`inward ${s}`)
      result.fullSpan.reverse++
    }
  }
  for(const s of [5,L-5]) for(const side of [-1,1]){
    let w=0,attempt=0, rejected
    for(let i=1;i<=32;i++){
      attempt=i*.08
      if(move(s,w,s,side*attempt)===null){rejected=attempt;break}
      w=side*attempt
    }
    assert.ok(rejected && Math.abs(w)>2.1 && Math.abs(w)<=2.20)
    result.fiveMetreTransverseRuns.push({s,side,lastAccepted:w,firstBlocked:side*rejected})
  }
  // These diagonal moves have two clear endpoints but cut the rounded-off
  // path at the physical corner. An endpoint-only test would miss the cut.
  for(const end of [0,L]) for(const side of [-1,1]){
    const inward=end===0?1:-1
    const S=end+inward*.11, T=end-inward*.08
    assert.equal(move(S,side*2.19,T,side*2.43),null)
    assert.equal(move(T,side*2.43,S,side*2.19),null)
    result.tipSweeps+=2
    assert.ok(Number.isFinite(move(end-inward*.70,side*2.18,end-inward*.70,side*2.49)))
    result.freeOutsideTips++
  }
  for(const w of [-2.20,-2.18,0,2.18,2.20]) for(const dir of [-1,1]){
    const n=Math.ceil((L+8)/.36), start=dir===1?-4:L+4
    let s=start,y=surface(...spanPoint(s,w))
    for(let i=1;i<=n;i++){
      const S=start+dir*(L+8)*i/n, Y=move(s,w,S,w)
      assert.ok(Number.isFinite(Y),'tangent/exit blocked '+[s,S,w,dir])
      assert.ok(Math.abs(Y-y)<.09,'unexpected drop '+[s,w,Y-y])
      result.maxThroughHeightChange=Math.max(result.maxThroughHeightChange,Math.abs(Y-y))
      result.acceptedThroughSteps++; s=S; y=Y
    }
    result.throughWalks.push({w,dir,from:start,to:s,steps:n})
  }
  return result
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(audit(),null,2))
