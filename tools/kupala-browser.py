"""Live package/Chrome WebGL or fallback, no app modifications. Batch DOM reads within same task, only observe native viewMatrix. GPU-sync RAF only after changing camera; individual UI screenshots sampled separately from all native-frame state and photo SHA checks."""
import sys,json,base64,hashlib,time,os
from pathlib import Path
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True)
slug=sys.argv[3];w=int(sys.argv[4]);h={390:844,1350:875}[w];mode=sys.argv[5];live=mode=="webgl"
V=json.loads((root/'data'/('trade-unions-visit.json' if slug=='trade-unions' else 'visit-'+slug+'.json')).read_text()); N=len(V['views']);sha=lambda b:hashlib.sha256(b).hexdigest();file=root/'dist/index.html'
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
Thread(target=srv.serve_forever,daemon=True).start()
baseurl='http://127.0.0.1:'+str(srv.server_port)
parity=json.loads((out/'online-offline-parity.json').read_text());assert parity['everyOtherByteIdentical'] and parity['offlinePackageSHA256']==sha(file.read_bytes()) and parity['localWebPackageSHA256']==sha((root/'index.html').read_bytes())
D=dict(buildSHA256=parity['localWebPackageSHA256'],offlineBuildSHA256=parity['offlinePackageSHA256'],artifactVariant='local web index generated in SAME npm build; public assets, code, CSS and fonts verified against offline bytes; loopback only',slug=slug,width=w,height=h,renderer=mode,runs=[],consoleExceptions=[],runner='compact: native drawing/real controls, screenshots all viewport/day/night/pose frames saved independently')
probe="""(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;
 P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&(n==='viewMatrix'||n==='projectionMatrix'))L.set(o,n);return o};
 P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};
 P.uniformMatrix4fv=function(...a){const n=L.get(a[0]),v=VP.get(this);if(n&&this.canvas.id==='world'&&v&&v[0]===this.canvas.width&&v[1]===this.canvas.height&&v[0]!==v[1]){
 const q=a[2];if(n==='projectionMatrix'&&Math.abs(q[15])<.001&&Math.abs(q[11]+1)<.001)window.__projection=Array.from(q);if(n==='viewMatrix'&&(Math.abs(q[12])+Math.abs(q[14])>5)&&Math.abs(q[15]-1)<.001){const b=window.__view;if(!b||q[12]!==b[12]||q[13]!==b[13]||q[14]!==b[14]||q[2]!==b[2]||q[6]!==b[6]||q[10]!==b[10])window.__view=Array.from(q);window.__vp=v;window.__seq=(window.__seq||0)+1}}return m.apply(this,a)};})()"""
pace="""(()=>{const native=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),q=new Map();let no=10,armed=0,clock=0;window.__qaHold=false;
const flush=t=>{const v=Array.from(q.values());q.clear();for(const f of v)f.call(window,t)};
const schedule=()=>{if(!armed&&!window.__qaHold)armed=native(t=>{armed=0;if(!window.__qaHold){flush(t);if(q.size)schedule()}})};
window.requestAnimationFrame=cb=>{let id=++no;q.set(id,cb);schedule();return id};window.cancelAnimationFrame=id=>q.delete(id);
window.__qaAdvance=(ms=0)=>{if(armed)cancel(armed);armed=0;clock=Math.max(clock,performance.now())+ms;flush(clock);return Promise.resolve()}})()"""
helpers="""()=>{window.Q={k:id=>document.getElementById(id),frame:()=>window.__qaHold?window.__qaAdvance():new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))),angle:()=>1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),cam:i=>document.querySelector('[data-camera="'+(i-1)+'"]').click(),rect:e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]},digest:async s=>{const b=s.startsWith('data:')?Uint8Array.from(atob(s.split(',',2)[1]),c=>c.charCodeAt(0)):await (await fetch(s)).arrayBuffer();return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),b=>b.toString(16).padStart(2,'0')).join('')},r:()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,title:document.getElementById('trailTitle').textContent,matrix:window.__view?.slice()||null,vp:window.__vp})}}"""
def ss(p,c,f):
 bs=base64.b64decode(c.send('Page.captureScreenshot',dict(format='jpeg',quality=78,fromSurface=True,captureBeyondViewport=False))['data']); assert Image.open(BytesIO(bs)).size==(w,h);(out/f).write_bytes(bs);return dict(file=f,bytes=len(bs),sha256=sha(bs),size=[w,h])
def run():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-component-update','--disable-extensions']+((['--use-gl=angle','--use-angle=gl-egl','--disable-vulkan','--ignore-gpu-blocklist'] if os.environ.get('QA_GL')=='mesa' else ['--use-angle=swiftshader','--enable-unsafe-swiftshader'])+['--disable-gpu-watchdog','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] if live else ['--disable-webgl']))
  D['engine']=b.version;p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=float(os.environ.get('QA_DPR','1')),reduced_motion='reduce');p.set_default_timeout(90000);c=p.context.new_cdp_session(p)
  p.on('pageerror',lambda e:D['consoleExceptions'].append(str(e)))
  if live:p.add_init_script(pace);p.add_init_script(probe)
  p.route('http**://**/*',lambda r:r.continue_() if r.request.url.startswith(baseurl+'/') else r.abort()) # prove offline, never fetch external references
  print('launch ok',flush=True);p.goto(baseurl+'/index.html'+os.environ.get('ENTRY','?walk=avenue&back=1#october'),wait_until='domcontentloaded',timeout=150000);p.evaluate(helpers);print('document ready',flush=True);p.locator('#loading').wait_for(state='hidden',timeout=420000);p.locator('#trailPanel').wait_for()
  assert p.evaluate("document.body.classList.contains('live')")==live
  D['observedViewport']=p.evaluate("()=>[innerWidth,innerHeight,document.documentElement.clientWidth,devicePixelRatio]");assert D['observedViewport'][:2]==[w,h]
  if live:D['observedGPU']=p.evaluate("()=>{let g=document.getElementById('world').getContext('webgl2');let e=g.getExtension('WEBGL_debug_renderer_info');return {version:g.getParameter(g.VERSION),renderer:g.getParameter(e.UNMASKED_RENDERER_WEBGL)}}")

  if live:p.evaluate('()=>window.__qaHold=true')
  D['animationClock']='one real renderer tick on demand during stationary exhibit inspection; no replacement geometry, images, mock contexts, or altered application code'
  print('route loaded; manual clock on',flush=True)
  if slug in ('circus','kupala-theatre') and live and w==1350:
   edge=p.evaluate("""async()=>{const k=Q.k;k('trailNext').click();k('trailNext').click();k('trailReverse').click();const start=+k('trailBar').value;k('trailPlay').click();await new Promise(r=>setTimeout(r,180));await Q.frame();k('trailPlay').click();await Q.frame();const end=+k('trailBar').value;return {start_m:start,end_m:end,delta_m:start-end,back:new URL(location.href).searchParams.get('back'),reverse:k('trailPanel').classList.contains('inReverse')}}""")
   assert edge['back']=='1' and edge['reverse'] and 0.01<edge['delta_m']<3,edge
   D['reverseRouteNearStop']=edge;print('reverse near-stop resume challenge:',edge,flush=True)
  if not live:p.locator('#trailNext').click() # Return must restore a non-first photographic stop too.
  before=p.evaluate("async()=>{await Q.frame();return Q.r()}");print('ready',slug,w,mode,flush=True)
  if live:
   assert len(before['matrix'])==16
   coords=p.evaluate("""()=>{for(let y of [.29,.37,.42,.5])for(let x of [.36,.41,.50,.58,.64]){let a=Math.floor(innerWidth*x),b=Math.floor(innerHeight*y);if(document.elementFromPoint(a,b)?.id==='world')return[a,b]}throw Error('no exposed renderer')}""");p.mouse.move(*coords);p.mouse.down();p.mouse.move(coords[0]+35,coords[1]+14,steps=1);p.mouse.up()
   before2=p.evaluate("async()=>{await Q.frame();return Q.r()}");assert max(abs(i-j) for i,j in zip(before2['matrix'],before['matrix']))>.001;before=before2
  else:before['stillSHA256']=p.evaluate("async()=>{const e=Q.k('still');await e.decode();return Q.digest(e.src)}")
  D['manualDragVerified']=live;D['routeBefore']=before;print('pose recorded; nonzero manual turn' if live else 'fallback tile recorded',flush=True)
  p.evaluate("()=>Q.k('trailMap').click()");p.locator('#atlas').wait_for(); assert p.locator('#atlasTop').inner_text().find('стык со сквером')>=0
  labels=p.locator('#labels [data-route-position]').count(); assert labels==6; D['mapLabels']=labels
  p.locator('#closeMap').click();
  if p.locator('#mobileSearch').is_visible():p.locator('#mobileSearch').click()
  p.locator('#query').fill('Купалаўскі тэатр');assert 'Купаловский театр' in p.locator('#results button').first.inner_text();p.keyboard.press('Escape');assert not p.locator('#results').is_visible();D['searchAlias']='Купалаўскі тэатр'
  p.evaluate("()=>Q.k('trailPhoto').click()")
  if slug not in ('circus','kupala-theatre'):assert p.locator('#openVisit').is_visible();p.evaluate("()=>Q.k('openVisit').click()")
  p.locator('#vTitle').wait_for();assert p.evaluate("new URL(location.href).searchParams.get('visit')")==slug
  chosen=4 if slug=='october' else 3
  checkjs="""async([i,live,takesk,cx,cz])=>{Q.cam(i);const k=Q.k,old=window.__seq||0;
   const err=()=>{const m=window.__view;if(!m)return 1e6;const x=-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),z=-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]);return Math.hypot(x-cx,z-cz)};let guard=0;while(live&&err()>.025&&guard++<10)await Q.frame();if(live&&window.__qaHold&&i===1)await Q.frame();
   const st=Q.rect(k('vStage')),labs=[...k('vSpots').querySelectorAll('button')].map(e=>({s:e.innerText,to:e.dataset.spot,pos:Q.rect(e)}));
   const row={url:location.search+location.hash,angle:String(Q.angle()),title:k('vTitle').innerText,phase:k('vTime').title,stage:st,caption:Q.rect(document.querySelector('.vCaption')),labels:labs,live:k('vImage').hidden,viewMatrix:window.__view?.slice()||null,projectionMatrix:window.__projection?.slice()||null,drawSequence:window.__seq||null,maxPositionErrorXZ:live?err():null,drawAfterInput:window.__seq>old};
   if(!live){await k('vImage').decode();row.posterSHA256=await Q.digest(k('vImage').src)}
   if(takesk){window.__qaCurrent=row;return row}return row
  }"""
  pairjs="""async([i,keyboard])=>{const k=Q.k;const e=k('vImage');await e.decode();const c=k('vCredit');const ph={width:e.naturalWidth,height:e.naturalHeight,src:c.querySelector('a').href,credit:c.innerText,counter:k('vCounter').innerText,pairButton:k('vPair')?.innerText,offlineNote:document.getElementById('tradeLocatorNote')?.innerText,original:document.querySelector('#tradeOriginal, #vCredit .compareSource a')?.href,originalText:document.querySelector('#tradeOriginal, #vCredit .compareSource a')?.innerText,alt:e.alt,sha256:await Q.digest(e.src),field:document.getElementById('tradeField')?.href};
   ph.transformBefore=e.style.transform;k('vPlus').click();ph.transformZoom=e.style.transform;if(new DOMMatrix(getComputedStyle(e).transform).a<=1)throw Error('photo not zoomable');k('vCenter').click();ph.transformReset=e.style.transform;ph.networkLinks=[...document.querySelectorAll('#visitShell a')].map(a=>({text:a.innerText,href:a.href})).filter(a=>a.href&&a.text);
   k('vReturn').click();if(Q.angle()!==i)throw Error('wrong angle after photo');let b=k('vSpots').querySelector('button');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),t=Number(b.dataset.spot),x=r.x+r.width/2,y=r.y+r.height/2,vis=document.elementFromPoint(x,y)?.closest('button')===b;
   if(!vis)throw Error('marker hidden');if(!keyboard){b.click();if(Q.angle()!==t)throw Error('marker transition failed')}return {ph,t,x,y,vis}
  }"""
  for phase,tag in [('day','День'),('night','Ночь')]:
   p.evaluate("name=>{for(let i=0;i<4&&!Q.k('vTime').title.includes(name);i++)Q.k('vTime').click();if(!Q.k('vTime').title.includes(name))throw Error('phase unreachable')}",tag)
   for i in range(1,N+1):
    print(phase,i,'begin',flush=True); sample=(not live and i%2==1) or i==N or i==chosen
    row=p.evaluate(checkjs,[i,live,sample,*V['views'][i-1]['pose'][:2]]); assert int(row['angle'])==i and row['title']==V['views'][i-1]['title'] and row['live']==live and row['labels'];st=row['stage']; assert all(a[2]>0 and a[3]>0 and a[0]>=-1 and a[0]+a[2]<=w+1 for a in [v['pos'] for v in row['labels']]), (i,row['labels'])
    if 'stageRasterData' in row:
     pix=base64.b64decode(row.pop('stageRasterData').split(',',1)[1]);im=Image.open(BytesIO(pix));name=f'{slug}-{i:02d}-{phase}-actual-webgl-stage-{w}x{h}.jpg';(out/name).write_bytes(pix)
     extrema=im.convert('L').getextrema();row['actualGLStageRaster']={'file':name,'sha256':sha(pix),'canvasPixels':list(im.size),'viewport':[w,h],'brightnessExtrema':list(extrema),'visible':extrema[1]-extrema[0]>5}
    if live:assert len(row['viewMatrix'])==16 and row['maxPositionErrorXZ']<.025,(i,row.get('viewMatrix'),row.get('maxPositionErrorXZ'))
    else:assert row['posterSHA256']==sha((root/'public/visits'/f"{slug}-{i}{'-night' if phase=='night' else ''}.webp").read_bytes())
    if not live or (i in (1, 2, 3, 4, 5, 6, 7, 8) and os.environ.get('QA_FULL_WEBGL')=='1'):row['screen']=ss(p,c,f'{slug}-{i:02d}-{phase}-{mode}-{w}x{h}.jpg')
    p.evaluate("async()=>{Q.k('vPair').click();await Q.k('vImage').decode();await Q.frame()}");
    if phase=='day' and (not live or i==2):row['photoScreen']=ss(p,c,f'{slug}-{i:02d}-photo-{mode}-{w}x{h}.jpg')
    pin=p.evaluate(pairjs,[i,sample]);ph=pin['ph'];v=V['views'][i-1];rel=v.get('compareCrop') or v['match'];assert ph['width'] and ph['height'] and ph['sha256']==sha((root/'public'/rel).read_bytes())
    photo=next((k for k in V['photos'] if k['photo']==v['match']),None)
    if not photo:photo={'source':next(k for k in json.loads((root/'data/places.json').read_text()) if k['id']==slug and k['photo']==v['match'])['photoPage']}
    assert unquote(ph['src'])==unquote(photo['source']);assert not v.get('fieldSource') or any(a['href']==v['fieldSource'] for a in ph['networkLinks']),(v.get('fieldSource'),ph['networkLinks']);ph['asset']=rel;row['photo']=ph
    if v.get('kind')=='locator':
     assert 'схема' in ph['counter'].lower() and ('282,4' in ph['alt'] or '282.4' in ph['alt']),ph
     assert not photo.get('external') or any(a['href']==photo['external'] for a in ph['networkLinks']),(photo,ph)
    if v.get('fieldOriginal'):assert unquote(ph.get('original',''))==unquote(v['fieldOriginal']) and 'сет' in ph.get('originalText','').lower(),(i,ph)
    if v.get('offlineNote'):assert ph.get('offlineNote')==v['offlineNote'] or not v.get('compareCrop'),(i,v['offlineNote'],ph.get('offlineNote'))
    if sample:
     c.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':pin['x'],'y':pin['y'],'button':'left','clickCount':1});c.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':pin['x'],'y':pin['y'],'button':'left','clickCount':1})
     assert p.evaluate("()=>Q.angle()")==pin['t'];p.evaluate("i=>{Q.cam(i);Q.k('vSpots').querySelector('button').focus()}",i);p.keyboard.press('Enter');assert p.evaluate("()=>Q.angle()")==pin['t'];row['pointerAndKeyboardTo']=str(pin['t'])
    else:row['markerActivationTo']=pin['t']
    row['allMarkerTargets']=p.evaluate("""i=>{Q.cam(i);const n=Q.k('vSpots').querySelectorAll('button').length,targets=[];for(let j=0;j<n;j++){const e=Q.k('vSpots').querySelectorAll('button')[j],t=+e.dataset.spot,label=e.innerText;e.click();if(Q.angle()!==t)throw Error('unresolved additional marker from '+i);targets.push({label,to:t});Q.cam(i)}return targets}""",i)
    D['runs'].append(row); (out/f'{slug}-{mode}-{w}.partial.json').write_text(json.dumps(D,ensure_ascii=False)+'\n'); c.send('HeapProfiler.collectGarbage') if live else None; print(phase,i,'ok',flush=True)
  if slug=='kupala-theatre':
   p.evaluate("async()=>{Q.cam(6);await Q.frame();Q.k('vPlus').click();await Q.frame()}")
   x,y=p.evaluate("()=>{const host=Q.k('vFrame'),r=host.getBoundingClientRect();for(const j of [.30,.38,.44,.50,.57])for(const i of [.25,.33,.68,.74]){const a=Math.round(r.left+r.width*i),b=Math.round(r.top+r.height*j);if(host.contains(document.elementFromPoint(a,b))&&host.contains(document.elementFromPoint(a+24,b+10)))return [a,b]}throw Error('no unobstructed drag zone')}" )
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+24,y+10,steps=2);p.mouse.up()
   cas="async()=>{await Q.frame();return {i:Q.angle(),v:window.__view?.slice(),pr:window.__projection?.slice(),tx:Q.k('vImage').style.transform}}"
   pr=p.evaluate(cas);assert pr['i']==6,('drag navigated instead of rotating',pr)
   p.evaluate("()=>Q.k('vPair').click()"); e=p.locator('#vImage');e.wait_for();p.locator('#vPlus').click();assert p.evaluate("()=>new DOMMatrix(getComputedStyle(Q.k('vImage')).transform).a")>1
   p.evaluate("()=>Q.k('vReturn').click()");post=p.evaluate(cas);assert post['i']==6,('photo return changed angle',pr,post)
   if live:
    assert all(len(pr.get(k,[]))==16 and max(abs(x-y) for x,y in zip(pr[k],post[k]))<1e-5 for k in ['v','pr']),(pr,post)
   else:assert pr['tx']==post['tx'] and '1.38' in pr['tx'],(pr,post)
   D['roundTripCustomVisitCamera']={'before':pr,'after':post,'zoomedPhoto':True}
  print('checking exact return to actual route',flush=True);after=p.evaluate("""async()=>{for(let j=0;j<4&&!Q.k('vTime').title.includes('День');j++)Q.k('vTime').click();Q.k('vClose').click();await Q.frame();return Q.r()}""")
  assert after['url']==before['url'] and abs(after['d']-before['d'])<1e-5
  if live:D['matrixMaxDelta']=max(abs(i-j) for i,j in zip(after['matrix'],before['matrix']));assert D['matrixMaxDelta']<1e-5
  else:after['stillSHA256']=p.evaluate("async()=>{const e=Q.k('still');await e.decode();return Q.digest(e.src)}");assert after['stillSHA256']==before['stillSHA256']
  if slug=='kupala-theatre' and os.environ.get('QA_KUPALA_REVIEW')=='1':
   D['arrivalR2']={}
   capture=lambda name:ss(p,c,f'arrival-{name}-{mode}-{w}x{h}.jpg')
   sample="()=>{const k=Q.k,m=window.__view||[],[x,y,z]=[0,4,8].map(i=>-(m[i]*m[12]+m[i+1]*m[13]+m[i+2]*m[14]));return {d:+k('trailBar').value,heading:Math.atan2(m[2],m[10]),x,y,z,stage:k('trailStage').innerText,hint:k('trailHint').innerText,reversed:k('trailPanel').classList.contains('inReverse'),phase:k('time').getAttribute('aria-label')}}"
   switch="async name=>{for(let j=0;j<4&&!Q.k('time').getAttribute('aria-label').includes(name);j++)Q.k('time').click();if(!Q.k('time').getAttribute('aria-label').includes(name))throw Error('arrival phase unreachable');await Q.frame()}"
   if live:
    p.emulate_media(reduced_motion='no-preference')
    start=p.evaluate("async()=>{const bar=Q.k('trailBar');if(Q.k('trailPanel').classList.contains('inReverse'))Q.k('trailReverse').click();bar.value='93.125';bar.dispatchEvent(new Event('input'));await Q.frame();return +bar.value}")
    assert abs(start-93.125)<.001,start
    p.evaluate(switch,'День')
    initial=p.evaluate(sample);initial['screen']=capture('approach-start')
    p.evaluate("()=>Q.k('trailPlay').click()")
    rows=[]
    for i in range(40):
     p.evaluate("()=>window.__qaAdvance(175)")
     row=p.evaluate(sample);rows.append(row)
     if row['d']>=98.435:
      row['screen']=capture('physical-threshold');break
    assert rows[-1]['d']>98.435 and rows[-1]['d']<98.436,rows[-1]
    assert len(rows)>=10 and all(0<=b['d']-a['d']<=1.38 and ((b['x']-a['x'])**2+(b['z']-a['z'])**2)**.5<=.38 for a,b in zip([initial]+rows,rows)),[(r['d'],r['x'],r['z']) for r in rows]
    assert abs(rows[-1]['x']-375.90954)<.32 and abs(rows[-1]['z']-719.47244)<.35,rows[-1]
    for i in range(17):p.evaluate("()=>window.__qaAdvance(175)")
    overview=p.evaluate(sample)
    assert overview['d']==rows[-1]['d'] and 7.5<((overview['x']-rows[-1]['x'])**2+(overview['z']-rows[-1]['z'])**2)**.5<8.31,(overview,rows[-1])
    assert 'порог' in overview['hint'] and 'остановка' in overview['stage'].lower(),overview
    D['arrivalR2'].update({'distanceNote':'The visible distance control updates at whole-metre boundaries; uninterrupted position increments come from native camera matrices.', 'start':initial,'approach':rows,'day':{**overview,'screen':capture('day')}})
    p.evaluate(switch,'Ночь');D['arrivalR2']['night']={**p.evaluate(sample),'screen':capture('night')}
    p.evaluate("()=>{Q.k('trailReverse').click();Q.k('trailPlay').click()}")
    turn=[]
    for i in range(24):
     p.evaluate("()=>window.__qaAdvance(175)")
     row=p.evaluate(sample);turn.append(row)
     if row['d']<overview['d']-.38:break
    assert turn[-1]['reversed'] and turn[-1]['d']<overview['d']-.38,turn[-1]
    assert any(abs(r['x']-375.90954)<.08 and abs(r['z']-719.47244)<.08 for r in turn),turn
    import math
    assert abs(math.atan2(math.sin(turn[-1]['heading']-overview['heading']),math.cos(turn[-1]['heading']-overview['heading'])))>2.5,turn[-1]
    turn[-1]['screen']=capture('turn-out');D['arrivalR2']['turn']=turn
   else:
    p.evaluate("()=>Q.k('trailMarks').querySelector('button:last-child').click()")
    for nm,tag,suffix in [('day','День',''),('night','Ночь','-night')]:
     p.evaluate(switch,tag)
     row=p.evaluate(sample);assert 98.435<row['d']<98.436,row
     row['stillDigest']=p.evaluate("async()=>{const e=Q.k('still');await e.decode();return Q.digest(e.src)}")
     assert row['stillDigest']==sha((root/'public/trail'/f'kupala-door{suffix}.webp').read_bytes()),row
     row['screen']=capture(nm);D['arrivalR2'][nm]=row
    D['arrivalR2']['mode']='Static stop with exact build assets. Movement and turning are available only in the WebGL renderer.'
   print('arrival at 98.435 m: verified',flush=True)
  if slug=='kupala-theatre' and os.environ.get('QA_KUPALA_R3')=='1':
   # Actual traversal UI. Sample the same map stations in reverse and forward order.
   direction="async rev=>{const k=Q.k;if(k('trailPanel').classList.contains('inReverse')!==rev)k('trailReverse').click();await Q.frame();return k('trailPanel').classList.contains('inReverse')}"
   r3=[]
   for rev in [False,True]:
    assert p.evaluate(direction,rev)==rev
    distance=[0,20.529664248947142,54.731257939038585,60.0,64.0,84.1648348538627]
    if not live:distance=[0,20.529664248947142,54.731257939038585,84.1648348538627]
    if rev: distance.reverse()
    series=[]
    for d in distance:
     row=p.evaluate("""async(d)=>{const k=Q.k,bar=k('trailBar');bar.value=d;bar.dispatchEvent(new Event('input'));await Q.frame();const m=window.__view||[];return {d:+bar.value,label:k('trailStage').innerText,reverse:k('trailPanel').classList.contains('inReverse'),camera:window.__view?{x:-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),z:-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14])}:null}}""",d)
     assert abs(row['d']-d)<.0001 and row['reverse']==rev,row
     if not live:row['posterSHA256']=p.evaluate("async()=>{let e=Q.k('still');await e.decode();return Q.digest(e.src)}")
     series.append(row)
    if live:assert sum(((b['camera']['x']-a['camera']['x'])**2+(b['camera']['z']-a['camera']['z'])**2)**.5 for a,b in zip(series,series[1:]))>55,series
    else:assert len(set(s['posterSHA256'] for s in series))>=3,series
    series[-1]['screen']=ss(p,c,f'trail-{"return" if rev else "out"}-{mode}-{w}.jpg')
    r3.append(series)
   D['squareToCornerAndBack']=r3
  assert not D['consoleExceptions'];D['routeAfter']=after;D['success']=True;print('verified route return',flush=True);(out/f'{slug}-{mode}-{w}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
  if live and os.environ.get('QA_EXTRA_SHOTS')=='1':
   D['supplementalScreens']=[]
   try:
    p.evaluate("()=>{window.__qaHold=false;requestAnimationFrame(()=>{});Q.k('trailPhoto').click();if(!new URL(location.href).searchParams.has('visit'))Q.k('openVisit').click();Q.cam(3)}")
    for nm,tag in [('day','День'),('night','Ночь')]:
     p.evaluate("t=>{for(let j=0;j<4&&!Q.k('vTime').title.includes(t);j++)Q.k('vTime').click()}",tag)
     name=f'{slug}-03-{nm}-full-native-{w}x{h}.jpg';bb=p.screenshot(type='jpeg',quality=68,timeout=10000,scale='css');img=Image.open(BytesIO(bb));assert img.size==(w,h);(out/name).write_bytes(bb);D['supplementalScreens'].append({'phase':nm,'file':name,'sha256':sha(bb),'size':[w,h],'view':3})
   except Exception as e:D['supplementalCaptureLimit']=str(e).splitlines()[0];print('optional compositor capture:',D['supplementalCaptureLimit'],flush=True)
  b.close()
  print('browser closed',flush=True)
# Two independent workers may share a capture slot handoff. Never replace a
# completed identical run with stale/interleaved output.
if os.environ.get('QA_KUPALA_R3')=='1' and w==1350 and live:
 import fcntl
 import tempfile
 key=sha(str(out).encode())[:16]
 lock=open(Path(tempfile.gettempdir())/('kupala-r3-1350-'+key+'.lock'),'a+')
 fcntl.flock(lock,fcntl.LOCK_EX)
 receipt=out/f'{slug}-{mode}-{w}.json'
 if receipt.exists():
  prev=json.loads(receipt.read_text())
  if prev.get('success') and prev.get('buildSHA256')==D['buildSHA256'] and prev.get('squareToCornerAndBack'):
   print('Same completed rendering and route receipts; see 1350-live.log');sys.exit(0)
try:run()
except Exception as e:D['failure']=repr(e);raise
finally:(out/f'{slug}-{mode}-{w}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
