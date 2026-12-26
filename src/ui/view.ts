import type { Vector3, Camera } from 'three'
const icons = {
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  pause: '<path stroke-width="4" d="M8 6v12m8-12v12"/>',
  keyboard:
    '<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.2M9 9h.2M13 9h.2M17 9h.2M5 12h.2M9 12h.2M13 12h.2M17 12h.2M8 15h8"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  heart: '<path d="M12 21 3 12C-3 5 7 0 12 7 17 0 27 5 21 12Z" fill="currentColor"/>',
  bolt: '<path d="m14 2-11 12h7l-1 8 11-13h-7z" fill="currentColor"/>',
  drop: '<path d="M12 2Q-2 19 12 22Q26 19 12 2Z" fill="currentColor"/>',
  gem: '<path d="m12 1 7 10-7 12-7-12ZM5 11h14L12 15Z" fill="currentColor" fill-opacity=".36"/>',
}
const icon = (s: keyof typeof icons) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[s]}</svg>`
const lotus = `<svg class="lotus" viewBox="0 0 176 92" fill="none" stroke="currentColor" stroke-width="1.55">
 <g stroke="currentColor">
 <path d="M88 80Q60 64 88 26Q116 64 88 80Z" fill="#ffbc4240"/>
 <path d="M88 77Q74 63 88 41Q102 63 88 77" fill="currentColor"/>
 ${['', 'translate(176 0) scale(-1 1)']
   .map(
     (tr) => `<g transform="${tr}">
 <path d="M86 80Q55 74 54 39Q80 45 86 80ZM83 81Q53 87 31 57Q59 54 83 81Z" fill="#ffbe4126"/>
 <path d="M61 51 80 76 66 65ZM44 62 70 78 56 73Z" fill="currentColor" stroke="none"/>
 <path d="M76 84Q54 92 38 78Q44 73 51 75M71 85Q42 94 18 75L4 72 17 69" stroke-width="1.1"/>
 <path d="M51 49A38 38 0 0 1 84 19M45 48A44 44 0 0 1 78 15" stroke-width=".9"/>
 <path d="M39 47 28 38M55 19 50 12M68 12 66 7M45 29 39 24" stroke-width="1.4"/>
 <circle cx="33" cy="50" r="1.2"/><circle cx="25" cy="64" r="1.4"/>
 </g>`,
   )
   .join('')}
 <path fill="currentColor" d="M88 2 91 14 88 21 85 14Z"/>
 </g></svg>`
const controls = `<div class="keys">${[
  ['Move', 'WASD / Arrows'],
  ['Turn & aim', 'Move mouse'],
  ['Sprint', 'Shift'],
  ['Jump', 'Space'],
  ['Sword combo', 'F / Left click'],
  ['Lotus bolt', 'Q / Right click'],
  ['Interact', 'E'],
  ['Dodge', 'C / Tab'],
  ['Mute', 'M'],
  ['Pause & release mouse', 'Esc'],
]
  .map(([a, b]) => `<div>${a}<kbd>${b}</kbd></div>`)
  .join('')}</div>`
const get = (s: string) => document.getElementById(s)!
export type Mode = 'title' | 'controls' | 'playing' | 'paused' | 'victory' | 'defeat'
export class View {
  root = get('ui')
  constructor() {
    this.root.innerHTML = `
 <section id="title"><div class="logo">${lotus}<h1>MEGHNARA</h1><h2><i></i>The Lotus Shards<i></i></h2></div>
 <div class="actions"><button class="primary" id="play">Play</button>
 <button id="controls">${icon('keyboard')} Controls</button></div></section>
 <div id="tools"><div id="shards">${icon('gem').repeat(3)}<strong></strong></div>
 <button class="round" id="sound" aria-label="Mute">${icon('sound')}</button>
 <button class="round" id="full" aria-label="Toggle fullscreen">${icon('full')}</button>
 <button class="round" id="pause" aria-label="Pause">${icon('pause')}</button></div>
 <section id="hud">
 <div id="bars">${(['heart', 'bolt', 'drop'] as const).map((id) => `<div>${icon(id)}<span><b id="${id}"></b></span></div>`).join('')}</div>
 <div id="score"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z" fill="currentColor"/></svg>Score <strong>0</strong><small></small></div>
 <svg id="reticle" viewBox="-18 -18 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
 <path d="M0 -15v6 M0 15v-6 M-15 0h6 M15 0h-6"/>
 <path d="M0 -3L3 0 0 3 -3 0Z" stroke="none" fill="currentColor"/>
 </svg>
 <div id="compass"><em>➤</em> <span></span></div>
 <div id="notice"></div><div id="numbers"></div>
 <div id="boss">Shila-Bagh <span><b></b></span></div>
 <div id="prompt"></div>
 <div id="hints"><kbd>WASD</kbd> Move 　<kbd>Mouse</kbd> Aim 　<kbd>F</kbd> Slash 　<kbd>Q</kbd> Bolt 　<kbd>C</kbd> Dodge 　<kbd>Esc</kbd> Menu</div>
 <div id="hurt"></div></section>
 <section id="modal"><article>
 <button id="close" aria-label="Close">${icon('close')}</button>
 ${lotus}<h3></h3><div id="details"></div>
 <button class="primary" id="resume">Resume</button><button class="primary" id="again">Play Again</button>
 <button id="home">Title Screen</button></article></section>`
  }
  on(name: string, fn: () => void) {
    get(name).onclick = fn
  }
  sound(muted: boolean) {
    get('sound').innerHTML = icon(muted ? 'silent' : 'sound')
    get('sound').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
  }
  mode(mode: Mode, seconds = 0, count = 0, kills = 0, points = 0) {
    this.root.dataset.mode = mode
    if (mode === 'playing' || mode === 'title') return
    const result = mode === 'victory' || mode === 'defeat'
    get('modal').querySelector('h3')!.textContent = {
      controls: 'Controls',
      paused: 'Paused',
      victory: 'Victory',
      defeat: 'Defeat',
    }[mode]
    get('details').innerHTML = result
      ? `<p>${mode === 'victory' ? 'Shila-Bagh rests. Light returns to the valley.' : 'The river calls you back.'}</p>
   <div class="keys"><div>Score <kbd>${points.toLocaleString('en-US')}</kbd></div><div>Playtime <kbd>${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}</kbd></div>
   <div>Lotus Shards <kbd>${count} / 3</kbd></div><div>Spirits calmed <kbd>${kills}</kbd></div></div>`
      : (mode === 'paused' ? `<div class="total">Score · ${points.toLocaleString('en-US')}</div>` : '') +
        controls
  }
  points(score: number, bonus: number) {
    const el = get('score')
    el.querySelector('strong')!.textContent = score.toLocaleString('en-US')
    const popup = el.querySelector('small')!
    popup.getAnimations().forEach((animation) => animation.cancel())
    popup.textContent = bonus ? '+' + bonus : ''
    if (bonus)
      popup.animate(
        [
          { opacity: 1, transform: 'translateY(5px)' },
          { opacity: 1, offset: 0.68 },
          { opacity: 0, transform: 'translateY(-5px)' },
        ],
        1000,
      )
  }
  aim(focused: boolean) {
    get('reticle').classList.toggle('focused', focused)
  }
  bars(hp: number, stamina: number, mana: number, count: number) {
    ;[hp, stamina, mana].forEach((n, i) => {
      get(['heart', 'bolt', 'drop'][i]).style.width = Math.max(0, n) + '%'
    })
    get('shards')
      .querySelectorAll('svg')
      .forEach((s, i) => s.classList.toggle('active', i < count))
    const score = get('shards').querySelector('strong')!
    if (score.textContent !== count + '/3') score.textContent = count + '/3'
  }
  target(name: string, d: number, rotation: number) {
    const label = name + ' · ' + Math.ceil(d) + ' m'
    const compass = get('compass').querySelector('span')!
    if (compass.textContent !== label) compass.textContent = label
    get('compass').querySelector('em')!.style.transform = 'rotate(' + rotation + 'rad)'
  }
  boss(hp: number, exposed: boolean) {
    get('boss').classList.toggle('exposed', exposed)
    get('boss').classList.toggle('enraged', hp <= 50)
    get('boss').style.display = hp > 0 ? 'block' : 'none'
    get('boss').querySelector('b')!.style.width = hp + '%'
  }
  prompt(label: string, active: boolean) {
    const message = (active ? '[ E ]  ' : '') + label
    if (get('prompt').textContent !== message) get('prompt').textContent = message
  }
  notice(msg: string) {
    const el = get('notice')
    el.textContent = msg
    el.getAnimations().forEach((a) => a.cancel())
    if (msg)
      el.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
        { duration: 2700 },
      )
  }
  damage() {
    get('hurt').animate([{ opacity: 0.86 }, { opacity: 0 }], 360)
  }
  number(p: Vector3, cam: Camera, msg: string, color = '#ffdf87') {
    const s = p.clone().project(cam)
    if (s.z > 1) return
    const el = document.createElement('b')
    el.textContent = msg
    el.style.cssText = `top:${50 - s.y * 50}%;left:${50 + s.x * 50}%;color:${color}`
    get('numbers').append(el)
    el.animate(
      [{ transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-65px)' }],
      850,
    ).onfinish = () => el.remove()
  }
  clear() {
    this.points(0, 0)
    this.aim(false)
    this.notice('')
    get('numbers').replaceChildren()
    this.prompt('', false)
  }
}
