import * as T from 'three'
import { glow, part, shadow } from '../world/props'
import { cos, pi, sin, v } from '../utils/math'
import { ground } from '../world/terrain'

export class Traveler {
  root = new T.Group()
  body = new T.Group()
  legs: T.Group[] = []
  arms: T.Group[] = []
  scarf: T.Group[] = []
  arc = new T.Group()
  blob: ReturnType<typeof shadow>
  p = this.root.position
  hp = 100
  stamina = 100
  mana = 100
  vy = 0
  grounded = true
  coyote = 0.11
  buffer = 0
  invulnerable = 0
  roll = 0
  rollDir = v()
  strike = 0
  combo = 0
  chain = 0
  cast = 0
  impulse = v()
  step = 0
  stride = 0
  constructor(scene: T.Scene) {
    const m = this.body
    scene.add(this.root)
    this.root.add(m)
    this.blob = shadow(scene, 2)
    const cloth = 0xffedcb,
      red = 0xc21b29,
      gold = 0xffb82d,
      ink = 0x221629,
      skin = 0xaa5130
    for (const s of [-1, 1]) {
      const leg = new T.Group(),
        arm = new T.Group()
      this.legs.push(leg)
      this.arms.push(arm)
      m.add(leg, arm)
      leg.position.set(s * 0.161, -0.16, 0)
      arm.position.set(s * 0.373, 0.392, 0)
      part(leg, 'bowl', 0x26334b, 0, -0.29, 0, 0.28, 0.52, 0.31)
      part(leg, 'rod', 0x522525, 0, -0.55, 0, 0.205, 0.34, 0.236)
      part(leg, 'rod', gold, 0, -0.44, 0, 0.23, 0.054, 0.25)
      part(leg, 'rock', 0x402126, 0, -0.713, 0.055, 0.27, 0.19, 0.42)
      part(arm, 'bowl', cloth, 0, -0.186, 0, 0.235, 0.45, 0.275)
      part(arm, 'rod', red, 0, -0.39, 0, 0.217, 0.08, 0.243)
      part(arm, 'rod', 0x713422, 0, -0.497, 0, 0.182, 0.17, 0.194)
      part(arm, 'orb', skin, 0, -0.63, 0, 0.202, 0.204, 0.2)
      part(arm, 'rod', gold, 0, -0.56, 0, 0.194, 0.05, 0.203)
    }
    part(m, 'bowl', cloth, 0, 0.19, 0, 0.85, 0.61, 0.546)
    part(m, 'bowl', cloth, 0, -0.245, 0, 0.57, 0.48, 0.41).rotation.z = pi
    part(m, 'rod', red, 0, -0.426, 0, 0.825, 0.09, 0.59)
    part(m, 'rod', gold, 0, -0.365, 0, 0.795, 0.033, 0.57)
    part(m, 'rod', 0x62252a, 0, -0.011, 0, 0.65, 0.137, 0.454)
    part(m, 'box', 0x5b3025, 0, 0.235, -0.21, 0.088, 0.829, 0.06).rotation.z = -0.88
    part(m, 'box', 0x843825, -0.25, -0.053, -0.234, 0.29, 0.241, 0.14)
    part(m, 'box', gold, -0.25, -0.05, -0.31, 0.084, 0.077, 0.02)
    part(m, 'bowl', gold, 0.385, -0.12, -0.086, 0.21, 0.29, 0.21)
    part(m, 'orb', 0xfff094, 0.385, -0.13, -0.143, 0.178, 0.211, 0.18, 'lit')
    glow(m, 0xff8b0a, 0.75, 0.385, -0.13, -0.23)
    part(m, 'orb', skin, 0, 0.82, 0.05, 0.614, 0.696, 0.62)
    for (const s of [-1, 1]) {
      part(m, 'orb', ink, s * 0.132, 0.815, 0.325, 0.055, 0.095, 0.037)
      part(m, 'rod', gold, s * 0.303, 0.668, 0, 0.064, 0.119, 0.066)
    }
    part(m, 'rock', ink, 0, 0.973, -0.036, 0.768, 0.681, 0.72)
    for (let i = 0; i < 9; i++)
      part(
        m,
        'rock',
        ink,
        0.29 * sin(i * 0.698),
        0.91 + cos(i * 2) * 0.05,
        0.271 * cos(i * 0.698),
        0.251,
        0.37,
        0.251,
      ).rotation.z = -0.29
    part(m, 'rod', red, 0, 1.059, 0, 0.787, 0.117, 0.734)
    part(m, 'rod', gold, 0, 1.12, 0, 0.78, 0.028, 0.732)
    part(m, 'rock', ink, 0, 1.302, -0.092, 0.38, 0.359, 0.363)
    part(m, 'rod', gold, 0, 1.211, -0.092, 0.34, 0.071, 0.34)
    part(m, 'orb', red, 0, 0.537, 0, 0.918, 0.314, 0.72)
    part(m, 'rod', gold, 0, 0.486, 0, 0.86, 0.045, 0.686)
    let prev = m
    for (let i = 0; i < 10; i++) {
      const link = new T.Group()
      prev.add(link)
      link.position.copy(i === 0 ? v(-0.134, 0.55, -0.29) : v(0, 0, -0.156))
      part(link, 'box', i === 8 ? gold : red, 0, 0, -0.079, 0.315, 0.04, 0.178)
      for (const d of [-1, 1]) part(link, 'box', gold, d * 0.133, 0, -0.079, 0.019, 0.047, 0.18)
      prev = link
      this.scarf.push(link)
    }
    const sword = new T.Group()
    this.arms[0].add(sword)
    sword.position.set(0, -0.61, 0)
    sword.rotation.set(0.21, -0.54, 0.08)
    part(sword, 'rod', 0x542034, 0, 0, 0, 0.084, 0.61, 0.084).rotation.x = pi / 2
    for (let i = -2; i <= 2; i++)
      part(sword, 'leaf', gold, 0, 0.08 * i, 0.245, 0.139, 0.115, 0.32).rotation.x = -0.4 * i
    part(sword, 'box', 0xeefaff, 0, 0, 0.773, 0.063, 0.131, 1, 'lit')
    part(sword, 'leaf', 0xffedb4, 0, 0.077, 1.477, 0.069, 0.196, 0.681, 'lit').rotation.x = -0.27
    for (let i = 0; i < 2; i++) {
      const ring = new T.Mesh(
        new T.RingGeometry(i ? 2.59 : 2.22, i ? 2.64 : 2.55, 42, 1, 0.1, 3),
        new T.MeshBasicMaterial({
          transparent: true,
          opacity: i ? 0.96 : 0.66,
          color: i ? 0xfff6b8 : 0xffb322,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      )
      ring.rotation.x = pi / 2
      this.arc.add(ring)
    }
    this.root.add(this.arc)
    this.arc.position.y = 1.1
    this.reset()
  }
  reset() {
    this.p.copy(ground(0, 46))
    this.root.rotation.y = pi
    this.hp = this.stamina = this.mana = 100
    this.vy =
      this.buffer =
      this.roll =
      this.strike =
      this.cast =
      this.combo =
      this.chain =
      this.step =
      this.stride =
      this.invulnerable =
        0
    this.impulse.setScalar(0)
    this.grounded = true
    this.coyote = 0.11
  }
  animate(t: number, dt: number, moving: boolean, fast: boolean) {
    const m = this.body,
      walk = moving && this.grounded
    this.stride += dt * (fast ? 15 : 10)
    const swing = walk ? sin(this.stride) * 0.84 : 0
    m.position.y = 0.96 + (walk ? Math.abs(sin(this.stride)) * 0.093 : sin(t * 3) * 0.022)
    m.rotation.x = this.roll > 0 ? (1 - this.roll / 0.46) * pi * 2 : fast ? 0.19 : 0.025
    m.rotation.y = this.strike > 0 ? sin(this.strike * 16) * 0.55 : 0
    this.legs.forEach((l, i) => {
      l.rotation.x = this.grounded ? swing * (i ? 1 : -1) : i ? -0.97 : 0.36
      this.arms[i].rotation.x = this.grounded ? -l.rotation.x * 0.64 : -0.67
      this.arms[i].rotation.z = i ? 0.17 : -0.23
    })
    if (this.strike > 0) {
      this.arms[0].rotation.x = -0.32
      this.arms[0].rotation.z = (this.combo === 2 ? 1 : -1) * sin(this.strike * 14) * 1.55
    }
    if (this.cast > 0.17) this.arms[1].rotation.x = -1.63
    this.scarf.forEach((l, i) => {
      l.rotation.x = (i === 0 ? (walk ? -0.35 : -0.98) : 0) + sin(t * 6 - i) * 0.132
      l.rotation.y = (i === 0 ? 0.51 : 0) + cos(t * 5 - i) * 0.09
    })
    this.arc.visible = this.strike > 0.07
    this.arc.rotation.set(
      0.14,
      (this.strike - 0.16) * 5 * (this.combo === 2 ? -1 : 1),
      this.combo === 2 ? 0.28 : -0.28,
    )
    this.arc.scale.setScalar(this.combo === 3 ? 1.23 : 1)
    this.blob.position.copy(ground(this.p.x, this.p.z, 0.125))
    this.blob.position.y = Math.max(0.03, this.blob.position.y)
    m.visible = this.invulnerable < 0.05 || this.roll > 0 || Math.floor(t * 18) % 4 !== 0
  }
}
