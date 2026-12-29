"""Desktop render epoch: no screenshots or extra mode changes. CHROME=... python fresh-native.py index.html"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,json,os,sys
file=Path(sys.argv[1]).absolute()
probe="""(()=>{const P=WebGL2RenderingContext.prototype,O=P.getUniformLocation,C=P.uniformMatrix4fv,F=P.viewport,M=new WeakMap(),V=new WeakMap();
 P.getUniformLocation=function(p,n){const a=O.call(this,p,n);if(a&&n==='viewMatrix')M.set(a,1);return a}
 P.viewport=function(x,y,w,h){V.set(this,[x,y,w,h]);return F.apply(this,arguments)}
 P.uniformMatrix4fv=function(q,b,m){let v=V.get(this);
 if(M.has(q)&&this.canvas.id==='world'&&v&&v[0]===0&&v[1]===0&&v[2]===this.drawingBufferWidth&&v[3]===this.drawingBufferHeight&&(v[2]/v[3]>1.3&&v[2]/v[3]<1.8)&&Math.abs(m[12])+Math.abs(m[14])>5){
   const A=[...m];window.__fresh={matrix:A,epoch:(window.__fresh?.epoch||0)+1,dimensions:v.slice(2)}}
 return C.apply(this,arguments)}})()"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 q=b.new_page(viewport={'width':1350,'height':875},reduced_motion='reduce')
 q.route('http**://**/*',lambda r:r.abort());q.add_init_script(probe)
 q.goto(file.as_uri()+'#gum',wait_until='domcontentloaded',timeout=30000)
 q.wait_for_function("()=>document.getElementById('loading').hidden&&document.body.classList.contains('live')&&window.__fresh?.epoch>0",timeout=55000)
 a=q.evaluate("()=>window.__fresh")
 q.evaluate("()=>document.getElementById('walk').click()")
 q.wait_for_function("a=>window.__fresh?.epoch>a.epoch&&window.__fresh.matrix.some((v,i)=>Math.abs(v-a.matrix[i])>1)",arg=a,timeout=20000)
 c=q.evaluate("()=>window.__fresh")
 assert q.locator('#walk').get_attribute('aria-pressed')=='true'
 print(json.dumps({'width':1350,'height':875,'buildSHA256':hashlib.sha256(file.read_bytes()).hexdigest(),'top':a,'street':c,'maxMatrixDelta':max(abs(u-v)for u,v in zip(a['matrix'],c['matrix']))},indent=2),flush=True)
 b.close()
