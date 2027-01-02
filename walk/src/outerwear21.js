// SPDX-License-Identifier: MIT
import { Color } from 'three'

// The batch multiplies every vertex by the coat dye. Lift highlights on the
// hardware above diffuse white to keep the bevels visible on dark cloth.
const glint = new Color(2.45, 2.25, 1.93)
const brass = new Color(1.38, 1.04, .67)

export function jacketTrim(loft, face, box) {
  for (const side of [-1, 1]) {
    const p = (x, y, z) => [side*x, y, z]
    // Shoulder yoke with a turned edge following the rounded chest.
    const yoke = [[.082,.407,.138],[.141,.421,.119],[.19,.414,.078]]
    for (let i=1; i<yoke.length; i++) {
      const [x,y,z] = yoke[i-1], [a,b,c] = yoke[i]
      face(0x98969a, p(x,y-.005,z), p(a,b-.005,c), p(a,b,c+.003), p(x,y,z+.003))
      face(0xf8f7f5, p(x,y,z+.003), p(a,b,c+.003), p(a,b+.01,c-.005), p(x,y+.01,z-.005))
    }
    // Welt over each pocket opening and a return into the shell.
    face(0x67676d, p(.085,.086,.137),p(.14,.207,.094),p(.146,.202,.089),p(.091,.083,.132))
    face(0xfaf7f1, p(.085,.086,.137),p(.14,.207,.094),p(.131,.213,.101),p(.075,.091,.142))
    // Fold along the lapel and a domed snap at the notch.
    face(0xb9b8b7, p(.008,.285,.156),p(.099,.417,.14),p(.116,.487,.103),p(.1,.416,.131))
    face(0xeeeeed, p(.008,.285,.157),p(.099,.417,.141),p(.094,.418,.143),p(.009,.296,.157))
    const center = p(.085,.438,.139)
    const rim = i => {
      const t = i*Math.PI/3
      return p(.085+.008*Math.cos(t),.438+.008*Math.sin(t),.135-.003*Math.cos(t)-.002*Math.sin(t))
    }
    for (let i=0; i<6; i++) face(i<2 ? glint : i<4 ? brass : 0x79766e, center, rim(i), rim(i+1))
  }
  // Short asymmetric breast zipper with a stitched fabric surround.
  const rows = [[-.162,.359,.104],[-.121,.354,.13],[-.071,.348,.145]]
  for (let i=1; i<rows.length; i++) {
    const [x,y,z] = rows[i-1], [a,b,c] = rows[i]
    face(0x727173,[x,y,z],[a,b,c],[a,b+.009,c],[x,y+.009,z])
    face(0xe7e4de,[x,y+.009,z],[a,b+.009,c],[a,b+.018,c-.002],[x,y+.018,z-.002])
  }
  face(brass,[-.086,.336,.145],[-.078,.336,.147],[-.073,.359,.146],[-.083,.359,.144])
  face(glint,[-.086,.336,.146],[-.078,.336,.148],[-.078,.341,.148],[-.086,.341,.146])
  // Dark aperture and polished lip on the existing central pull.
  face(0x424448,[-.003,.259,.158],[.003,.259,.158],[.003,.269,.158],[-.003,.269,.158])
  face(glint,[-.006,.255,.158],[.006,.255,.158],[.006,.259,.159],[-.006,.259,.159])
  face(brass,[-.008,.28,.159],[.008,.28,.159],[.007,.292,.158],[-.007,.292,.158])
}

export function scarfTrim(face) {
  // Diagonal roll over the lower wrap. The ends tuck into the existing scarf.
  const roll = [[-.105,.54,.08],[-.064,.532,.141],[0,.51,.173],[.066,.495,.166],[.111,.49,.098]]
  for (let i=1; i<roll.length; i++) {
    const [x,y,z] = roll[i-1], [a,b,c] = roll[i]
    face(0xc2b7b0,[x,y-.01,z],[a,b-.01,c],[a,b,c+.005],[x,y,z+.005])
    face(0xfff7f2,[x,y,z+.005],[a,b,c+.005],[a,b+.024,c-.016],[x,y+.024,z-.016])
  }
  // Fringes follow both planes of the hanging end, leaving gaps between yarns.
  for (let i=0; i<8; i++) {
    const tip = (u, drop) => {
      const bend = Math.max(0,u-.035)
      return [.024+u-drop*.13,.167+.009*bend/.041-drop,.146-.002*u/.035-.019*bend/.041-drop*.03]
    }
    const x = i*.0096, length = .021+.003*(i%3)
    face(i%2 ? 0xddd4cc : 0xffffff,tip(x,0),tip(x+.007,0),tip(x+.006,length),tip(x+.001,length))
  }
}
