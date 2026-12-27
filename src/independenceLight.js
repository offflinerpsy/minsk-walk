import { Color } from 'three'
import { ground } from './geo.js'

export const inlay = {
  lead: 0x334150,
  rose: 0x9db4b9,
  pearl: 0xc4bfb4,
  lens: 0x799dad,
  skirt: 0x638a9d,
  pool: 0x609eac,
  tile: 0xb48172,
  border: 0xdbcab6,
  second: 0xb07d70,
}
// The shared landmark batch keeps the linear paint in vColor, before weathering.
// These comparisons are emitted once when preparing the material.
const paint = (hex) =>
  `all(lessThan(abs(vColor.rgb-vec3(${new Color(hex)
    .toArray()
    .map((v) => v.toFixed(6))
    .join(',')})),vec3(.00008)))`

export const independenceLight = `
  vec2 churchOffset = metre.xz - vec2(-619.6,1168.4);
  vec2 court = mat2(.8698,.493405,-.493405,.8698)*(metre.xz-vec2(-786.,1219.));
  bool chapelSite = dot(churchOffset,churchOffset)<1156.;
  bool houseSite = abs(court.x)<101. && court.y<103. && court.y> -69.;
  float night = min(1.,phase)*(.55+.45*step(1.5,phase));
  if(chapelSite && liteSeed>240.5 && liteSeed<244.5){
    // Light from the rose and paired windows, fixed to the church, not to the viewer.
    vec2 q=mat2(.87758,.47943,-.47943,.87758)*churchOffset-vec2(.56,0.);
    float y=metre.y-churchBase;
    float lamps=pow(.5+.5*cos((q.y+11.53)*.9619),3.);
    float upper=smoothstep(.6,9.,y);
    float glow=.36+.22*upper+.12*lamps+.21*smoothstep(12.,18.,q.y);
    if(liteSeed>241.5 && liteSeed<242.5)glow=1.47-.65*night;
    if(liteSeed>242.5 && liteSeed<243.5){
      float a=atan(q.x,y-11.8);
      float rib=abs(sin(23.*a+.6*sin(q.y*4.9)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.51,.22),.55*(1.-smoothstep(.045,.15,rib)));
    }
    if(liteSeed>243.5 && y<.8){
      vec2 tile=abs(fract(q*1.78)-.5);
      diffuseColor.rgb*=mix(.74,1.,1.-smoothstep(.48,.50,max(tile.x,tile.y)));
      glow+=.32*exp(-1.45*abs(q.x))*(.56+.44*lamps);
    }
    totalEmissiveRadiance=diffuseColor.rgb*glow*mix(vec3(1.,.97,.91),vec3(.96,.72,.52),night);
  }else if(chapelSite && surfaceType>1.5 && surfaceType<2.5){
    // Bond in metres. Fade individual joints before they shrink below a pixel.
    vec2 uv = vec2(p.x,metre.y-churchBase);
    vec2 cells = uv/vec2(.269,.084);
    vec2 footprint = max(fwidth(cells),vec2(.0001));
    cells.x += .5*mod(floor(cells.y),2.);
    vec2 edge=abs(fract(cells+.5)-.5);
    vec2 aa=min(footprint*.47,vec2(.45));
    vec2 grout = 1.-smoothstep(vec2(.021,.057)-aa,vec2(.021,.057)+aa,edge);
    grout *= 1.-smoothstep(vec2(.42),vec2(1.14),footprint);
    float seam=max(grout.x,grout.y);
    float fired = grain(floor(cells))-.5;
    float weather = .06*sin(uv.x*1.75+.47*sin(uv.y*1.68))+.035*cos(uv.y*.53);
    vec3 clay=diffuseColor.rgb*vec3(1.23,1.37,1.32)*(1.+weather+.36*fired*nearFactor);
    diffuseColor.rgb=mix(clay,vec3(.62,.445,.321),.63*seam);
    totalEmissiveRadiance+=diffuseColor.rgb*(.061+.096*night);
    if(uv.y>29.) totalEmissiveRadiance+=night*vec3(.095,.028,.013);
  }else if(chapelSite && (${paint(inlay.lead)} || ${paint(inlay.rose)} || ${paint(inlay.pearl)})){
    vec2 cell=vec2(p.x+p.y*.85,p.x-p.y*.85)*2.54;
    float spread=clamp(max(fwidth(cell).x,fwidth(cell).y),.02,.49);
    vec2 edge=abs(fract(cell+.5)-.5);
    float glass=smoothstep(.048-spread,.048+spread,min(edge.x,edge.y));
    float dye=grain(floor(cell));
    vec3 pane=mix(vec3(.085,.235,.33),vec3(.71,.44,.14),dye*dye);
    float clear=${paint(inlay.lead)}?.43:.83;
    diffuseColor.rgb=mix(vec3(.014,.012,.014),diffuseColor.rgb+pane*.29,glass);
    totalEmissiveRadiance*=.34;
    totalEmissiveRadiance+=glass*clear*mix(vec3(.142,.177,.217),pane*1.38,night);
  }else if(chapelSite && ${paint(0x843a2e)}){
    vec2 uv = mat2(.87758,.47943,-.47943,.87758)*churchOffset;
    float seam=abs(fract((uv.x+uv.y)*4.09)-.5);
    float course=fract((metre.y-churchBase)*5.4);
    diffuseColor.rgb*=vec3(1.43,1.29,1.16)*(.79+.24*course+.26*smoothstep(.07,.46,seam));
  }else if(distance(metre.xz,vec2(-587.83,1264.32))<4. && metre.y>${(ground(-587.83, 1264.32) + 3.48).toFixed(4)}){
    // Golden highlights on the bronze birds. The light comes from the rim.
    float rim=pow(1.-min(1.,abs(dot(n,normalize(metre-cameraPosition)))),2.);
    float side=clamp(.58-.48*n.y+.29*n.z,.12,1.);
    vec3 bronze=vec3(.46,.241,.071);
    totalEmissiveRadiance+=bronze*((.11+.33*night)*side+(.17+.29*night)*rim);
  }else if(metre.x < -465. && metre.x > -780. && metre.z>1180. && metre.z<1368. &&
           (${paint(inlay.lens)} || ${paint(inlay.skirt)} || ${paint(inlay.pool)})){
    bool water=${paint(inlay.pool)};
    vec3 eye=normalize(metre-cameraPosition);
    vec2 uv=metre.xz-vec2(-587.83,1264.32);
    float ripples=.61*sin(length(uv)*19.-basinTime*4.+cos(uv.x*7.))+.39*sin(uv.y*26.+basinTime*2.7+cos(uv.x*11.));
    vec3 N=normalize(n+(water?vec3(.053*ripples,0.,.074*sin(uv.y*12.-basinTime*3.2)):vec3(0.)));
    vec3 ray=reflect(eye,N);
    float a=phase>0.?2.5:1.3;
    ray.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*ray.xz;
    float horizon=smoothstep(-.015,.245,ray.y);
    ray.y=max(.02,ray.y);
    vec3 sky=texture2D(panorama,equirectUv(normalize(ray))).rgb;
    float fresnel=pow(clamp(1.-abs(dot(eye,N)),0.,1.),3.);
    diffuseColor.rgb*=water?.44:.24;
    vec3 glint=mix(vec3(.029,.042,.067),sky,horizon)*(.258+.59*fresnel);
    totalEmissiveRadiance+=glint*(1.-night*.86);
    float roofLight=clamp(.37+.32*horizon+.31*ray.z-.18*ray.x,.12,1.);
    totalEmissiveRadiance+=night*(water?vec3(.016,.22,.25)*(.78+.39*ripples):vec3(.176,.251,.295)*roofLight);
  }else if(phase>.5 && abs(court.x-1.63)<8. && abs(court.y-60.9)<4. && metre.y>${(ground(-754.53, 1271.17) + 0.18).toFixed(4)}){
    float rim=pow(1.-min(1.,abs(dot(n,normalize(metre-cameraPosition)))),2.);
    totalEmissiveRadiance+=vec3(.043,.03,.023)*(.49+1.39*rim)*night;
  }else if(abs(court.x)<41.5 && court.y>9. && court.y<161. && (${paint(inlay.tile)} || ${paint(inlay.second)} || ${paint(inlay.border)})){
    vec2 cells = vec2(court.x+court.y,court.y-court.x)*2.52;
    vec2 px=fwidth(cells);
    vec2 edge=abs(fract(cells+.5)-.5);
    float joint=min(edge.x,edge.y);
    float footprint=clamp(max(px.x,px.y),.001,1.);
    float line=1.-smoothstep(.023-footprint*.45,.023+footprint*.45,joint);
    float shade=grain(floor(cells))-.5;
    diffuseColor.rgb*=.98+(.186*shade-.53*line)*(1.-smoothstep(.25,.79,footprint));
    vec2 lamp=vec2(abs(court.x-.62)-23.8,court.y-90.4);
    float pool=exp(-dot(lamp,lamp)*.0057);
    totalEmissiveRadiance+=diffuseColor.rgb*night*(.08+.22*exp(-.061*abs(court.y))+.414*pool);
    totalEmissiveRadiance+=night*pool*vec3(.041,.026,.014);
  }else if(houseSite && court.y<63. && metre.y>${(ground(-786, 1219) + 0.47).toFixed(3)} &&
      (court.y<7. || abs(court.x)>43.)){
    float h=metre.y-${ground(-786, 1219).toFixed(3)};
    if(surfaceType==1. || ${paint(0x262f38)}){
      float a=phase>0.?2.5:1.3;
      vec3 ray=reflect(normalize(metre-cameraPosition),n);
      ray.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*ray.xz;
      float horizon=smoothstep(.026,.32,ray.y);
      ray.y=max(.015,ray.y);
      vec3 sky=texture2D(panorama,equirectUv(normalize(ray))).rgb;
      float occupied=surfaceType==1.?1.:0.;
      totalEmissiveRadiance+=sky*horizon*(.08+.09*occupied)*(1.-.82*night);
      totalEmissiveRadiance+=vec3(.285,.168,.081)*occupied*night*(.63+.37*sin(h*1.49));
    }else {
      float rise=max(.01,h-.37);
      float r=abs(mod(court.x+4.6,9.2)-4.6);
      float beam=1.-smoothstep(.16,.46+.267*rise,r);
      float ledge=exp(-.47*abs(h-23.57));
      float glow=.19+.91*exp(-rise*.081)*(.57+.93*beam)+.079*ledge;
      vec3 lamp=abs(court.x)<20.?vec3(.78,.917,1.):vec3(1.,.917,.777);
      totalEmissiveRadiance+=night*lamp*diffuseColor.rgb*glow;
    }
  }`
