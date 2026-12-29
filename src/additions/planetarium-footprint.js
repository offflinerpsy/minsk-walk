// Explicit exterior perimeter for the modelled shell. Keep this arithmetic
// dependency-free: geo is also used by the mesh builder, not vice versa.
export const planetariumOrigin = [1077.1, 286.875]
export const planetariumYaw = Math.atan2(19, 28.3)
export const hallCircle = {x:-4.15,z:24.6,r:10}
const c = Math.cos(planetariumYaw), s = Math.sin(planetariumYaw)
export function planetariumWallAt(x, z) {
  if (x < 1065 || x > 1106 || z < 266 || z > 325) return false
  const dx=x-planetariumOrigin[0], dz=z-planetariumOrigin[1]
  const u=c*dx-s*dz,v=s*dx+c*dz
  // Exterior stair/balcony of telescope tower is not a public path.
  return (x-1088.4)**2+(z-273.15)**2 < 4.88**2 ||
    (u-hallCircle.x)**2+(v-hallCircle.z)**2 < (hallCircle.r+.1)**2 ||
    (u>=4.96 && u<=6.57 && v>=4.09 && v<=7.31) ||
    (u >= -4.96 && u <= 5.02 && v >= -.13 && v <= 33.77)
}
