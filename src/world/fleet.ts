import * as T from 'three'
import { barriers } from '../utils/collision'
import { dir, dist, pi, turn } from '../utils/math'
import { getTerrainHeight as H, ground } from './terrain'
import type { Game } from '../game'
import { tr } from '../journal'

export class Fleet {
  riding?: T.Group
  speed = 0
  private yaw = 0
  private splash = 0
  private home: { p: T.Vector3; yaw: number }[]
  wake: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[]
  constructor(
    scene: T.Scene,
    public boats: T.Group[],
  ) {
    this.home = boats.map((b) => ({ p: b.position.clone(), yaw: b.rotation.y }))
    const ring = new T.RingGeometry(0.93, 1, 42)
    this.wake = Array.from({ length: 9 }, () => {
      const mesh = new T.Mesh(
        ring,
        new T.MeshBasicMaterial({
          color: 0xffe9ad,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      )
      mesh.visible = false
      mesh.rotation.x = -pi / 2
      scene.add(mesh)
      return mesh
    })
  }
  reset() {
    this.boats.forEach((b, i) => {
      b.position.copy(this.home[i].p)
      b.rotation.y = this.home[i].yaw
    })
    this.riding = undefined
    this.speed = this.splash = 0
    this.wake.forEach((w) => (w.visible = false))
  }
  nearby(p: T.Vector3) {
    return this.boats.find((b) => dist(p, b.position) < 6.5)
  }
  board(g: Game, b: T.Group) {
    this.riding = b
    this.yaw = g.yaw = b.rotation.y + pi / 2
    g.pitch = 0.47
    const a = g.player
    a.vy = a.roll = a.strike = a.cast = a.buffer = a.chain = 0
    a.grounded = true
    a.impulse.setScalar(0)
    g.guidance.progress()
    this.tick(g, 0, g.elapsed)
  }
  private floats(p: T.Vector3, yaw: number) {
    for (const d of [-3, -1.5, 0, 1.5, 3]) {
      const q = p.clone().add(dir(yaw, d))
      if (
        Math.abs(q.x) > 65 ||
        Math.abs(q.z) > 65 ||
        H(q.x, q.z) > -0.07 ||
        barriers.some((b) => !b.disabled && dist(q, b) < b.r + 1)
      )
        return false
      for (const s of [-0.73, 0.73]) {
        const edge = q.clone().add(dir(yaw + pi / 2, s))
        if (H(edge.x, edge.z) > -0.03) return false
      }
    }
    return !this.boats.some((b) => b !== this.riding && dist(b.position, p) < 6.4)
  }
  land(g: Game) {
    const b = this.riding!
    for (let r = 2; r <= 6.5; r += 0.25)
      for (let i = 0; i < 48; i++) {
        const q = b.position.clone().add(dir((i * pi) / 24, r)),
          h = H(q.x, q.z)
        if (h < 0.17 || h > 2.1 || barriers.some((o) => !o.disabled && dist(q, o) < o.r + 0.8)) continue
        if (
          [0, 1, 2, 3].some((k) => {
            const edge = q.clone().add(dir((k * pi) / 2, 0.38))
            return Math.abs(H(edge.x, edge.z) - h) > 0.39
          })
        )
          continue
        this.riding = undefined
        this.speed = 0
        this.wake.forEach((w) => (w.visible = false))
        g.player.p.copy(ground(q.x, q.z, 0.09))
        g.player.blob.visible = true
        g.player.grounded = true
        g.player.vy = 0
        g.pitch = 0.2
        g.guidance.reset()
        return true
      }
    return false
  }
  tick(g: Game, dt: number, t: number) {
    const b = this.riding!
    const move = g.movement(),
      running = move.lengthSq() > 0.01
    if (running) {
      const next = turn(this.yaw, Math.atan2(move.x, move.z), 1 - Math.exp(-dt * 5))
      if (this.floats(b.position, next)) this.yaw = next
    }
    this.speed += ((running ? 9 : 0) - this.speed) * (1 - Math.exp(-dt * 3.6))
    const next = b.position.clone().add(dir(this.yaw, this.speed * dt))
    if (this.floats(next, this.yaw)) b.position.copy(next)
    else {
      // Slide away from the bank if a tight turn would swing the stern onto land.
      const slide = b.position.clone().addScaledVector(move, dt * 4)
      if (this.floats(slide, this.yaw)) b.position.copy(slide)
      this.speed = 0
    }
    b.rotation.y = this.yaw - pi / 2
    const a = g.player
    a.invulnerable = Math.max(0, a.invulnerable - dt)
    a.impulse.setScalar(0)
    a.stamina = Math.min(100, a.stamina + 17 * dt)
    a.mana = Math.min(g.maxMana, a.mana + 7 * dt)
    a.p.copy(b.position).add(dir(this.yaw, 1.96))
    a.p.y += 0.52
    a.root.rotation.y = this.yaw
    a.animate(t, dt, false, false)
    a.blob.visible = false
    this.splash -= dt
    if (this.speed > 1 && this.splash <= 0) {
      g.audio.play('step', 'water')
      this.splash = 0.4
    }
    this.wake.forEach((w, i) => {
      const f = (t * 0.69 + i / this.wake.length) % 1
      w.position.copy(b.position).add(dir(this.yaw, -2.5 - f * 5))
      w.visible = this.speed > 0.7 && H(w.position.x, w.position.z) < -0.1
      w.position.y = 0.025
      w.scale.setScalar(0.4 + f * 1.65)
      w.material.opacity = (1 - f) * 0.54
    })
    g.ui.prompt(tr('Disembark', 'নৌকা থেকে নামুন'), true)
    if (g.use) {
      g.use = false
      if (!this.land(g)) g.ui.notice(tr('Steer closer to the bank', 'তীরের কাছে যান'))
      else g.audio.play('step', 'water')
    }
  }
}
