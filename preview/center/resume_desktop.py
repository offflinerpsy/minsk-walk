"""Finish an interrupted evidence run on the same checked build, in small loopback sessions.
Arguments: prepared-stage-root evidence-dir slug [slug ...]. No access to the public Internet.
Keeps the original offline failure and the individual segments; will not mark evidence complete
unless all four exhibits / two pairs and direct-link reload were genuinely observed.
"""
import ast,base64,copy,functools,hashlib,http.server,json,os,sys,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root,out=map(lambda v:Path(v).resolve(),sys.argv[1:3]);slugs=sys.argv[3:]
base=json.loads((out/'1350-webgl-initial.json').read_text());par=json.loads((out/'asset-parity.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
assert par['everyOtherByteIdentical'] and par['offlinePackageSHA256']==base['combined']['sha256']==sha((root/'dist/index.html').read_bytes()) and par['localWebPackageSHA256']==sha((root/'index.html').read_bytes())
constants={n.targets[0].id:ast.literal_eval(n.value) for n in ast.parse(Path(__file__).with_name('browser.py').read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ('pace','matrix_probe')}
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=srv.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{srv.server_port}'
get=lambda p:json.loads(p.read_text())
put=lambda p,v:p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
cases={'alexander-square':('square-theatre',False),'kupala-theatre':('square-theatre',True),'circus':('circus-gates',False),'gorky-park-gates':('circus-gates',True)}
assert all(s in cases for s in slugs)
mobile=get(out/'390-webgl.json');assert mobile['complete']
def run(pw,slug):
 route,end=cases[slug];segment={'slug':slug,'variant':'Loopback companion from the same npm build; every payload, all code, markup and styles identical except asset URL table. New Chromium process for this exhibit.','parity':par['localWebPackageSHA256'],'errors':[]}
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--disable-background-networking','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1350,'height':875},device_scale_factor=1,reduced_motion='reduce')
 ctx.route('http**://**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort());p=ctx.new_page();p.set_default_timeout(120000);p.on('pageerror',lambda e:segment['errors'].append(str(e)))
 p.add_init_script(constants['pace']);p.add_init_script(constants['matrix_probe'])
 p.add_init_script("""const freeze=setInterval(()=>{const e=document.getElementById('loading');if(document.body?.classList.contains('live')&&e&&!e.getClientRects().length){window.__qaHold=true;window._recoveryReady=true;clearInterval(freeze)}},50)""")
 c=ctx.new_cdp_session(p)
 def click(id):p.evaluate("id=>{let b=document.getElementById(id);if(!b||b.disabled||!b.getClientRects().length)throw Error('not available '+id);b.click()}",id)
 def frame():p.evaluate('()=>window.__qaAdvance(34)')
 def pose():
  frame();pose=p.evaluate('window.__view?.slice()');assert pose and len(pose)==16;return pose
 start=('?walk='+route+'#'+('alexander-square' if route=='square-theatre' else 'circus'))
 last=slug=='gorky-park-gates'
 if last:start=next(r['directLink'] for x in mobile['pairs'] for r in x['visits'] if r['slug']==slug)
 p.goto(url+'/index.html'+start,wait_until='domcontentloaded',timeout=300000)
 p.wait_for_function('window._recoveryReady',polling=120,timeout=360000)
 assert p.evaluate("[innerWidth,innerHeight,document.body.classList.contains('live')]")==[1350,875,True]
 segment['renderer']=p.evaluate("()=>{let g=document.getElementById('world').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}")
 print(slug,'loaded',flush=True)
 if last:
  assert p.evaluate("location.search+location.hash")==start
  title=p.locator('#vTitle').inner_text();assert title==mobile['directLinkReload'];segment['directLinkReload']=title
  click('vClose');click('trailEntry');click('route-'+route)
 click('trailMap');assert p.evaluate("document.getElementById('atlas').getClientRects().length>0");segment['mapMarkerCount']=p.locator('#labels [data-route-position]').count();assert segment['mapMarkerCount']>1;click('closeMap')
 needle='Купаловский театр' if route=='square-theatre' else 'Белгосцирк'
 hit=p.evaluate("""needle=>{const q=document.getElementById('query');q.focus();q.value=needle;q.dispatchEvent(new Event('input',{bubbles:true}));const v=document.querySelector('#results button');if(!v||!v.getClientRects().length)throw Error('no search result');return v.innerText}""",needle);segment['search']=hit;p.keyboard.press('Escape')
 p.evaluate("end=>{const a=document.querySelectorAll('#trailMarks button');a[end?a.length-1:0].click()}",end)
 position="()=>[location.search+location.hash,+trailBar.value,trailTitle.textContent]"
 before=p.evaluate(position);beforePose=pose();print(slug,'route measured',flush=True);click('trailPhoto')
 assert p.evaluate("new URL(location.href).searchParams.get('visit')")==slug
 target=p.evaluate("()=>{let z=document.querySelector('#vSpots button');if(!z)throw Error('no marker');const n=z.dataset.spot;z.click();return n}")
 angle=p.evaluate("location.search+location.hash");click('vPair');decoded=p.evaluate("async()=>{let x=document.getElementById('vImage');await x.decode();return [x.naturalWidth,x.naturalHeight]}");assert min(decoded)>0;credit=p.locator('#vCredit a').first.get_attribute('href');click('vReturn');assert p.evaluate("location.search+location.hash")==angle
 for phase,suffix in [('День','day'),('Ночь','night')]:
  p.evaluate("s=>{let b=document.getElementById('vTime');for(let j=0;j<4&&!b.title.includes(s);j++)b.click();if(!b.title.includes(s))throw Error('phase')}",phase);frame()
  raw=c.send('Page.captureScreenshot',{'format':'jpeg','quality':67,'fromSurface':True,'captureBeyondViewport':False})['data'];f=out/('1350-webgl-'+slug+'-'+suffix+'.jpg');f.write_bytes(base64.b64decode(raw));print(slug,suffix,'screenshot',len(raw),flush=True)
 p.evaluate("()=>{let b=document.getElementById('vTime');for(let j=0;j<4&&!b.title.includes('День');j++)b.click()}");click('vClose');afterPose=pose();after=p.evaluate(position);delta=max(abs(a-v) for a,v in zip(beforePose,afterPose));assert delta<1e-5 and before==after,(slug,delta,before,after)
 segment['visit']={'slug':slug,'before':before,'after':after,'renderedRouteBefore':beforePose,'renderedRouteAfter':afterPose,'poseDelta':delta,'markerTarget':target,'photo':credit,'decodedPixels':decoded,'directLink':angle};assert not segment['errors']
 put(out/('1350-webgl-segment-'+slug+'.json'),segment);print(slug,'complete',flush=True);ctx.close();b.close()
with sync_playwright() as pw:
 for slug in slugs:run(pw,slug)
srv.shutdown()
record=copy.deepcopy(base);record.update(desktopSingleSessionComplete=False,desktopRecovery={'original':'1350-webgl-initial.json','firstFailure':'Locator.evaluate: Target crashed on photo decode at kupala-theatre. Do not interpret this as a successful uninterrupted desktop run.','method':'Initial first return and nine-route navigation on full standalone; other exhibits on verified byte-identical local web companion with separate Chromium sessions. The standalone benchmark remains unchanged.','parity':'asset-parity.json'})
for f in sorted(out.glob('1350-webgl-segment-*.json')):
 x=get(f);assert not x['errors'] and x['parity']==par['localWebPackageSHA256'];route,_=cases[x['slug']];row=next((v for v in record['pairs'] if v['route']==route),None)
 if row is None:row={'route':route,'mapMarkerCount':x['mapMarkerCount'],'search':x['search'],'visits':[]};record['pairs'].append(row)
 row['visits']=[v for v in row['visits'] if v['slug']!=x['slug']]+[x['visit']]
 if 'directLinkReload' in x:record['directLinkReload']=x['directLinkReload']
record['complete']=({v['slug'] for pair in record['pairs'] for v in pair['visits']}==set(cases) and bool(record.get('directLinkReload')) and len(record['routeReachability'])==9)
put(out/'1350-webgl.json',record);print('combined coverage:',record['complete'])
