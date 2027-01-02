import { axis, C, length } from './additions/kupala-crossing-logic.js'
import materials from '../data/materials.json' with { type: 'json' }

const metres = materials.find(m => m.id === 'Asphalt').metres.toFixed(6)

// Position in metres along the avenue, then across it. Use the same OSM
// control points as the kerbs, walkers, and traffic, including after a rebase.
export const crossingCoordinates = `
  vec2 kc=vec2(m.x,-m.y)-vec2(${C.join(',')});
  vec2 across=vec2(${axis.join(',')});
  vec2 street=vec2(dot(kc,vec2(-across.y,across.x)),dot(kc,across));
  bool kupala=abs(kc.x)<58. && abs(kc.y)<68.;
  if(kupala) road=street;
`

export const asphaltFunctions = `
  // The source photograph contains one nearly full-height tar seam and a
  // second shorter one. Crossfade just those bands into clean displaced
  // aggregate. Both UVs remain continuous for mip selection at grazing angles.
  vec3 roadAggregate(vec2 p,float warp) {
    // Continuous variation in aggregate density and binder colour. Distort
    // before computing seam coverage so the repair follows the scan exactly.
    vec2 grade14=mwField14(mat2(.96,.28,-.28,.96)*p*vec2(.21,.33));
    p+=vec2(.17,-.11)*warp+.46*grade14;

    float phase=fract(p.x/${metres});
    float repair=1.-smoothstep(.034,.094,min(abs(phase-.118),abs(phase-.743)));
    vec3 aggregate14=mix(mwAsphalt(p),mwAsphalt(p+vec2(.277,.473)*${metres}),repair);
    float worn14=smoothstep(.03,.37,grade14.y+.31*warp);
    float binder14=smoothstep(.09,.36,-grade14.y-.19*warp);
    vec3 tone14=vec3(1.)+worn14*vec3(.154,.126,.084)-binder14*vec3(.153,.134,.105);
    return aggregate14*mix(vec3(1.),tone14,1.-smoothstep(34.,145.,mwRange14()));
  }
  // Integrated coverage of one painted interval. Tiny lines approach their
  // area instead of pulsing as a pixel centre crosses the boundary.
  float roadBand(float x,float halfWidth,float footprint) {
    vec2 ends=clamp((vec2(x,-x)+halfWidth)/max(.0001,footprint)+.5,0.,1.);
    return max(0.,ends.x+ends.y-1.);
  }
`

// The generic map brush lays a double centre line along one carriageway
// and two overlapping edge stripes in the middle. Reconstruct this short
// stretch as one road between the actual kerbs. Eight lanes are mapped,
// but individual line widths, joints and weathering are illustrative.
export const crossingFinish = `
  float halfRoad=${(length / 2).toFixed(7)};
  float edgeDist=halfRoad-abs(street.y-halfRoad);
  float along=abs(street.x);
  float apron=(1.-smoothstep(16.,28.,along))*smoothstep(-.04,.04,edgeDist);
  if(apron>0.) {
    float laneWidth=halfRoad*.25;
    float track=edgeDist+(.11*wear+.025*speck);
    float wheel=abs(mod(track,laneWidth)-laneWidth*.5);
    float polish=1.-smoothstep(.04,.56,abs(wheel-.79));
    float cloud=patches(street*vec2(.28,1.24))-.5;
    float nearEdge=1.-smoothstep(.13,.98,edgeDist);
    vec3 base=vec3(.141,.149,.161);
    base*=1.+.27*wear+.13*speck+.21*cloud-.135*polish;
    base*=mix(vec3(1.),vec3(.58,.53,.47),nearEdge*(.91+.13*wear));
    vec3 chips=roadAggregate(pXZ,wear);
    base*=mix(vec3(1.),chips,.87)*(1.+nearFactor*(.53*flakes+.10*grit));
    // Soft sky scatter becomes more visible at glancing angles.
    float skim=1.-smoothstep(.08,.72,abs(dot(normalize(vViewPosition),mat3(viewMatrix)*vec3(0.,1.,0.))));
    base+=vec3(.013,.016,.022)*skim*(.7+polish*.65+cloud*.3);
    float seam=roadBand(edgeDist-.61+.025*speck+.035*wear,.012,pixel.y);
    base*=1.-.41*seam;
    // The twin dashed borders of the crossing keep their original
    // 0.58 m x 0.30 m footprint. There is no zebra across this junction.
    float chipEdge=.006*speck+.009*flakes+.007*grit;
    float border=roadBand(along-2.14,.15+chipEdge,pixel.x)
        *roadBand(mod(street.y-.57+.76,1.52)-.76,.29+chipEdge,pixel.y);
    float median=roadBand(abs(halfRoad-edgeDist)-.154,.067+chipEdge,pixel.y);
    float laneOffset=abs(mod(edgeDist+laneWidth*.5,laneWidth)-laneWidth*.5);
    float broken=roadBand(laneOffset,.073+chipEdge,pixel.y)
        *roadBand(mod(along-5.2+4.5,9.)-4.5,1.55,pixel.x)
        *step(1.,edgeDist)*step(edgeDist,halfRoad-1.);
    float paint=max(border,max(median,broken));
    float fade=1.-smoothstep(.18,.67,max(pixel.x,pixel.y));
    float scuff=1.-smoothstep(-.35,-.12,flakes+.17*cloud+.15*wear);
    vec3 film=vec3(.71,.69,.60)*(1.+.16*speck+.19*flakes+.15*wear);
    base=mix(base,film,paint*fade*(.96-.27*scuff-.09*polish));
    // Prevent old map stripes reappearing beneath streetlights at dusk.
    litAlbedo=mix(litAlbedo,base,apron);
    diffuseColor.rgb=mix(diffuseColor.rgb,base,apron);
    slope=mix(slope,(chip.gb-.502)*nearFactor*(.94-.55*paint),apron);
  }
`
