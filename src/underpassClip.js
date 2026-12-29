// Clip just the indexed PlaneGeometry cells touched by a stairwell. The
// original triangles are convex. At each of the four sides, keep the outer
// piece and continue clipping the inner piece. The final inner piece is the hole.
export function subtract(poly, planes) {
  const pieces = []
  for (const plane of planes) {
    const outside = [],
      inside = []
    let a = poly.at(-1),
      u = plane(a)
    for (const b of poly) {
      const v = plane(b)
      if (u < 0 !== v < 0) {
        const mid = a.map((n, i) => n + ((b[i] - n) * u) / (u - v))
        inside.push(mid)
        outside.push(mid)
      }
      ;(v < 0 ? outside : inside).push(b)
      a = b
      u = v
    }
    if (outside.length >= 3) pieces.push(outside)
    if (inside.length < 3) break
    poly = inside
  }
  return pieces
}
export function stairPlanes(c, {edge,run,sign}, halfWidth) {
  return [
    ([x, , z]) => (c.local(x,z)[0]-edge)*sign,
    ([x, , z]) => run-(c.local(x,z)[0]-edge)*sign,
    ([x, , z]) => halfWidth+c.local(x,z)[1],
    ([x, , z]) => halfWidth-c.local(x,z)[1],
  ]
}
