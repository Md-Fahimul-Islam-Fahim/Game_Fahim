import * as T from 'three'
import { pi, v } from '../utils/math'
import { glow, part } from '../world/props'
import { getTerrainHeight as H } from '../world/terrain'

function projectile(scene: T.Scene, friendly: boolean) {
  const root = new T.Group(),
    c = friendly ? 0x54ffee : 0xff6327
  part(root, 'orb', c, 0, 0, 0, 0.56, 0.56, 0.56, 'lit')
  part(root, 'hoop', 0xfff7a3, 0, 0, 0, 0.86, 0.86, 0.86, 'lit')
  glow(root, c, 2.4, 0, 0, 0)
  scene.add(root)
  root.visible = false
  return { root, friendly, fireball: false, velocity: v(), life: 0 }
}
export class Effects {
  shots: ReturnType<typeof projectile>[]
  ripple = new T.Mesh(
    new T.RingGeometry(0.955, 1, 80),
    new T.MeshBasicMaterial({ color: 0xffce4a, side: T.DoubleSide }),
  )
  echo = this.ripple.clone()
  echoRadius = 0
  radius = 0
  hearts: T.Group[]
  constructor(scene: T.Scene) {
    this.shots = Array.from({ length: 24 }, (_, i) => projectile(scene, i < 9))
    this.ripple.rotation.x = -pi / 2
    this.echo.rotation.x = -pi / 2
    scene.add(this.ripple, this.echo)
    this.hearts = Array.from({ length: 8 }, () => {
      const g = new T.Group()
      for (let i = -2; i <= 2; i++)
        part(g, 'leaf', 0xff8baf, 0.115 * i, 0, 0, 0.194, 0.63, 0.28, 'lit').rotation.z = -0.52 * i
      glow(g, 0x76ffaa, 1.97, 0, 0, 0)
      scene.add(g)
      return g
    })
    this.clear()
  }
  clear() {
    this.shots.forEach((s) => (s.root.visible = false))
    this.hearts.forEach((g) => (g.visible = false))
    this.ripple.visible = this.echo.visible = false
  }
  heal(p: T.Vector3) {
    const g = this.hearts.find((g) => !g.visible)
    if (g) {
      g.visible = true
      g.position.copy(p)
    }
  }
  fire(p: T.Vector3, target: T.Vector3, friendly: boolean, fireball = false) {
    const s = this.shots.find((s) => s.friendly === friendly && !s.root.visible)
    if (!s) return
    s.fireball = fireball
    s.root.visible = true
    s.root.position.copy(p)
    s.life = friendly ? 1.2 : 3.45
    s.velocity
      .copy(target)
      .sub(p)
      .normalize()
      .multiplyScalar(friendly ? 26 : 10.25)
  }
  volley(from: T.Vector3, to: T.Vector3, fireball = false) {
    const direction = to.clone().sub(from)
    for (const angle of [-0.23, 0, 0.23]) {
      const target = direction
        .clone()
        .applyAxisAngle(v(0, 1, 0), angle)
        .add(from)
      this.fire(from, target, false, fireball)
    }
  }
  update(dt: number, t: number, hit: (p: T.Vector3, friendly: boolean, fireball: boolean) => boolean) {
    for (const s of this.shots)
      if (s.root.visible) {
        const p = s.root.position
        p.addScaledVector(s.velocity, dt)
        s.root.rotation.y = t * 8
        s.life -= dt
        if (s.life <= 0 || p.y < H(p.x, p.z) || hit(p, s.friendly, s.fireball)) s.root.visible = false
      }
    for (const g of this.hearts)
      if (g.visible) {
        g.rotation.y = t * 2
        g.position.y = Math.max(0.1, H(g.position.x, g.position.z)) + 0.77 + Math.sin(t * 4) * 0.14
      }
  }
}
