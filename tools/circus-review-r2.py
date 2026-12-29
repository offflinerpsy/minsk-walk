"""Reproduce PR #64's targeted R2 checks with local Chrome. Read-only browser, no remote dependencies."""
import base64
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import os
from pathlib import Path
import sys
from threading import Thread
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1])
WIDTH = int(sys.argv[2])
HEIGHT = {390:844,1350:875}[WIDTH]
LIVE = sys.argv[3] == 'webgl'
MODE = 'webgl' if LIVE else 'fallback'
OUT.mkdir(exist_ok=True,parents=True)
hashbytes=lambda b: hashlib.sha256(b).hexdigest()
target=ROOT/'dist/index.html'
VIEWS=json.loads((ROOT/'data/visit-circus.json').read_text())['views']
D={'width':WIDTH,'height':HEIGHT,'mode':MODE,'standalone':hashbytes(target.read_bytes()),'renders':[],'changes':[],'route':[],'errors':[],'success':False}
class Local(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Local,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
if LIVE: D['web']=hashbytes((ROOT/'index.html').read_bytes())
PROBE="""(()=>{const p=WebGL2RenderingContext.prototype,g=p.getUniformLocation,m=p.uniformMatrix4fv,v=p.viewport,r=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);const rows=new WeakMap,n=new WeakMap();
p.viewport=function(x,y,w,h){rows.set(this,[w,h]);return v.call(this,x,y,w,h)};p.getUniformLocation=function(a,k){let z=g.call(this,a,k);if(z&&(k==='viewMatrix'||k==='projectionMatrix'))n.set(z,k);return z};
p.uniformMatrix4fv=function(...a){const k=n.get(a[0]),s=rows.get(this),q=a[2];if(k&&this.canvas.id==='world'&&s&&s[0]===this.canvas.width&&s[1]===this.canvas.height&&s[0]!==s[1]){if(k==='projectionMatrix'&&Math.abs(q[11]+1)<.0001)window.__circusProjection=Array.from(q);if(k==='viewMatrix'&&Math.abs(q[15]-1)<.0001&&(Math.abs(q[12])+Math.abs(q[14])>10)) window.__circusView=Array.from(q)}return m.apply(this,a)};
const queued=new Map();let enabled=true,pending=0,sequence=100;
function flush(now){const q=Array.from(queued.values());queued.clear();for(const f of q)f(now)}
function due(){if(enabled&&!pending)pending=r(now=>{pending=0;if(!enabled)return;flush(now);if(queued.size)due()})}
window.requestAnimationFrame=f=>{const id=++sequence;queued.set(id,f);due();return id};
window.cancelAnimationFrame=id=>queued.delete(id);
window.__holdCircus=key=>{enabled=!key;if(enabled)due();};
window.__pulseCircus=()=>{if(pending) cancel(pending);pending=0;flush(performance.now());};
})()"""
STATE="""async ()=>{if(window.__pulseCircus) __pulseCircus();const k=id=>document.getElementById(id), e=k('still'), m=window.__circusView;let pose=m?[0,4,8].map(i=>-(m[i]*m[12]+m[i+1]*m[13]+m[i+2]*m[14])):null;
let sha=null;if(e&&!e.hidden){await e.decode();const raw=e.src.startsWith('data:')?Uint8Array.from(atob(e.src.split(',',2)[1]),c=>c.charCodeAt(0)):await(await fetch(e.src)).arrayBuffer();sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('')}
return{url:location.search+location.hash,d:+k('trailBar').value,angle:document.querySelector('[data-camera][aria-pressed=true]')?Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera)+1:null,title:k('vTitle')?.textContent??k('trailTitle')?.textContent,stage:k('trailStage')?.innerText,dir:k('trailPanel').classList.contains('inReverse')?-1:1,phase:k('time').getAttribute('aria-label'),pose,matrix:m,projection:window.__circusProjection,stillSHA256:sha}}"""
def assert_pose(row, x, z):
 assert row['pose'] is not None and abs(row['pose'][0]-x)<.009 and abs(row['pose'][2]-z)<.009,row
def same(a,b):
 assert a['url']==b['url'] and abs(a['d']-b['d'])<1e-8,(a,b)
 if LIVE:
  for k in ('matrix','projection'):
   assert len(a[k])==len(b[k])==16 and max(abs(x-y) for x,y in zip(a[k],b[k]))<1e-5,(k,a,b)
 else:assert a['stillSHA256'] and a['stillSHA256']==b['stillSHA256']
def still_hash(row,name):
 if not LIVE:assert row['stillSHA256']==hashbytes((ROOT/'public/trail'/name).read_bytes()),(row,name)
def run():
 with sync_playwright() as pw:
  flags=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-extensions']
  flags+=['--use-gl=angle','--use-angle=gl-egl','--disable-vulkan','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-renderer-backgrounding'] if LIVE else ['--disable-webgl']
  b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=flags)
  D['engine']=b.version
  p=b.new_page(viewport={'width':WIDTH,'height':HEIGHT},device_scale_factor=1,reduced_motion='reduce')
  p.set_default_timeout(70000)
  p.on('pageerror',lambda e:D['errors'].append(str(e)))
  p.route('http**://**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  if LIVE:p.add_init_script(PROBE)
  p.goto((base+'/index.html' if LIVE else target.as_uri())+'?walk=circus&metres=0#circus',wait_until='domcontentloaded',timeout=180000)
  p.locator('#loading').wait_for(state='hidden',timeout=180000);p.locator('#trailPanel').wait_for()
  assert p.evaluate("document.body.classList.contains('live')")==LIVE
  if LIVE:
   p.evaluate('()=>__holdCircus(true)')
   D['gpu']=p.evaluate("""()=>{let g=document.querySelector('#world').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
  def click(name):p.locator('#'+name).click()
  def model(n):p.locator(f'[data-camera="{n-1}"]').click();assert p.evaluate(STATE)['angle']==n
  def shade(tag):
   museum=p.locator('#vTime').count()>0
   control=p.locator('#vTime' if museum else '#time')
   for _ in range(4):
    if tag in control.get_attribute('aria-label'):break
    if museum: control.click()
    else: p.keyboard.press('t')
   assert tag in control.get_attribute('aria-label')
  def shot(mark):
   key=f'{MODE}-{WIDTH}-{mark}.jpg'
   pre=p.evaluate(STATE)
   if LIVE:p.evaluate("()=>{__holdCircus(false);__pulseCircus()}")
   buf=p.screenshot(type='jpeg',quality=79,scale='css',timeout=35000)
   if LIVE:p.evaluate("()=>__holdCircus(true)")
   assert Image.open(BytesIO(buf)).size==(WIDTH,HEIGHT)
   (OUT/key).write_bytes(buf);D['renders'].append({'file':key,'sha256':hashbytes(buf),'pose':pre['pose'],'title':pre['title']})
  def pair(mark=False):
   cur=p.evaluate(STATE);n=cur['angle']
   click('vPair');p.locator('#vImage').wait_for()
   photo=p.evaluate("""async()=>{const e=document.getElementById('vImage');await e.decode();const b=e.src.startsWith('data:')?Uint8Array.from(atob(e.src.split(',',2)[1]),c=>c.charCodeAt(0)):await(await fetch(e.src)).arrayBuffer();
    return {digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join(''),alt:e.alt,links:[...document.querySelectorAll('#vCredit a')].map(a=>({href:a.href,text:a.textContent}))}}""")
   assert photo['digest']==hashbytes((ROOT/'public'/VIEWS[n-1]['match']).read_bytes()),photo
   if n==7:
    assert '282,4' in photo['alt']
    for l in VIEWS[6]['fieldLinks']:assert any(x['href']==l['url'] and 'нужна сеть' in x['text'] for x in photo['links']),photo
   if mark:shot(mark)
   click('vReturn');a=p.evaluate(STATE);assert a['angle']==n,(cur,a)
   if LIVE: assert max(abs(x-y) for x,y in zip(a['matrix'],cur['matrix']))<1e-5,(a,cur)
   D['changes'].append({'compare':n,'result':photo})
  for phase,tag in [('day','День'),('night','Ночь')]:
   shade(tag)
   a=p.evaluate(STATE);assert abs(a['d'])<1e-8 and 'Кассы и портик' in a['title'],a
   if LIVE:assert_pose(a,692.629,264.849)
   still_hash(a,'circus-walk-2'+('-night' if phase=='night' else '')+'.webp')
   shot(phase+'-route-1')
   click('trailNext');b0=p.evaluate(STATE)
   click('trailNext');c0=p.evaluate(STATE)
   assert 0<b0['d']<c0['d'] and abs(c0['d']-54.83580745306938)<.001,(a,b0,c0)
   assert '3 из 9' in c0['stage'].lower(),c0
   if LIVE:assert_pose(c0,690.271,302.644)
   still_hash(c0,'circus-walk-4'+('-night' if phase=='night' else '')+'.webp')
   shot(phase+'-route-3-forward')
   if LIVE:
    click('trailNext')
    click('trailReverse')
    click('trailNext')
   else:
    click('trailNext')
    click('trailPrev')
   ca=p.evaluate(STATE);assert abs(ca['d']-c0['d'])<1e-8,ca
   if LIVE:
    assert ca['dir']==-1
    assert_pose(ca,690.271,302.644)
    assert max(abs(x-y) for x,y in zip(c0['matrix'],ca['matrix']))<1e-5
   else:assert ca['stillSHA256']==c0['stillSHA256']
   shot(phase+'-route-3-back')
   click('trailPhoto');assert p.evaluate(STATE)['angle']==4;pair(phase+'-museum-4-photo')
   click('vClose');r=p.evaluate(STATE);same(ca,r)
   back='trailNext' if LIVE else 'trailPrev'
   click(back);br=p.evaluate(STATE)
   click(back);rr=p.evaluate(STATE)
   assert abs(br['d']-b0['d'])<1e-8 and abs(rr['d'])<1e-8,(br,rr)
   D['route'].append({'phase':phase,'progression':[a['d'],b0['d'],c0['d'],ca['d'],br['d'],rr['d']],'forward':c0,'back':ca,'afterMuseum':r})
   if LIVE:
    # toggle direction at start; static uses the simple previous/next pager
    click('trailReverse')
   click('trailPhoto');assert p.evaluate(STATE)['angle']==2
   shot(phase+'-view-2')
   pair(phase+'-museum-2-photo')
   p.locator('#vSpots [data-spot="8"]').click()
   assert p.evaluate(STATE)['angle']==8
   p.locator('#vSpots [data-spot="2"]').focus()
   p.keyboard.press('Enter')
   assert p.evaluate(STATE)['angle']==2
   model(7)
   for link in VIEWS[6]['fieldLinks']:
    anchor=p.get_by_role('link',name=link['label'])
    assert anchor.is_visible() and anchor.get_attribute('href')==link['url']
   pair(phase+'-east-scheme')
   p.locator('#vSpots [data-spot="11"]').click()
   assert p.evaluate(STATE)['angle']==11
   shot(phase+'-river')
   pair()
   click('vClose')
  assert not D['errors'],D['errors']
  D['success']=True
  b.close()
try: run()
except BaseException as e:
 D['failure']=repr(e)
 raise
finally:
 (OUT/f'{MODE}-{WIDTH}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
 server.shutdown()
