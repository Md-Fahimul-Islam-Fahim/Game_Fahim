import * as T from 'three'
import { Traveler } from './entities/player'
import { Spirit, names } from './entities/enemies'
import { Effects } from './entities/projectiles'
import { Sound } from './audio/sound'
import { View, type Mode } from './ui/view'
import { angle, clamp, cos, dir, dist, hypot, max, min, pi, sin, turn, v } from './utils/math'
import { cameraLimit, constrain } from './utils/collision'
import { ground, getTerrainHeight as H, surface } from './world/terrain'
import { bellPoint, gatePoint, sites, landmarks } from './world/landmarks'
import { glow, part } from './world/props'
import type { particles } from './world/particles'

type Places = ReturnType<typeof landmarks>
type FX = ReturnType<typeof particles>
const region = ['Sundar Grove', 'Panam Bridge', 'Nilgiri Ridge', 'Maha-Mandir']
const arena = ground(0, -34)
const aim = (p: T.Vector3, y = 1) => p.clone().add(v(0, y, 0))
const down = (t: number, dt: number) => max(0, t - dt)
function shard(scene: T.Scene, p: T.Vector3) {
  const gem = new T.Group()
  part(gem, 'leaf', 0x50ffed, 0, 0, 0, 0.83, 1.54, 0.83, 'lit')
  part(gem, 'leaf', 0xfffaa6, 0, 0, 0, 0.7, 1.25, 0.7, 'lit').rotation.y = pi / 4
  part(gem, 'hoop', 0xffc960, 0, 0, 0, 1.65, 1.65, 1.65, 'lit')
  glow(gem, 0x4afff5, 4, 0, 0, 0)
  gem.position.copy(p)
  scene.add(gem)
  return gem
}
export class Game {
  mode: Mode = 'title'
  keys = new Set<string>()
  player: Traveler
  enemies: Spirit[]
  boss: Spirit
  audio = new Sound()
  shots: Effects
  gems: T.Group[]
  count = 0
  kills = 0
  elapsed = 0
  yaw = pi
  pitch = 0.205
  distance = 7.45
  bell = false
  awake = false
  stop = 0
  shake = 0
  exhausted = false
  visited = new Set<number>()
  queue = 0
  boltQueue = 0
  use = false
  dragging?: { x: number; y: number; moved: boolean; button: number }
  constructor(
    public scene: T.Scene,
    public cam: T.PerspectiveCamera,
    public ui: View,
    public places: Places,
    public fx: FX,
    canvas: HTMLCanvasElement,
  ) {
    this.player = new Traveler(scene)
    this.boss = new Spirit(scene, 'tiger', 0, -38)
    this.enemies = [
      new Spirit(scene, 'slime', -46, 13),
      new Spirit(scene, 'slime', -40.5, 8),
      new Spirit(scene, 'wisp', 39, 2),
      new Spirit(scene, 'wisp', 45, 4),
      new Spirit(scene, 'golem', -35, -38),
      new Spirit(scene, 'golem', -42, -36),
      this.boss,
    ]
    this.shots = new Effects(scene)
    this.gems = sites.map((p) => shard(scene, p))
    this.player.root.visible = this.player.blob.visible = false
    const pause = () => this.pause()
    for (const key of ['play', 'again']) ui.on(key, () => this.start())
    for (const key of ['resume', 'pause', 'close']) ui.on(key, pause)
    ui.on('home', () => this.start(true))
    ui.on('controls', () => this.setMode('controls'))
    ui.on('sound', () => {
      this.audio.toggle()
      ui.sound(this.audio.muted)
    })
    ui.on('full', async () => {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen().catch(() => {})
    })
    window.addEventListener('keydown', (e) => {
      this.audio.unlock()
      const k = e.code
      if (k === 'Escape' && !e.repeat) {
        pause()
        return
      }
      if (this.mode !== 'playing') return
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault()
      this.keys.add(k)
      if (e.repeat) return
      if (k === 'Space') this.player.buffer = 0.16
      if (k === 'KeyE') this.use = true
      if (k === 'KeyF') this.queue = 0.25
      if (k === 'KeyQ') this.boltQueue = 0.25
      if (k === 'Tab' || k === 'KeyC') this.roll()
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      if (this.mode === 'playing') pause()
    })
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true })
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onpointerdown = (e) => {
      if (this.mode !== 'playing') return
      canvas.setPointerCapture(e.pointerId)
      this.dragging = { x: e.clientX, y: e.clientY, moved: false, button: e.button }
    }
    canvas.onpointermove = (e) => {
      const a = this.dragging
      if (!a || this.mode !== 'playing') return
      const dx = e.clientX - a.x,
        dy = e.clientY - a.y
      if (!a.moved && hypot(dx, dy) < 4) return
      a.moved = true
      a.x = e.clientX
      a.y = e.clientY
      this.yaw -= dx * 0.006
      this.pitch = clamp(this.pitch + dy * 0.005, -0.15, 1.08)
    }
    canvas.onpointerup = () => {
      if (this.dragging && !this.dragging.moved) {
        if (this.dragging.button === 0) this.queue = 0.28
        if (this.dragging.button === 2) this.boltQueue = 0.28
      }
      this.dragging = undefined
    }
  }
  setMode(m: Mode) {
    this.mode = m
    this.ui.mode(m, this.elapsed, this.count, this.kills)
    this.keys.clear()
    this.dragging = undefined
    this.use = false
    this.queue = this.boltQueue = 0
    ;(document.activeElement as HTMLElement)?.blur()
  }
  pause() {
    if (this.mode === 'controls') this.setMode('title')
    else if (this.mode === 'playing') this.setMode('paused')
    else if (this.mode === 'paused') this.setMode('playing')
  }
  start(title = false) {
    this.player.reset()
    this.player.root.visible = this.player.blob.visible = !title
    this.enemies.forEach((e) => e.reset())
    this.gems.forEach((g) => (g.visible = true))
    this.visited.clear()
    this.fx.clear()
    this.shots.clear()
    this.ui.clear()
    this.count = this.elapsed = this.kills = this.stop = this.shake = 0
    this.yaw = pi + 0.117
    this.pitch = 0.205
    this.awake = this.bell = this.exhausted = false
    this.open(this.places.puzzle, false)
    this.open(this.places.gate, false)
    this.setMode(title ? 'title' : 'playing')
    if (!title) {
      this.audio.play('visit')
      this.ui.notice('Bot-Gach Ghat')
    }
  }
  open(group: Places['gate'], open: boolean) {
    group.door.visible = !open
    for (const b of group.walls) b.disabled = open
  }
  movement() {
    const k = (a: string, b: string) => +(this.keys.has(a) || this.keys.has(b))
    return dir(this.yaw, k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'))
      .add(dir(this.yaw - pi / 2, k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft')))
      .normalize()
  }
  roll() {
    const a = this.player
    if (this.stop || a.roll || a.stamina < 18 || !a.grounded) return
    a.stamina -= 18
    a.invulnerable = 0.51
    a.roll = 0.46
    a.strike = 0
    a.rollDir.copy(this.movement())
    if (!a.rollDir.lengthSq()) a.rollDir.copy(dir(a.root.rotation.y))
    this.audio.play('roll')
  }
  hit(e: Spirit, damage: number, heavy = false) {
    const b = e === this.boss
    if (b && e.state === 'stun') damage *= 2
    e.hp -= damage
    e.flash = 0.105
    const p = aim(e.p, b ? 2 : 1)
    this.fx.burst(p, b ? 0xffca5a : 0xff8742, heavy ? 24 : 10)
    this.audio.play('hit')
    this.ui.number(p, this.cam, String(damage))
    if (!b) e.impulse.copy(dir(angle(this.player.p, e.p), heavy ? 8 : 3))
    if (heavy) {
      this.stop = 0.065
      this.shake = 0.15
    }
    if (e.hp > 0) return
    this.kills++
    e.show(false)
    this.fx.burst(p, 0xffc1b1, 34)
    if (b) {
      this.shots.clear()
      this.shake = 0
      this.audio.play('victory')
      this.setMode('victory')
    } else this.shots.heal(e.p)
  }
  hurt(from: T.Vector3, amount: number) {
    const a = this.player
    if (a.invulnerable > 0 || this.mode !== 'playing') return
    a.hp = max(0, a.hp - amount)
    a.invulnerable = 0.83
    a.impulse.copy(dir(angle(from, a.p), 6))
    this.shake = 0.21
    this.audio.play('hurt')
    this.fx.burst(aim(a.p), 0xff8951)
    this.ui.damage()
    this.ui.number(aim(a.p, 2.31), this.cam, '−' + amount, '#ff9267')
    if (a.hp <= 0) this.setMode('defeat')
  }
  attacks() {
    const a = this.player
    if (a.roll || a.strike > 0 || a.cast > 0.18) return
    const slash = this.queue > 0 || this.keys.has('KeyF')
    const bolt = this.boltQueue > 0 || this.keys.has('KeyQ')
    if (!slash && !(bolt && a.cast === 0 && a.mana >= 14)) return
    const foes = this.enemies
      .filter((e) => e.root.visible && (this.bell || e.kind !== 'wisp'))
      .sort((b, c) => dist(a.p, b.p) - dist(a.p, c.p))
    if (slash) {
      this.queue = 0
      a.combo = a.chain > 0 ? (a.combo % 3) + 1 : 1
      a.chain = 0.84
      const heavy = a.combo === 3
      a.strike = heavy ? 0.41 : 0.3
      const foe = foes[0]
      if (foe && dist(a.p, foe.p) < 3.6 + foe.radius) a.root.rotation.y = angle(a.p, foe.p)
      this.audio.play('slash')
      for (const e of foes) {
        if (dist(e.p, a.p) > (heavy ? 3.15 : 2.65) + e.radius || Math.abs(e.p.y - a.p.y) > 3) continue
        if (cos(angle(a.p, e.p) - a.root.rotation.y) > -0.21) this.hit(e, heavy ? 29 : 16, heavy)
      }
    } else {
      this.boltQueue = 0
      const e = foes.find((e) => dist(e.p, a.p) < 22 && cos(angle(a.p, e.p) - this.yaw) > -0.05)
      a.mana -= 14
      a.cast = 0.37
      a.root.rotation.y = e ? angle(a.p, e.p) : this.yaw
      const p = aim(a.p, 1.38)
      this.shots.fire(
        p,
        e ? aim(e.p, e.kind === 'slime' ? 0.68 : 1.74) : p.clone().add(dir(this.yaw, 17)),
        true,
      )
      this.audio.play('bolt')
      this.fx.burst(p, 0x70ffef, 7)
    }
  }
  move(dt: number, t: number) {
    const a = this.player,
      p = a.p
    for (const k of ['strike', 'chain', 'cast', 'roll', 'invulnerable', 'buffer', 'coyote', 'step'] as const)
      a[k] = down(a[k], dt)
    const move = this.movement(),
      moving = move.lengthSq() > 0.01
    if (a.stamina > 24) this.exhausted = false
    const fast =
      moving &&
      !a.roll &&
      !a.strike &&
      !this.exhausted &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'))
    a.stamina = clamp(a.stamina + dt * (fast ? -18 : a.roll ? 0 : 17), 0, 100)
    if (a.stamina === 0) this.exhausted = true
    a.mana = min(100, a.mana + dt * 7)
    if (a.buffer && a.coyote && !a.roll) {
      a.grounded = false
      a.vy = 9.28
      a.buffer = a.coyote = 0
      this.audio.play('jump')
    }
    if (a.roll) move.copy(a.rollDir)
    if (move.lengthSq() && !a.strike)
      a.root.rotation.y = turn(a.root.rotation.y, Math.atan2(move.x, move.z), min(1, dt * 18))
    this.attacks()
    this.queue = down(this.queue, dt)
    this.boltQueue = down(this.boltQueue, dt)
    p.addScaledVector(move, dt * (a.roll ? 11 : fast ? 9.6 : a.strike ? 3.15 : 5.92)).addScaledVector(
      a.impulse,
      dt,
    )
    a.impulse.multiplyScalar(Math.exp(-dt * 9))
    constrain(p)
    const r = dist(p, arena)
    if (r < 14.2 && !this.awake && (this.count < 3 || Math.abs(p.x) > 3.34 || p.z < -22)) {
      p.copy(arena.clone().add(dir(angle(arena, p), 14.21)))
    }
    if (this.awake && r > 13.28) p.copy(arena.clone().add(dir(angle(arena, p), 13.28)))
    if (!this.bell && dist(p, sites[1]) < 6.9) p.copy(sites[1].clone().add(dir(angle(sites[1], p), 6.91)))
    const floor = max(-0.37, H(p.x, p.z)) + 0.078
    a.vy -= dt * 24
    p.y += a.vy * dt
    if (p.y <= floor || (a.grounded && p.y < floor + 0.41)) {
      p.y = floor
      a.vy = 0
      a.grounded = true
      a.coyote = 0.11
      if (moving && a.step === 0) {
        const groundType = surface(p.x, p.z)
        this.audio.play('step', groundType)
        a.step = fast ? 0.236 : 0.345
        if (groundType === 'water') this.fx.burst(aim(p, 0.36), 0xaaeaff, 4)
      }
    } else a.grounded = false
    a.animate(t, dt, moving, fast)
  }
  interact() {
    const a = this.player,
      p = a.p
    let label = '',
      active = false
    for (let i = 0; i < 4; i++) {
      if (!this.visited.has(i) && dist(p, i === 3 ? gatePoint : sites[i]) < 14) {
        this.ui.notice(region[i])
        this.visited.add(i)
        this.audio.play('visit')
      }
    }
    let target = gatePoint,
      index = 3
    const bell = this.places.bell.position
    if (!this.bell && dist(bell, p) < 3.8) {
      label = 'Ring brass bell'
      active = true
      if (this.use) {
        this.open(this.places.puzzle, true)
        this.bell = true
        this.audio.play('bell')
        this.fx.burst(bell, 0xffdb75, 37)
        this.ui.notice('Panam arch opened')
      }
    }
    this.gems.forEach((g, i) => {
      if (!g.visible) return
      const locked = i === 1 && !this.bell
      const point = locked ? bell : g.position
      if (index === 3 || dist(p, point) < dist(p, target)) {
        index = i
        target = point
      }
      if (dist(p, g.position) > 3.6 || locked) return
      const guard = this.enemies.slice(i * 2, i * 2 + 2).find((e) => e.hp > 0)
      if (guard) {
        label = 'Calm the ' + names[guard.kind]
        return
      }
      label = 'Collect Lotus Shard'
      active = true
      if (this.use) {
        this.count++
        g.visible = false
        this.audio.play('shard')
        this.fx.burst(g.position, 0x70fff2, 45)
        a.hp = min(100, a.hp + 24)
        a.mana = 100
        if (this.count === 3) this.open(this.places.gate, true)
        this.ui.notice(this.count === 3 ? 'Maha-Mandir unsealed' : 'Lotus Shard · ' + this.count + ' / 3')
      }
    })
    if (dist(p, gatePoint) < 5 && this.count < 3) label = 'Seal · ' + this.count + ' / 3 Lotus Shards'
    if (this.count === 3 && !this.awake && dist(p, arena) < 14.25 && Math.abs(p.x) < 3.34 && p.z > -22) {
      this.pitch = max(0.42, this.pitch)
      this.awake = true
      this.boss.show(true)
      this.boss.change('chase')
      this.audio.play('roar')
      this.ui.notice('Shila-Bagh awakens')
    }
    if (this.awake) {
      target = this.boss.p
      index = 3
    }
    for (const h of this.shots.hearts)
      if (h.visible && dist(p, h.position) < 1.75 && a.hp < 100) {
        h.visible = false
        this.audio.play('ring')
        this.ui.number(aim(p, 2), this.cam, '+' + min(22, 100 - a.hp), '#88ffad')
        a.hp = min(100, a.hp + 22)
      }
    this.ui.prompt(label, active)
    this.use = false
    const name = this.awake ? 'Shila-Bagh' : index === 1 && !this.bell ? 'Brass Bell' : region[index]
    this.ui.target(name, dist(p, target), this.yaw - angle(p, target) - pi / 2)
  }
  enemy(e: Spirit, dt: number, t: number) {
    if (!e.root.visible) return
    const p = e.p,
      a = this.player,
      b = e === this.boss,
      d = dist(a.p, p)
    const w = e.kind === 'wisp',
      g = e.kind === 'golem'
    if (w && !this.bell) {
      e.animate(t, this.cam)
      return
    }
    const angry = b && e.hp < e.life * 0.5
    e.timer = down(e.timer, dt)
    e.flash = down(e.flash, dt)
    if (!b && e.state !== 'home' && (dist(a.p, e.home) > 21 || dist(p, e.home) > 17)) e.change('home')
    const towards = (goal: T.Vector3, speed: number) => {
      const y = angle(p, goal)
      e.root.rotation.y = turn(e.root.rotation.y, y, min(1, dt * 9))
      p.addScaledVector(dir(y), min(dist(p, goal), dt * speed))
    }
    if (e.state === 'home') {
      // Walk directly back across the patrol area, even around shrine bases.
      towards(e.home, 4.2)
      if (dist(p, e.home) < 0.35) e.change('idle')
    } else if (e.state === 'idle') {
      if (d < 12.4) e.change('chase')
      else if (d < 42) towards(e.home.clone().add(dir(t * 0.55 + e.home.z, 1.5)), 0.88)
    } else if (e.state === 'chase') {
      if (d > (b ? 9.5 : w ? 11 : g ? 3 : 4.6)) towards(a.p, e.speed * (angry ? 1.48 : 1))
      else {
        e.root.rotation.y = angle(p, a.p)
        e.goal.copy(a.p)
        if (b && d < 1.5) e.goal.addScaledVector(dir(e.root.rotation.y), 2.78)
        e.change('wind', g ? 1.12 : b ? (angry ? 0.53 : 0.84) : w ? 0.88 : 0.68)
        if (w) this.audio.play('ring')
        if (b) this.audio.play('roar')
      }
    } else if (e.state === 'wind' && !e.timer) {
      if (w) {
        this.shots.fire(aim(p, 1.62), aim(e.goal), false)
        e.change('rest', 1.74)
      } else if (g) {
        this.fx.burst(aim(p, 0.29), 0xff7b35, 32)
        this.audio.play('hit')
        if (d <= 3.68 && a.p.y - p.y < 1.35) this.hurt(p, 21)
        this.shake = 0.13
        e.change('rest', 1.75)
      } else {
        e.start.copy(p)
        e.change('leap', b ? 0.51 : 0.45)
      }
    } else if (e.state === 'leap') {
      const u = 1 - e.timer / (b ? 0.51 : 0.45)
      p.copy(e.start).lerp(e.goal, u)
      p.y = H(p.x, p.z) + (b ? 2 : 1.12) * sin(pi * u)
      if (dist(a.p, p) < (b ? 2.55 : 1.44) && u > 0.43 && a.p.y - p.y < 1.22) this.hurt(e.start, b ? 19 : 10)
      if (e.timer === 0) {
        this.fx.burst(aim(p, 0.28), b ? 0xffb22c : 0x56ff99, b ? 30 : 12)
        if (b) {
          this.shake = 0.14
          if (++e.attacks % (angry ? 3 : 2) === 0) {
            const wave = this.shots
            wave.radius = 0.4
            wave.ripple.visible = true
            wave.ripple.position.copy(aim(p, 0.32))
            e.change('stun', angry ? 1.85 : 2.35)
            this.audio.play('roar')
            this.ui.notice('Runes exposed')
          } else e.change('rest', angry ? 0.29 : 0.76)
        } else e.change('rest', 1.29)
      }
    } else if ((e.state === 'rest' || e.state === 'stun') && !e.timer) e.change('chase')
    if (e.state !== 'leap') {
      p.addScaledVector(e.impulse, dt)
      e.impulse.multiplyScalar(Math.exp(-dt * 8))
      const gap = dist(a.p, p),
        limit = e.radius + 0.43
      if (gap < limit) p.addScaledVector(dir(angle(a.p, p)), limit - gap)
      if (e.state !== 'home') constrain(p, e.radius * 0.72)
      if (b && dist(p, arena) > 12) p.copy(arena.clone().add(dir(angle(arena, p), 12)))
      p.y = max(-0.18, H(p.x, p.z)) + 0.09
    }
    e.animate(t, this.cam)
  }
  fight(dt: number, t: number) {
    const a = this.player,
      s = this.shots
    this.enemies.forEach((e) => this.enemy(e, dt, t))
    if (s.ripple.visible) {
      s.radius += dt * 7.97
      s.ripple.scale.setScalar(s.radius)
      if (Math.abs(dist(s.ripple.position, a.p) - s.radius) < 0.5 && a.p.y < 9.53)
        this.hurt(s.ripple.position, 15)
      if (s.radius > 25) s.ripple.visible = false
    }
    s.update(dt, t, (p, friendly) => {
      if (friendly) {
        const e = this.enemies.find(
          (e) =>
            e.root.visible &&
            (this.bell || e.kind !== 'wisp') &&
            dist(p, e.p) < e.radius + 0.48 &&
            Math.abs(p.y - e.p.y - 1) < 2,
        )
        if (e) {
          this.hit(e, 18)
          return true
        }
      } else if (dist(p, a.p) < 0.85 && Math.abs(a.p.y + 1 - p.y) < 1.1) {
        this.hurt(p, 12)
        this.fx.burst(p, 0xff7522)
        return true
      }
      return false
    })
  }
  camera(t: number) {
    const cam = this.cam
    if (this.mode === 'title' || this.mode === 'controls') {
      const narrow = clamp((1.42 - cam.aspect) * 0.19, 0, 0.19)
      cam.position.set(-4 + sin(t * 0.092) * 0.35, 3.4, 41.65)
      cam.rotation.set(0.177, 0.253 + 0.011 * sin(t * 0.092) - narrow, 0, 'YXZ')
      return
    }
    const origin = aim(this.player.p, this.awake ? 2.02 : 1.57)
    const delta = dir(this.yaw, -this.distance * cos(this.pitch))
    delta.y = this.distance * sin(this.pitch)
    const end = cameraLimit(origin, delta)
    // Lift the boom over ridges as well as pulling it in around colliders.
    for (let i = 2; i < 10; i++) {
      const u = i / 10
      const h = H(origin.x + (end.x - origin.x) * u, origin.z + (end.z - origin.z) * u)
      end.y = max(end.y, origin.y + (h + 0.24 - origin.y) / u)
    }
    end.y = max(end.y, H(end.x, end.z) + 0.46)
    cam.position.copy(end)
    cam.position.x += this.shake * sin(t * 93)
    cam.position.y += this.shake * cos(t * 98)
    cam.lookAt(origin)
  }
  update(dt: number, t: number) {
    this.gems.forEach((g, i) => {
      g.position.y = sites[i].y + 2.1 + 0.18 * sin(t * 2)
      g.rotation.y = t * 1.35
    })
    this.places.petals.forEach((g, i) => (g.visible = i < this.count))
    this.places.bell.rotation.x = this.bell ? sin(t * 6) * 0.34 : 0
    this.stop = down(this.stop, dt)
    if (this.mode === 'playing' && !this.stop) {
      this.elapsed += dt
      this.shake = down(this.shake, dt)
      this.move(dt, t)
      if (this.mode === 'playing') {
        this.interact()
        this.fight(dt, t)
      }
      this.ui.bars(this.player.hp, this.player.stamina, this.player.mana, this.count)
      this.ui.boss(this.awake ? (this.boss.hp / this.boss.life) * 100 : 0)
    }
    this.camera(t)
  }
}
