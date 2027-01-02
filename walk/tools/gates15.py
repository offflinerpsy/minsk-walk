"""Measure original gallery rasters. Run with Python, Numpy and Pillow."""
from pathlib import Path
from hashlib import sha256
from itertools import product
import numpy as np
from PIL import Image

def photo(name, digest):
    path=Path(__file__).resolve().parents[1]/'public/gallery'/(name+'.jpg')
    assert sha256(path.read_bytes()).hexdigest()==digest
    return np.asarray(Image.open(path),float)

a=photo('tower-clock','d8c22f789dbfd27099a53d93117fc6617a60a76a1295827fad6ddd197d5ef3df')
b=photo('square-gates','3eff827a8fcb83d800aa0ac9085c62559b017a760f8af5f94851e0f79ad651d5')

def chord(img,x0,y0,m,x,span=1):
    y=np.rint(y0+m*(x-x0)).astype(int)
    return np.median(img[y+np.arange(-span,span+1)[:,None],x],axis=0).T

def crossing(x,signal,threshold):
    yes=signal>=threshold
    hits=np.flatnonzero(yes[1:] & yes[:-1])
    if not hits.size: return np.nan
    i=hits[0]
    if i==0: return np.nan
    return x[i-1]+(x[i]-x[i-1])*(threshold-signal[i-1])/(signal[i]-signal[i-1])

def rectified(edges,x0,k):
    # Projective coordinate on a line. k=1/(vanishing point abscissa - x0).
    t=np.array(edges)-x0
    return t/(1-k*t)

def width(edges,x0,k):
    left,right=rectified(edges,x0,k)
    return right-left

def wall(x0,y0,m):
    # Intersections of the scan with the visible edges of the plaster.
    return [(x+d*(y0-y-m*x0))/(1-d*m) for x,y,d in [(295,300,-.04),(753.8,233,.222)]]

def stats(label,vals):
    lo,mid,hi=np.percentile(vals,[0,50,100])
    print(f'{label:<35} {lo:.4f} / {mid:.4f} / {hi:.4f}')
    return mid

def measure2007():
    field,case,plate,corrected,ratio,raw=[],[],[],[],[],[]
    envelope=[]
    # First non-linear term in t(n) = B*n / (1-k*B*n) for equally spaced teeth.
    x=np.array([314,390.5,468,545.5,626.5,707.5])
    A,B,_=np.polyfit(np.arange(6)-2.5,x,2)
    print('k estimate', A/B**2)
    for y,m,t in product(range(274,284),[-.195,-.188,-.18],[8,12,16]):
        L,R=[],[]
        for sign in [-1,1]:
            x=524+sign*np.arange(126,163)
            red,green,blue=chord(a,524,y,m,x)
            L.append(crossing(x,red-blue,t))
            R.append(crossing(x[::-1],(red-blue)[::-1],14))
        if not np.all(np.isfinite([L,R])): continue
        W=wall(524,y,m)
        plate.append(width(W,524,0))
        field.append(width(L,524,0))
        case.append(width(R,524,0))
        raw.append(field[-1]/plate[-1])
        for k in [-.00025,A/B**2,.00025]:
            ratio.append(width(R,524,k)/width(L,524,k))
            for relief,distance in product([0,.15,.30],[6,9,14]):
                d=width(L,524,k)/(1+relief/distance)
                corrected.append(d/width(W,524,k))
                for delta in [-4,4]:
                    envelope.append(d/width([W[0]-delta,W[1]+delta],524,k))
    print("valid profiles",len(field))
    stats('2007 field dx',field)
    stats('2007 outer dx',case)
    stats('2007 panel dx',plate)
    stats('2007 raw field/panel',raw)
    stats('2007 corrected field/panel',corrected)
    stats('2007 panel with edge uncertainty',envelope)
    stats('2007 outer/field',ratio)

def measure2026():
    field,plate,upper=[],[],[]
    envelope,up_envelope=[],[]
    for y,m,t in product(range(137,144),[.05,.07],[85,90,95]):
        L=[]
        for sign in [-1,1]:
            x=286+sign*np.arange(12,22)
            g=chord(b,286,y,m,x)[1]
            L.append(crossing(x,g,t))
        if not np.all(np.isfinite(L)): continue
        field.append(width(L,286,0))
        for k,relief,distance in product([-.001,0,.001],[0,.15,.30],[25,50,75]):
            D=width(L,286,k)/(1+relief/distance)
            plate.append(D/width([258.5,311.5],286,k))
            upper.append(D/width([226,342],286,k))
            for delta in [-1.5,1.5]:
                envelope.append(D/width([258.5-delta,311.5+delta],286,k))
                up_envelope.append(D/width([226-2*delta,342+2*delta],286,k))
    print("valid profiles",len(field))
    stats('2026 field dx',field)
    stats('2026 corrected field/panel',plate)
    stats('2026 corrected field/upper',upper)
    stats('2026 panel with edge uncertainty',envelope)
    stats('2026 upper with edge uncertainty',up_envelope)

def hand():
    x=np.arange(400,570)
    ends=[]
    for y,t in product([268,269],[120,125,130,135,140]):
        bright=x[chord(a,524,y,-.188,x,0)[1]>=t]
        ends.append([bright.min(),bright.max()])
    stats('2007 minute tip x',np.array(ends)[:,0])
    stats('2007 minute tail x',np.array(ends)[:,1])
    ratios=[]
    for centre,tip,tail,k in product([520,522,524],[406,412,418],[563,565,567],[-.00025,0,.00025]):
        start,stop=rectified([tip,tail],centre,k)
        ratios.append(-stop/start)
    stats('2007 minute tail/tip',ratios)

if __name__=='__main__':
    measure2007()
    measure2026()
    hand()
