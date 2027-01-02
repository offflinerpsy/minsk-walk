import { squareLight } from './stationReflections19.js'
import { ground } from './geo.js'

// Station-local metres. +Z points towards the square. The reference is
// public/gallery/station-entrance.jpg. Widths and hardware are estimates.
const glass=0x374649, steel=0x96a0a4, curtain=0x637987, stone=0x9e6d65
const enamel=0xbd1e35, letter=0xfff8e7, tile=0x958d86, lamp=0xffdeb0, brass=0xe9bc70
const rubber=0x211f22, recess=0x332b2d, darkRed=0x741627, sides=[-1,1]
const finishes=new Map([
  [glass,226],[steel,227],[curtain,228],[stone,229],[enamel,230],
  [letter,231],[tile,232],[lamp,233],[brass,234]
])

// Reuse the colour batches in station.js and the single landmark draw.
export function portalSurfaces(model){
  for(const mesh of model.children){
    const code=finishes.get(mesh.material.color.getHex())
    if(code!==undefined)mesh.userData.avenueFinish=code
  }
  return model
}

// Physical mullions in front of the bronze curved screen. The sunlit
// buildings and sky are evaluated per pane, from the viewing direction.
export function screen(g,w){
  g.front(curtain,0,9.725,0,w,17.95)
  for(const side of sides){
    g.box(0x302e30,side*(w/2-.028),9.725,.047,.056,17.95,.132)
    g.front(0x756e68,side*(w/2-.015),9.725,.115,.012,17.95)
  }
  for(let k=0;k<=7;k++)g.box(0x362e2c,0,.75+17.95*k/7,.027,w,.065,.078)
}

function pulls(g,x){
  // The two standoffs are anchored in the meeting stile. A clear gap
  // behind the round grip remains visible from an oblique camera.
  for(const y of [1.72,2.22]){
    g.disk(rubber,x,y,.101,.049,.049,12)
    g.disk(steel,x,y,.104,.038,.038,12)
    g.box(steel,x,y,.151,.039,.037,.099)
  }
  g.cylinder(steel,x,1.97,.198,.021,.555,.021,10)
  g.disk(steel,x,1.541,.104,.026,.026,10)
  g.front(rubber,x,1.541,.107,.006,.028)
}

function bay(g,l,r,hinge=0){
  const x=(l+r)/2,w=r-l
  g.front(glass,x,2.282,.002,w,1.932)
  g.front(rubber,x,1.305,.02,w,.046)
  g.box(enamel,x,1.129,.036,w-.006,.377,.086)
  g.front(darkRed,x,1.29,.081,w-.094,.016)
  g.box(enamel,x,3.191,.037,w-.006,.078,.087)
  for(const s of sides){
    const u=x+s*(w*.5-.024)
    g.box(enamel,u,2.052,.041,.043,2.232,.116)
    g.front(rubber,u-s*.027,2.248,.022,.014,1.843)
    g.front(0xe1484c,u+s*.015,2.06,.101,.006,2.204)
  }
  if(!hinge)return
  pulls(g,x-hinge*(w/2-.039))
  for(const y of [1.19,2.92])g.cylinder(steel,x+hinge*(w/2-.02),y,.11,.016,.116,.016,8)
  g.box(darkRed,x,3.115,.104,w*.39,.061,.067)
}

// Paired openings through the first line of doors. The second line is
// recessed, with a real ceiling and side reveals, independent of the hall.
function vestibule(g,c){
  const p=g.child(c,0,0)
  p.front(recess,0,2.052,-1.47,1.99,2.27)
  p.box(0x35383c,0,.925,-.711,1.94,.01,1.57)
  for(let i=0;i<17;i++){
    const z=-.069-i*.077
    p.face(steel,[-.925,.934,z],[.925,.934,z],[.925,.934,z-.012],[-.925,.934,z-.012])
  }
  p.box(steel,0,.938,.08,1.96,.026,.091)
  p.box(0x76645a,0,3.198,-.709,1.97,.085,1.49)
  p.box(lamp,0,3.146,-.78,1.39,.025,.148)
  for(const s of sides){
    p.box(0x594747,s*.961,2.045,-.72,.046,2.25,1.47)
    p.box(enamel,s*.962,2.042,.035,.077,2.246,.141)
    p.front(steel,s*.923,2.036,.071,.015,2.19)
    p.front(0x26323b,s*.447,2.132,-1.45,.828,1.811)
    p.box(steel,s*.02,2.075,-1.41,.032,2.14,.055)
    p.front(lamp,s*.447,2.902,-1.425,.685,.032)
    p.box(0x877767,s*.447,1.108,-1.41,.85,.299,.065)
    p.box(steel,s*.447,1.938,-1.398,.774,.041,.046)
    for(const y of [1.28,2.81])p.box(steel,s*.918,y,.078,.021,.112,.042)
  }
  p.box(0x292126,0,3.171,.031,1.959,.091,.136)
  p.box(steel,0,3.164,.112,.214,.039,.042)
}

function fascia(g,glyph){
  const z=x=>27.61-.0115*x*x
  const section=x=>g.child(x,0,z(x),Math.atan(.023*x))
  for(let i=-8;i<8;i++){
    const a=i*.97,b=a+.97
    const p=g.child((a+b)*.5,0,(z(a)+z(b))*.5,-Math.atan2(z(b)-z(a),b-a))
    const w=Math.hypot(.97,z(b)-z(a))
    g.face(stone,[a,3.89,z(a)],[b,3.89,z(b)],[b,5.2,z(b)],[a,5.2,z(a)])
    g.face(0x533e39,[a,3.89,z(a)],[a,3.89,23],[b,3.89,23],[b,3.89,z(b)])
    g.face(0x6b5b55,[a,5.2,z(a)],[b,5.2,z(b)],[b,5.2,23],[a,5.2,23])
    p.front(0x583b39,-w*.5,4.547,.002,.012,1.29)
    p.front(0x61413a,0,4.38,.004,w,.012)
    p.box(0x442e2e,0,5.21,.018,w+.003,.058,.084)
    p.box(darkRed,0,3.897,.026,w+.003,.033,.073)
    p.box(recess,0,3.937,.031,w+.003,.028,.062)
    if(Math.abs(i+.5)<6)p.box(lamp,0,3.875,-.092,.48,.036,.077)
  }
  for(const s of sides){
    g.box(stone,s*7.165,3.047,24.87,1.188,4.25,4.08)
    g.cylinder(stone,s*7.06,3.045,26.931,.505,4.25,.505,24)
    for(const y of [.986,2.045,3.095,4.153,5.164]){
      g.cylinder(0x61433e,s*7.06,y,26.931,.509,.012,.509,24)
    }
    g.box(recess,s*6.57,2.399,26.92,.085,2.982,.53)
    // Both blue nameplates are visible in the 2020 view. Their small
    // inscriptions cannot be read reliably at the reference resolution.
    const plate=g.child(s*7.06,3.063,27.44)
    plate.box(steel,0,0,0,.709,.273,.047)
    plate.front(0x30558d,0,0,.025,.688,.252)
    plate.front(0x7493b7,0,.1,.026,.658,.009)
    plate.front(0x7493b7,0,-.1,.026,.658,.009)
    // The round column returns into a narrow stone cheek at the jamb.
    g.box(stone,s*6.666,2.4,27.047,.167,2.962,.323)
    g.box(0x4a322d,s*6.565,2.406,27.174,.038,2.958,.13)
  }
  // Two lines from the 2020 photo. Each letter follows the tangent
  // at its own centre, leaving a shadow gap behind the strokes.
  const latin={C:glyph.С,E:glyph.Е,N:['0600','0046','4640'],T:glyph.Т,
    R:[...glyph.Р,'1346'],A:glyph.А,L:['0006','0646'],
    S:['4010','1001','0102','0213','1333','3344','4445','4536','3606'],
    I:glyph.І,O:glyph.О,W:['0016','1623','2336','3640'],Y:['0023','4023','2326']}
  function line(text,alphabet,y,pitch,unit,paint){
    for(const [k,ch] of [...text].entries()){
      const p=section((k-(text.length-1)*.5)*pitch)
      for(const [a,b,c,d] of alphabet[ch]??[]){
        // The visible letter face stands clear of its darker return.
        // An offset silhouette on the curved stone keeps contact even
        // when the shared shadow map is out of range at the station.
        p.bar(0x523b39,(a-1.57)*unit,y+(2.16-b)*unit,(c-1.57)*unit,y+(2.16-d)*unit,
          .007,unit*1.16)
        p.bar(paint,(a-2)*unit,y+(3-b)*unit,(c-2)*unit,y+(3-d)*unit,
          unit*.85,unit*1.13,unit*1.52)
      }
    }
  }
  line('ЧЫГУНАЧНЫ ВАКЗАЛ',glyph,4.765,.443,.068,letter)
  line('CENTRAL RAILWAY STATION',latin,4.155,.247,.035,brass)
}

export function portal(g,glyph){
  // A longer top landing under the recessed door tracks. Yellow strips
  // follow the leading edge of each tread and stop at the stair ends.
  g.box(0x706b66,0,-.56,25.7,39,1.16,10)
  for(let i=0;i<6;i++){
    const w=39-i*.51
    g.box(tile,0,.085+.15*i,25.7-.2*i,w,.17,10-i*.4)
    g.box(0xf0bd49,0,.171+.15*i,30.642-.4*i,w-.14,.006,.065)
  }
  const p=g.child(0,0,27.047)
  for(const s of sides){
    const panel=(a,b,hinge=0)=>bay(p,Math.min(a*s,b*s),Math.max(a*s,b*s),hinge*s)
    panel(0,1.24)
    vestibule(p,s*2.2)
    panel(3.16,4.36)
    panel(4.36,5.12,-1)
    panel(5.12,5.88,1)
    panel(5.88,6.57)
  }
  for(const x of [-6.57,-5.88,-4.36,-3.16,-1.24,0,1.24,3.16,4.36,5.88,6.57]){
    p.box(enamel,x,3.55,.022,.053,.66,.095)
  }
  p.front(glass,0,3.55,0,13.14,.684)
  p.box(enamel,0,3.214,.032,13.13,.062,.125)
  p.box(0x772531,0,3.858,.03,13.17,.079,.15)
  fascia(g,glyph)
}

// Share the existing panorama, phase and world-space normal. A reflected
// ray is tested against the plane of the two Gates; their tiered silhouette
// and window pattern are simplified. No reflection render or texture pass.
export const portalLight = `
  if(metre.z>1700. && liteSeed>225.5 && liteSeed<234.5){
    // WebGL interpolates finishType in a perspective varying. Even when
    // all three vertices agree, exact float equality can fail on a pixel.
    float material13=floor(liteSeed+.5);
    vec2 local13=mat2(-.954445,.298385,-.298385,-.954445)*(metre.xz-vec2(-403.,1808.));
    float height13=metre.y-${ground(-403,1808).toFixed(5)};
    float night13=min(1.,phase*.72);
    vec3 eye13=normalize(metre-cameraPosition);
    vec3 ray13=reflect(eye13,n);
    float rim13=pow(clamp(1.-abs(dot(eye13,n)),0.,1.),3.);
    vec3 warm13=vec3(1.,.76,.52);
    vec3 cool13=vec3(.65,.81,1.);
    if(material13==226. || material13==228.){
      bool door13=material13==226.;
      float turn13=phase>0.?2.5:1.3;
      vec3 dir13=ray13;
      dir13.xz=mat2(cos(turn13),sin(turn13),-sin(turn13),cos(turn13))*ray13.xz;
      dir13.y=max(dir13.y,.015);
      vec3 reflected13=texture2D(panorama,equirectUv(normalize(dir13))).rgb;
      reflected13*=mix(vec3(.53,.54,.64),vec3(.071,.09,.12),night13);
      // The horizontal sight line meets the square before the skyline.
      vec3 paving13=mix(vec3(.108,.104,.102),vec3(.029,.028,.033),night13);
      reflected13=mix(paving13,reflected13,smoothstep(-.065,.061,ray13.y));
      vec2 gates13=mat2(.9462,-.32357,.32357,.9462)*(metre.xz-vec2(-360.68,1672.8));
      vec2 gr13=mat2(.9462,-.32357,.32357,.9462)*ray13.xz;
      if(gr13.y<-.25){
        float t13=(10.-gates13.y)/gr13.y;
        float u13=gates13.x+t13*gr13.x;
        float y13=metre.y+t13*ray13.y-gateBase;
        float offset13=u13-(u13<0.?-28.82:28.79);
        float w13=y13>38.2?4.3:(y13>25.6?8.21:10.68);
        float wall13=1.-smoothstep(w13-.21,w13+.21,abs(offset13));
        wall13*=1.-smoothstep(42.2,42.6,y13);
        float wing13=(1.-smoothstep(18.2,18.6,y13))*smoothstep(26.,27.,abs(u13))*(1.-smoothstep(134.,140.,abs(u13)));
        vec2 bay13=vec2(offset13/3.94+.5,(y13-.9)/3.16);
        vec2 f13=abs(fract(bay13)-.5);
        float window13=(1.-smoothstep(.155,.24,f13.x))*(1.-smoothstep(.22,.31,f13.y));
        float bulb13=step(.72,grain(floor(bay13)));
        vec3 brick13=warm13*mix(.31,.12,night13);
        vec3 rooms13=mix(vec3(.035,.044,.065),warm13*.66,night13*bulb13);
        vec3 block13=mix(brick13,rooms13,window13);
        if(y13>37. && length(vec2(offset13,y13-39.13))<2.)block13=vec3(.043,.055,.058);
        reflected13=mix(reflected13,block13,max(wall13,wing13)*smoothstep(-.4,.4,y13));
      }
      ${squareLight}
      // Secondary lights sit behind the pane and stay still as the eye
      // moves. Separate the ceiling rows and the deeper vertical piers.
      vec3 hallRay13=vec3(dot(eye13.xz,vec2(-.954445,-.298385)),eye13.y,
                         dot(eye13.xz,vec2(.298385,-.954445)));
      vec2 back13=vec2(local13.x,height13)+hallRay13.xy*(door13?1.65:7.2)/max(.2,-hallRay13.z);
      vec2 band13=abs(fract(back13/vec2(2.4,3.2))-.5);
      float bar13=(1.-smoothstep(.014,.032,band13.y))*(1.-smoothstep(.36,.42,band13.x));
      float lit13=step(.26,grain(floor(back13/vec2(2.4,3.2))));
      float column13=smoothstep(.454,.477,band13.x);
      vec3 behind13=mix(vec3(.012,.017,.024),vec3(.044,.056,.076),lit13);
      behind13+=mix(cool13,warm13,lit13)*bar13*(.25+night13*.87);
      behind13+=warm13*(.047+.12*lit13)*night13;
      behind13*=1.-.57*column13;
      vec3 reflection13=mix(behind13,reflected13,clamp((door13?.34:.64)+rim13*.35-night13*.16,.14,.97));
      if(door13){
        // Dark gaskets inside the transom and a shallow return below the
        // stone apron. The depth decreases towards both outside jambs.
        float head19=3.89-height13;
        float projection19=max(.04,27.61-.0115*local13.x*local13.x-local13.y);
        reflection13*=.41+.59*smoothstep(.015,.085+projection19*.78,head19);
        reflection13*=.69+.31*smoothstep(0.,.085,abs(height13-3.215));
        // White diamond safety band running across the red-framed glazing.
        vec2 motif=vec2(local13.x,height13-2.535);
        float strip=1.-smoothstep(.081,.09,abs(motif.y));
        float diamond=abs(fract(motif.x/.118)-.5)+abs(motif.y/.116);
        float decal=max(1.-smoothstep(.38,.47,diamond),smoothstep(.067,.075,abs(motif.y)));
        reflection13=mix(reflection13,vec3(.63,.695,.76)*(1.-.55*night13),strip*decal);
      }
      if(!door13){
        float ledge19=(1.-smoothstep(7.5,8.05,abs(local13.x))) *
          (1.-smoothstep(.0,.73,max(height13-5.21,0.)));
        reflection13*=1.-.61*ledge19;
      }
      diffuseColor.rgb*=.23;
      totalEmissiveRadiance=reflection13;
    }else if(material13==227.){
      float brush13=grain(floor(vec2(local13.x*15.,height13*730.)));
      float line13=pow(abs(sin(7.3*ray13.x+2.5*ray13.y+ray13.z)),7.);
      diffuseColor.rgb*=.45;
      totalEmissiveRadiance=mix(cool13,warm13,night13*.54)*(.055+.49*line13+.27*rim13+.04*brush13);
    }else if(material13==229.){
      vec2 stone13=vec2(local13.x+local13.y*.56,height13);
      float grit13=grain(floor(stone13*113.));
      float bleed13=smoothstep(3.82,4.25,height13)*(1.-smoothstep(4.56,5.15,height13));
      diffuseColor.rgb*=1.+.17*(grit13-.5)+.074*(grain(floor(stone13*23.))-.5);
      float edge19=smoothstep(0.,.18,abs(height13-5.17));
      float foot19=smoothstep(.91,1.21,height13);
      float arch19=smoothstep(3.93,4.035,height13);
      float outside19=smoothstep(6.43,6.72,abs(local13.x));
      float shadow19=(.54+.46*edge19)*(.46+.54*foot19)*(.59+.41*max(arch19,outside19));
      diffuseColor.rgb*=shadow19;
      vec3 gloss19=mix(warm13,cool13,smoothstep(-.3,.3,ray13.y));
      float sheen19=pow(max(0.,dot(ray13,vec3(.48,.15,-.864))),24.);
      totalEmissiveRadiance+=diffuseColor.rgb*(.26+.24*rim13)+warm13*night13*bleed13*.048;
      totalEmissiveRadiance+=gloss19*(.008+.066*sheen19)*shadow19*(1.-.84*night13);
    }else if(material13==230.){
      diffuseColor.rgb*=.49+.51*smoothstep(.92,1.13,height13);
      diffuseColor.rgb*=.49+.51*smoothstep(.02,.4,3.89-height13);
      float catch13=smoothstep(.43,.94,abs(ray13.x));
      totalEmissiveRadiance=diffuseColor.rgb*(.27+night13*.28)+vec3(.035,.017,.011)*catch13;
    }else if(material13==232.){
      vec2 slab13=local13/vec2(.64,.42);
      float joint13=max(abs(fract(slab13.x)-.5),abs(fract(slab13.y)-.5));
      float visible13=1.-smoothstep(.04,.23,max(fwidth(slab13.x),fwidth(slab13.y)));
      float coarse13=grain(floor(slab13));
      float seam13=.95+.105*coarse13-.29*visible13*smoothstep(.481,.497,joint13);
      float haze13=exp(-.74*max(0.,local13.y-27.))*(1.-smoothstep(5.,8.,abs(local13.x)));
      float column19=length(vec2(abs(local13.x)-7.06,local13.y-26.931))-.505;
      float wall19=max(abs(local13.x)-6.57,local13.y-27.047);
      float base19=smoothstep(-.01,.34,min(column19,wall19));
      diffuseColor.rgb*=seam13*(.51+.49*base19);
      totalEmissiveRadiance=warm13*haze13*(.018+.135*night13)*seam13;
    }else{
      if(material13==233.){
        totalEmissiveRadiance=diffuseColor.rgb*(.23+1.15*night13);
      }else{
        float face19=smoothstep(.81,.96,dot(n.xz,vec2(.298385,-.954445)));
        diffuseColor.rgb*=.19+.81*face19;
        totalEmissiveRadiance=diffuseColor.rgb*(.09+face19*(.25+.53*night13));
      }
    }
  }
`
