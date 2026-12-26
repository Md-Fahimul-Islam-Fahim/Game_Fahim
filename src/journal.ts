import type { Game } from './game'
import { ground } from './world/terrain'

export const defaults = { bn: false, hints: true, rain: false, muted: false, difficulty: 1 }
export const prefs = { ...defaults }
const slot = 'meghnara.v1'
export const tr = (en: string, bn: string) => (prefs.bn ? bn : en)
export const num = (n: number) => n.toLocaleString(prefs.bn ? 'bn-BD' : 'en-US')
export function clock(seconds: number) {
  const pad = (s: number) => num(Math.floor(s)).padStart(2, tr('0', '০'))
  return pad(seconds / 60) + ':' + pad(seconds % 60)
}
export const difficulty = () =>
  [tr('Easy', 'সহজ'), tr('Normal', 'স্বাভাবিক'), tr('Hard', 'কঠিন')][prefs.difficulty]
export const region = (i: number) =>
  [
    tr('Sundar Grove', 'সুন্দর বন'),
    tr('Panam Bridge', 'পানাম সেতু'),
    tr('Nilgiri Ridge', 'নীলগিরি পাহাড়'),
    tr('Maha-Mandir', 'মহামন্দির'),
    tr('Bot-Gach Ghat', 'বটগাছ ঘাট'),
    tr('Brass Bell', 'পিতলের ঘণ্টা'),
    tr('Shila-Bagh', 'শিলা-বাঘ'),
  ][i]
export const inventory = () => ({ petals: 0, potions: 2, blade: 0, health: 0, mana: 0 })
export type Purchase = keyof Omit<ReturnType<typeof inventory>, 'petals'>
export const costs = { blade: 3, health: 2, mana: 2, potions: 1 }
export const checkpoints = [
  [0, 46],
  [-44, 11],
  [42, 3],
  [-38, -38],
  [0, -14],
  [41, 11],
]
interface Save {
  taken: boolean[]
  bell: boolean
  checkpoint: number
  elapsed: number
  score: number
  pack: ReturnType<typeof inventory>
  enemies: number[]
  drops: (number[] | null)[]
  cooldown: number
}

// Ignore incomplete or damaged slots while retaining any usable settings.
function validRun(s: Save) {
  const positive = (v: number) => Number.isFinite(v) && v >= 0
  return (
    Number.isInteger(s.checkpoint) &&
    !!checkpoints[s.checkpoint] &&
    [s.elapsed, s.score, s.cooldown].every(positive) &&
    typeof s.bell === 'boolean' &&
    Array.isArray(s.taken) &&
    s.taken.length === 3 &&
    s.taken.every((v) => typeof v === 'boolean') &&
    Array.isArray(s.enemies) &&
    s.enemies.length === 6 &&
    s.enemies.every((h) => positive(h) && h <= 1) &&
    Array.isArray(s.drops) &&
    s.drops.length === 6 &&
    s.drops.every((d) => d === null || (Array.isArray(d) && d.length === 2 && d.every(Number.isFinite))) &&
    s.pack &&
    (Object.keys(inventory()) as (keyof typeof s.pack)[]).every(
      (k) => positive(s.pack[k]) && Number.isInteger(s.pack[k]),
    )
  )
}

export class Journal {
  run?: Save
  best = 0
  get hasData() {
    return (
      !!this.run ||
      !!this.best ||
      (Object.keys(defaults) as (keyof typeof prefs)[]).some((k) => prefs[k] !== defaults[k])
    )
  }
  constructor() {
    try {
      const data = JSON.parse(localStorage.getItem(slot) ?? 'null')
      if (!data) return
      for (const k of ['bn', 'hints', 'rain', 'muted'] as const)
        if (typeof data.prefs?.[k] === 'boolean') prefs[k] = data.prefs[k]
      if ([0, 1, 2].includes(data.prefs?.difficulty)) prefs.difficulty = data.prefs.difficulty
      if (Number.isFinite(data.best) && data.best > 0) this.best = data.best
      const s = data.run
      if (s && validRun(s)) this.run = s
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
  }
  write() {
    try {
      localStorage.setItem(slot, JSON.stringify({ prefs, run: this.run, best: this.best }))
    } catch {
      /* Keep this session playable. */
    }
  }
  save(g: Game) {
    // The arena always restarts at the entrance. Don't award the same boss damage twice.
    this.run = {
      taken: g.gems.map((gem) => !gem.visible),
      bell: g.bell,
      checkpoint: g.checkpoint,
      elapsed: g.elapsed,
      score: g.score - (g.awake ? g.boss.life - g.boss.hp : 0),
      pack: { ...g.pack },
      enemies: g.enemies.slice(0, 6).map((e) => e.hp / e.life),
      cooldown: g.cooldown,
      drops: g.extras.drops.map((d) => (d.visible ? [d.position.x, d.position.z] : null)),
    }
    this.write()
  }
  restore(g: Game) {
    const s = this.run
    if (!s) return
    g.checkpoint = s.checkpoint
    const [x, z] = checkpoints[s.checkpoint]
    g.player.p.copy(ground(x, z, 0.08))
    g.elapsed = s.elapsed
    g.score = s.score
    g.cooldown = s.cooldown
    g.pack = { ...s.pack }
    g.player.hp = g.maxHP
    g.player.mana = g.maxMana
    s.taken.forEach((taken, i) => (g.gems[i].visible = !taken))
    g.count = s.taken.filter(Boolean).length
    g.bell = s.bell
    s.enemies.forEach((ratio, i) => {
      const e = g.enemies[i]
      e.hp = Math.round(ratio * e.life)
      if (!e.hp) {
        e.show(false)
        g.kills++
      }
      const loc = s.drops[i]
      if (loc) g.extras.drop(i, ground(loc[0], loc[1]))
    })
    g.ui.points(g.score, 0)
  }
  finish(seconds: number) {
    if (!this.best || seconds < this.best) this.best = seconds
    this.run = undefined
    this.write()
  }
  reset() {
    this.run = undefined
    this.best = 0
    Object.assign(prefs, defaults)
    try {
      localStorage.removeItem(slot)
    } catch {
      /* memory-only session */
    }
  }
}
