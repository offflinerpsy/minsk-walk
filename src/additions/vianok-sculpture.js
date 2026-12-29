import * as T from 'three'
import { bronze, sculptureCentres } from './vianok-layout.js'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const across=V(.62,0,-.785).normalize()
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))

// These are separate pose studies from the west profile (karel291, 2008) and
// the opposite silhouette (Vlad Podvorny, 2013); no scan or inferred face detail.
export function sculptVianok({stash,mirror,body,patina,stone}) {
  function ringed(path,axes,segments=12,sides=11,seed=0) {
    const c=new T.CatmullRomCurve3(path), p=[], uv=[], idx=[]
    for(let i=0;i<=segments;i++){
      const t=i/segments,C=c.getPoint(t),tangent=c.getTangent(t)
      const frame=Math.abs(across.dot(tangent))>.94?V(0,1,0):across
      const side=frame.clone().addScaledVector(tangent,-frame.dot(tangent)).normalize()
      const up=tangent.clone().cross(side).normalize(), k=i* (axes.length-1)/segments, l=Math.min(axes.length-2,Math.floor(k)), f=k-l
      const a=T.MathUtils.lerp(axes[l][0],axes[l+1][0],f), b=T.MathUtils.lerp(axes[l][1],axes[l+1][1],f)
      for(let j=0;j<=sides;j++){
        const ang=j*2*Math.PI/sides, n=1+seed*Math.sin(3*ang+.65*i)*Math.sin(Math.PI*t)
        p.push(...C.clone().addScaledVector(side,a*Math.cos(ang)*n).addScaledVector(up,b*Math.sin(ang)*n).toArray())
        uv.push(j/sides,t)
        if(i&&j){
          const x=i*(sides+1)+j, y=x-sides-1
          idx.push(y-1,y,x-1,y,x,x-1)
        }
      }
    }
    for(const [k,t] of [[0,0],[segments,1]]){
      const i=p.length/3; p.push(...c.getPoint(t).toArray());uv.push(.5,t)
      for(let j=0;j<sides;j++){const a=k*(sides+1)+j;idx.push(i,...(t?[a,a+1]:[a+1,a]))}
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx);g.computeVertexNormals()
    return g
  }
  function block(U,b,w,d,h,seed,tag){
    const verts=[],uvs=[],rgb=[],idx=[], steps=15
    const L=[[-.06,.67],[.11,1], [.26,.91],[h-.23,.73],[h-.04,.44],[h,.15]]
    const noise=(i,j)=>Math.sin(i*39.723+j*117.215+seed*11.39)
    for(let j=0;j<L.length;j++){
      const [y,scale]=L[j]
      for(let i=0;i<steps;i++){
        const a=i*2*Math.PI/steps, bump=1+.15*noise(i,j)+.07*noise(i,1)
        const u=U+Math.sin(a)*scale*w*bump+.04*j,
          v=b+Math.cos(a)*scale*d*bump-.02*j
        const [x,z]=bronze(u,v), height=y+(j?(.065+.04*(j>2))*noise(i,j)*Math.sin(a+.32*j):0)
        verts.push(x,height,z);uvs.push(i/steps,j/(L.length-1))
        const fleck=noise(i,j)/2+.5,tone=.72+.26*fleck+.06*j
        rgb.push(tone*1.06,tone*.99,tone*.91)
        if(j){
          const s=(j-1)*steps+i, a=(j-1)*steps+(i+1)%steps
          idx.push(s,s+steps,a,a,s+steps,a+steps)
        }
      }
    }
    const k=verts.length/3, pp=bronze(U+.12,b-.14)
    verts.push(pp[0],h+.03,pp[1]);rgb.push(1.08,.96,.84);uvs.push(.5,1)
    for(let i=0;i<steps;i++){let j=(L.length-1)*steps;idx.push(j+i,k,j+(i+1)%steps)}
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals()
    stash(g,stone,tag);mirror(g)
  }
  block(sculptureCentres.raised,-.10,1.08,.94,.65,2.1,'raised-stone')
  block(sculptureCentres.lower,.13,1.01,.97,.56,1.3,'lower-stone')
  function figure(kind,draw){
    const U=sculptureCentres[kind], P=([u,h,b])=>{const [x,z]=bronze(U+u,b);return V(x,h,z)}
    function chain(id,pts,r,m=body,segments=14,sides=11){
      const g=ringed(pts.map(P),r.map(a=>Array.isArray(a)?a:[a,a]),segments,sides,.015)
      stash(g,m,kind+'-'+id);mirror(g);return g
    }
    function ball(id,c,s,m=body,yaw=0){
      const g=new T.SphereGeometry(1,14,10)
      g.scale(...s);g.rotateY(yaw);g.translate(...P(c).toArray())
      stash(g,m,kind+'-'+id);mirror(g);return g
    }
    function fingers(hand,tip,side,kind2){
      const mid=(t)=>hand.map((v,i)=>v+(tip[i]-v)*t)
      chain(kind2+'-palm',[hand,mid(.62),tip],[.046,[.062,.039],[.046,.028]],body,8,8)
      for(let i=0;i<3;i++){
        const d=(i-1)*.027, a=mid(.58),b=mid(.95),c=mid(1.23)
        a[0]+=d;b[0]+=d;c[0]+=d+side*.017;c[1]+=side*.017;c[2]-=.013
        chain(kind2+'-finger',[a,b,c],[.0145,.014,.009],body,6,6)
      }
      const a=mid(.42),b=mid(.73),c=mid(.95);a[0]-=side*.035;b[0]-=side*.055;c[0]-=side*.052;c[1]-=.036
      chain(kind2+'-thumb',[a,b,c],[.022,.018,.012],body,6,7)
    }
    function wreath(id,at,normal,rx,ry){
      const C=P(at), n=V(...normal).normalize(), a=V(0,1,0).cross(n).normalize(), b=n.clone().cross(a)
      const count=27
      for(let i=0;i<count;i++){
        const t=i*Math.PI*2/count, q=(i+1)*Math.PI*2/count,
          pick=k=>C.clone().addScaledVector(a,Math.cos(k)*rx).addScaledVector(b,Math.sin(k)*ry)
        const v=pick(t),r=pick(q),M=v.clone().lerp(r,.5),d=r.clone().sub(v)
        const g=new T.CylinderGeometry(.035,.041,d.length()+.014,6)
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate(...M.toArray())
        stash(g,body,kind+'-'+id);mirror(g)
        const leaf=new T.SphereGeometry(1,7,5)
        leaf.scale(.058,.024,.027);leaf.rotateZ(t+.23);leaf.rotateY(.47)
        leaf.translate(...M.clone().addScaledVector(n,i%2?.027:-.022).toArray())
        stash(leaf,patina,kind+'-'+id);mirror(leaf)
      }
      return C
    }
    function head(u,y,b,tilt=0){
      // Jaw, forehead and swept-back mass, rather than a sphere. Facets and
      // the shallow nose define a profile without inventing an exact face.
      const Pp=(x,h,z)=>[u+x,y+h,b+z+tilt*h]
      chain('head',[Pp(0,-.155,-.04),Pp(0,-.094,-.018),Pp(0,.01,.002),Pp(0,.13,.018),Pp(0,.179,.023)],
      [[.052,.05],[.106,.095],[.137,.126],[.124,.111],[.039,.042]],body,14,14)
      chain('profile',[Pp(0,-.055,-.102),Pp(0,.025,-.16),Pp(0,.061,-.128),Pp(.018,.09,-.102)],
      [[.038,.032],[.034,.039],[.048,.032],[.064,.025]],body,9,9)
      for(const s of [-1,1])ball('ear',Pp(s*.123,.002,.014),[.025,.048,.030],body,0.42*s)
      chain('crown',[Pp(0,-.052,.092),Pp(0,.035,.109),Pp(0,.138,.068),Pp(0,.196,.034)],
        [[.040,.026],[.137,.076],[.139,.121],[.05,.045]],patina,14,13)
      return Pp
    }
    function hair(root,ribbons){
      for(const [j,path] of ribbons.entries()){
        const pts=path.map(([u,y,b])=>root(u,y,b)), width=[.066,.126,.101,.073,.024].map(x=>[x*(1-j*.11),Math.max(.011,x*.30)])
        chain('hair-ribbon-'+(j+1),pts,width,patina,18,9)
        const ridge=pts.map(([u,y,b],i)=>[u+.017,y+.019+.005*(i%2),b+.012])
        chain('hair-ridge-'+(j+1),ridge,[.012,.024,.018,.009],body,15,7)
      }
    }
    draw({chain,ball,fingers,wreath,head,hair,P})
  }
  figure('raised',({chain,ball,fingers,wreath,head,hair})=>{
    chain('body',[[.03,.576,.06],[0,1.025,.08],[-.05,1.36,.045],[-.08,1.67,-.07],[-.06,1.94,-.11],[-.09,2.05,-.105]],
      [[.137,.122],[.318,.242],[.223,.17],[.226,.158],[.289,.19],[.22,.135]],body,24,17)
    chain('neck',[[-.057,1.93,-.11],[-.11,2.167,-.126],[-.13,2.265,-.147]],[.126,.097,.096])
    const cap=head(-.139,2.389,-.148,.14)
    hair(cap,[
      [[-.11,.12,.04],[-.20,.03,.19],[-.26,-.15,.26],[-.15,-.37,.31],[.17,-.53,.35]],
      [[-.13,.07,.08],[-.23,-.04,.243],[-.21,-.24,.36],[.02,-.44,.41],[.35,-.37,.55]],
      [[.02,.14,.08],[.13,.057,.19],[.22,-.13,.24],[.21,-.25,.30],[.35,-.26,.46]],
    ])
    chain('high-knee',[[-.13,1.019,-.05],[-.42,1.10,-.21],[-.62,1.138,-.42],[-.53,.83,-.55],[-.28,.589,-.70]],
      [[.207,.22],[.236,.195],[.167,.145],[.105,.13],[.071,.075]],body,21,13)
    chain('high-foot',[[-.28,.589,-.70],[-.25,.526,-.826],[-.22,.50,-.94]],[.075,[.095,.047],.038],body,9,9)
    chain('folded-leg',[[.15,.93,.07],[.39,1.01,.14],[.57,.84,.29],[.33,.637,.32],[.074,.543,.27]],
      [[.219,.185],[.211,.173],[.142,.132],[.102,.108],[.066,.065]],body,20,13)
    chain('folded-foot',[[.074,.543,.27],[-.083,.522,.24],[-.194,.51,.25]],[.066,[.085,.037],.035],body,8,9)
    chain('raised-left-arm',[[-.259,1.925,-.114],[-.474,2.09,-.063],[-.562,2.36,-.124],[-.52,2.60,-.192],[-.381,2.841,-.304]],
      [.126,.113,.094,.082,.05],body,21,12)
    chain('raised-right-arm',[[.182,1.987,-.13],[.389,2.14,-.235],[.446,2.473,-.29],[.34,2.746,-.412],[.27,2.878,-.365]],
      [.124,.115,.094,.073,.053],body,21,12)
    fingers([-.381,2.841,-.304],[-.345,2.968,-.388],1,'left-hand')
    fingers([.27,2.878,-.365],[.228,3.019,-.476],-1,'right-hand')
    wreath('wreath',[-.054,3.025,-.435],[.42,.45,.79],.326,.248)
  })
  figure('lower',({chain,fingers,wreath,head,hair})=>{
    // Weight remains over the block and bent legs; the long line reaches over
    // the water. The silhouette is not the vertical figure shortened.
    chain('body',[[.015,.503,.27],[.025,.825,.12],[-.033,.92,-.176],[-.225,1.108,-.605],[-.36,1.34,-.898],[-.405,1.475,-1.051],[-.397,1.505,-1.139]],
      [[.14,.12],[.288,.207],[.249,.184],[.187,.141],[.225,.151],[.24,.153],[.153,.111]],body,30,17)
    chain('neck',[[-.391,1.445,-1.009],[-.442,1.579,-1.216],[-.45,1.633,-1.303]],[.119,.096,.099],body,13)
    const cap=head(-.45,1.742,-1.393,.43)
    hair(cap,[
      [[-.10,.08,.07],[-.25,.044,.25],[-.34,.221,.52],[-.17,.084,.80],[-.31,.161,1.064]],
      [[-.11,.018,.11],[-.166,-.001,.27],[-.036,.139,.49],[.089,-.024,.80],[.044,.046,1.11]],
      [[.088,.081,.084],[.186,.101,.268],[.21,.151,.565],[.296,.087,.743],[.37,.057,.973]],
      [[.103,.129,.073],[.18,.177,.257],[.284,.171,.397],[.319,.115,.645],[.498,.13,.843]],
    ])
    chain('front-folded-leg',[[-.139,.846,.154],[-.421,.733,.267],[-.55,.528,.53],[-.345,.51,.776],[-.144,.506,.907]],
      [[.19,.167],[.185,.153],[.125,.111],[.095,.105],[.061,.065]],body,22,13)
    chain('front-foot',[[-.144,.506,.907],[-.095,.48,1.054],[-.018,.468,1.17]],[.066,[.09,.044],.033],body,9,9)
    chain('far-folded-leg',[[.181,.809,.175],[.308,.758,.475],[.431,.627,.734],[.214,.523,.91],[.045,.449,1.237]],
      [[.185,.158],[.176,.157],[.112,.105],[.085,.084],[.059,.063]],body,22,13)
    chain('far-foot',[[.045,.449,1.237],[.10,.445,1.395],[.16,.436,1.453]],[.062,[.087,.038],.03],body,9,9)
    chain('long-outstretched-arm',[[-.569,1.438,-1.057],[-.671,1.194,-1.175],[-.707,.946,-1.429],[-.776,.737,-1.735],[-.716,.51,-2.107]],
      [.119,.111,.083,.067,.045],body,23,13)
    chain('near-reaching-arm',[[-.208,1.463,-1.068],[-.183,1.169,-1.238],[-.159,.933,-1.514],[-.24,.72,-1.821],[-.274,.535,-1.981]],
      [.109,.101,.075,.059,.048],body,21,12)
    fingers([-.716,.51,-2.107],[-.694,.475,-2.236],1,'extended-hand')
    fingers([-.274,.535,-1.981],[-.292,.497,-2.112],-1,'inner-hand')
    wreath('wreath',[-.494,.469,-2.31],[.17,.96,.22],.272,.194)
  })
}
