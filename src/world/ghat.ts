import * as T from 'three'
import { block } from '../utils/collision'
import { sin, cos, pi } from '../utils/math'
import { part, glow } from './props'
import { ground, getTerrainHeight as H } from './terrain'

export const boatman = ground(-6.6, 42.2, 0.12),
  shrine = ground(4, 44, 0.12)
export function ghat(scene: T.Scene) {
  const man = new T.Group(),
    altar = new T.Group()
  man.position.copy(boatman)
  altar.position.copy(shrine)
  scene.add(man, altar)
  block(boatman.x, boatman.z, 0.5, boatman.y, 2.5)
  block(shrine.x, shrine.z, 0.97, shrine.y, 2)
  man.rotation.y = 0.62
  part(man, 'bowl', 0x206366, 0, 0.57, 0, 0.72, 1.08, 0.61).rotation.z = pi
  part(man, 'bowl', 0xfae2b1, 0, 1.29, 0, 0.96, 0.88, 0.64)
  part(man, 'rod', 0xc14425, 0, 1, 0, 0.85, 0.15, 0.62)
  part(man, 'orb', 0x9c5131, 0, 1.99, 0, 0.71, 0.79, 0.69)
  part(man, 'leaf', 0xfff6dd, 0, 1.72, 0.26, 0.55, 0.7, 0.32)
  part(man, 'cone', 0xd68d39, 0, 2.39, 0, 1.54, 0.5, 1.54, 'wood')
  part(man, 'rod', 0x76301a, -0.68, 1.32, 0, 0.073, 2.75, 0.073, 'wood').rotation.z = 0.09
  for (const d of [-1, 1]) {
    part(man, 'orb', 0x271825, d * 0.14, 2.04, 0.318, 0.075, 0.09, 0.06)
    part(man, 'orb', 0x914321, d * 0.51, 1.21, 0.08, 0.26, 0.75, 0.25).rotation.z = -d * 0.25
    part(man, 'rod', 0xf5e2c1, d * 0.49, 1.49, 0, 0.31, 0.4, 0.32)
  }
  part(altar, 'rod', 0xb44d2a, 0, 0.4, 0, 1.84, 0.87, 1.84, 'brick')
  part(altar, 'bowl', 0xe4a039, 0, 1, 0, 2, 0.36, 2)
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6
    part(
      altar,
      'leaf',
      i % 2 ? 0xffb54c : 0xffe6a7,
      sin(a) * 0.55,
      1.48,
      cos(a) * 0.55,
      0.48,
      1,
      0.38,
      'lit',
    ).rotation.set(0.72, a, 0, 'YXZ')
  }
  const jewel = part(altar, 'leaf', 0x66ffe1, 0, 1.88, 0, 0.6, 1.15, 0.6, 'lit')
  glow(altar, 0x65ffca, 3, 0, 1.8, 0)
  const drops = Array.from({ length: 6 }, () => {
    const d = new T.Group()
    for (let j = -1; j <= 1; j++)
      part(d, 'leaf', j ? 0xffba12 : 0xffed88, j * 0.17, 0, 0, 0.23, 0.64, 0.2, 'lit').rotation.z = -0.62 * j
    glow(d, 0xffad1a, 1.74, 0, 0, 0)
    d.visible = false
    scene.add(d)
    return d
  })
  const wave = new T.Mesh(
    new T.RingGeometry(0.94, 1, 64),
    new T.MeshBasicMaterial({ color: 0xffdb54, side: T.DoubleSide, transparent: true, depthWrite: false }),
  )
  wave.rotation.x = -pi / 2
  wave.visible = false
  scene.add(wave)
  const petals = Array.from({ length: 18 }, () => part(scene, 'leaf', 0xffcc47, 0, 0, 0, 0.36, 1, 0.4, 'lit'))
  let life = 0
  function clear() {
    life = 0
    wave.visible = false
    petals.forEach((p) => (p.visible = false))
    drops.forEach((d) => (d.visible = false))
  }
  clear()
  return {
    drops,
    wave,
    clear,
    drop(i: number, p: T.Vector3) {
      const d = drops[i]
      d.position.copy(p)
      d.visible = true
    },
    burst(p: T.Vector3) {
      wave.position.copy(p)
      wave.position.y += 0.24
      life = 0.65
    },
    animate(t: number, dt: number) {
      jewel.rotation.y = t * 1.6
      jewel.position.y = 1.94 + 0.14 * sin(t * 3)
      for (const d of drops)
        if (d.visible) {
          d.position.y = Math.max(H(d.position.x, d.position.z), 0) + 1 + 0.1 * sin(t * 4)
          d.rotation.y = t * 2.4
        }
      life = Math.max(0, life - dt)
      const r = (1 - life / 0.65) * 10
      wave.visible = life > 0
      wave.scale.setScalar(r)
      wave.material.opacity = life / 0.65
      petals.forEach((p, i) => {
        const a = (i * pi) / 9
        p.visible = life > 0
        p.position.copy(wave.position)
        p.position.x += sin(a) * r
        p.position.z += cos(a) * r
        p.position.y += sin(r * 0.31) * 1.2
        p.rotation.set(1.07, a, 0, 'YXZ')
      })
    },
  }
}
