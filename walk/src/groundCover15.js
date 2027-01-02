// Field coordinates stay in metres. Interpolate a pair of independent values
// per lattice vertex. Unlike a phase selected per tile, this is C1 across seams.
// One integer avalanche supplies two 16-bit values, including at negative X,Z.
export const coverField14 = `
  float mwRange14();
  vec2 mwKnot14(ivec2 i) {
    uint h=uint(i.x)*2246822519u ^ uint(i.y)*3266489917u ^ 668265263u;
    h=(h^(h>>16u))*2146121005u;
    h=(h^(h>>15u))*2221713035u;
    h=h^(h>>16u);
    return vec2(float(h&65535u),float(h>>16u))/65535.-.5;
  }
  vec2 mwField14(vec2 p) {
    ivec2 i=ivec2(floor(p));
    vec2 f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mwKnot14(i),mwKnot14(i+ivec2(1,0)),f.x),
               mix(mwKnot14(i+ivec2(0,1)),mwKnot14(i+ivec2(1)),f.x),f.y);
  }
`

// Bent bands of differing growth, broken up by smaller tufts. Keep the UV
// deformation independent of distance so approaching a patch never slides it.
export const lawnUV14 = `
  vec2 bed14=mwField14(mat2(.8,.6,-.6,.8)*point*vec2(.102,.154));
  vec2 curls14=mwField14(mat2(.6,-.8,.8,.6)*point*vec2(.39,.48)+1.45*bed14);
  point+=.79*bed14.yx+.16*curls14;
`
export const lawnFinish14 = `
  float range14=mwRange14();
  float close14=1.-smoothstep(12.,54.,range14);
  float middle14=1.-smoothstep(48.,166.,range14);
  // Let the scanned clumps fray the boundary only in the foreground.
  float growth14=bed14.x+.46*curls14.y+.13*clamp(value,-.7,.7)*close14;
  float straw14=smoothstep(.095,.355,growth14);
  float dense14=smoothstep(.04,.32,-growth14);
  vec3 tint14=mix(vec3(1.),vec3(1.54,1.13,.71),straw14);
  tint14=mix(tint14,vec3(.53,.73,.79),dense14);
  tint14*=1.+.21*curls14.x*close14;
  result=mix(vec3(1.),result,.34+.66*close14)*mix(vec3(1.),tint14,middle14);
`
