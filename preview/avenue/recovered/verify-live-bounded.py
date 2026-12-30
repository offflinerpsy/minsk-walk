"""Dispatch existing controls and bounded real WebGL frames on shared software renderer."""
import argparse,hashlib,json,math,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('html',type=Path);ap.add_argument('out',type=Path);ap.add_argument('--profile',type=int,required=True);a=ap.parse_args()
w=a.profile;h=844 if w==390 else 875
a.out.mkdir(parents=True,exist_ok=True)
url=a.html.resolve().as_uri()
r={'htmlSHA256':hashlib.sha256(a.html.read_bytes()).hexdigest(),'viewport':[w,h],'proof':'actual WebGL scene using SwiftShader with explicitly stepped renderer after boot; DOM button activation rather than timed physical tap','tests':[],'screens':[],'draws':[],'errors':[],'externalRequests':[]}
js=r"""
(() => {
 const native=requestAnimationFrame.bind(window), cancel=cancelAnimationFrame.bind(window);
 let held=false, i=0, q=new Map(), attached=new Map(), last=0;
 window.requestAnimationFrame = cb => {
  let id=++i;
  if(held)q.set(id,cb)
  else attached.set(id,native(t=>{
    attached.delete(id);
    if(held)q.set(id,cb);else{last=t;cb(t)}
  }));
  return id;
 };
 window.cancelAnimationFrame=id=>{
  const value=attached.get(id);
  if(value!==undefined)cancel(value);
  attached.delete(id);q.delete(id)
 };
 window.__p86Hold=()=>{held=true;return last};
 window.__p86Step=()=>{
  const entries=[...q];q.clear();
  let t=Math.max(last+125,performance.now()+1);last=t;
  for(const [,cb] of entries)cb(t);
  return {len:entries.length,t};
 };
})();
"""
def checkpoint(title):
 r['checkpoint']=title
 (a.out/'checkpoint.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
def diff(p,q):
 pos=math.dist(p[:3],q[:3]); rot=max(abs(math.atan2(math.sin(x-y),math.cos(x-y))) for x,y in zip(p[3:],q[3:]))
 return pos,rot
try:
 with sync_playwright() as p:
  t=time.monotonic()
  browser=p.chromium.launch(executable_path='/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell',args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  c=browser.new_context(viewport={'width':w,'height':h},is_mobile=w==390,has_touch=w==390,device_scale_factor=1,reduced_motion='reduce')
  g=c.new_page();dev=c.new_cdp_session(g)
  g.add_init_script(js)
  g.on('pageerror',lambda e:r['errors'].append(str(e)));g.route('http**',lambda q:(r['externalRequests'].append(q.request.url),q.abort()))
  g.goto(url+'?walk=preview-avenue&metres=457.6407&p86probe=1#trade-unions',wait_until='domcontentloaded',timeout=50000)
  g.locator('#trailGuard').wait_for(state='visible',timeout=80000)
  g.locator('#loading').wait_for(state='hidden',timeout=28000)
  g.wait_for_function('document.getElementById("world")?.dataset.p86Readback',polling=250,timeout=25000)
  r['bootToVisibleMs']=round((time.monotonic()-t)*1000)
  g.evaluate('window.__p86Hold()')
  def snap(label):
   import base64
   f=a.out/(label+'.jpg')
   f.write_bytes(base64.b64decode(dev.send('Page.captureScreenshot',{'format':'jpeg','quality':85,'fromSurface':True})['data']))
   r['screens'].append(f.name)
  def cam():return g.evaluate("JSON.parse(document.getElementById('world').dataset.p86Readback)")
  def draw(label, expected_phase=None):
   t0=time.monotonic(); initial=cam()['frame']
   for i in range(4):
    tick=g.evaluate('window.__p86Step()')
    last=cam()
    if last['frame']>initial and (expected_phase is None or last['phase']==expected_phase):break
   else:raise AssertionError(('no real rendered frame',label,last,tick))
   r['draws'].append({'label':label,'frame':last['frame'],'msForSteppedObservation':round((time.monotonic()-t0)*1000),'callsAllPasses':last['calls'],'triangles':last['triangles']})
   return last
  def ctl(sel):
   g.evaluate("""q=>{const e=document.querySelector(q);if(!e||e.disabled||!e.getClientRects().length)throw new Error('Control unavailable: '+q);e.click()}""",sel)
  def metre():return float(g.locator('#trailBar').input_value())
  def direction():return -1 if g.evaluate("document.getElementById('trailPanel').classList.contains('inReverse')") else 1
  old=cam();r['renderer']=old['gl'];assert old['calls']>0
  old_m=metre();assert g.locator('#trailGuard').get_attribute('data-side')=='east'
  snap('01-live-east-stop');checkpoint('east stop rendered')
  ctl('#trailGuardReturn')
  e1=draw('east return 1');e1m=metre()
  e2=draw('east return 2');e2m=metre()
  ctl('#trailPlay');p0=draw('east paused')
  m0=metre();d0=direction()
  assert old_m>=e1m>=e2m>=m0 and 0<old_m-m0<=1.7,(old_m,e1m,e2m,m0)
  r['tests'].append({'case':'east guard inward only','metres':[old_m,e1m,e2m,m0],'initialXYZ':old['pose'][:3],'returnedXYZ':p0['pose'][:3]})
  checkpoint('east guard walked inward')
  ctl('#trailPhoto');ctl('#openVisit')
  v0=draw('paired visit daytime');title=g.locator('#vTitle').inner_text()
  snap('02-live-pair-day');checkpoint('daytime matched visit rendered')
  ctl('#vPair')
  g.wait_for_function("document.querySelector('#vImage')?.complete&&document.querySelector('#vImage')?.naturalWidth>0",polling=250,timeout=12000)
  snap('03-reference-photo')
  ctl('#vReturn');v1=draw('paired visit exact return')
  delta=diff(v0['pose'],v1['pose'])
  assert g.locator('#vTitle').inner_text()==title and max(delta)<.002,(title,delta)
  ctl('#vTime');ctl('#vTime')
  night=draw('paired visit night',2);snap('04-live-pair-night');checkpoint('photo and night return rendered')
  ctl('#vClose');p1=draw('same route perspective after visiting',2)
  ret=diff(p0['pose'],p1['pose']);rd=abs(m0-metre())
  assert rd<.000001 and max(ret)<.002 and direction()==d0,(ret,m0,metre(),d0,direction())
  r['tests'].append({'case':'visit→photo→same frame→night→same route metre and pose','view':title,'viewDelta':delta,'routeDelta':ret,'distanceDeltaM':rd,'routeDirectionBeforeAfter':[d0,direction()]})
  # Use the real route range control and its input handshake, not an invented edge.
  g.evaluate("""()=>{const s=document.getElementById('trailBar');s.value='0';s.dispatchEvent(new Event('input',{bubbles:true}))}""")
  w0=draw('western stop at night',2)
  assert metre()==0 and g.locator('#trailGuard').get_attribute('data-side')=='west'
  snap('05-live-west-stop');checkpoint('west stop rendered')
  ctl('#trailGuardReturn')
  w1=draw('west return 1');w1m=metre()
  w2=draw('west return 2');w2m=metre()
  ctl('#trailPlay');w3=draw('west paused');w3m=metre()
  assert 0<=w1m<=w2m<=w3m<=1.7 and w3m>0,(w1m,w2m,w3m)
  r['tests'].append({'case':'west guard inward only','metres':[0,w1m,w2m,w3m],'initialXYZ':w0['pose'][:3],'returnedXYZ':w3['pose'][:3]})
  r['V8UsedHeapSnapshot']=g.evaluate('performance.memory?.usedJSHeapSize??null')
  checkpoint('all three live checks')
  r['status']='pass' if not (r['errors'] or r['externalRequests']) else 'browser-errors'
  browser.close()
except BaseException as e:
 r.update(status='blocked',error=str(e))
finally:
 (a.out/'receipt.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
if r['status']!='pass':raise SystemExit(2)
