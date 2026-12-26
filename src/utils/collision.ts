import * as T from 'three'
import { clamp, dist, v } from './math'
export type Barrier = { x: number; z: number; r: number; y: number; h: number; disabled?: boolean }
export const barriers: Barrier[] = []
export function block(x: number, z: number, r: number, y: number, h: number) {
  const b: Barrier = { x, z, r, y, h }
  barriers.push(b)
  return b
}
export function constrain(p: T.Vector3, r = 0.42) {
  for (const b of barriers) {
    if (b.disabled || p.y > b.y + b.h || p.y + 1.6 < b.y) continue
    const d = dist(p, b)
    if (d < b.r + r) {
      p.x = b.x + (d ? (p.x - b.x) / d : 1) * (b.r + r)
      p.z = b.z + (d ? (p.z - b.z) / d : 0) * (b.r + r)
    }
  }
  p.x = clamp(p.x, -67, 67)
  p.z = clamp(p.z, -67, 60)
}
export function cameraLimit(target: T.Vector3, delta: T.Vector3) {
  let t = 1
  const len = delta.x ** 2 + delta.z ** 2
  for (const b of barriers) {
    if (b.disabled) continue
    const dx = b.x - target.x,
      dz = b.z - target.z
    const u = clamp((dx * delta.x + dz * delta.z) / len, 0, 1)
    const gap = (b.r + 0.24) ** 2 - (dx - delta.x * u) ** 2 - (dz - delta.z * u) ** 2
    if (gap <= 0) continue
    const y = target.y + u * delta.y
    if (y > b.y - 0.2 && y < b.y + b.h + 0.3) t = Math.min(t, u - Math.sqrt(gap / len))
  }
  return target
    .clone()
    .addScaledVector(delta, clamp(t, 0.19, 1))
    .max(v(-1000, 0.5, -1000))
}
