"""Run only after GL handoff. Measures the real rendered canvas, not a probe canvas."""
import argparse,hashlib,json,math,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('html',type=Path);ap.add_argument('out',type=Path);ap.add_argument('--profile',type=int,required=True);a=ap.parse_args()
w=a.profile;h=844 if w==390 else 875
a.out.mkdir(parents=True,exist_ok=True)
url=a.html.resolve().as_uri()
receipt={'htmlSHA256':hashlib.sha256(a.html.read_bytes()).hexdigest(),'viewport':[w,h],'tests':[],'screens':[],'errors':[],'externalRequests':[]}
reg="JSON.parse(document.getElementById('world').dataset.p86Readback ?? 'null')"
fail=False
def difference(p,q):
 vals=[abs(x-y) for x,y in zip(p[:3],q[:3])]
 angles=[abs(math.atan2(math.sin(x-y),math.cos(x-y))) for x,y in zip(p[3:],q[3:])]
 return max(vals),max(angles)
try:
 with sync_playwright() as p:
  start=time.monotonic()
  b=p.chromium.launch(executable_path='/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell',args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=w==390,has_touch=w==390,reduced_motion='reduce')
  g=c.new_page();g.route('http**',lambda r:(receipt['externalRequests'].append(r.request.url),r.abort()))
  g.on('pageerror',lambda e:receipt['errors'].append(str(e)));g.set_default_timeout(28_000)
  def pose():return g.evaluate(f'()=>{reg}')
  def fresh(after,phase=None):
   phaseFilter='' if phase is None else '&&p.phase==='+str(phase)
   g.wait_for_function(f'''x=>{{const p={reg};return p&&p.frame>x{phaseFilter}}}''',arg=after,timeout=22_000)
   return pose()
  def snap(name):
   file=a.out/(name+'.jpg');g.screenshot(path=str(file),type='jpeg',quality=86,timeout=25_000);receipt['screens'].append(file.name)
  def click(sel):
   if w==390:g.locator(sel).tap()
   else:g.locator(sel).click()
  def meter():return float(g.locator('#trailBar').input_value())
  g.goto(url+'?walk=preview-avenue&metres=457.6407&p86probe=1#trade-unions',wait_until='domcontentloaded',timeout=55_000)
  g.locator('#trailGuard').wait_for(state='visible',timeout=60_000)
  g.locator('#loading').wait_for(state='hidden',timeout=15_000)
  t=fresh(0);receipt['visibleMs']=round((time.monotonic()-start)*1000);receipt['gpu']=t['gl']
  assert 'WebGL' in t['gl'] or 'SwiftShader' in t['gl'] or 'ANGLE' in t['gl'],t
  assert g.locator('#trailGuard').get_attribute('data-side')=='east'
  snap('01-east-guard-live')
  old=meter();click('#trailGuardReturn')
  g.wait_for_function('x=>Number(document.getElementById("trailBar").value)<x-.13',arg=old,timeout=17_000)
  click('#trailPlay');p0=fresh(pose()['frame']);m0=meter()
  assert old-2<=m0<old and m0>0,(old,m0)
  receipt['tests'].append({'case':'east guard returns without jump','before':old,'after':m0,'pose':p0['pose']})
  click('#trailPhoto');click('#openVisit')
  g.locator('#vPair').wait_for(state='visible')
  v0=fresh(p0['frame']);title=g.locator('#vTitle').inner_text()
  snap('02-visit-day')
  click('#vPair')
  g.wait_for_function("document.querySelector('#vImage')?.complete&&document.querySelector('#vImage')?.naturalWidth>0")
  snap('03-reference-photo')
  click('#vReturn')
  v1=fresh(v0['frame']);delta=difference(v0['pose'],v1['pose'])
  assert g.locator('#vTitle').inner_text()==title and delta[0]<.002 and delta[1]<.002,(v0,v1,delta)
  click('#vTime');click('#vTime');v2=fresh(v1['frame'],2)
  snap('04-visit-night')
  click('#vClose');r0=fresh(v2['frame'])
  d1=difference(p0['pose'],r0['pose']);m1=meter()
  assert abs(m1-m0)<.02 and d1[0]<.002 and d1[1]<.002,(m0,m1,p0,r0,d1)
  receipt['tests'].append({'case':'visit->photo->same view->night->same route camera','visit':title,'visitXYZYawPitchDelta':delta,'routeMeasureDelta':m1-m0,'routeXYZYawPitchDelta':d1})
  # Seek only via the actual slider's home key, then walk on the admitted
  # segment in the opposite direction. There is no connection across either guard.
  g.locator('#trailBar').press('Home')
  g.locator('#trailGuard').wait_for(state='visible')
  assert g.locator('#trailGuard').get_attribute('data-side')=='west'
  w0=fresh(r0['frame'])
  snap('05-west-guard-live')
  click('#trailGuardReturn')
  g.wait_for_function('Number(document.getElementById("trailBar").value)>.13',timeout=16_000)
  click('#trailPlay');w1=fresh(w0['frame'])
  md=meter()
  assert .13<md<2,md
  receipt['tests'].append({'case':'west guard returns without jump','before':0,'after':md,'pose':w1['pose']})
  receipt['drawSamples']=g.evaluate('''()=>new Promise(resolve=>{let prev=null,r=[];const stop=performance.now()+10000;function next(t){
   const s=JSON.parse(document.getElementById('world').dataset.p86Readback||'null')
   if(s&&prev?.frame!==s.frame){r.push({calls:s.calls,triangles:s.triangles,frame:s.frame,t:s.t});prev=s}
   if(r.length>=12||t>stop)resolve(r);else requestAnimationFrame(next);
  }requestAnimationFrame(next)})''')
  receipt['heapBytes']=g.evaluate('performance.memory?.usedJSHeapSize??null')
  intervals=[r1['t']-r0['t'] for r0,r1 in zip(receipt['drawSamples'],receipt['drawSamples'][1:])]
  receipt['probeIntervalP95Ms']=sorted(intervals)[math.ceil(.95*len(intervals))-1] if intervals else None
  receipt['sampleMeaning']='renderer.info across all passes; interval is a throttled diagnostic cadence, not frame P95; SwiftShader is software'
  b.close()
except BaseException as e:
 fail=True;receipt['error']=str(e)
finally:
 receipt['status']='blocked' if fail else 'pass' if not (receipt['errors'] or receipt['externalRequests']) else 'has-errors'
 (a.out/'receipt.json').write_text(json.dumps(receipt,indent=2,ensure_ascii=False)+'\n')
if receipt['status']!='pass':raise SystemExit(2)
