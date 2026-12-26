import * as T from 'three'
import { pi, sin, v } from '../utils/math'
import { glow, part, shadow } from '../world/props'
import { ground } from '../world/terrain'
import { shilaBagh } from './shilaBaghBoss'

export type Kind = 'slime' | 'wisp' | 'golem' | 'tiger'
export type State = 'idle' | 'home' | 'chase' | 'wind' | 'leap' | 'rest' | 'stun'
export const names = { slime: 'Jol-Pishach', wisp: 'Aleya', golem: 'Mati-Rakkhosh', tiger: 'Shila-Bagh' }
export class Spirit {
  root = new T.Group()
  body = new T.Group()
  p = this.root.position
  home: T.Vector3
  state: State = 'idle'
  timer = 0
  flash = 0
  attacks = 0
  baseLife: number
  life: number
  hp: number
  speed: number
  radius: number
  start = v()
  goal = v()
  impulse = v()
  ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  bar = new T.Group()
  blob: ReturnType<typeof shadow>
  arms: T.Group[] = []
  bossRig?: ReturnType<typeof shilaBagh>
  materials: T.Material[] = []
  white = new T.MeshBasicMaterial({ color: 0xffffff })
  constructor(
    scene: T.Scene,
    public kind: Kind,
    x: number,
    z: number,
  ) {
    this.home = ground(x, z)
    const m = this.body
    this.root.add(m)
    scene.add(this.root)
    const [hp, speed, r] = {
      slime: [74, 3.35, 0.71],
      wisp: [64, 3.4, 0.57],
      golem: [132, 2.85, 1.03],
      tiger: [620, 6.1, 1.96],
    }[kind]
    this.baseLife = this.hp = this.life = hp
    this.speed = speed
    this.radius = r
    if (kind === 'slime') {
      const top = part(m, 'orb', 0x13da97, 0, 0.59, 0, 1.81, 1.53, 1.71)
      top.material = new T.MeshLambertMaterial({ color: 0x1be397, transparent: true, opacity: 0.81 })
      part(m, 'orb', 0x009e78, 0, 0.52, 0, 1.45, 1.17, 1.45)
      for (const d of [-1, 1]) {
        part(m, 'orb', 0x142842, d * 0.33, 0.78, 0.73, 0.16, 0.31, 0.17)
        part(m, 'orb', 0xf3ffda, d * 0.33, 0.82, 0.804, 0.084, 0.105, 0.044, 'lit')
        part(m, 'leaf', 0x7ccd23, d * 0.24, 1.41, 0, 0.43, 0.77, 0.32).rotation.z = -d * 0.92
      }
    } else if (kind === 'wisp') {
      glow(m, 0xff790a, 3.33, 0, 1.66, 0)
      part(m, 'leaf', 0xff9b16, 0, 1.68, 0, 1.19, 1.73, 1.19, 'lit')
      part(m, 'leaf', 0xfffdb3, 0, 1.64, 0.27, 0.83, 1.18, 0.83, 'lit')
      part(m, 'hoop', 0x49ffe9, 0, 1.7, 0, 1.63, 1.63, 1.63, 'lit').rotation.x = 1.2
      for (let i = 0; i < 4; i++)
        part(m, 'leaf', 0xff670e, sin(i) * 0.26, 2.38 + i * 0.14, 0, 0.27, 0.51, 0.21, 'lit')
    } else if (kind === 'golem') {
      part(m, 'rock', 0xa34421, 0, 1.69, 0, 2, 1.93, 1.28, 'brick')
      part(m, 'box', 0xab4d2e, 0, 2.71, 0, 1.13, 1.01, 0.96, 'brick')
      part(m, 'box', 0x767220, 0, 3.27, 0, 1.25, 0.22, 1.08, 'grass')
      part(m, 'leaf', 0xffa317, 0, 1.81, 0.55, 0.59, 1.08, 0.39, 'lit')
      for (const s of [-1, 1]) {
        part(m, 'box', 0xaa4b2a, s * 0.44, 0.67, 0, 0.62, 1.32, 0.71, 'brick')
        part(m, 'box', 0xffb112, s * 0.25, 2.77, 0.48, 0.32, 0.126, 0.06, 'lit')
        const a = new T.Group()
        a.position.set(s * 1.11, 2.27, 0)
        this.arms.push(a)
        m.add(a)
        part(a, 'box', 0xb64621, 0, -0.59, 0, 0.75, 1.73, 0.86, 'brick')
        for (let j = 0; j < 3; j++) part(a, 'box', 0xff9225, 0, -0.34 * j, 0, 0.77, 0.061, 0.87, 'lit')
        part(a, 'rock', 0x713126, 0, -1.28, 0, 1.13, 1.13, 1.13)
      }
    } else this.bossRig = shilaBagh(m)
    this.ring = new T.Mesh(
      new T.RingGeometry(0.935, 1, 64),
      new T.MeshBasicMaterial({ color: 0xff5627, side: T.DoubleSide, transparent: true, opacity: 0.93 }),
    )
    this.ring.rotation.x = -pi / 2
    this.blob = shadow(scene, r * 3.35)
    scene.add(this.ring, this.bar)
    part(this.bar, 'box', 0x372336, 0, 0, 0, 1.72, 0.14, 0.05, 'lit')
    part(this.bar, 'box', 0xff5844, 0, 0, 0.037, 1.64, 0.086, 0.04, 'lit')
    m.traverse((c) => {
      if (c instanceof T.Mesh) this.materials.push(c.material)
    })
    this.reset()
  }
  get enraged() {
    return this.kind === 'tiger' && this.hp <= this.life / 2
  }
  reset() {
    this.hp = this.life
    this.flash = this.attacks = 0
    this.impulse.setScalar(0)
    this.p.copy(this.home)
    this.root.rotation.y = 0
    this.change('idle')
    this.show(this.kind !== 'tiger')
  }
  show(on: boolean) {
    this.root.visible = this.blob.visible = on
    this.bar.visible = this.ring.visible = false
  }
  change(s: State, time = 0) {
    this.state = s
    this.timer = time
  }
  animate(t: number, camera: T.Camera) {
    const m = this.body,
      wind = this.state === 'wind',
      moving = this.state === 'chase' || this.state === 'home'
    const boss = this.kind === 'tiger'
    let j = 0
    m.traverse((c) => {
      if (c instanceof T.Mesh) {
        c.material = this.flash > 0 ? this.white : this.materials[j]
        j++
      }
    })
    if (this.kind === 'slime') m.scale.set(wind ? 1.31 : 1, wind ? 0.47 : 1 + 0.1 * sin(t * 6), 1)
    if (this.kind === 'wisp') {
      m.position.y = 0.21 * sin(t * 3)
      m.scale.setScalar(wind ? 1.43 : 1)
    }
    for (const a of this.arms) a.rotation.x = wind ? -2.73 : moving ? sin(t * 6) * 0.34 : 0
    this.bossRig?.(t, wind, this.state === 'stun', moving, this.enraged)
    this.blob.position.copy(ground(this.p.x, this.p.z, 0.129))
    this.blob.position.y = Math.max(0.029, this.blob.position.y)
    this.ring.visible = wind
    this.ring.position.copy(this.blob.position)
    this.ring.position.y += 0.04
    this.ring.scale.setScalar((this.kind === 'golem' ? 4.1 : boss ? 3.14 : 1.68) * (1 - 0.44 * this.timer))
    this.bar.visible = !boss && this.hp < this.life
    this.bar.quaternion.copy(camera.quaternion)
    this.bar.position.copy(this.p)
    this.bar.position.y += this.kind === 'slime' ? 1.96 : 3.81
    this.bar.children[1].scale.x = (1.64 * this.hp) / this.life
  }
}
