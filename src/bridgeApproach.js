// Photos by Westmark (2016) and Depenbusch (2013) show an open axial sightline.
// Used only for procedurally seeded trees; surveyed OSM trees are preserved.
export function plantedInMemorialApproach(x,z) {
  if(x < -156 || x > -64 || z < -333 || z > -286) return false
  const t=Math.max(0,Math.min(1,((-82)*(x+70)-26*(z+296))/(82**2+26**2)))
  return Math.hypot(x+70+82*t,z+296+26*t)<7.3
}
