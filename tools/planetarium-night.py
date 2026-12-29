"""Measure digital levels on the real night postcard, not physical illuminance."""
import json,subprocess,statistics as S
from pathlib import Path
from PIL import Image
base=Path(__file__).resolve().parents[1];p=json.loads(subprocess.check_output(['node','tools/planetarium-light-probes.mjs'],cwd=base));root=base/'public/visits'
def pix(i):return Image.open(root/f'minsk-planetarium-{i}-night.webp').convert('RGB')
def tone(im,x,y):
 x=round(x);y=round(y);assert 1<=x<im.width-1 and 1<=y<im.height-1,(x,y)
 return S.median(sum(v*k for v,k in zip(im.getpixel((u,w)),(.2126,.7152,.0722))) for u in range(x-1,x+2) for w in range(y-1,y+2))
def cross(o,a,b):return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
def chain(P):
 a=[]
 for p0 in P:
  while len(a)>=2 and cross(a[-2],a[-1],p0)<=0:a.pop()
  a.append(p0)
 return a
P=sorted(set(map(tuple,p['dome'])));hull=chain(P)[:-1]+chain(P[::-1])[:-1];left=P[0][0];right=P[-1][0]
def roof(x):
 heights=[a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]) for a,b in zip(hull,hull[1:]+hull[:1]) if min(a[0],b[0])<=x<max(a[0],b[0])]
 return min(heights)
im=pix(3);a=[]
for f in [.22,.26,.30,.34,.38,.42,.46,.54,.58,.62,.66,.7,.74,.78]:
 x=left+(right-left)*f;y=roof(x);z1=tone(im,x,y-5);z2=tone(im,x,y+5);a.append([round(x),round(y),round(z1,2),round(z2,2),round(abs(z2-z1),2)])
j=pix(5);g=[]
for r in p['steps']:
 vals=[[tone(j,*q),tone(j,*t)] for q,t in r]
 g.append({'pairs':len(r),'medianFace':round(S.median(f for f,t in vals),2),'medianTop':round(S.median(t for f,t in vals),2),'medianAbsDelta':round(S.median(abs(f-t) for f,t in vals),2)})
report={'method':'Projected mesh → actual 1280×800 WebP night view; median digital luma of 3×3 pixels; not luminance or WCAG. Silhouette: ±5 pixels at upper dome, avoiding crown finial. Threshold: samples either side of each tread edge across inner 65% width.','silhouetteColumns':[ 'x','y','sky','roof','absDelta' ],'view3':a,'medianDomeSkyDelta':S.median(x[-1] for x in a),'view5Steps':g}
print(json.dumps(report,ensure_ascii=False,indent=1))
