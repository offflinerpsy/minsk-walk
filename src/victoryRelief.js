// Interpretive bronze, not a scan. These asymmetric arrangements and depths are
// hand-built. 0 is the studied face, toward the flame. The remaining three are
// diagrammatic masses; no attribution, portrait, costume or wording is implied.
const scenes = [
  // [horizontal centre, baseline, scale, lean, arm raised?, depth tier]
  [[-1.76,-.78,.71,.16,0,.54],[-1.24,-1.08,1.02,-.10,0,.83],[-.69,-.82,.86,.20,0,.69],
   [-.12,-1.10,1.13,.04,1,1],[.52,-.84,.91,-.13,0,.65],[1.01,-1.16,1.05,-.23,0,.93],[1.68,-.84,.75,-.22,0,.54]],
  [[-1.83,-.84,.70,.12,0,.69],[-1.32,-.88,.88,.07,0,.74],[-.71,-1.10,1.11,.16,0,1],
   [.04,-.98,1.03,.12,0,.72],[.84,-.62,.73,-.20,0,.74],[1.54,-.56,.69,-.41,0,.82]],
  [[-1.74,-.96,.91,.30,0,.62],[-1.03,-1.00,.88,.32,0,.77],[-.30,-.98,.90,.42,0,.92],
   [.355,-1.09,1.02,.31,0,1],[1.10,-.78,.81,.25,0,.74],[1.73,-.65,.72,.22,0,.60]],
  [[-1.68,-.88,.70,-.2,0,.7],[-1.05,-1.16,1.02,-.15,0,1],[-.40,-.93,.86,-.15,0,.69],
   [.25,-.84,.76,-.13,0,.68],[.91,-1.11,.98,-.21,0,.88],[1.53,-.88,.83,-.11,0,.66]],
]
const clamp=(v)=>Math.max(0, Math.min(1,v))
function capsule(x,y,x1,y1,x2,y2,ra,rb) {
  const dx=x2-x1,dy=y2-y1,t=clamp(((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy))
  const q=((x-x1-t*dx)**2+(y-y1-t*dy)**2)/(ra+(rb-ra)*t)**2
  return q<1 ? .55*(1-q)**.37+.45*(1-q) : 0
}
function figure(x,y,arm) {
  // Swept planes: a small head above angular shoulders; foreground limbs
  // cut into the lower tiers instead of rising from a row of hemispheres.
  if(y<-.12 || y>2.28 || x<-.83 || x>.83) return 0
  const ell=(cx,cy,rx,ry)=>Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2)**.49
  const seg=(x1,y1,x2,y2,a,b)=>capsule(x,y,x1,y1,x2,y2,a,b)
  const torso=seg(0,.45,-.03,1.21,.23,.265)
  const apron=ell(.002,.42,.248,.41)
  const lapel=seg(-.16,1.26,.08,.77,.044,.034)
  const waist=seg(-.16,.71,.13,.65,.045,.042)
  let d=Math.max(.91*torso,.70*apron,.97*lapel,.97*waist,.99*ell(-.025,1.56,.14,.192), .69*seg(-.015,1.22,-.023,1.45,.09,.082),
    .84*seg(-.06,.52,-.17,.04,.132,.09), .79*seg(.075,.50,.22,-.01,.13,.085),
    .88*seg(-.175,1.24,-.29,.83,.098,.073),.91*seg(-.29,.83,-.07,.70,.078,.064))
  d=arm?Math.max(d,1.04*seg(-.12,1.24,-.30,1.57,.104,.087),1.06*seg(-.30,1.57,-.54,2.02,.088,.06),1.01*ell(-.546,2.096,.071,.112)):
    Math.max(d,.90*seg(.15,1.25,.29,.99,.10,.071),.94*seg(.29,.99,.13,.79,.074,.059))
  return d
}
export function reliefDepth(face,x,y) {
  let lift=0
  for(const [cx,cy,sz,lean,arm,tier] of scenes[face]){
    const v=(y-cy)/sz,u=(x-cx)/sz-lean*v
    lift=Math.max(lift,.34*tier*figure(u,v,arm))
  }
  if(face===0) {
    // Independent shorthand: above the higher central tier a shallow, folded
    // triangular field and one vertical accent read against the recessed slab.
    const t=clamp((x+1.12)/1.74)
    const top=1.40-.19*t, bottom=1.34-.40*t+.065*Math.sin(t*Math.PI*2)
    if(x>=-1.12 && x<=.62 && y>=bottom && y<=top)
      lift=Math.max(lift,.075+.068*Math.sin(Math.PI*(y-bottom)/(top-bottom))+.05*t)
    lift=Math.max(lift,.095*capsule(x,y,.54,-.63,.62,1.32,.026,.026))
  }
  // A low interrupted footing binds the group into the bronze slab.
  if(face===0){
    // A lower, overlapping foreground tier across the left side. Shapes
    // remain anonymous, with no literal costume, modelling of faces or text.
    lift=Math.max(lift,.32*capsule(x,y,-1.73,-.40,-1.38,-.89,.16,.26),
      .32*Math.max(0,1-((x+1.78)/.13)**2-((y+.20)/.16)**2)**.5,
      .29*capsule(x,y,-1.44,-.85,-1.13,-1.01,.15,.085))
  }
  const ridge=.055*Math.max(0,1-((y+1.07-.11*Math.sin(x*2+face))/.22)**2)*clamp((2.17-Math.abs(x))/.20)
  return Math.max(lift,ridge)
}
