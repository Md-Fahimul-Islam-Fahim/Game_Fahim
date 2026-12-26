import * as T from 'three'
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const pi = Math.PI,
  tau = pi * 2
export const { sin, cos, abs, hypot, max, min } = Math
export const { clamp, lerp, smoothstep: smooth } = T.MathUtils
export function rng(seed: number) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return a + ((b - a) * seed) / 4294967296
  }
}
export const rand = rng(456)
export type Point = Pick<T.Vector3, 'x' | 'z'>
export const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z)
export const angle = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const dir = (yaw: number, r = 1) => v(sin(yaw) * r, 0, cos(yaw) * r)
export const turn = (a: number, b: number, t: number) => a + Math.atan2(sin(b - a), cos(b - a)) * t
