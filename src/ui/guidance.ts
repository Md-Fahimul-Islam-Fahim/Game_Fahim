import * as T from 'three'
import { prefs, num, tr, region } from '../journal'
import { dist, angle, v, pi } from '../utils/math'
import { barriers } from '../utils/collision'
import { ground, getTerrainHeight as H } from '../world/terrain'
import { texture } from '../utils/textures'
import { gatePoint, sites } from '../world/landmarks'
import type { Game } from '../game'

export type Attack = 'lunge' | 'orb' | 'slam' | 'roar' | 'pounce' | 'fire'
type Tip = Attack | 'mana' | 'hp' | 'stamina' | 'gate' | 'bell' | 'idle' | 'water' | 'stuck' | 'phase'
const counters = {
  lunge: [
    'Step sideways or dodge (C/Tab) when it squashes down!',
    'শরীর চ্যাপ্টা করলেই পাশে সরুন বা ডিগবাজি দিন (C/Tab)!',
  ],
  orb: [
    'Dodge (C/Tab) or strafe when the lantern flares bright!',
    'আলো জ্বলে উঠলেই ডিগবাজি দিন (C/Tab) বা পাশে সরুন!',
  ],
  slam: ['Leave the red warning ring before it strikes!', 'আঘাতের আগেই লাল বৃত্ত থেকে বেরিয়ে যান!'],
  roar: ['Jump (Space) over the expanding golden ring!', 'সোনালি ঢেউ আসতেই লাফ দিন (Space)!'],
  pounce: [
    'Dodge (C/Tab) sideways as it crouches, then strike while stunned!',
    'বাঘ নিচু হলেই পাশে ডিগবাজি দিন (C/Tab)। অবশ হলে আঘাত করুন!',
  ],
  fire: [
    'Strafe between the three fireballs, then dodge the pounce!',
    'তিনটি আগুনের গোলার ফাঁক দিয়ে সরে যান। বাঘ লাফালে ডিগবাজি দিন!',
  ],
  mana: [
    'Out of Mana — land sword hits (Left Click/F) to recharge!',
    'মানা শেষ। তলোয়ার দিয়ে আঘাত করে মানা ফেরান (বাম ক্লিক/F)!',
  ],
  stamina: ['Wait a moment for Stamina to refill!', 'শক্তি ফিরে পেতে একটু অপেক্ষা করুন!'],
  hp: [
    'Low HP! Press [H] for a Healing Lotus or collect glowing drops.',
    'স্বাস্থ্য কম! [H] চেপে আরোগ্য পদ্ম নিন বা উজ্জ্বল পদ্ম কুড়ান।',
  ],
  bell: [
    'Find the brass bell left of the arch. Go close and press [E] or slash it [F] to open the gate.',
    'খিলানের বাঁ পাশে পিতলের ঘণ্টার কাছে যান। [E] চাপুন বা [F] দিয়ে আঘাত করে ফটক খুলুন।',
  ],
  phase: [
    'Double roar! Jump [Space] twice, then strike the exposed runes.',
    'দুটি ঢেউ! দুবার লাফ দিন [Space]। তারপর উন্মুক্ত চিহ্নে আঘাত করুন।',
  ],
}
export const counter = (attack: keyof typeof counters) => counters[attack][prefs.bn ? 1 : 0]
export function objective(g: Game) {
  const p = g.player.p
  let index = -1,
    d = Infinity
  sites.forEach((s, i) => {
    if (g.gems[i].visible && dist(p, s) < d) {
      index = i
      d = dist(p, s)
    }
  })
  if (g.awake) return { id: 6, point: g.boss.p }
  if (index < 0) return { id: 3, point: gatePoint }
  if (index === 1 && !g.bell) return { id: 5, point: g.places.bell.position }
  return { id: index, point: sites[index] }
}
export function direction(g: Game) {
  const { id, point } = objective(g)
  const bearing = (Math.round((angle(g.player.p, point) * 4) / pi) + 8) % 8
  const compass = prefs.bn
    ? ['দক্ষিণ', 'দক্ষিণ-পূর্ব', 'পূর্ব', 'উত্তর-পূর্ব', 'উত্তর', 'উত্তর-পশ্চিম', 'পশ্চিম', 'দক্ষিণ-পশ্চিম']
    : ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']
  return (
    region(id) + ' · ' + compass[bearing] + ' · ' + num(Math.ceil(dist(g.player.p, point))) + tr(' m', ' মি')
  )
}

// A one-unit flood fill keeps the ribbon on traversable ground even around river bends.
function route(start: T.Vector3, end: T.Vector3) {
  const side = 137,
    n = side * side
  const key = (p: T.Vector3) => Math.round(p.x) + 68 + (Math.round(p.z) + 68) * side
  const from = key(start),
    to = key(end),
    prev = new Int32Array(n).fill(-1),
    queue = [from]
  prev[from] = from
  const blocked = new Uint8Array(n)
  for (const b of barriers) {
    if (b.disabled || b.y > H(b.x, b.z) + 2.3) continue
    for (let z = Math.floor(b.z - b.r); z <= b.z + b.r + 1; z++)
      for (let x = Math.floor(b.x - b.r); x <= b.x + b.r + 1; x++)
        if (Math.hypot(x - b.x, z - b.z) < b.r + 0.48) blocked[x + 68 + (z + 68) * side] = 1
  }
  for (let j = 0; j < queue.length; j++) {
    const here = queue[j]
    if (here === to) break
    for (const step of [side, -side, 1, -1, side - 1, side + 1, -side - 1, 1 - side]) {
      const id = here + step
      if (id < 0 || id >= n || prev[id] !== -1) continue
      const x = (id % side) - 68,
        z = Math.floor(id / side) - 68
      if (Math.abs(x) > 67 || z > 60 || z < -67) continue
      if (
        Math.hypot(x - end.x, z - end.z) > 1.6 &&
        (blocked[id] || H(x, z) < -0.13 || Math.hypot(x, z + 34) < 14.1)
      )
        continue
      prev[id] = here
      queue.push(id)
    }
  }
  const line = [end.clone()]
  if (prev[to] !== -1)
    for (let id = to; id !== from; id = prev[id])
      line.push(ground((id % side) - 68, Math.floor(id / side) - 68))
  line.push(start.clone())
  return line.reverse()
}
export class Guidance {
  last?: Attack
  current?: Tip
  path: T.Vector3[] = []
  private cooldown = new Map<Tip, number>()
  private until = 0
  private pathUntil = 0
  private idle = 0
  private blocked = 0
  private wet = 0
  private safe = ground(0, 46, 0.08)
  private point = v()
  private pos = new T.BufferAttribute(new Float32Array(150 * 3), 3)
  private ribbon = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      map: texture('glow'),
      size: 0.69,
      transparent: true,
      depthWrite: false,
      color: 0xffcf32,
      blending: T.AdditiveBlending,
    }),
  )
  constructor(private game: Game) {
    this.ribbon.geometry.setAttribute('position', this.pos)
    this.ribbon.frustumCulled = false
    this.ribbon.visible = false
    game.scene.add(this.ribbon)
  }
  reset(keepSafe = false) {
    this.current = this.last = undefined
    this.until = this.pathUntil = this.idle = this.blocked = this.wet = 0
    this.path = []
    this.cooldown.clear()
    this.ribbon.visible = false
    if (!keepSafe) this.safe.copy(this.game.player.p)
    this.game.ui.hint('')
  }
  progress() {
    this.idle = 0
    this.path = []
    this.ribbon.visible = false
    if (['gate', 'idle', 'stuck', 'water', 'bell'].includes(this.current ?? '')) {
      this.current = undefined
      this.game.ui.hint('')
    }
  }
  message(id: Tip) {
    const g = this.game
    if (id === 'gate')
      return tr(
        `Gate sealed · ${3 - g.count} ${g.count === 2 ? 'shard' : 'shards'} remaining. Follow the golden jonaki.`,
        `ফটক বন্ধ · আরও ${num(3 - g.count)}টি খণ্ড চাই। সোনালি জোনাকি অনুসরণ করুন।`,
      )
    if (id === 'idle' || id === 'water' || id === 'stuck')
      return (
        (id === 'water' ? tr('Deep water! Back to safety. ', 'গভীর জল! তীরে ফিরেছেন। ') : '') +
        tr('Follow the jonaki to ', 'জোনাকির পথ ধরে যান · ') +
        direction(g)
      )
    return counter(id)
  }
  show(id: Tip) {
    const g = this.game,
      t = g.elapsed
    if (!prefs.hints || g.mode !== 'playing' || (this.cooldown.get(id) ?? 0) > t) return
    if (this.current && this.until > t + 2 && ['idle', 'stuck', 'bell', 'gate'].includes(id)) return
    this.cooldown.set(id, t + 9)
    this.current = id
    this.until = t + 5
    g.ui.hint(this.message(id))
    if (['gate', 'idle', 'water', 'stuck'].includes(id)) {
      this.path = route(g.player.p, objective(g).point)
      this.pathUntil = t + 12
      g.audio.play('ring')
    }
  }
  hit(type: Attack) {
    if (this.last === type) this.show(type)
    this.last = type
  }
  tick(dt: number, before: T.Vector3, moving: boolean) {
    const g = this.game,
      p = g.player.p,
      t = g.elapsed
    if (this.current && t > this.until) {
      this.current = undefined
      g.ui.hint('')
    }
    if (!g.fleet.riding && !g.awake) {
      const h = H(p.x, p.z)
      if (g.player.grounded && h > 0.13) this.safe.copy(p)
      this.wet = g.player.grounded && h < -0.42 ? this.wet + dt : 0
      if (this.wet > 0.65) {
        p.copy(this.safe)
        g.player.vy = 0
        g.player.impulse.setScalar(0)
        this.wet = 0
        this.show('water')
      }
      this.blocked =
        moving && dist(p, before) < dt * 0.7 ? this.blocked + dt : Math.max(0, this.blocked - dt * 0.5)
      if (this.blocked > 0.65) {
        this.show('stuck')
        this.blocked = 0
      }
      if (!g.bell && dist(p, gatePoint) > 8 && dist(p, g.places.bell.position) < 7.5) this.show('bell')
      if (g.count < 3 && dist(p, gatePoint) < 4.6) this.show('gate')
      this.idle += dt
      if (this.idle >= 18) {
        this.show('idle')
        this.idle = 0
      }
    }
    if (t > this.pathUntil) this.path = []
    this.ribbon.visible = !!this.path.length
    if (!this.ribbon.visible) return
    for (let i = 0; i < this.pos.count; i++) {
      const f = ((i / this.pos.count) * (this.path.length - 1) + t * 2.6) % (this.path.length - 1),
        j = Math.floor(f)
      const at = this.point.lerpVectors(this.path[j], this.path[j + 1], f - j)
      this.pos.setXYZ(
        i,
        at.x + 0.23 * Math.sin(i + t * 3),
        Math.max(0.08, H(at.x, at.z)) + 0.52 + 0.22 * Math.sin(i * 9 + t * 3),
        at.z,
      )
    }
    this.pos.needsUpdate = true
  }
}
