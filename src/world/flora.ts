import { Garden } from './props'
import { getTerrainHeight as H, ground, trailDistance } from './terrain'
import { block } from '../utils/collision'
import { abs, cos, dir, hypot, pi, rand, sin, tau, v } from '../utils/math'
import type { Vector3 } from 'three'

export function lotus(g: Garden, x: number, z: number, k: number, pink = true, y = 0.035) {
  g.put('rod', 0x458758, x, y, z, 1.6 * k, 0.036, 1.6 * k)
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      r = (i < 7 ? 0.28 : 0.14) * k
    g.put(
      'leaf',
      i < 7 ? (pink ? 0xff578b : 0xffdbbc) : 0xffc6ce,
      x + sin(a) * r,
      y + k * (i < 7 ? 0.18 : 0.29),
      z + cos(a) * r,
      k * 0.26,
      k * 0.64,
      k * 0.29,
      'lit',
      i < 7 ? 1 : 0.46,
      a,
    )
  }
  g.put('orb', 0xffbc2e, x, y + k * 0.35, z, k * 0.35, k * 0.38, k * 0.35, 'lit')
}
export function flora(g: Garden) {
  function tuft(x: number, z: number, size: number, reed = false) {
    const root = ground(x, z, -0.06)
    for (let i = 0; i < (reed ? 6 : 3); i++) {
      const a = rand(0, tau),
        r = rand(0.18, 0.65) * size
      const tip = root.clone().add(dir(a, r))
      tip.y += rand(0.64, 1.25) * size
      g.limb(
        root,
        tip,
        size * (reed ? 0.064 : 0.18),
        [0x296042, 0x64922f, 0x99992a, 0x95a33c][i % 4],
        'wind',
        'leaf',
      )
      if (reed && i < 3) {
        const end = tip.clone().add(dir(a, 0.19 * size))
        end.y += 0.41 * size
        g.limb(tip, end, 0.108 * size, i ? 0xffdfac : 0xfff2df, 'wind', 'leaf')
      }
    }
  }
  function crown(p: Vector3, k: number, grand: boolean) {
    for (let j = 0; j < (grand ? 21 : 7); j++) {
      const a = rand(0, tau),
        r = rand(0.15, 1) * k
      const x = p.x + sin(a) * r,
        z = p.z + cos(a) * r,
        y = p.y + rand(-0.4, 0.44) * k
      const col = [0x133e3e, 0x195342, 0x386b35, 0x61842f, 0x977d2a][Math.floor(rand(0, 4.8))]
      g.put('rock', col, x, y, z, k * 1.53, k * 0.75, k * 1.42, 'plain', rand(-0.4, 0.4), a)
      if (grand)
        for (let i = 0; i < 11; i++) {
          const b = rand(0, 6.28)
          g.put(
            'leaf',
            col,
            x + cos(b) * k * 0.62,
            y + rand(-0.46, -0.06) * k,
            z + sin(b) * k * 0.62,
            0.24,
            k * rand(0.21, 0.44),
            0.38,
            'wind',
            rand(0.1, 1.3),
            b,
          )
        }
    }
  }
  function tree(x: number, z: number, k: number, grand = false, mangrove = false) {
    const p = ground(x, z, -0.26),
      q = p.clone().add(v(-k * 0.29, 2.5 * k, 0))
    block(x, z, k * 0.57, p.y, 4 * k)
    for (let i = 0; i < (grand ? 12 : 6); i++) {
      const a = (tau * i) / (grand ? 12 : 6),
        root = p.clone().add(dir(a, k * rand(1.2, 2)))
      root.y = H(root.x, root.z) - 0.31
      const knee = p.clone().add(dir(a, k * (mangrove ? 1.08 : 0.42)))
      knee.y += k * (mangrove ? 1.37 : 0.79)
      const w = k * rand(0.22, 0.46)
      g.limb(root, knee, w, 0x55312a, 'bark')
      g.limb(knee, q, w * 1.36, 0x45282a, 'bark')
      const elbow = q.clone().add(dir(a, rand(0.7, 1.65) * k))
      elbow.y += k * rand(0.21, 1.26)
      const tip = elbow.clone().add(dir(a, rand(0.7, 1.42) * k))
      tip.y += rand(0.45, 1.6) * k
      g.limb(q, elbow, w, 0x4a2727, 'bark')
      g.limb(elbow, tip, w * 0.67, 0x44242a, 'bark')
      if (grand || i % 2 === 0) crown(tip, rand(1.06, 1.58) * k, grand)
      if (grand)
        for (let j = 0; j < 7; j++) {
          const start = elbow
            .clone()
            .lerp(tip, rand())
            .add(v(rand(-0.3, 0.3), 0, rand(-0.28, 0.28)))
          const end = start.clone().add(v(0.06, rand(-2.34, -0.5) * k, 0.08))
          g.limb(start, end, rand(0.028, 0.105), 0x482327, 'wind')
        }
    }
    g.limb(p, q, k * 0.95, 0x522b27, 'bark')
  }
  tree(-17.8, 38.3, 2.47, true)
  tree(14.6, 43.8, 1.83, true)
  for (const [x, z] of [
    [-36, 10],
    [-51, 17],
    [-49, 3],
    [-32, 0],
    [-55, -6],
    [-42, 29],
    [-58, 23],
    [-30, 16],
  ])
    tree(x, z, rand(1.2, 1.74), false, true)
  for (let i = 0; i < 56; i++) {
    const a = i * 2.4,
      r = rand(57, 77)
    tree(sin(a) * r, cos(a) * r, rand(0.85, 2.2))
  }
  for (let i = 0; i < 105; i++) {
    const x = rand(-78, 78),
      z = rand(-76, 60)
    if (
      trailDistance(x, z) < 4 ||
      hypot(x, z + 35) < 19 ||
      hypot(x + 38, z + 41) < 9 ||
      H(x, z) < 0.3 ||
      (abs(x) < 23 && z > 30)
    )
      continue
    if ((x < -21 && z < -10) || i % 4 === 0) {
      for (let j = 0; j < 7; j++) {
        const p = ground(x + rand(-1, 1), z + rand(-1, 1), -0.36)
        const end = p.clone().add(v(rand(-1, 1), rand(4, 9), rand(-1, 1)))
        g.limb(p, end, 0.15, 0x769233, 'bamboo')
        for (let b = 0; b < 5; b++) {
          const s = end.clone().lerp(p, rand(0, 0.47))
          g.limb(
            s,
            s.clone().add(v(rand(-1, 1), rand(0.3, 1.3), rand(-1, 1))),
            0.47,
            0x628531,
            'wind',
            'leaf',
          )
        }
      }
    } else tree(x, z, rand(0.8, 1.63))
  }
  for (let i = 0; i < 3200; i++) {
    const x = rand(-70, 70),
      z = rand(-68, 59),
      y = H(x, z)
    if (
      trailDistance(x, z) < 2 ||
      hypot(x, z + 35) < 16 ||
      hypot(x - 42, z) < 8 ||
      hypot(x + 38, z + 41) < 7 ||
      (abs(x + 3) < 11 && z > 34 && z < 48)
    )
      continue
    if (y < -0.37) {
      if (i % 13 === 0 && abs(x + 5) > 10) lotus(g, x, z, rand(0.39, 0.97), i % 3 !== 0)
      continue
    }
    if (i % 8 === 0) g.put('rock', 0x63574b, x, y, z, rand(0.5, 2), rand(0.43, 1.6), 1.1, 'moss', 0, x)
    else tuft(x, z, rand(0.27, 0.87) + (y < 0.3 ? 0.55 : 0), y < 0.25)
  }
  for (let i = 0; i < 220; i++) {
    const a = i * 0.31,
      r = rand(13, 17),
      x = -42 + sin(a) * r,
      z = 8 + cos(a) * r
    if (trailDistance(x, z) > 2) tuft(x, z, rand(0.86, 1.89), true)
  }
  for (const [x, z] of [
    [-11, 34],
    [-12, 35],
    [-15, 34.6],
    [2, 34],
    [1, 35],
    [2, 35],
    [6, 37],
    [-16, 39],
  ]) {
    for (let i = 0; i < 9; i++) tuft(x + rand(-0.8, 0.8), z + rand(-0.5, 0.5), rand(0.75, 1.64), true)
  }
  for (let i = 0; i < 36; i++) {
    const x = rand(-17, 5),
      z = rand(26, 34.8)
    if (H(x, z) < 0 && abs(x + 10) > 1.6) lotus(g, x, z, rand(0.33, 0.85))
  }
  // Low hedges trace contours on the tea slopes.
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 39; i++) {
      const x = -59 + i * 1.06,
        z = -13 - 2.5 * j + sin(x * 0.26) * 1.7
      if (trailDistance(x, z) > 3.1 && hypot(x + 38, z + 41) > 7)
        g.put('rock', j % 2 ? 0x598523 : 0x8fa827, x, H(x, z) + 0.4, z, 1.9, 1.43, 1.76, 'grass', 0, x)
    }
}
