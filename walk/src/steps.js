// Integrate distance actually travelled. Contact with a wall cannot advance
// the stride, and a stopped camera settles back to the fixed eye height.
export function stepMotion() {
  let phase = 0,
    weight = 0
  return (metres, dt, enabled) => {
    if (!enabled) {
      phase = weight = 0
      return 0
    }
    const speed = metres / Math.max(0.001, dt)
    const target = Math.min(1, speed / 1.2)
    weight += (target - weight) * (1 - Math.exp(-dt * 14))
    phase += 2 * Math.PI * Math.min(metres / 0.78, dt * 2.75)
    return Math.sin(phase) * 0.017 * weight
  }
}
export const strideSpeed = (flying, fast) => (flying ? (fast ? 75.4 : 29) : fast ? 4.7 : 1.62)
