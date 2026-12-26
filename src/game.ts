import { Journal, prefs, region, tr, num, inventory, costs, type Purchase } from './journal'
import { Guidance, objective, type Attack } from './ui/guidance'
import { MiniMap } from './ui/map'
import { touchControls } from './ui/touch'
import { Fleet } from './world/fleet'
import { ghat, boatman, shrine } from './world/ghat'
import * as T from 'three'
import { Mouse } from './mouse'
import { Traveler } from './entities/player'
import { Spirit, names } from './entities/enemies'
import { Effects } from './entities/projectiles'
import { Sound } from './audio/sound'
import { View, type Mode } from './ui/view'
import { angle, clamp, cos, dir, dist, max, min, pi, sin, turn, v } from './utils/math'
import { cameraLimit, constrain } from './utils/collision'
import { ground, getTerrainHeight as H, surface } from './world/terrain'
import { gatePoint, sites, landmarks } from './world/landmarks'
import { glow, part } from './world/props'
import type { particles } from './world/particles'

type Places = ReturnType<typeof landmarks>
type FX = ReturnType<typeof particles>
const points = { slime: 100, wisp: 150, golem: 250, tiger: 1000, bell: 50, shard: 250 }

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
  score = 0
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
  journal = new Journal()
  pack = inventory()
  checkpoint = 0
  cooldown = 0
  secondWave = 0
  saveTimer = 0
  photo = false
  previous: Mode = 'title'
  stick = new T.Vector2()
  guidance: Guidance
  extras: ReturnType<typeof ghat>
  fleet: Fleet
  map: MiniMap
  mouse: Mouse
  constructor(
    public scene: T.Scene,
    public cam: T.PerspectiveCamera,
    public ui: View,
    public places: Places,
    public fx: FX,
    canvas: HTMLCanvasElement,
    boats: T.Group[],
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
    this.mouse = new Mouse(
      canvas,
      () => this.mode === 'playing',
      (dx, dy) => {
        this.yaw -= dx * 0.0038
        this.pitch = clamp(this.pitch + dy * 0.0031, -0.45, 1.08)
      },
      (button) => {
        if (this.photo) {
          this.photoMode()
          return
        }
        if (button === 0) this.queue = 0.28
        if (button === 2) this.boltQueue = 0.28
      },
      pause,
    )
    this.fleet = new Fleet(scene, boats)
    this.extras = ghat(scene)
    this.guidance = new Guidance(this)
    this.map = new MiniMap(document.getElementById('map') as HTMLCanvasElement)
    ui.touch = touchControls(this)
    ui.on('play', () => this.start(false, !!this.journal.run))
    ui.on('again', () => this.start())
    ui.on('respawn', () => this.start(false, true))
    for (const id of ['pause', 'resume', 'close', 'back']) ui.on(id, pause)
    ui.on('home', () => this.start(true))
    ui.on('controls', () => this.panel('controls'))
    ui.on('photo', () => this.photoMode())
    ui.on('titleReset', () => this.panel('reset'))
    ui.on('confirm', () => {
      this.journal.reset()
      if (this.audio.muted) this.audio.toggle()
      this.start(true)
    })
    ui.on('lang', () => this.preference('bn'))
    ui.on('difficulty', () => this.preference('difficulty'))
    ui.on('sound', () => this.preference('muted'))
    ui.on('full', async () => {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen().catch(() => {})
    })
    if (!document.fullscreenEnabled) document.getElementById('full')!.hidden = true
    window.addEventListener('keydown', (e) => {
      this.audio.unlock()
      if (e.code === 'Escape' && !e.repeat) {
        pause()
        return
      }
      if (this.mode !== 'playing') return
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
        e.preventDefault()
      if (!e.repeat) this.press(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      if (this.mode === 'playing') pause()
    })
    window.addEventListener('pagehide', () => {
      if (this.mode === 'playing') this.journal.save(this)
    })
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true })
    if (prefs.muted) this.audio.toggle()
    this.scaleEnemies()
    this.ui.mode(this)
  }
  press(k: string) {
    if (this.mode !== 'playing') return
    if (k === 'KeyP') {
      this.photoMode()
      return
    }
    if (this.photo) return
    this.keys.add(k)
    if (k === 'KeyM') this.preference('muted')
    if (k === 'KeyE') this.use = true
    if (k === 'KeyH') this.heal()
    if (this.fleet.riding) return
    if (k === 'KeyR') this.ultimate()
    if (k === 'Space') this.player.buffer = 0.16
    if (k === 'KeyF') this.queue = 0.25
    if (k === 'KeyQ') this.boltQueue = 0.25
    if (k === 'Tab' || k === 'KeyC') this.roll()
  }
  photoMode() {
    this.photo = !this.photo
    this.keys.clear()
    this.use = false
    this.ui.root.dataset.photo = String(this.photo)
  }
  preference(key: keyof typeof prefs) {
    if (key === 'difficulty') {
      prefs.difficulty = (prefs.difficulty + 1) % 3
      this.scaleEnemies()
    } else prefs[key] = !prefs[key]
    if (key === 'muted') this.audio.toggle()
    if (key === 'hints') this.guidance.reset(true)
    this.journal.write()
    this.ui.mode(this)
  }
  scaleEnemies() {
    for (const e of this.enemies) {
      const ratio = e.hp / e.life
      e.life = Math.round(e.baseLife * [0.72, 1, 1.36][prefs.difficulty])
      e.hp = ratio ? Math.max(1, Math.round(ratio * e.life)) : 0
    }
  }
  panel(mode: Mode) {
    this.previous = this.mode
    this.setMode(mode)
  }
  setMode(m: Mode) {
    if (this.photo) this.photoMode()
    if (this.mode === 'playing' && m !== 'victory' && m !== 'title') this.journal.save(this)
    this.mode = m
    this.ui.mode(this)
    this.keys.clear()
    this.stick.set(0, 0)
    if (m === 'playing') this.mouse.capture()
    else this.mouse.clear()
    this.use = false
    this.queue = this.boltQueue = 0
    ;(document.activeElement as HTMLElement)?.blur()
  }
  pause() {
    if (this.mode === 'playing') this.setMode('paused')
    else if (this.mode === 'paused') this.setMode('playing')
    else if (this.mode === 'controls' || this.mode === 'reset') this.setMode(this.previous)
    else if (this.mode === 'boatman' || this.mode === 'shrine') this.setMode('playing')
  }
  start(title = false, resume = false) {
    this.player.reset()
    this.player.root.visible = this.player.blob.visible = !title
    this.enemies.forEach((e) => e.reset())
    this.scaleEnemies()
    this.gems.forEach((g) => (g.visible = true))
    this.visited.clear()
    this.fx.clear()
    this.shots.clear()
    this.ui.clear()
    this.extras.clear()
    this.fleet.reset()
    this.pack = inventory()
    this.checkpoint = this.cooldown = this.secondWave = this.saveTimer = 0
    this.count = this.elapsed = this.kills = this.score = this.stop = this.shake = 0
    this.yaw = pi + 0.117
    this.pitch = 0.14
    this.awake = this.bell = this.exhausted = false
    if (resume) this.journal.restore(this)
    this.guidance.reset()
    this.open(this.places.puzzle, this.bell)
    this.open(this.places.gate, this.count === 3)
    this.setMode(title ? 'title' : 'playing')
    if (!title) {
      this.journal.save(this)
      this.audio.play('visit')
      this.ui.notice(resume ? tr('Checkpoint restored', 'চেকপয়েন্টে ফিরেছেন') : region(4))
    }
  }
  get maxHP() {
    return 100 + this.pack.health * 20
  }
  get maxMana() {
    return 100 + this.pack.mana * 20
  }
  buy(k: Purchase) {
    if (this.mode !== 'shrine' || this.pack.petals < costs[k]) return
    this.pack.petals -= costs[k]
    this.pack[k]++
    if (k === 'health') this.player.hp += 20
    if (k === 'mana') this.player.mana += 20
    this.journal.save(this)
    this.audio.play('ring')
    this.ui.mode(this)
  }
  heal() {
    if (!this.pack.potions) {
      this.ui.notice(tr('Refill at the Lotus Shrine', 'পদ্মবেদি থেকে ওষুধ নিন'))
      return
    }
    if (this.player.hp >= this.maxHP) {
      this.ui.notice(tr('Full health', 'স্বাস্থ্য পূর্ণ'))
      return
    }
    this.pack.potions--
    this.player.hp = min(this.maxHP, this.player.hp + 50)
    this.fx.burst(aim(this.player.p), 0x68ffae, 26)
    this.audio.play('ring')
    this.journal.save(this)
  }
  ultimate() {
    const a = this.player
    if (this.cooldown > 0) {
      this.ui.notice(tr('Recharging', 'প্রস্তুত হচ্ছে') + ' · ' + num(Math.ceil(this.cooldown)))
      return
    }
    if (a.mana < this.maxMana) {
      this.ui.notice(tr('Fill Mana to unleash the wave', 'তরঙ্গ ছাড়তে মানা পূর্ণ করুন'))
      return
    }
    a.mana = 0
    this.cooldown = 18
    this.extras.burst(a.p)
    this.audio.play('shard')
    this.shake = 0.19
    this.fx.burst(aim(a.p), 0xffdd4b, 60)
    for (const e of this.enemies) {
      if (!e.root.visible || dist(e.p, a.p) > 10 || (!this.bell && e.kind === 'wisp')) continue
      this.hit(e, 58, true)
      e.impulse.copy(dir(angle(a.p, e.p), e === this.boss ? 17 : 31))
    }
    if (this.mode === 'playing') this.journal.save(this)
  }
  ringBell() {
    if (this.bell) return
    this.open(this.places.puzzle, true)
    this.bell = true
    this.award(points.bell)
    this.audio.play('bell')
    this.fx.burst(this.places.bell.position, 0xffdb75, 37)
    this.ui.notice(tr('Panam arch opened', 'পানামের ফটক খুলেছে'))
    this.checkpoint = 5
    this.guidance.progress()
    this.journal.save(this)
  }
  open(group: Places['gate'], open: boolean) {
    group.door.visible = !open
    for (const b of group.walls) b.disabled = open
  }
  movement() {
    const k = (a: string, b: string) => +(this.keys.has(a) || this.keys.has(b))
    const move = dir(this.yaw, k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'))
      .add(dir(this.yaw - pi / 2, k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft')))
      .add(dir(this.yaw, this.stick.y))
      .add(dir(this.yaw - pi / 2, this.stick.x))
    return move.clampLength(0, 1)
  }
  roll() {
    const a = this.player
    if (a.stamina < 18) this.guidance.show('stamina')
    if (this.stop || a.roll || a.stamina < 18 || !a.grounded) return
    a.stamina -= 18
    a.invulnerable = 0.51
    a.roll = 0.46
    a.strike = 0
    a.rollDir.copy(this.movement())
    if (!a.rollDir.lengthSq()) a.rollDir.copy(dir(this.yaw))
    this.audio.play('roll')
  }
  award(amount: number) {
    this.score += amount
    this.ui.points(this.score, amount)
  }
  hit(e: Spirit, damage: number, heavy = false) {
    if (e.hp <= 0 || this.mode !== 'playing') return
    const b = e === this.boss
    if (b) damage = e.state === 'stun' ? damage * 2 : Math.round(damage * 0.7)
    damage = min(e.hp, damage)
    const wasAngry = e.enraged
    e.hp -= damage
    this.award(damage + (e.hp === 0 ? points[e.kind] : 0))
    if (b && !wasAngry && e.enraged && e.hp > 0) {
      this.audio.play('roar')
      this.fx.burst(aim(e.p, 2), 0xff4014, 42)
      this.ui.notice(tr('Shila-Bagh enraged', 'শিলা-বাঘ ক্রুদ্ধ'))
      this.guidance.show('phase')
    }
    e.flash = 0.105
    const p = aim(e.p, b ? 2 : 1)
    this.fx.burst(p, b ? 0xffca5a : 0xff8742, heavy ? 24 : 10)
    this.audio.play('hit')
    this.ui.number(p, this.cam, num(damage))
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
      this.journal.finish(this.elapsed)
      this.setMode('victory')
    } else {
      this.shots.heal(e.p)
      this.extras.drop(this.enemies.indexOf(e), e.p)
      this.guidance.progress()
      this.journal.save(this)
    }
  }
  hurt(from: T.Vector3, amount: number, type: Attack) {
    const a = this.player
    if (a.invulnerable > 0 || this.mode !== 'playing') return
    amount = Math.round(amount * [0.65, 1, 1.42][prefs.difficulty])
    const previous = a.hp
    a.hp = max(0, a.hp - amount)
    this.guidance.hit(type)
    if (previous >= this.maxHP * 0.3 && a.hp < this.maxHP * 0.3) this.guidance.show('hp')
    a.invulnerable = 0.83
    a.impulse.copy(dir(angle(from, a.p), 6))
    this.shake = 0.21
    this.audio.play('hurt')
    this.fx.burst(aim(a.p), 0xff8951)
    this.ui.damage()
    this.ui.number(aim(a.p, 2.31), this.cam, '−' + amount, '#ff9267')
    if (a.hp <= 0) this.setMode('defeat')
  }
  // Cast from the shoulder to the point beneath the center of the screen.
  // Only assist if the reticle actually covers the spirit.
  aimTarget() {
    const cam = this.cam
    const ray = cam.getWorldDirection(v())
    const eye = cam.position
    const forward = this.player.p.clone().sub(eye).dot(ray)
    let depth = forward + 27
    let target: T.Vector3 | undefined
    for (const e of this.enemies) {
      if (!e.root.visible || (e.kind === 'wisp' && !this.bell)) continue
      const center = aim(e.p, e.kind === 'slime' ? 0.7 : e === this.boss ? 1.9 : 1.62)
      const along = center.clone().sub(eye).dot(ray)
      if (along <= forward || along >= depth || cos(angle(this.player.p, e.p) - this.yaw) <= 0) continue
      const at = eye.clone().addScaledVector(ray, along)
      if (dist(at, center) > e.radius + 0.28 || Math.abs(at.y - center.y) > e.radius + 0.55) continue
      depth = along
      target = center
    }
    const at = v()
    for (let d = forward + 0.5; d < depth; d += 0.5) {
      at.copy(eye).addScaledVector(ray, d)
      if (at.y <= H(at.x, at.z)) return { point: at, focused: false }
    }
    return { point: target ?? at.copy(eye).addScaledVector(ray, depth), focused: !!target }
  }
  attacks(t: number) {
    const a = this.player
    if (a.roll || a.strike > 0 || a.cast > 0.18) return
    const slash = this.queue > 0 || this.mouse.slash || this.keys.has('KeyF')
    const bolt = this.boltQueue > 0 || this.mouse.bolt || this.keys.has('KeyQ')
    if (bolt && a.mana < 14) this.guidance.show('mana')
    if ((slash || bolt) && this.count < 3 && dist(a.p, gatePoint) < 7) this.guidance.show('gate')
    if ((slash || bolt) && !this.bell && dist(a.p, v(42, 0, 7)) < 8) this.guidance.show('bell')
    if (!slash && !(bolt && a.cast === 0 && a.mana >= 14)) return
    if (slash) {
      this.queue = 0
      a.combo = a.chain > 0 ? (a.combo % 3) + 1 : 1
      a.chain = 0.84
      const heavy = a.combo === 3
      a.strike = heavy ? 0.41 : 0.3
      this.audio.play('slash')
      const bell = this.places.bell.position
      if (!this.bell && dist(a.p, bell) < 3.65 && cos(angle(a.p, bell) - this.yaw) > 0.05) this.ringBell()
      for (const e of this.enemies) {
        if (!e.root.visible || (e.kind === 'wisp' && !this.bell)) continue
        if (dist(e.p, a.p) > (heavy ? 3.15 : 2.65) + e.radius || Math.abs(e.p.y - a.p.y) > 3) continue
        if (cos(angle(a.p, e.p) - this.yaw) > 0.08) {
          this.hit(e, (heavy ? 29 : 16) + 5 * this.pack.blade, heavy)
          a.mana = min(this.maxMana, a.mana + 9)
        }
      }
    } else {
      this.boltQueue = 0
      a.mana -= 14
      a.cast = 0.37
      const p = aim(a.p, 1.38)
      this.camera(t)
      this.shots.fire(p, this.aimTarget().point, true)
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
    if (moving && this.exhausted && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')))
      this.guidance.show('stamina')
    a.mana = min(this.maxMana, a.mana + dt * 7)
    if (a.buffer && a.coyote && !a.roll) {
      a.grounded = false
      a.vy = 9.28
      a.buffer = a.coyote = 0
      this.audio.play('jump')
    }
    if (a.roll) move.copy(a.rollDir)
    // Strafing and backpedaling preserve aim. Rolls follow their travel direction.
    a.root.rotation.y = a.roll ? Math.atan2(a.rollDir.x, a.rollDir.z) : this.yaw
    this.attacks(t)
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
        this.ui.notice(region(i))
        this.visited.add(i)
        this.audio.play('visit')
      }
    }
    const boat = this.fleet.nearby(p)
    if (dist(p, boatman) < 2.8 || dist(p, shrine) < 2.8) {
      const talk = dist(p, boatman) < 2.8
      label = talk
        ? tr('Talk to boatman', 'মাঝির সঙ্গে কথা বলুন')
        : tr('Upgrade at shrine', 'পদ্মবেদিতে উন্নতি করুন')
      active = true
      if (this.use) {
        this.checkpoint = 0
        this.setMode(talk ? 'boatman' : 'shrine')
        return
      }
    } else if (boat) {
      label = tr('Board nouka', 'নৌকায় উঠুন')
      active = true
      if (this.use) {
        this.use = false
        this.fleet.board(this, boat)
        return
      }
    } else if (!this.bell && dist(this.places.bell.position, p) < 3.8) {
      label = tr('Ring brass bell', 'ঘণ্টা বাজান')
      active = true
      if (this.use) this.ringBell()
    }
    this.gems.forEach((g, i) => {
      if (!g.visible || dist(p, g.position) > 3.6 || (i === 1 && !this.bell)) return
      const guard = this.enemies.slice(i * 2, i * 2 + 2).find((e) => e.hp > 0)
      if (guard) {
        label = tr('Calm the ' + names[guard.kind], ['জলপিশাচ', 'আলেয়া', 'মাটির রাক্ষস'][i] + ' শান্ত করুন')
        return
      }
      label = tr('Collect Lotus Shard', 'পদ্মের খণ্ড নিন')
      active = true
      if (this.use) {
        this.count++
        this.award(points.shard)
        g.visible = false
        this.audio.play('shard')
        this.fx.burst(g.position, 0x70fff2, 45)
        a.hp = min(this.maxHP, a.hp + 24)
        a.mana = this.maxMana
        if (this.count === 3) this.open(this.places.gate, true)
        this.ui.notice(
          this.count === 3
            ? tr('Maha-Mandir unsealed', 'মহামন্দির খুলেছে')
            : tr('Lotus Shard', 'পদ্মের খণ্ড') + ' · ' + num(this.count) + ' / ' + num(3),
        )
        this.checkpoint = this.count === 3 ? 4 : i + 1
        this.guidance.progress()
        this.journal.save(this)
      }
    })
    if (dist(p, gatePoint) < 5 && this.count < 3)
      label = tr('Seal', 'সিলমোহর') + ' · ' + num(this.count) + ' / ' + num(3)
    if (this.count === 3 && !this.awake && dist(p, arena) < 14.25 && Math.abs(p.x) < 3.34 && p.z > -22) {
      this.awake = true
      this.boss.show(true)
      this.boss.change('chase')
      this.guidance.progress()
      this.audio.play('roar')
      this.ui.notice(tr('Shila-Bagh awakens', 'জেগেছে শিলা-বাঘ'))
    }
    for (const h of this.shots.hearts)
      if (h.visible && dist(p, h.position) < 1.75 && a.hp < this.maxHP) {
        h.visible = false
        this.audio.play('ring')
        this.ui.number(aim(p, 2), this.cam, '+' + min(22, this.maxHP - a.hp), '#88ffad')
        a.hp = min(this.maxHP, a.hp + 22)
      }
    for (const drop of this.extras.drops)
      if (drop.visible && dist(p, drop.position) < 2.7) {
        drop.visible = false
        this.audio.play('ring')
        this.pack.petals += 2
        this.ui.number(aim(p, 2), this.cam, tr('+2 petals', '+২ পাপড়ি'))
        this.journal.save(this)
      }
    this.ui.prompt(label, active)
    this.use = false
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
    const angry = e.enraged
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
      if (d < 15) e.change('chase')
      else if (d < 42) towards(e.home.clone().add(dir(t * 0.55 + e.home.z, 1.5)), 0.88)
    } else if (e.state === 'chase') {
      if (d > (b ? 11.5 : w ? 12 : g ? 3.4 : 5.7)) towards(a.p, e.speed * (angry ? 1.48 : 1))
      else {
        e.root.rotation.y = angle(p, a.p)
        e.goal.copy(a.p)
        if (b && d < 1.5) e.goal.addScaledVector(dir(e.root.rotation.y), 2.78)
        e.change('wind', g ? 0.94 : b ? (angry ? 0.52 : 0.72) : w ? 0.78 : 0.57)
        if (w) this.audio.play('ring')
        if (b) this.audio.play('roar')
      }
    } else if (e.state === 'wind' && !e.timer) {
      if (w) {
        if (++e.attacks % 2 === 0) this.shots.volley(aim(p, 1.62), aim(e.goal))
        else this.shots.fire(aim(p, 1.62), aim(e.goal), false)
        e.change('rest', 1.25)
      } else if (g) {
        this.fx.burst(aim(p, 0.29), 0xff7b35, 32)
        this.audio.play('hit')
        if (d <= 4.1 && a.p.y - p.y < 1.35) this.hurt(p, 28, 'slam')
        this.shake = 0.13
        e.change('rest', 1.22)
      } else {
        if (angry && d > 4) this.shots.volley(aim(p, 1.65), aim(e.goal), true)
        e.start.copy(p)
        e.change('leap', b ? 0.51 : 0.45)
      }
    } else if (e.state === 'leap') {
      const u = 1 - e.timer / (b ? 0.51 : 0.45)
      p.copy(e.start).lerp(e.goal, u)
      p.y = H(p.x, p.z) + (b ? 2 : 1.12) * sin(pi * u)
      if (dist(a.p, p) < (b ? 2.55 : 1.44) && u > 0.43 && a.p.y - p.y < 1.22)
        this.hurt(e.start, angry ? 31 : b ? 25 : 15, b ? 'pounce' : 'lunge')
      if (e.timer === 0) {
        this.fx.burst(aim(p, 0.28), b ? 0xffb22c : 0x56ff99, b ? 30 : 12)
        if (b) {
          this.shake = 0.14
          if (++e.attacks >= (angry ? 3 : 2)) {
            e.attacks = 0
            const wave = this.shots
            wave.radius = 0.4
            wave.ripple.visible = true
            wave.ripple.position.copy(aim(p, 0.32))
            e.change('stun', angry ? 1.85 : 2.35)
            this.audio.play('roar')
            this.ui.notice(tr('Runes exposed', 'চিহ্ন উন্মুক্ত'))
            if (angry) {
              this.secondWave = 1.14
              this.guidance.show('phase')
            }
          } else e.change('rest', angry ? 0.22 : 0.58)
        } else e.change('rest', 0.95)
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
    if (this.secondWave > 0) {
      this.secondWave = down(this.secondWave, dt)
      if (!this.secondWave) {
        s.echo.position.copy(s.ripple.position)
        s.echo.visible = true
        s.echoRadius = 0.4
        this.audio.play('roar')
        this.shake = 0.12
      }
    }
    for (const echo of [false, true]) {
      const ring = echo ? s.echo : s.ripple
      if (!ring.visible) continue
      const key = echo ? 'echoRadius' : 'radius'
      const r = (s[key] += dt * (this.boss.enraged ? 10.5 : 8.8))
      ring.scale.setScalar(r)
      if (Math.abs(dist(ring.position, a.p) - r) < 0.5 && a.p.y < 9.53) this.hurt(ring.position, 22, 'roar')
      if (r > 25) ring.visible = false
    }
    s.update(dt, t, (p, friendly, fireball) => {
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
        this.hurt(p, 17, fireball ? 'fire' : 'orb')
        this.fx.burst(p, 0xff7522)
        return true
      }
      return false
    })
  }
  camera(t: number) {
    const cam = this.cam
    if (
      this.mode === 'title' ||
      ((this.mode === 'controls' || this.mode === 'reset') && this.previous === 'title')
    ) {
      const narrow = clamp((1.42 - cam.aspect) * 0.19, 0, 0.19)
      cam.position.set(-4 + sin(t * 0.092) * 0.35, 3.4, 41.65)
      cam.rotation.set(0.177, 0.253 + 0.011 * sin(t * 0.092) - narrow, 0, 'YXZ')
      return
    }
    const boat = this.fleet.riding
    const origin = boat ? aim(boat.position, 1.6) : aim(this.player.p, 2.35)
    const distance = boat ? 12.5 : this.distance
    const shoulder = dir(this.yaw - pi / 2, min(1.08, cam.aspect * 1.1))
    const pivot = cameraLimit(origin, shoulder)
    const delta = dir(this.yaw, -distance * cos(this.pitch))
    delta.y = distance * sin(this.pitch)
    const end = cameraLimit(pivot, delta)
    // Lift the boom over ridges as well as pulling it in around colliders.
    for (let i = 2; i < 10; i++) {
      const u = i / 10
      const h = H(pivot.x + (end.x - pivot.x) * u, pivot.z + (end.z - pivot.z) * u)
      end.y = max(end.y, origin.y + (h + 0.24 - origin.y) / u)
    }
    end.y = max(end.y, H(end.x, end.z) + 0.46)
    cam.position.copy(end)
    cam.position.x += this.shake * sin(t * 93)
    cam.position.y += this.shake * cos(t * 98)
    cam.lookAt(pivot)
  }
  update(dt: number, t: number) {
    this.gems.forEach((g, i) => {
      g.position.y = sites[i].y + 2.1 + 0.18 * sin(t * 2)
      g.rotation.y = t * 1.35
    })
    this.places.petals.forEach((g, i) => (g.visible = i < this.count))
    this.places.bell.rotation.x = this.bell ? sin(t * 6) * 0.34 : 0
    if (this.photo) {
      this.camera(t)
      return
    }
    this.stop = down(this.stop, dt)
    this.extras.animate(t, this.mode === 'playing' ? dt : 0)
    if (this.mode === 'playing' && !this.stop) {
      this.elapsed += dt
      this.shake = down(this.shake, dt)
      this.cooldown = down(this.cooldown, dt)
      const before = this.player.p.clone()
      if (this.fleet.riding) this.fleet.tick(this, dt, t)
      else {
        this.move(dt, t)
        if (this.mode === 'playing') this.interact()
      }
      if (this.mode !== 'playing') return
      this.guidance.tick(dt, before, this.movement().lengthSq() > 0.1)
      this.fight(dt, t)
      if (this.mode !== 'playing') return
      this.ui.root.dataset.riding = String(!!this.fleet.riding)
      const { id, point } = objective(this)
      this.ui.target(region(id), dist(this.player.p, point), this.yaw - angle(this.player.p, point) - pi / 2)
      this.map.update(this)
      this.ui.resources(this)
      this.saveTimer += dt
      if (this.saveTimer >= 4) {
        this.journal.save(this)
        this.saveTimer = 0
      }
      this.ui.bars(
        (this.player.hp * 100) / this.maxHP,
        this.player.stamina,
        (this.player.mana * 100) / this.maxMana,
        this.count,
      )
      this.ui.boss(this.awake ? (this.boss.hp / this.boss.life) * 100 : 0, this.boss.state === 'stun')
    }
    this.camera(t)
    if (this.mode === 'playing') this.ui.aim(this.aimTarget().focused)
  }
}
