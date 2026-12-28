"""Run the real release without source changes. Output links/bytes are relative to this build."""
from pathlib import Path
import sys, json, hashlib, base64, time, io, os
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True)
slug=sys.argv[3]; w=int(sys.argv[4]);h={390:844,1350:875}[w]
mode=sys.argv[5];live=mode=='webgl'; changed=list(map(int,sys.argv[6].split(','))) if len(sys.argv)>6 and sys.argv[6]!='all' else None
file=Path(os.environ.get('STANDALONE',root/'dist/index.html')).resolve();assert file.is_file()
V=json.loads((root/'data'/('visit-'+slug+'.json')).read_text())
n=len(V['views']); changed=changed or list(range(1,n+1)); sha=lambda b:hashlib.sha256(b).hexdigest()
outfile=out/f'{slug}-{mode}-{w}.json'
# A queued standard retry must not replace an already completed native-frame run for the same artifact.
if slug=='bridge' and w==390 and mode=='webgl' and outfile.exists():
 prior=json.loads(outfile.read_text())
 if prior.get('success') and prior.get('frameScheduling') and prior.get('buildSHA256')==sha(file.read_bytes()) and len(prior.get('runs',[]))==2*n:
  print('Complete final mobile profile already verified by native Chromium compositor; receipt preserved.');sys.exit(0)
D=dict(buildSHA256=sha(file.read_bytes()),slug=slug,width=w,height=h,renderer=mode,runs=[],consoleExceptions=[],captureRequested=changed)
# Observe uniforms sent by the application. Exclude any square shadow/mirror viewport,
# fullscreen postprocessing quad (orthographic view matrix), and non-world canvases.
probe="""(()=>{
 const P=WebGL2RenderingContext.prototype, L=new WeakMap(),vp=new WeakMap();
 const bind=(k,f)=>{const o=P[k];P[k]=function(...a){return f.call(this,o,a)}}
 bind('getUniformLocation',function(o,a){const loc=o.apply(this,a);if(loc)L.set(loc,a[1]);return loc})
 bind('viewport',function(o,a){vp.set(this,a.slice(2,4));return o.apply(this,a)})
 bind('uniformMatrix4fv',function(o,a){const n=L.get(a[0]),v=vp.get(this);
 if((n==='viewMatrix'||n==='projectionMatrix')&&this.canvas.id==='world'&&v&&v[0]===this.drawingBufferWidth&&v[1]===this.drawingBufferHeight&&v[0]!==v[1]){
 const m=Array.from(a[2]);if(n==='projectionMatrix'&&m[11]===-1)window.__proj=m;
 if(n==='viewMatrix'&&(Math.abs(m[12])+Math.abs(m[14])>5)&&Math.abs(m[15]-1)<.001){window.__view=m;window.__vp=v}
 }return o.apply(this,a)})
 const S=new WeakMap(), X=new WeakMap(),active=new WeakMap(); bind('useProgram',function(o,a){active.set(this,a[0]);return o.apply(this,a)});
 bind('getUniformLocation',function(o,a){const ret=o.apply(this,a); if(ret)X.set(ret,{prog:a[0],name:a[1]});return ret});
 bind('uniform1f',function(o,a){const x=X.get(a[0]); if(x&&['lightLevel','strength'].includes(x.name)){let flags=S.get(x.prog)||{};flags[x.name]=a[1];S.set(x.prog,flags)} return o.apply(this,a)});
 for(const key of ['drawElements','drawArrays'])bind(key,function(o,a){let pr=active.get(this),v=vp.get(this),flags=pr&&S.get(pr);if(flags&&'strength'in flags&&'lightLevel'in flags&&v&&v[0]===this.drawingBufferWidth&&v[1]===this.drawingBufferHeight&&this.canvas.id==='world'){window.__river={...flags,count:1+(window.__river?.count||0)};} return o.apply(this,a)});
})()"""
# For the bridge only, observe pixel changes created by its uniquely identified railing
# INSIDE the actual mirror framebuffer. A draw-count alone cannot establish visibility.
# Instruction gating avoids additional readbacks after one visible draw. Never alters a uniform/mesh.
mirror_probe="""(()=>{
  const original=WebGL2RenderingContext.prototype.drawArraysInstanced;
  WebGL2RenderingContext.prototype.drawArraysInstanced=function(mode,first,n,count){
    const marked=window.__askMirror;
    const through=()=>original.call(this,mode,first,n,count);
    if(!marked||window.__lastMirror?.angle===marked||this.canvas.id!=='world'||n!==1260||count!==52)return through();
    const [x,y,w,h]=this.getParameter(this.VIEWPORT);
    if(!((w===384&&h===256)||(w===768&&h===512))||!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING))return through();
    if((window.__attemptByAngle?.[marked]||0)>=3)return through();
    (window.__attemptByAngle||={})[marked]=1+(window.__attemptByAngle[marked]||0);
    const fmt=this.getParameter(this.IMPLEMENTATION_COLOR_READ_FORMAT),type=this.getParameter(this.IMPLEMENTATION_COLOR_READ_TYPE);
    const C=type===this.FLOAT?Float32Array:type===this.HALF_FLOAT?Uint16Array:type===this.UNSIGNED_BYTE?Uint8Array:null;
    if(!C||fmt!==this.RGBA){window.__probeError={fmt,type};return through();}
    const a=new C(4*w*h),b=new C(4*w*h);
    this.readPixels(x,y,w,h,fmt,type,a);const q=through();this.readPixels(x,y,w,h,fmt,type,b);
    let changed=0,left=w,bottom=h,right=-1,top=-1;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]){changed++;let xx=(i/4)%w,yy=Math.floor(i/(4*w));left=Math.min(left,xx);right=Math.max(right,xx);bottom=Math.min(bottom,yy);top=Math.max(top,yy);}
    if(changed)window.__lastMirror={angle:marked,pixels:changed,framebuffer:[w,h],rgbReadType:type,glReadFormat:fmt,uniqueRailDraw:{vertices:n,instances:count},changedBounds:[left,bottom,right,top]};
    return q;
  }
})()"""
def relsrc(data): return sha(base64.b64decode(data.split(',',1)[1]))
def snapshot(page,name):
 b=base64.b64decode(cdp_session.send('Page.captureScreenshot',dict(format='jpeg',quality=82,fromSurface=True,captureBeyondViewport=False))['data']);img=Image.open(io.BytesIO(b));assert img.size==(w,h)
 (out/name).write_bytes(b);return dict(file=name,bytes=len(b),size=img.size,sha256=sha(b))
def run():
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME', 'chrome-headless-shell'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-component-update','--disable-extensions']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-watchdog','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] if live else ['--disable-webgl']))
  global cdp_session
  D['engine']=browser.version
  p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce'); p.set_default_timeout(90000)
  cdp_session=p.context.new_cdp_session(p)
  if live:
   p.add_init_script(probe)
   p.add_init_script('''(()=>{let n=0;const stamp=()=>{const w=document.getElementById('world'),a=document.getElementById('loading');if(n++<12&&a&&!a.hidden)console.warn('MW_BOOT '+JSON.stringify({ms:Math.round(performance.now()),ready:document.readyState,visibility:document.visibilityState,body:document.body.className,canvas:[w.width,w.height],view:Array.isArray(window.__view),river:window.__river?.count||0}));};setInterval(stamp,12000);window.addEventListener('error',e=>console.error('MW_WINDOW_ERROR '+e.message))})()''')
  if live and slug=='bridge':p.add_init_script(mirror_probe)
  messages=[];D['browserDiagnostics']=messages
  def observed(c):
   if c.type in ('error','warning') and len(messages)<12 and c.text[:300] not in messages:
    messages.append(c.text[:300]);print('console',c.type,c.text[:250],flush=True)
  p.on('console',observed)
  p.on('pageerror',lambda e:D['consoleExceptions'].append(str(e)))
  p.on('crash',lambda e:print('PAGE CRASH',flush=True))
  pageurl=file.as_uri()+({'zybitskaya':'?walk=old-town&metres=555.1#zybitskaya','bridge':'?walk=old-town&metres=1259.4#bridge'}[slug])
  p.goto(pageurl,wait_until='domcontentloaded',timeout=120000)
  q=p.locator
  p.bring_to_front()
  started=time.monotonic();print(w,mode,'document loaded; awaiting first draw',flush=True)
  q('#loading').wait_for(state='hidden',timeout=420000)
  D['firstDrawWaitSeconds']=round(time.monotonic()-started,3);print(w,mode,'ready',D['firstDrawWaitSeconds'],flush=True);q('#trailPanel').wait_for()
  assert p.evaluate("document.body.classList.contains('live')")==live
  frames=lambda:p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))')
  click=lambda s:p.eval_on_selector(s,'e=>e.click()')
  pause=lambda:frames() if live else None
  def route():
   frames()
   r=p.evaluate("""()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,title:document.getElementById('trailTitle').textContent,matrix:window.__view||null,vp:window.__vp||null})""")
   if not live:
    q('#still').evaluate('e=>e.decode()');r['stillSHA256']=relsrc(q('#still').get_attribute('src'))
   return r
  before=route()
  if live:
   assert len(before['matrix'])==16
   # Pick a portion of the canvas not obscured by navigation.
   coords=p.evaluate("""()=>{for (let y of [.29,.37,.42,.5]) for(let x of [.36,.41,.5,.58,.64]){let a=Math.floor(innerWidth*x),b=Math.floor(innerHeight*y);if(document.elementFromPoint(a,b)?.id==='world')return [a,b]}throw Error('no exposed rendering canvas')}""")
   p.mouse.move(*coords);p.mouse.down();p.mouse.move(coords[0]+35,coords[1]+14,steps=2);p.mouse.up()
   d=route();assert max(abs(i-j) for i,j in zip(d['matrix'],before['matrix']))>.001,(d,before);before=d
  D['manualDragVerified']=live;D['routeBefore']=before
  q('#trailPhoto').wait_for();click('#trailPhoto'); q('#openVisit').wait_for(); click('#openVisit'); q('#vTitle').wait_for(); assert p.evaluate("new URL(location.href).searchParams.get('visit')")==slug
  first=lambda:q('#vSpots button').first
  def angle():return int(q('[data-camera][aria-pressed=true]').get_attribute('data-camera'))+1
  for phase,word in [('day','День'),('night','Ночь')]:
   for _ in range(4):
    if word in q('#vTime').get_attribute('title'):break
    click('#vTime')
   assert word in q('#vTime').get_attribute('title')
   for i in range(1,n+1):
    if live and slug=='bridge':p.evaluate('a=>window.__askMirror=a',f'{phase}/{i}')
    sel=f'[data-camera="{i-1}"]'
    row=p.evaluate("""i=>{document.querySelector('[data-camera="'+(i-1)+'"]').click();let k=id=>document.getElementById(id),rect=el=>{let r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};k('vPanel').scrollTop=0;return {url:location.search+location.hash,angle:String(Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera)+1),title:k('vTitle').innerText,hint:k('vHint').textContent,stage:rect(k('vStage')),caption:rect(document.querySelector('.vCaption')),phase:k('vTime').title,live:k('vImage').hidden,labels:[...k('vSpots').querySelectorAll('button')].map(e=>({s:e.innerText,to:e.dataset.spot,pos:rect(e)}))}}""",i)
    assert int(row['angle'])==i and row['labels'] and row['live']==live
    assert row['title']==V['views'][i-1]['title'] and (('angle='+str(i)) in row['url'] or i==1 and 'angle=' not in row['url'])
    # Navigation markers must be docked outside the image rather than covering it.
    st=row['stage']
    assert all((r[0]+r[2]<=st[0]+1 or st[0]+st[2]<=r[0]+1 or r[1]+r[3]<=st[1]+1 or st[1]+st[3]<=r[1]+1) for r in [l['pos'] for l in row['labels']]), (i,row['stage'],row['labels'])
    if not live:
     raster=p.evaluate("""async()=>{const e=document.getElementById('vImage');await e.decode();return e.src}""")
     f=root/'public/visits'/f"{slug}-{i}{'-night' if phase=='night' else ''}.webp";actual=relsrc(raster);assert actual==sha(f.read_bytes()),f;row['posterSHA256']=actual
    if i in changed:
     if live:
      frames();row.update(p.evaluate("()=>({viewMatrix:window.__view,projectionMatrix:window.__proj,riverDraw:window.__river||null,mirrorRailProof:window.__lastMirror||null,mirrorReadError:window.__probeError||null})"))
     row['screen']=snapshot(p,f'{slug}-{i}-{phase}-{mode}-{w}x{h}.jpg')
    data=p.evaluate("""async()=>{document.getElementById('vPair').click();const e=document.getElementById('vImage'),c=document.getElementById('vCredit');await e.decode();return {width:e.naturalWidth,height:e.naturalHeight,source:c.querySelector('a').href,credit:c.innerText,title:document.getElementById('vTitle').textContent,data:e.src}}""")
    rel=V['views'][i-1].get('compareCrop') or V['views'][i-1]['match'];actual=relsrc(data.pop('data'));assert actual==sha((root/'public'/rel).read_bytes()),(i,rel);data.update(asset=rel,sha256=actual)
    credit=next((k for k in V['photos'] if k['photo']==V['views'][i-1]['match']),None)
    if not credit:
     place=next(p for p in json.loads((root/'data/places.json').read_text()) if p['id']==slug and p['photo']==V['views'][i-1]['match']);credit={'source':place['photoPage']}
    from urllib.parse import unquote
    assert unquote(data['source'])==unquote(credit['source']) and data['width']>0 and data['height']>0
    if i in changed and phase=='day':data['screen']=snapshot(p,f'{slug}-{i}-photo-{mode}-{w}x{h}.jpg')
    row['photo']=data
    pin=p.evaluate("""()=>{document.getElementById('vReturn').click();const b=document.querySelector('#vSpots button'),r=b.getBoundingClientRect();return {angle:1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),target:Number(b.dataset.spot),x:r.x+r.width/2,y:r.y+r.height/2,visible:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b}}""");assert pin['angle']==i
    if live and slug=='bridge' and w==390:
     # Native pointer, real computed CSS, no extra browser/process. Keyboard contrast
     # is additionally observed on the actual focused destination after Enter (day).
     p.mouse.move(2,2);p.evaluate("document.activeElement?.blur()")
     f="""()=>{const e=document.querySelector('#vSpots button'),style=getComputedStyle(e),m=s=>(s.match(/[0-9.]+/g)||[]).map(Number),lum=rgb=>rgb.reduce((n,x,i)=>{x/=255;return n+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)},0);const fg=m(style.color),bg=m(style.backgroundColor),alpha=bg[3]??1,l=lum(fg.slice(0,3)),vals=[0,255].map(v=>lum(bg.slice(0,3).map(c=>c*alpha+v*(1-alpha)))).map(b=>(Math.max(l,b)+.05)/(Math.min(l,b)+.05));return {foreground:style.color,background:style.backgroundColor,minRatio:Math.min(...vals),hover:e.matches(':hover'),focusVisible:e.matches(':focus-visible')}}"""
     regular=p.evaluate(f);p.mouse.move(pin['x'],pin['y']);hover=p.evaluate(f);row['markerContrast']={'default':regular,'hover':hover}
     row['markerContrast']['actualHoverVerified']=hover['hover'] and min(regular['minRatio'],hover['minRatio'])>=4.5
    if phase=='day':
     if not pin['visible']:
      q('#vSpots button').first.evaluate("b=>b.scrollIntoView({block:'center'})")
      pin.update(q('#vSpots button').first.evaluate("b=>{const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,visible:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b}}"))
     assert pin['visible'],pin
     a,b=pin['x'],pin['y'];cdp_session.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':a,'y':b,'button':'left','clickCount':1});cdp_session.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':a,'y':b,'button':'left','clickCount':1})
     observed=p.evaluate("""i=>{let curr=1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera);document.querySelector('[data-camera="'+(i-1)+'"]').click();document.querySelector('#vSpots button').focus();return curr}""",i); assert observed==pin['target']
     p.keyboard.press('Enter');afterkey=p.evaluate("""()=>({angle:1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),focus:!!document.activeElement?.closest('#vSpots, #vFrame')})""");assert afterkey['angle']==pin['target'] and afterkey['focus']
     if live and slug=='bridge' and w==390:
      focused=p.evaluate(f)
      if not focused['focusVisible']:
       p.mouse.move(2,2);p.keyboard.press('Tab');p.eval_on_selector('#vSpots button','b=>b.focus({preventScroll:true})');focused=p.evaluate(f)
      row['markerContrast']['focusedDestination']=focused;row['markerContrast']['focusContrastVerified']=focused['focusVisible'] and focused['minRatio']>=4.5
     row['pointerAndKeyboardTo']=str(pin['target']);row['retainedFocus']=afterkey['focus']
    D['runs'].append(row)
    print(w,mode,phase,i,flush=True)
  for _ in range(4):
   if 'День' in q('#vTime').get_attribute('title'):break
   click('#vTime')
  click('#vClose');q('#trailPanel').wait_for();after=route();D['routeAfter']=after
  assert after['url']==before['url'] and abs(after['d']-before['d'])<.00001
  if live:
   delta=max(abs(i-j) for i,j in zip(after['matrix'],before['matrix']));D['matrixMaxDelta']=delta;assert delta<1e-5,(delta,before,after)
  else:assert before['stillSHA256']==after['stillSHA256']
  if live and slug=='bridge' and w==390:
   try:
    # Leave the already verified preserved route to exercise a second, normal search entry.
    closeTrack=q('#trailExit')
    if closeTrack.count() and closeTrack.is_visible(): closeTrack.evaluate('e=>e.click()')
    mobile=q('#mobileSearch')
    if mobile.is_visible():mobile.evaluate('e=>e.click()')
    field=q('#query');field.fill('Горбатый мост');res=q('#results button').filter(has_text='Горбатый мост').first
    res.wait_for(timeout=8000); label=res.inner_text();field.press('Enter'); D['liveSearch']={'query':'Горбатый мост','result':label,'hash':p.evaluate('location.hash')}
   except Exception as err:D['liveSearch']={'observedError':str(err)[:400]}
  assert not D['consoleExceptions'];D['success']=True;browser.close()
try:run()
except Exception as e:
 D['failure']=repr(e);raise
finally:
 outfile.write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
