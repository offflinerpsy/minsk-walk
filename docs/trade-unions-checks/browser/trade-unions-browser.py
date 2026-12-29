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
D=dict(buildSHA256=sha(file.read_bytes()),slug=slug,width=w,height=h,renderer=mode,runs=[],consoleExceptions=[],runner='compact: native drawing/real controls, screenshots sampled rather than all combinations')
probe="""(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;
 P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&(n==='viewMatrix'||n==='projectionMatrix'))L.set(o,n);return o};
 P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};
 P.uniformMatrix4fv=function(...a){const n=L.get(a[0]),v=VP.get(this);if(n&&this.canvas.id==='world'&&v&&v[0]===this.drawingBufferWidth&&v[1]===this.drawingBufferHeight&&v[0]!==v[1]){
 const q=a[2];if(n==='viewMatrix'&&(Math.abs(q[12])+Math.abs(q[14])>5)&&Math.abs(q[15]-1)<.001){window.__view=Array.from(q);window.__vp=v;window.__seq=(window.__seq||0)+1}}return m.apply(this,a)};})()"""
helpers="""()=>{window.Q={k:id=>document.getElementById(id),frame:()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))),angle:()=>1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),cam:i=>document.querySelector('[data-camera="'+(i-1)+'"]').click(),rect:e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]},digest:async s=>{const b=Uint8Array.from(atob(s.split(',',2)[1]),c=>c.charCodeAt(0));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),b=>b.toString(16).padStart(2,'0')).join('')},r:()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,title:document.getElementById('trailTitle').textContent,matrix:window.__view?.slice()||null,vp:window.__vp})}}"""
def ss(p,c,f):
 bs=base64.b64decode(c.send('Page.captureScreenshot',dict(format='jpeg',quality=78,fromSurface=True,captureBeyondViewport=False))['data']); assert Image.open(BytesIO(bs)).size==(w,h);(out/f).write_bytes(bs);return dict(file=f,bytes=len(bs),sha256=sha(bs),size=[w,h])
def run():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-component-update','--disable-extensions']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-watchdog','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] if live else ['--disable-webgl']))
  D['engine']=b.version;p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce');p.set_default_timeout(90000);c=p.context.new_cdp_session(p)
  p.on('pageerror',lambda e:D['consoleExceptions'].append(str(e)))
  if live:p.add_init_script(probe)
  p.goto(file.as_uri()+'?walk=avenue&back=1#october',wait_until='domcontentloaded',timeout=150000);p.evaluate(helpers);p.locator('#loading').wait_for(state='hidden',timeout=420000);p.locator('#trailPanel').wait_for()
  assert p.evaluate("document.body.classList.contains('live')")==live
  before=p.evaluate("async()=>{await Q.frame();return Q.r()}");print('ready',slug,w,mode,flush=True)
  if live:
   assert len(before['matrix'])==16
   coords=p.evaluate("""()=>{for(let y of [.29,.37,.42,.5])for(let x of [.36,.41,.50,.58,.64]){let a=Math.floor(innerWidth*x),b=Math.floor(innerHeight*y);if(document.elementFromPoint(a,b)?.id==='world')return[a,b]}throw Error('no exposed renderer')}""");p.mouse.move(*coords);p.mouse.down();p.mouse.move(coords[0]+35,coords[1]+14,steps=1);p.mouse.up()
   before2=p.evaluate("async()=>{await Q.frame();return Q.r()}");assert max(abs(i-j) for i,j in zip(before2['matrix'],before['matrix']))>.001;before=before2
  else:before['stillSHA256']=p.evaluate("async()=>{const e=Q.k('still');await e.decode();return Q.digest(e.src)}")
  D['manualDragVerified']=live;D['routeBefore']=before;print('pose recorded; nonzero manual turn' if live else 'fallback tile recorded',flush=True)
  p.locator('#trailPhoto').click();assert 'Аркады' in p.locator('#openVisit').inner_text();p.locator('#openVisit').click();p.locator('#vTitle').wait_for();assert p.evaluate("new URL(location.href).searchParams.get('visit')")==slug
  chosen=4 if slug=='october' else 3
  checkjs="""async([i,live,takesk,cx,cz])=>{Q.cam(i);const k=Q.k,old=window.__seq||0;
   const err=()=>{const m=window.__view;if(!m)return 1e6;const x=-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),z=-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]);return Math.hypot(x-cx,z-cz)};let guard=0;while(live&&err()>.025&&guard++<10)await new Promise(r=>requestAnimationFrame(r));
   const st=Q.rect(k('vStage')),labs=[...k('vSpots').querySelectorAll('button')].map(e=>({s:e.innerText,to:e.dataset.spot,pos:Q.rect(e)}));
   const row={url:location.search+location.hash,angle:String(Q.angle()),title:k('vTitle').innerText,phase:k('vTime').title,stage:st,caption:Q.rect(document.querySelector('.vCaption')),labels:labs,live:k('vImage').hidden,viewMatrix:window.__view?.slice()||null,drawSequence:window.__seq||null,maxPositionErrorXZ:live?err():null,drawAfterInput:window.__seq>old};
   if(!live){await k('vImage').decode();row.posterSHA256=await Q.digest(k('vImage').src)}
   if(takesk){window.__qaCurrent=row;return row}return row
  }"""
  pairjs="""async([i,keyboard])=>{const k=Q.k;k('vPair').click();const e=k('vImage');await e.decode();const c=k('vCredit');const ph={width:e.naturalWidth,height:e.naturalHeight,src:c.querySelector('a').href,credit:c.innerText,sha256:await Q.digest(e.src),field:document.getElementById('tradeField')?.href};
   k('vReturn').click();if(Q.angle()!==i)throw Error('wrong angle after photo');let b=k('vSpots').querySelector('button');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),t=Number(b.dataset.spot),x=r.x+r.width/2,y=r.y+r.height/2,vis=document.elementFromPoint(x,y)?.closest('button')===b;
   if(!vis)throw Error('marker hidden');if(!keyboard){b.click();if(Q.angle()!==t)throw Error('marker transition failed')}return {ph,t,x,y,vis}
  }"""
  for phase,tag in [('day','День'),('night','Ночь')]:
   p.evaluate("name=>{for(let i=0;i<4&&!Q.k('vTime').title.includes(name);i++)Q.k('vTime').click();if(!Q.k('vTime').title.includes(name))throw Error('phase unreachable')}",tag)
   for i in range(1,N+1):
    print(phase,i,'begin',flush=True); sample=i in ((1,4,6) if live else (1,2,3,4,5,6))
    row=p.evaluate(checkjs,[i,live,sample,*V['views'][i-1]['pose'][:2]]); assert int(row['angle'])==i and row['title']==V['views'][i-1]['title'] and row['live']==live and row['labels'];st=row['stage']; assert all(a[2]>0 and a[3]>0 and a[0]>=-1 and a[0]+a[2]<=w+1 for a in [v['pos'] for v in row['labels']]), (i,row['labels'])
    if live:assert len(row['viewMatrix'])==16 and row['maxPositionErrorXZ']<.025,(i,row.get('viewMatrix'),row.get('maxPositionErrorXZ'))
    else:assert row['posterSHA256']==sha((root/'public/visits'/f"{slug}-{i}{'-night' if phase=='night' else ''}.webp").read_bytes())
    if i==4 and not (live and w==1350):row['screen']=ss(p,c,f'{slug}-{i}-{phase}-{mode}-{w}x{h}.jpg')
    pin=p.evaluate(pairjs,[i,sample]);ph=pin['ph'];v=V['views'][i-1];rel=v.get('compareCrop') or v['match'];assert ph['width'] and ph['height'] and ph['sha256']==sha((root/'public'/rel).read_bytes())
    photo=next((k for k in V['photos'] if k['photo']==v['match']),None)
    if not photo:photo={'source':next(k for k in json.loads((root/'data/places.json').read_text()) if k['id']==slug and k['photo']==v['match'])['photoPage']}
    assert unquote(ph['src'])==unquote(photo['source']);assert ph['field']==v['fieldSource'],(ph['field'],v['fieldSource']);ph['asset']=rel;row['photo']=ph
    if sample:
     c.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':pin['x'],'y':pin['y'],'button':'left','clickCount':1});c.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':pin['x'],'y':pin['y'],'button':'left','clickCount':1})
     assert p.evaluate("()=>Q.angle()")==pin['t'];p.evaluate("i=>{Q.cam(i);Q.k('vSpots').querySelector('button').focus()}",i);p.keyboard.press('Enter');assert p.evaluate("()=>Q.angle()")==pin['t'];row['pointerAndKeyboardTo']=str(pin['t'])
    else:row['markerActivationTo']=pin['t']
    D['runs'].append(row);print(phase,i,'ok',flush=True)
  after=p.evaluate("""async()=>{for(let j=0;j<4&&!Q.k('vTime').title.includes('День');j++)Q.k('vTime').click();Q.k('vClose').click();await Q.frame();return Q.r()}""")
  assert after['url']==before['url'] and abs(after['d']-before['d'])<1e-5
  if live:D['matrixMaxDelta']=max(abs(i-j) for i,j in zip(after['matrix'],before['matrix']));assert D['matrixMaxDelta']<1e-5
  else:after['stillSHA256']=p.evaluate("async()=>{const e=Q.k('still');await e.decode();return Q.digest(e.src)}");assert after['stillSHA256']==before['stillSHA256']
  assert not D['consoleExceptions'];D['routeAfter']=after;D['success']=True
  b.close()
try:run()
except Exception as e:D['failure']=repr(e);raise
finally:(out/f'{slug}-{mode}-{w}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
