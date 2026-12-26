import * as T from 'three'
import { glow, part } from '../world/props'
import { sin } from '../utils/math'

export function shilaBagh(body: T.Group) {
  const obsidian = 0x322637,
    clay = 0xc25628,
    moss = 0x53612c,
    ivory = 0xffdea0
  const runes = new T.MeshBasicMaterial({ color: 0xffba22 })
  function rune(parent: T.Group, x: number, y: number, z: number, w: number, h: number, d: number) {
    const stripe = part(parent, 'leaf', 0xffbb44, x, y, z, w, h, d, 'lit')
    stripe.material = runes
    return stripe
  }
  const head = new T.Group(),
    tail = new T.Group(),
    paws: T.Group[] = []
  body.add(head, tail)
  head.position.set(0, 2.58, 2.08)
  tail.position.set(0, 2, -2.2)
  part(body, 'orb', obsidian, 0, 2.05, 0, 2.66, 2.18, 5.47)
  part(body, 'rock', moss, 0, 2.78, -0.52, 1.91, 0.91, 3.46, 'grass')
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      const leg = new T.Group()
      body.add(leg)
      paws.push(leg)
      leg.position.set(0.94 * s, 1.96, d * 1.46)
      part(leg, 'rock', clay, 0, 0.34, 0, 1.17, 1.8, 1.47, 'brick')
      part(leg, 'bowl', obsidian, 0, -0.77, 0, 0.92, 1.97, 0.84)
      part(leg, 'rod', 0xe3a337, 0, -1.27, 0, 0.78, 0.29, 0.78)
      part(leg, 'rock', clay, 0, -1.59, 0.28, 1.08, 0.82, 1.34)
      for (let j = -1; j <= 1; j++)
        part(leg, 'cone', ivory, j * 0.27, -1.71, 0.85, 0.21, 0.63, 0.21).rotation.x = 1.72
      for (const y of [0, 0.44]) rune(leg, s * 0.53, y, 0, 0.12, 0.22, 1.23).rotation.x = -0.27
    }
    for (let j = -2; j <= 2; j++) {
      part(body, 'rock', clay, s * 1.045, 2.26, j * 0.63, 0.67, 1.52, 0.91, 'brick').rotation.z = s * 0.3
      rune(body, s * 1.34, 2.28, j * 0.63, 0.26, 1.59, 0.26).rotation.x = -0.32
    }
    part(head, 'rock', obsidian, s * 0.92, 0.08, 0.04, 1.19, 1.95, 1.55)
    part(head, 'leaf', clay, s * 1.12, -0.26, 0.38, 0.73, 1.82, 1.31).rotation.z = 0.46 * s
    part(head, 'orb', obsidian, s * 0.84, 1, -0.13, 0.69, 0.89, 0.55)
    part(head, 'orb', clay, s * 0.84, 1, 0.05, 0.43, 0.51, 0.36)
    part(head, 'leaf', obsidian, s * 0.52, 0.1, 0.92, 1.22, 0.51, 0.39).rotation.z = s * 0.27
    rune(head, s * 0.53, 0.06, 1.067, 0.75, 0.22, 0.26).rotation.z = s * 0.26
    glow(head, 0xff9000, 0.97, s * 0.49, 0.07, 1.24)
    part(head, 'rock', ivory, s * 0.31, -0.49, 1, 0.76, 0.77, 0.79)
    part(head, 'cone', ivory, s * 0.51, -0.97, 1.08, 0.22, 0.78, 0.25).rotation.z = Math.PI
    for (let i = 0; i < 3; i++) {
      rune(head, s * 0.94, -0.23 - i * 0.24, 0.815, 0.73, 0.17, 0.26).rotation.z = s * 0.41
      rune(head, s * 0.24, 0.43 + i * 0.18, 1.064 - i * 0.13, 0.62, 0.16, 0.19).rotation.z = s * 0.38
    }
  }
  part(head, 'rock', clay, 0, 0.21, 0.18, 2.39, 2.24, 1.89)
  part(head, 'rock', obsidian, 0, -0.268, 1.37, 0.62, 0.37, 0.44)
  part(head, 'rock', obsidian, 0, -0.86, 0.72, 1.32, 0.72, 0.89)
  part(head, 'leaf', 0xffdf59, 0, 0.72, 1.04, 0.37, 0.72, 0.31, 'lit')
  for (let i = 0; i < 10; i++)
    part(tail, 'orb', i % 2 ? clay : obsidian, 0, i * i * 0.029, -i * 0.27, 0.39, 0.46, 0.51)
  return (t: number, wind: boolean, stunned: boolean, running: boolean, enraged: boolean) => {
    runes.color.set(stunned ? 0xfffee2 : wind ? 0xff4b15 : enraged ? 0xffed72 : 0xffc128)
    if (enraged && !wind && !stunned) runes.color.multiplyScalar(1.6 + 0.55 * sin(t * 9))
    head.rotation.x = stunned ? 0.47 : wind ? -0.24 : 0.05 * sin(t * 3)
    tail.rotation.y = 0.84 * sin(t * 2.6)
    paws.forEach((p, i) => (p.rotation.x = running ? sin(t * 9 + i * 2) * 0.42 : 0))
    body.scale.y = stunned ? 0.65 : wind ? 0.72 : 1 + 0.025 * sin(t * 3)
  }
}
