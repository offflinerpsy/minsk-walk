"""Scheduled browser evidence on exact local files. No network or site writes."""
import argparse,base64,hashlib,io,json,math,os,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat

INIT=r"""
(() => {
 const root=WebGL2RenderingContext?.prototype;
 if(!root)return;
 const GL=WebGL2RenderingContext, uniform=new WeakSet();
 const origGet=root.getUniformLocation, origMatrix=root.uniformMatrix4fv;
 root.getUniformLocation=function(...a){const loc=origGet.apply(this,a);if(loc&&a[1]==='viewMatrix')uniform.add(loc);return loc};
 window.evidence={draws:0,seq:0,view:null,lost:0};
 root.uniformMatrix4fv=function(loc,t,v,...r){
   if(uniform.has(loc)&&v?.length===16&&v[5]>.1){
    evidence.view=Array.from(v);
    evidence.seq++;
   }
   return origMatrix.call(this,loc,t,v,...r);
 };
 for (const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){
  if(typeof root[k]!=='function')continue;
  const f=root[k];root[k]=function(...a){evidence.draws++;return f.apply(this,a)};
 }
 document.addEventListener('webglcontextlost',()=>{evidence.lost++},true);
 const native=window.requestAnimationFrame.bind(window),noNative=window.cancelAnimationFrame.bind(window);
 let frozen=false,n=-1,waiting=new Map(),after=[];
 window.holdProof=()=>{frozen=true};
 window.requestAnimationFrame=f=>{
   if(!frozen)return native(f);
   waiting.set(--n,f);return n;
 };
 window.cancelAnimationFrame=k=>{if(k<0)waiting.delete(k);else noNative(k)};
 // Run the application's own WebGL render callback on a single actual native
 // frame. Read the canvas BEFORE present clears the drawing buffer.
 window.proofFrame=(capture)=>new Promise(resolve=>{
   after.push(resolve);
   if(after.length!==1)return;
   native(ts=>{
     const copy=[...waiting.values()];waiting.clear();
     for(const f of copy)f(ts);
     const png=capture?document.getElementById('world').toDataURL('image/jpeg',.84):null;
     const result={...evidence,image:png,width:document.getElementById('world').width,height:document.getElementById('world').height};
     const transfers=after;after=[];transfers.forEach(g=>g(result));
   });
 });
})();
"""
FRAMES=r"""
({count,limit})=>new Promise(resolve=>{
 const gl=document.getElementById('world').getContext('webgl2');
 const rendererTag=gl?.getExtension('WEBGL_debug_renderer_info');
 const renderer=rendererTag?gl.getParameter(rendererTag.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER);
 let t=0,d=evidence.draws,passed=[],done=false,warm=4,startView=null;
 function stop(){
  if(done)return;done=true;resolve({intervals:passed,contextLosses:evidence.lost,
    jsHeap:performance.memory?.usedJSHeapSize??null,renderer,startView,endView:evidence.view});
 }
 const timeout=setTimeout(stop,limit);
 function f(now){
  if(done)return;
  if(warm>0){warm--;if(warm===0)startView=evidence.view;t=now;d=evidence.draws;requestAnimationFrame(f);return}
  if(t&&Number.isFinite(now-t)&&now>t&&evidence.draws>d)passed.push({milliseconds:now-t,draws:evidence.draws-d});
  t=now;d=evidence.draws;
  if(passed.length>=count){clearTimeout(timeout);stop();return}
  requestAnimationFrame(f);
 }
 requestAnimationFrame(f);
})
"""
def cfg():
 a=argparse.ArgumentParser(description=__doc__)
 a.add_argument('html',type=Path)
 a.add_argument('oracle',type=Path)
 a.add_argument('out',type=Path)
 a.add_argument('--chrome',type=Path,required=True)
 a.add_argument('--base',type=Path)
 a.add_argument('--size',choices=('390x844','1350x875'),required=True)
 a.add_argument('--only',help='comma-separated subset of visits')
 a.add_argument('--last',type=int,default=0,help='cap per visit; 0 means all')
 a.add_argument('--seconds',type=int,default=600,help='budget per profile')
 a.add_argument('--samples',type=int,default=40)
 a.add_argument('--arm-seconds',type=int,default=18)
 a.add_argument('--preview-first',action='store_true',help='reverse the initial A/B order')
 a.add_argument('--repeats',type=int,default=2)
 a.add_argument('--measure-only',action='store_true')
 a.add_argument('--resume-receipt',type=Path,action='append',help='run only missing live views; repeat for distinct matching partial profiles')
 a.add_argument('--dry-run',action='store_true',help='print exact requested cases and exit before any browser launch')
 return a.parse_args()
def hash(data):return hashlib.sha256(data).hexdigest()
def parse_img(s):return base64.b64decode(s.split(',',1)[1],validate=True)
def pixel_delta(a,b):
 x=Image.open(io.BytesIO(a)).convert('RGB');y=Image.open(io.BytesIO(b)).convert('RGB')
 if x.size!=y.size:raise ValueError(f'day/night viewport changed {x.size} {y.size}')
 w,h=x.size;r=(int(w*.16),int(h*.25),int(w*.84),int(h*.65))
 av=ImageStat.Stat(ImageChops.difference(x.crop(r),y.crop(r))).mean
 return x.size, [round(v,4) for v in av]
def stats(sample,count):
 ts=sorted(q['milliseconds'] for q in sample['intervals'])
 return {'sampleCount':len(ts),'p95Ms':ts[math.ceil(.95*len(ts))-1] if len(ts)>=count else None,
   'maxObservedIntervalMs':max(ts) if ts else None,
   'meanDrawsPerFrame':statistics.mean(q['draws'] for q in sample['intervals']) if ts else None,
   'v8UsedBytesSingleSample':sample['jsHeap'],'contextLosses':sample['contextLosses'],
   'renderer':sample['renderer'],'startView':sample['startView'],'endView':sample['endView'],'intervals':sample['intervals'],
   'policy':'nearest-rank p95 only when sampling quota met; application RAF, not GPU frame time; single V8 heap sample, not VRAM'}
def main():
 a=cfg()
 w,h=map(int,a.size.split('x'))
 required=json.loads(a.oracle.read_text())
 limit=time.monotonic()+a.seconds
 owner=[v for v in required if not a.only or v['id'] in a.only.split(',')]
 if not owner and not a.measure_only: raise ValueError('no selected card')
 html_hash=hash(a.html.read_bytes())
 receipt={}
 if a.resume_receipt:
  if a.only or a.last or a.base or a.measure_only:raise ValueError('do not mix a resume receipt with selector or benchmark flags')
  expected={(g['id'],v['ordinal']):v for g in owner for v in g['views']}
  for proven in a.resume_receipt:
   info=json.loads(proven.read_text())
   if info['size']!=[w,h] or info['htmlSha256']!=html_hash:raise ValueError('resume input was from a different build or profile')
   if info.get('status')!='partial' or info.get('errors'):raise ValueError('resume expects a bounded partial run without app errors')
   for r in info['results']:
    key=(r['id'],r['view'])
    if key in receipt or key not in expected:raise ValueError('duplicate or unexpected earlier camera')
    if r['docOnly'] or not r.get('returnedExactCamera') or r['photoSha256']!=expected[key]['photoSha256']:
     raise ValueError('earlier view not fully verified')
    for phase in ('day','night'):
     image=proven.parent/f"{r['id']}-{r['view']:02d}-{phase}.jpg"
     if hash(image.read_bytes())!=r[phase+'Sha256']:raise ValueError('earlier frame missing or changed '+str(image))
    receipt[key]=r
 selected={g['id']:[v for v in (g['views'][:a.last] if a.last else g['views']) if (g['id'],v['ordinal']) not in receipt] for g in owner}
 owner=[g for g in owner if selected[g['id']]]
 plan={id:[v['ordinal'] for v in views] for id,views in selected.items() if views}
 if not plan and not a.measure_only:raise ValueError('nothing remains in the selected profile')
 if a.dry_run:
  print(json.dumps({'size':[w,h],'htmlSha256':html_hash,'previouslyVerified':len(receipt),'planned':plan,'plannedCount':sum(map(len,plan.values()))},indent=2))
  return
 if os.environ.get('MW84_GL_SLOT')!='1': raise RuntimeError('Do not start Chromium without a factual lane handoff')
 a.out.mkdir(parents=True,exist_ok=True)
 report={'size':[w,h],'htmlSha256':html_hash,'htmlBytes':a.html.stat().st_size,
   'plan':plan,'skippedPreviouslyVerified':len(receipt),
   'scope':'Actual browser WebGL DPR1 software renderer; settled camera/screenshot capture separate from unthrottled short measurement.',
   'results':[],'measurements':[],'errors':[]}
 def save(): (a.out/'summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 def budget():
  if time.monotonic()>limit:raise TimeoutError('allowed profile time exhausted')
 def same(p,s):return p.locator(s)
 def ctl(p,s):
  e=same(p,s);e.wait_for(state='visible',timeout=12000)
  e.evaluate('(b)=>b.click()')
 def ready(p,selector):
  p.locator(selector).wait_for(state='visible',timeout=50000)
  p.wait_for_function("document.body.classList.contains('live')&&window.evidence?.seq>0",timeout=50000)
 def load(p,path,anchor,selector):
  start=time.monotonic()
  p.goto(path.resolve().as_uri()+anchor,wait_until='domcontentloaded',timeout=50000)
  ready(p,selector)
  return round((time.monotonic()-start)*1000)
 def context(b):
  c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=1,has_touch=w==390,is_mobile=w==390,reduced_motion='reduce')
  c.route('https://**/*',lambda r:r.abort()); c.route('http://**/*',lambda r:r.abort())
  c.add_init_script(INIT)
  p=c.new_page();p.set_default_timeout(14000)
  p.on('pageerror',lambda e:report['errors'].append(str(e)))
  return c,p
 def clock(p,phase):
  e=p.locator('#vTime')
  label='День' if phase=='day' else 'Ночь'
  for _ in range(3):
   if label in str(e.get_attribute('title')):return
   ctl(p,'#vTime')
  raise RuntimeError('time control did not reach '+phase)
 def frame(p,expected,capture):
  for _ in range(4):
   q=p.evaluate('capture=>proofFrame(capture)',capture)
   m=q['view']
   if m:
    det=max(abs(k-l) for k,l in zip(m,expected))
    if det<.004: return q,det
  raise ValueError(f'Live main camera did not agree with accepted pose; Δ={det if m else None}')
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
  try:
   if a.base:
    for rep in range(a.repeats):
     # Alternate order to avoid attributing warm cache/order effects to the patch.
     variants=[('base',a.base),('preview',a.html)][::(-1 if (rep%2==1)!=a.preview_first else 1)]
     for kind,path in variants:
      budget()
      c,p=context(browser)
      try:
       t=load(p,path,'?walk=old-town&time=day#bridge','#trailPlay')
       phase=p.locator('#time').get_attribute('aria-label')
       if not phase or not phase.endswith('День'):raise ValueError('scene did not settle on explicit day phase')
       s=stats(p.evaluate(FRAMES,{'count':a.samples,'limit':1000*a.arm_seconds}),a.samples)
       report['measurements'].append({'kind':kind,'repeat':rep,'firstVisibleControlMs':t,'phase':phase,
        'sourceSha256':hash(path.read_bytes()),'bytes':path.stat().st_size,**s})
       save()
      finally:c.close()
    matched=report['measurements']
    def view_delta(left,right):
     if not left or not right or len(left)!=16 or len(right)!=16:return math.inf
     return max(abs(x-y) for x,y in zip(left,right))
    pose=matched[0]['startView']
    renderers={m['renderer'] for m in matched}
    max_pose_delta=max(view_delta(pose,v) for m in matched for v in (m['startView'],m['endView']))
    comparable=bool(pose and len(renderers)==1 and None not in renderers and max_pose_delta<=.00005)
    report['matchedBenchmark']={'location':'?walk=old-town&time=day#bridge','cssSize':[w,h],'devicePixelRatio':1,'phase':'day',
     'sameRendererAtFixedView':comparable,'maxPoseMatrixElementDelta':max_pose_delta if math.isfinite(max_pose_delta) else None,
     'fullQuota':len(matched)==2*a.repeats and all(m['sampleCount']==a.samples for m in matched),
     'anyContextLosses':any(m['contextLosses'] for m in matched),
     'scope':'Frame intervals at the same common Old Town bridge stop; software Chromium, not physical Android/iOS or walking performance.'}
   if not a.measure_only:
    c,p=context(browser)
    try:
     first=owner[0]['id']
     load(p,a.html,'?visit='+first+'&angle='+str(plan[first][0]),'#vStage')
     p.evaluate('holdProof()')
     for group in owner:
      budget()
      id=group['id']
      if id!=first:
       ctl(p,'#vAll')
       ctl(p,f'[data-open="{id}"]')
      for v in selected[id]:
       budget();j=v['ordinal']
       ctl(p,f'[data-camera="{j-1}"]')
       expected=f'{j:02d} / {len(group["views"]):02d}'
       counter=p.locator('#vCounter').inner_text()
       if expected not in counter:raise ValueError(f'{id} {j} did not select exact card: {counter}')
       item={'id':id,'view':j,'title':v['title'],'docOnly':v['documentary']}
       if not v['documentary']:
        if '3D' not in counter:raise ValueError('Did not render live #'+str(j))
        clock(p,'day');d,dd=frame(p,v['viewMatrix'],True);D=parse_img(d['image'])
        clock(p,'night');n,nd=frame(p,v['viewMatrix'],True);N=parse_img(n['image'])
        size,means=pixel_delta(D,N)
        if max(means)<2: raise ValueError(f'{id} {j} day/night indistinguishable {means}')
        (a.out/f'{id}-{j:02d}-day.jpg').write_bytes(D)
        (a.out/f'{id}-{j:02d}-night.jpg').write_bytes(N)
        item.update({'dimensions':size,'daySha256':hash(D),'nightSha256':hash(N),
                     'meanCentralDayNightAbsRGB':means,'cameraToIsolatedPoseMaxMatrixElement':max(dd,nd),
                     'referencePosters':[v['dayPoster'],v['nightPoster']]})
       ctl(p,'#vPair')
       p.wait_for_function("document.querySelector('#vImage')?.complete && document.querySelector('#vImage').naturalWidth>0",polling=70)
       photo=parse_img(p.locator('#vImage').get_attribute('src'))
       if hash(photo)!=v['photoSha256']:raise ValueError(f'{id} {j} paired photo does not match accepted reference')
       item['photoSha256']=hash(photo)
       ctl(p,'#vReturn')
       if expected not in p.locator('#vCounter').inner_text(): raise ValueError(f'{id} {j} did not return to view')
       if not v['documentary']:
        after,delta=frame(p,v['viewMatrix'],False)
        if max(abs(k-l) for k,l in zip(after['view'],n['view']))>.00005: raise ValueError(f'{id} {j} camera changed on return')
        item['returnedExactCamera']=True
       report['results'].append(item)
       print(id,j,'verified',flush=True);save()
    finally:c.close()
   if report['errors']:raise RuntimeError('pageerror(s): '+str(report['errors']))
   if a.measure_only:
    m=report.get('matchedBenchmark',{})
    report['status']='benchmark-matched' if m.get('sameRendererAtFixedView') and m.get('fullQuota') and not m.get('anyContextLosses') else 'benchmark-inconclusive'
   else:
    report['status']='pass-resume' if a.resume_receipt else 'pass' if len(report['results'])==42 else 'pass-targeted'
  except Exception as ex:
   report['status']='partial';report['failure']=str(ex)
   raise
  finally:
   save()
   browser.close()
if __name__=='__main__':main()
