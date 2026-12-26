import * as T from 'three'
import { abs, clamp, cos, hypot, lerp, max, min, sin, smooth, v } from '../utils/math'
import { texture } from '../utils/textures'

export type Pair = [number, number]
export const trails: Pair[][] = [
  [
    [0, 45],
    [-7, 40],
    [-22, 36],
    [-32, 26],
    [-43, 21],
    [-44, 8],
  ],
  [
    [0, 45],
    [11, 40],
    [26, 35],
    [42, 24],
    [42, 0],
  ],
  [
    [-44, 8],
    [-41, -9],
    [-31, -16],
    [-40, -29],
    [-38, -41],
  ],
  [
    [-38, -41],
    [-27, -35],
    [-23, -18],
    [-12, -10],
    [0, -9],
  ],
  [
    [42, 0],
    [34, -11],
    [17, -5],
    [0, -9],
  ],
  [
    [11, 40],
    [12, 14],
    [0, 1],
    [0, -23],
  ],
]
export function trailDistance(x: number, z: number) {
  let best = 1e6
  for (const path of trails)
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [u, w] = path[i],
        dx = u - a,
        dz = w - b
      const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1)
      best = min(best, (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2)
    }
  return Math.sqrt(best)
}
export function surface(x: number, z: number) {
  if (x < -10 && z > -6 && trailDistance(x, z) < 1.85) return 'wood'
  if (getTerrainHeight(x, z) < 0.02) return 'water'
  if (trailDistance(x, z) < 1.7 || hypot(x, z + 34) < 16 || abs(x - 42) < 4 || (z > 36 && abs(x) < 10))
    return 'stone'
  return 'grass'
}
export function getTerrainHeight(x: number, z: number) {
  const noise =
    sin(x * 0.29 + cos(z * 0.24)) + sin(z * 0.42 + x * 0.19) * 0.56 + cos(z * 0.19 - x * 0.11) * 0.86
  const bank = 39 + noise * 2.4 - 0.009 * x * x
  const south = -1.35 + smooth(z, bank - 6, bank + 8) * (3.55 + noise * 0.47)
  const west = 1 - smooth(x, -31, -21)
  const grove = -1.5 + west * (1.4 + noise * 0.18)
  const north = -1.4 + smooth(-z, 1, 20) * (4 + noise * 0.69)
  const ridge = smooth(-z, 4, 40) * (1 - smooth(x, -30, -12))
  const hill = lerp(north, 12.6 + noise * 0.74, ridge)
  const temple = 9.2 * (1 - smooth(hypot(x, (z + 36) * 0.86), 16, 33)) - 0.5
  const pool = Math.max(abs(x - 42), abs(z))
  const panam = 1.42 - smooth(pool, 8, 13) * 2.62
  const base = max(south, grove, hill, temple, panam, -1.5 + smooth(x, 53, 69) * (4 + noise))
  if (z > 34 && abs(x + 3) < 14) {
    const ghat = clamp(0.33 + (z - 36) * 0.19, -1, 2.04)
    return lerp(ghat, base, max(smooth(abs(x + 3), 10, 14), smooth(z, 46, 51)))
  }
  const d = trailDistance(x, z)
  let path = max(
    0.39,
    2.23 * smooth(z, 30, 48),
    1.37 * (1 - smooth(hypot(x - 42, z), 10, 25)),
    2.6 * smooth(-z, 1, 20),
  )
  if (x < -13) path = lerp(path, 12.6, ridge)
  if (x < -10 && z > -6) path = 0.44 + 1.55 * smooth(z, 33, 46)
  if (x > 36 && z > 7 && z < 29) {
    path = max(path, 0.65 + 1.74 * smooth(11 - abs(z - 17), 0, 11))
    // Keep the bridge deck level across its full width, including parapets.
    const edge = max(abs(x - 42), max(z - 25, 9 - z))
    if (edge < 3.35) return lerp(path, base, smooth(edge, 2.45, 3.35))
  }
  if (z < 1 && abs(x) < 18) path = max(path, 8.7 * smooth(-z, 0, 20) * (1 - smooth(abs(x), 4, 18)))
  const h = lerp(base, path, 1 - smooth(d, 1.5, 4))
  if (hypot(x, z + 35) < 16) return 8.7
  return lerp(12.6, h, smooth(hypot(x + 38, z + 41), 6, 8))
}
export const ground = (x: number, z: number, dy = 0) => v(x, getTerrainHeight(x, z) + dy, z)
export function terrain(scene: T.Scene) {
  const mesh = new T.PlaneGeometry(164, 164, 246, 246).rotateX(-Math.PI / 2)
  const pos = mesh.getAttribute('position'),
    colors = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = getTerrainHeight(x, z)
    pos.setY(i, h - 0.04)
    const color = new T.Color(h < 0.08 ? 0x448e84 : h < 0.35 ? 0x88a44c : 0x678b40).lerp(
      new T.Color(0xb6bf50),
      0.26 + 0.24 * sin(x + sin(z * 0.53)) * cos(z * 0.95),
    )
    if (hypot(x, z + 35) < 16 || trailDistance(x, z) < 1.7) color.set(0x9a5b3b)
    colors.push(color.r, color.g, color.b)
  }
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.computeVertexNormals()
  const map = texture('grass')
  map.repeat.set(51, 51)
  const land = new T.Mesh(mesh, new T.MeshLambertMaterial({ map, vertexColors: true, flatShading: true }))
  land.receiveShadow = true
  scene.add(land)
}
