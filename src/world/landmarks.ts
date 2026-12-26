import * as T from 'three'
import { block } from '../utils/collision'
import { abs, cos, dir, hypot, pi, rand, sin, tau, v } from '../utils/math'
import { getTerrainHeight as H, ground, trails } from './terrain'
import { Garden, glow, part } from './props'
import { lotus } from './flora'

export const sites = [
  [-44, 8],
  [42, 0],
  [-38, -41],
].map(([x, z]) => ground(x, z))
export const bellPoint = ground(38, 9)
export const gatePoint = ground(0, -20)
const brass = 0xe99531,
  clay = 0xb55030,
  stone = 0x955646,
  rim = 0xe38442
export function landmarks(g: Garden, scene: T.Scene) {
  const lamps: T.Vector3[] = []
  function lamp(x: number, z: number, k = 1, base = H(x, z)) {
    const foot = H(x, z),
      y = base + k
    if (base - foot > 0.12)
      g.put('rod', stone, x, (base + foot) / 2, z, k * 0.29, base - foot, 0.29 * k, 'moss')
    g.put('bowl', 0x93552b, x, base + 0.09 * k, z, 0.28 * k, 0.18 * k, 0.28 * k)
    g.put('rod', brass, x, base + 0.46 * k, z, 0.105 * k, 0.78 * k, 0.105 * k)
    for (const h of [0.14, 0.54, 0.78])
      g.put('bowl', brass, x, base + h * k, z, 0.29 * k, 0.105 * k, 0.29 * k)
    g.put('bowl', 0xbd5a21, x, y - 0.1 * k, z, 0.57 * k, 0.21 * k, 0.57 * k)
    g.put('rod', 0xffc440, x, y, z, 0.51 * k, 0.04 * k, 0.51 * k, 'lit')
    g.put('leaf', 0xfff8ac, x, y + 0.13 * k, z, 0.16 * k, 0.38 * k, 0.16 * k, 'lit')
    lamps.push(v(x, y + 0.12 * k, z))
  }
  function garland(a: T.Vector3, b: T.Vector3, sag: number) {
    const n = Math.ceil(a.distanceTo(b) * 8)
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n)
      p.y -= sin((i / n) * pi) * sag
      g.put('rock', i % 8 < 3 ? 0xffc32c : 0xf1670b, p.x, p.y, p.z, 0.19, 0.2, 0.2, 'plain', 0, i)
    }
  }
  function pillar(x: number, y: number, z: number, k: number, h: number) {
    const foundation = Math.max(0, y - H(x, z)) + 0.73
    g.put('box', clay, x, y - foundation * 0.5, z, k * 1.26, foundation, k * 1.26, 'brick')
    g.put('box', clay, x, y + h / 2, z, k, h, k, 'brick')
    block(x, z, k * 0.66, y, h + 0.3)
    for (const t of [0.09, 0.27, h - 0.3, h - 0.09, h * 0.76, 0.55])
      g.put('box', t === 0.27 || t === h - 0.3 ? brass : rim, x, y + t, z, k * 1.32, 0.17, k * 1.32)
    g.put('box', brass, x, y + h * 0.51, z + k * 0.51, k * 0.53, k * 0.53, 0.09, 'plain', 0, 0, 0.785)
  }
  function arch(x: number, y: number, z: number, w: number, h: number, locked = false) {
    for (const d of [-1, 1]) pillar(x + d * w * 0.5, y, z, 1.04, h)
    for (let i = 0; i < 15; i++) {
      const a = (i * pi) / 14
      g.put(
        'box',
        i % 2 ? clay : rim,
        x + cos(a) * w * 0.5,
        y + h - 0.91 * w * 0.5 + sin(a) * w * 0.5,
        z,
        w * 0.14,
        0.66,
        1,
        'brick',
        0,
        0,
        a - pi / 2,
      )
    }
    for (const i of [0, 1, 2])
      g.put('box', i === 1 ? rim : clay, x, y + h + i * 0.22, z, w + 1.6 + i * 0.24, 0.26, 1.43, 'brick')
    block(x, z, w * 0.48, y + h - 1, 1.8)
    garland(v(x - w / 2, y + h + 0.33, z + 0.83), v(x + w / 2, y + h + 0.33, z + 0.83), 1.03)
    if (!locked) return
    const door = new T.Group()
    door.position.set(x, y, z)
    scene.add(door)
    for (let i = -4; i <= 4; i++) {
      part(door, 'box', 0x442638, (i * w) / 10, h * 0.5, 0, w * 0.091, h, 0.27)
      part(door, 'box', 0xffb549, (i * w) / 10, h * 0.5, 0.15, 0.036, h, 0.07, 'lit')
    }
    part(door, 'hoop', 0x56ffee, 0, h * 0.46, 0.23, 2, 2, 2, 'lit')
    for (let j = -2; j <= 2; j++)
      part(door, 'leaf', 0xffd85b, j * 0.23, h * 0.46, 0.26, 0.27, 1, 0.15, 'lit').rotation.z = -j * 0.42
    const walls = Array.from({ length: 5 }, (_, i) => block(x + ((i - 2) * w) / 5, z, w / 8, y, h))
    return { door, walls }
  }
  function banner(x: number, z: number, h: number) {
    const y = H(x, z)
    g.put('rod', 0x512520, x, y + h / 2, z, 0.096, h, 0.096)
    g.put('leaf', brass, x, y + h + 0.12, z, 0.32, 0.66, 0.32)
    g.put('rod', brass, x + 0.7, y + h - 0.43, z, 0.08, 1.6, 0.08, 'plain', 0, 0, pi / 2)
    g.put('flag', 0xffffff, x + 0.77, y + h - 1.91, z, 1.17, 3, 1, 'cloth')
  }
  // Paths and river stairs
  for (const path of trails)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, w] = path[i],
        n = Math.ceil(hypot(u - x, w - z) / 0.63)
      const a = Math.atan2(u - x, w - z)
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n,
          px = x + (u - x) * t,
          pz = z + (w - z) * t
        if ((abs(px + 3) < 10 && pz > 35) || hypot(px, pz + 35) < 15) continue
        const wood = px < -10 && pz > -6,
          bridge = px > 39 && pz > 8 && pz < 26,
          y = H(px, pz)
        g.put(
          'box',
          wood ? 0xae663b : bridge ? clay : pz < -6 ? 0xad9580 : 0xbc7960,
          px,
          y - (wood ? 0.05 : 0.186),
          pz,
          (bridge ? 5 : 3.58) + rand(-0.08, 0.08),
          wood ? 0.18 : 0.51,
          wood ? 0.58 : 0.69,
          wood ? 'wood' : 'moss',
          0,
          a,
        )
        if (j % 5 === 0)
          for (const d of [-1, 1]) {
            const p = dir(a + pi / 2, d * (bridge ? 2.22 : 1.56)).add(v(px, y, pz))
            if (wood || bridge)
              g.put(
                'rod',
                wood ? 0x633525 : clay,
                p.x,
                y - 1.35,
                p.z,
                0.34,
                3.8,
                0.34,
                wood ? 'wood' : 'brick',
              )
            if (j % 10 === 0 || bridge) lamp(p.x, p.z, 0.86, y + (bridge || wood ? 0.53 : 0.07))
          }
      }
    }
  for (let j = 0; j < 20; j++)
    for (let i = -5; i <= 5; i++) {
      const z = 35.4 + 0.62 * j,
        x = -3 + i * 1.92 + (j % 2) * 0.42
      g.put(
        'box',
        j % 3 ? 0xb06645 : 0xbe7453,
        x,
        H(x, z) - 0.13,
        z,
        1.91,
        0.42,
        0.62,
        j % 3 ? 'moss' : 'brick',
      )
    }
  for (const x of [-10.3, -8.8, -2.1, 1.1, 3.1])
    for (const z of [36.1, 39.2, 42.3]) lamp(x, z, z === 36.1 ? 0.62 : 1.1)
  for (const [x, z] of [
    [-9.55, 36.4],
    [-1.59, 35.5],
    [-9, 41.4],
    [1, 41.4],
  ]) {
    const y = H(x, z)
    g.put('box', stone, x, y + 0.36, z, 1.03, 0.8, 1.03, 'brick')
    g.put('box', rim, x, y + 0.81, z, 1.21, 0.14, 1.21, 'moss')
    lamp(x, z, 1.16, y + 0.91)
    block(x, z, 0.57, y, 1.5)
  }
  // Weathered directional sign
  g.put('rod', 0x49241a, -2, 3.03, 45, 0.14, 2.45, 0.14, 'wood')
  for (const d of [-1, 1]) {
    const y = 3.46 + d * 0.27
    g.put('box', 0x91522b, -2 + d * 0.25, y, 45, 1.6, 0.43, 0.1, 'wood', 0, 0, 0.055 * d)
    for (const k of [-1, 1])
      g.put(
        'box',
        0xffdb73,
        -2 + 0.62 * d,
        y + 0.07 * k,
        45.062,
        0.26,
        0.052,
        0.03,
        'plain',
        0,
        0,
        -0.62 * k * d,
      )
  }
  // Panam colonnade and the arched bridge
  for (const d of [-1, 1]) {
    for (let i = 0; i < 20; i++) {
      const a = (i * pi) / 19
      g.put(
        'box',
        clay,
        42 + d * 2.34,
        -0.94 + sin(a) * 2.98,
        17 + cos(a) * 8.7,
        0.76,
        1,
        1.64,
        'brick',
        -0.48 * cos(a),
      )
    }
    for (let z = 10; z < 26; z += 1)
      g.put('box', clay, 42 + d * 2.29, H(42, z) + 0.19, z, 0.52, 0.68, 1, 'brick')
    for (let z = -6; z <= 7; z += 3) {
      pillar(42 + d * 6, 1, z, 1.1, rand(3.7, 4.45))
      if (z < 5) g.put('box', clay, 42 + d * 6, 5, z, 0.95, 0.63, 3.25, 'brick')
    }
    arch(42 + d * 6, 1, 7, 5, 4.5)
    banner(42 + d * 5, 10, 6)
  }
  const puzzle = arch(42, 1.38, 7, 6, 5, true)!
  for (const d of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const y = 1.29 - j * 0.34
      g.put('box', stone, 42 + (8.68 + j * 0.56) * d, y - 1.14, 0.48, 0.59, 2.28, 16, 'moss')
    }
    for (let j = 0; j < 12; j++) block(42 + d * 2.32, 11 + j, 0.28, H(42, 11 + j), 0.64)
  }
  const bell = new T.Group()
  scene.add(bell)
  bell.position.copy(bellPoint)
  bell.position.y += 2.6
  g.put('rod', brass, 38, bell.position.y - 1.38, 9, 0.13, 3, 0.13)
  g.put('rod', brass, 38, bell.position.y, 9.46, 0.14, 1.2, 0.14, 'plain', pi / 2)
  bell.position.z += 0.9
  part(bell, 'bowl', 0xffbb32, 0, -0.73, 0, 1.12, 1.06, 1).rotation.x = pi
  part(bell, 'rod', 0xffd250, 0, -1.19, 0, 1.2, 0.13, 1.2, 'lit')
  part(bell, 'orb', 0x853719, 0, -1.34, 0, 0.34, 0.38, 0.34)
  glow(bell, 0xffba2e, 3, 0, -0.98, 0)
  // Sanctum courtyard and three pedestals
  const gate = arch(0, 8.7, -20, 6.9, 5.5, true)!
  for (let j = -7; j <= 7; j++)
    for (let i = -7; i <= 7; i++) {
      if (hypot(i, j) > 7.65) continue
      g.put('box', (i + j) % 2 ? 0xac664a : 0x9f5538, 2 * i, 8.59, -35 + j * 2, 1.99, 0.29, 1.99, 'brick')
    }
  for (const r of [9, 18]) g.put('hoop', brass, 0, 8.76, -34, r, r, 0.79, 'plain', pi / 2)
  const petals = [-6, -4.8, 5.1].map((x) => {
    g.put('rod', stone, x, 9.22, -19, 1, 1.26, 1, 'brick')
    lotus(g, x, -19, 0.78, true, 9.86)
    return glow(scene, 0x4dffec, 3, x, 10.4, -19)
  })
  for (let i = 0; i < 16; i++) {
    const p = dir((i * tau) / 16, 14.65)
    if (p.z > 12) continue
    lamp(p.x, p.z - 35, 1.95, 8.7)
    if (i % 2 === 0) banner(p.x, p.z - 35, 5)
  }
  function tower(x: number, y: number, z: number, w: number, levels: number) {
    for (let i = 0; i < levels; i++) {
      const h = w * 0.77
      g.put('box', clay, x, y + h / 2, z, w, h, w, 'brick')
      for (const d of [-1, 0, 1]) {
        g.put('box', 0x421c2b, x + d * w * 0.296, y + h * 0.42, z + w * 0.503, w * 0.145, h * 0.59, 0.15)
        g.put(
          'box',
          0x421c2b,
          x + d * w * 0.296,
          y + h * 0.698,
          z + w * 0.503,
          w * 0.103,
          w * 0.103,
          0.15,
          'plain',
          0,
          0,
          0.785,
        )
        g.put('box', 0xffbe4b, x + d * w * 0.296, y + h * 0.5, z + w * 0.52, w * 0.04, h * 0.3, 0.17, 'lit')
      }
      for (let j = 0; j < 3; j++)
        g.put(
          'box',
          j === 1 ? brass : rim,
          x,
          y + h + j * 0.16,
          z,
          w * 1.23 - j * 0.14,
          0.2,
          w * 1.23 - j * 0.14,
          'brick',
        )
      g.put('roof', 0x943625, x, y + h + w * 0.18, z, w * 1.23, w * 0.33, w * 1.23, 'brick')
      y += h + w * 0.32
      w *= 0.7
    }
    g.put('cone', 0xe38d31, x, y + 0.33 * w, z, 0.73 * w, 0.85 * w, 0.73 * w)
    g.put('orb', brass, x, y + w * 0.78, z, 0.32 * w, 0.34 * w, 0.32 * w)
    g.put('rod', brass, x, y + w, z, 0.07 * w, 0.57 * w, 0.07 * w)
    g.put('flag', 0xff8251, x + 0.64, y + w * 1.18, z, 1.37, 0.62, 1, 'cloth')
  }
  for (let i = 0; i < 5; i++) {
    g.put('box', clay, 0, 9.42 + i * 1.19, -55, 34 - i * 4, 1.51, 18 - i * 1.6, 'brick')
    g.put('box', rim, 0, 10.2 + i * 1.19, -55, 34.5 - i * 4, 0.19, 18.5 - i * 1.6)
  }
  tower(0, 14.8, -55, 7.1, 3)
  for (const d of [-1, 1]) {
    tower(7 * d, 14.8, -52, 3.55, 2)
    tower(12.6 * d, 11.2, -50, 3.07, 2)
    for (let j = 0; j < 4; j++) pillar(d * (7 + j * 2.61), 8.24, -46, 0.98, 4.4 - j * 0.54)
    for (let i = 0; i < 4; i += 2) banner(d * (5.4 + i * 0.52), -17 + i * 4.7, 5.4)
  }
  block(0, -56, 10, 5, 23)
  // Ridge top
  tower(-38, 12.5, -46, 5, 2)
  block(-38, -46, 3, 10, 13)
  for (const d of [-1, 1]) {
    pillar(-38 + d * 4, 12, -41, 1.38, 4.8)
    garland(v(-38 + d * 4, 16.62, -41), v(-38, 16.62, -43.3), 1.5)
    lamp(-38 + d * 2.6, -39, 1.73)
    banner(-38 + d * 3, -35, 6.8)
  }
  for (const p of sites) {
    g.put('rod', clay, p.x, p.y + 0.23, p.z, 2.24, 0.48, 2.24, 'brick')
    lotus(g, p.x, p.z, 1.26, false, p.y + 0.5)
    block(p.x, p.z, 0.88, p.y, 0.87)
    for (const d of [-1, 1]) lamp(p.x + d * 1.3, p.z, 0.9)
  }
  const lights = [0, 1, 2, 3].map(() => {
    const l = new T.PointLight(0xff690e, 3, 5)
    scene.add(l)
    return l
  })
  const halos = Array.from({ length: 35 }, () => glow(scene, 0xff7015, 1.9, 0, 0, 0))
  return {
    puzzle,
    gate,
    bell,
    petals,
    animate(t: number, cam: T.Camera) {
      lamps.sort((a, b) => cam.position.distanceToSquared(a) - cam.position.distanceToSquared(b))
      halos.forEach((s, i) => {
        s.position.copy(lamps[i])
        s.material.opacity = 0.67 + sin(t * 9 + i) * 0.12
        if (lights[i]) {
          lights[i].position.copy(lamps[i])
          lights[i].intensity = 3.64 + 0.51 * sin(t * 10 + i)
        }
      })
    },
  }
}
