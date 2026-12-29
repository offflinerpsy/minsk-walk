// Numeric recovery audit; real transport/UI checks are separate (check-current-r3.cjs).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {TileWalk,restoreView,viewState} from '../../src/minsk-tiles/core.js';
const m=JSON.parse(fs.readFileSync('data/minsk-tiles/manifest.json'));
const tiles=m.tiles.map(t=>JSON.parse(fs.readFileSync('data/minsk-tiles/'+t.file)));
const rows=[];
for(const [edge,origin] of [[2400,311.721875],[2680,643.874180]])for(const nominal of [-1,1])
for(const d of [.35,1,4,12,35])for(const off of [-1.6,-1.2,-.8,-.4,0,.4,.8,1.2,1.6]){
 let healthy=false,bad;
 const w=new TileWalk(m,t=>{if(t.id===bad&&!healthy)throw Error('local data unavailable');return tiles[t.id];});
 restoreView(w,new URLSearchParams({s:origin+d*nominal,offset:off,yaw:137.123,light:d===4?'day':'night'}));
 const saved=viewState(w),x=w.at().x;bad=w.tileAt(x);w.schedule();await w.settle();
 assert(w.preserveLink());assert(!w.usable());const a=w.availableBoundary();
 assert(a&&Math.abs(a.seam-edge)<.00001&&a.tile!==bad);
 assert(w.support(a));assert(!w.blocked(a.x,a.z));assert(w.goToAvailable());
 const park=w.pose();assert.equal(park.x,a.x);assert(Number.isFinite(park.y));
 assert(w.move(1));const retreat=w.pose();assert((retreat.s-park.s)*a.dir>.9999);
 assert(!(await w.retrySaved()));assert.deepEqual(w.pose(),retreat);
 healthy=true;assert(await w.retrySaved());assert.deepEqual(viewState(w),saved);
 rows.push({edge,nominal,d,off,tile:bad,neighbor:a.tile,dir:a.dir,saved,park,retreat,restored:w.pose(),
  borderClearanceX:Math.abs(a.x-edge)});
}
const max=Math.max(...rows.map(v=>v.borderClearanceX)),min=Math.min(...rows.map(v=>v.borderClearanceX));
assert.equal(rows.length,180);assert(max<.5);
const report={total:rows.length,minEdgeClearanceX:min,maxEdgeClearanceX:max,rows};
fs.writeFileSync('docs/minsk-tiles/evidence/r3/recovery-grid.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({total:rows.length,minX:min,maxX:max}));
