import type { Game } from '../game'
import { mobile } from './touch'
import { prefs, tr, num, difficulty, clock, costs, type Purchase } from '../journal'
import { counter, direction, objective } from './guidance'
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
const get = (s: string) => document.getElementById(s)!
export type Mode =
  'title' | 'controls' | 'playing' | 'paused' | 'victory' | 'defeat' | 'boatman' | 'shrine' | 'reset'
const controls = () => `<div class="keys">${[
  [tr('Move', 'চলুন'), tr('WASD / Arrows', 'WASD / তীর')],
  [tr('Turn & aim', 'ঘুরুন ও তাক করুন'), tr('Move mouse', 'মাউস নাড়ুন')],
  [tr('Sprint', 'দৌড়ান'), 'Shift'],
  [tr('Jump', 'লাফ দিন'), 'Space'],
  [tr('Sword combo', 'তলোয়ার'), tr('F / Left click', 'F / বাম ক্লিক')],
  [tr('Lotus bolt', 'পদ্মবাণ'), tr('Q / Right click', 'Q / ডান ক্লিক')],
  [tr('Interact / Board', 'কাজ / নৌকায় উঠুন'), 'E'],
  [tr('Dodge', 'ডিগবাজি'), 'C / Tab'],
  [tr('Heal / Shockwave', 'আরোগ্য / পদ্মতরঙ্গ'), 'H / R'],
  [tr('Mute / Photo', 'শব্দ / ছবি'), 'M / P'],
  [tr('Pause', 'বিরতি'), 'Esc'],
]
  .map(([a, b]) => `<div>${a}<kbd>${b}</kbd></div>`)
  .join('')}</div>
<p class="manual">${tr('Touch · Move with the stick, swipe to aim and tap the scene to leave photo mode.', 'স্পর্শ · জয়স্টিকে চলুন, আঙুল টেনে তাক করুন। ছবি তোলা শেষে পর্দায় টোকা দিন।')}</p>`
export class View {
  root = get('ui')
  touch?: () => void
  constructor() {
    this.root.innerHTML = `
 <button id="lang" class="chip"></button>
<section id="title"><button id="difficulty" class="chip"></button><span id="record"></span><button id="titleReset"></button><div class="logo">${lotus}<h1>MEGHNARA</h1><h2><i></i>The Lotus Shards<i></i></h2></div>
 <div class="actions"><button class="primary" id="play">Play</button>
 <button id="controls">${icon('keyboard')} Controls</button></div></section>
 <div id="tools"><div id="shards">${icon('gem').repeat(3)}<strong></strong></div>
 <button class="round" id="sound" aria-label="Mute">${icon('sound')}</button>
 <button class="round" id="full" aria-label="Toggle fullscreen">${icon('full')}</button>
 <button class="round" id="photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 7H7L9 4H15L17 7H22V20H2Z"/><circle cx="12" cy="13" r="4"/></svg></button>
 <button class="round" id="pause" aria-label="Pause">${icon('pause')}</button></div>
 <section id="hud">
 <div id="bars">${(['heart', 'bolt', 'drop'] as const).map((id) => `<div>${icon(id)}<span><b id="${id}"></b></span></div>`).join('')}</div>
 <div id="score"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z" fill="currentColor"/></svg><span id="scoreLabel"></span><strong>0</strong><small></small></div>
 <svg id="reticle" viewBox="-18 -18 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
 <path d="M0 -15v6 M0 15v-6 M-15 0h6 M15 0h-6"/>
 <path d="M0 -3L3 0 0 3 -3 0Z" stroke="none" fill="currentColor"/>
 </svg>
 <div id="compass"><em>➤</em> <span></span></div>
 <div id="stock"></div><div id="timer"></div><div id="guidance" role="status"></div>
 <canvas id="map" width="360" height="360"></canvas><div id="touch"><div id="stick"><i></i></div></div>
 <div id="notice"></div><div id="numbers"></div>
 <div id="boss">Shila-Bagh <span><b></b></span></div>
 <div id="prompt"></div>
 <div id="hints"></div>
 <div id="hurt"></div></section>
 <section id="modal"><article>
 <button id="close" aria-label="Close">${icon('close')}</button>
 ${lotus}<h3></h3><div id="details"></div>
 <button id="respawn" class="wide"></button><button id="confirm" class="wide"></button><button id="back" class="wide"></button>
 <button class="primary" id="resume">Resume</button><button class="primary" id="again">Play Again</button>
 <button id="home">Title Screen</button></article></section>`
  }
  on(name: string, fn: () => void) {
    get(name).onclick = fn
  }
  sound(muted: boolean) {
    get('sound').innerHTML = icon(muted ? 'silent' : 'sound')
    get('sound').setAttribute('aria-label', muted ? tr('Unmute', 'শব্দ চালু') : tr('Mute', 'শব্দ বন্ধ'))
  }
  mode(g: Game) {
    const mode = g.mode,
      bn = prefs.bn
    this.root.dataset.mode = mode
    document.documentElement.lang = bn ? 'bn' : 'en'
    document.title = tr('Meghnara · The Lotus Shards', 'মেঘনারা · পদ্মের খণ্ড')
    const label = (id: string, en: string, bn: string) => (get(id).textContent = tr(en, bn))
    label('lang', 'বাংলা', 'EN')
    document.querySelector('h1')!.textContent = tr('MEGHNARA', 'মেঘনারা')
    document.querySelector('h2')!.innerHTML = '<i></i>' + tr('The Lotus Shards', 'পদ্মের খণ্ড') + '<i></i>'
    get('play').textContent = g.journal.run ? tr('Continue', 'চালিয়ে যান') : tr('Play', 'খেলুন')
    get('controls').innerHTML = icon('keyboard') + tr('Controls', 'নিয়ন্ত্রণ')
    get('difficulty').textContent = difficulty() + ' ▾'
    get('difficulty').title = tr('Change difficulty', 'কঠিনতার মাত্রা বদলান')
    get('record').textContent = g.journal.best ? tr('Best ', 'সেরা সময় ') + clock(g.journal.best) : ''
    label('scoreLabel', 'Score', 'স্কোর')
    label('resume', 'Resume', 'ফিরে যান')
    label('home', 'Title Screen', 'মূল পর্দা')
    get('again').textContent =
      mode === 'defeat' ? tr('Restart Run', 'নতুন অভিযান') : tr('Play Again', 'আবার খেলুন')
    label('respawn', 'Respawn at Checkpoint', 'চেকপয়েন্টে ফিরুন')
    label('confirm', 'Reset Save', 'সেভ মুছুন')
    label('back', mode === 'reset' ? 'Cancel' : 'Return', mode === 'reset' ? 'বাতিল' : 'ফিরে যান')
    for (const [id, en, bn] of [
      ['full', 'Fullscreen', 'পূর্ণ পর্দা'],
      ['pause', 'Pause', 'বিরতি'],
      ['close', 'Close', 'বন্ধ করুন'],
      ['photo', 'Photo mode (P)', 'ছবি তুলুন (P)'],
    ]) {
      get(id).setAttribute('aria-label', tr(en, bn))
      get(id).title = tr(en, bn)
    }
    this.sound(prefs.muted)
    this.touch?.()
    get('hints').innerHTML = [
      ['WASD', tr('Move', 'চলুন')],
      [tr('Mouse', 'মাউস'), tr('Aim', 'নিশানা')],
      ['F', tr('Slash', 'কোপ')],
      ['Q', tr('Bolt', 'বাণ')],
      ['C', tr('Dodge', 'ডিগবাজি')],
      ['Esc', tr('Menu', 'মেনু')],
    ]
      .map(([key, text]) => `<kbd>${key}</kbd> ${text}`)
      .join('　')
    this.points(g.score, 0)
    this.notice('')
    this.hint(g.guidance.current ? g.guidance.message(g.guidance.current) : '')
    for (const [id, visible] of Object.entries({
      respawn: mode === 'defeat',
      confirm: mode === 'reset',
      back: ['boatman', 'shrine', 'reset'].includes(mode),
      home: ['paused', 'victory', 'defeat'].includes(mode),
      titleReset: g.journal.hasData,
    })) {
      get(id).hidden = !visible
    }
    label('titleReset', 'Reset Save', 'সেভ মুছুন')
    if (mode === 'playing' || mode === 'title') return
    const title = {
      controls: tr('Controls', 'নিয়ন্ত্রণ'),
      paused: tr('Paused', 'বিরতি'),
      victory: tr('Victory', 'বিজয়'),
      defeat: tr('Defeat', 'পরাজয়'),
      shrine: tr('Lotus Shrine', 'পদ্মবেদি'),
      boatman: tr('Old Boatman', 'বৃদ্ধ মাঝি'),
      reset: tr('Reset Save?', 'সেভ মুছবেন?'),
    }
    get('modal').querySelector('h3')!.textContent = title[mode]
    const total = tr('Score', 'স্কোর') + ' · ' + num(g.score)
    const toggle = (on: boolean) => (on ? tr('ON', 'চালু') : tr('OFF', 'বন্ধ'))
    const details = get('details')
    if (mode === 'controls') details.innerHTML = controls()
    if (mode === 'paused') {
      details.innerHTML = `<div class="total">${total} · ${clock(g.elapsed)}</div>
     <div class="settings"><button id="smart">${tr('Smart Hints', 'পরামর্শ')}: ${toggle(prefs.hints)}</button>
     <button id="rain">${tr('Rain', 'বৃষ্টি')}: ${toggle(prefs.rain)}</button>
     <button id="level">${difficulty()} ▾</button>
     <button id="keysHelp">${tr('Controls', 'নিয়ন্ত্রণ')}</button>
     <button id="camera">${tr('Photo mode', 'ছবি তুলুন')}</button><button id="reset">${tr('Reset Save', 'সেভ মুছুন')}</button></div>`
      this.on('smart', () => g.preference('hints'))
      this.on('rain', () => g.preference('rain'))
      this.on('level', () => g.preference('difficulty'))
      this.on('keysHelp', () => g.panel('controls'))
      this.on('camera', () => {
        g.setMode('playing')
        g.photoMode()
      })
      this.on('reset', () => g.panel('reset'))
    }
    if (mode === 'reset')
      details.textContent = tr(
        'Erase the checkpoint, upgrades, best time and all settings?',
        'চেকপয়েন্ট, উন্নতি, সেরা সময় ও সব সেটিংস মুছে ফেলবেন?',
      )
    if (mode === 'boatman') {
      const id = objective(g).id
      const stories = [
        tr(
          'The mangroves remember every oar. Follow the western planks and strike after the marsh spirits leap.',
          'ম্যানগ্রোভে আজও বৈঠার সুর বাজে। পশ্চিমের পাটাতন ধরে যাও। জলপিশাচ লাফ দেওয়ার পর আঘাত করো।',
        ),
        tr(
          'The bell has sung. Slip past the lantern fire and take the shard beneath the arch.',
          'ঘণ্টা বেজেছে। আলেয়ার আগুন এড়িয়ে খিলানের নিচে খণ্ডটি নাও।',
        ),
        tr(
          'Beyond the tea rows, clay giants guard a shard. Climb the winding steps and leave their red circles.',
          'চা বাগানের ওপারে মাটির দৈত্যরা পাহারা দেয়। আঁকাবাঁকা সিঁড়ি বেয়ে ওঠো, লাল বৃত্ত থেকে সরে যেয়ো।',
        ),
        tr(
          'Three petals wake the stone tiger. Enter from the south and jump its golden waves.',
          'তিন খণ্ডে জাগে শিলা-বাঘ। দক্ষিণ ফটক দিয়ে ঢোকো। সোনালি ঢেউ লাফিয়ে পার হও।',
        ),
      ]
      details.innerHTML = `<p>${id === 5 ? counter('bell') : stories[id]}</p><strong>${direction(g)}</strong>`
    }
    if (mode === 'shrine') {
      const labels = {
        blade: tr('Blade +5', 'তলোয়ার +৫'),
        health: tr('Max HP +20', 'সর্বোচ্চ স্বাস্থ্য +২০'),
        mana: tr('Max Mana +20', 'সর্বোচ্চ মানা +২০'),
        potions: tr('Healing Lotus +1', 'আরোগ্য পদ্ম +১'),
      }
      details.innerHTML = `<p>${tr('Gold petals', 'সোনালি পাপড়ি')} · ${num(g.pack.petals)}</p><div class="shop">${(Object.keys(labels) as Purchase[]).map((k) => `<button id="buy-${k}" ${g.pack.petals < costs[k] ? 'disabled' : ''}>${labels[k]} <kbd>${num(costs[k])} ${tr('petals', 'পাপড়ি')}</kbd></button>`).join('')}</div><p>${tr('Blade', 'তলোয়ার')} +${num(g.pack.blade * 5)} · ${tr('HP', 'স্বাস্থ্য')} ${num(g.maxHP)} · ${tr('Mana', 'মানা')} ${num(g.maxMana)} · ${tr('Lotuses', 'পদ্ম')} ${num(g.pack.potions)}</p>`
      for (const k of Object.keys(labels) as Purchase[]) this.on('buy-' + k, () => g.buy(k))
    }
    if (mode === 'victory' || mode === 'defeat') {
      const coach =
        mode === 'defeat' && prefs.hints
          ? `<p><strong>${tr('What to try next', 'পরের বার যা করবেন')}</strong><br>${counter(g.guidance.last ?? 'hp')}</p>`
          : ''
      details.innerHTML = `<div class="total">${total}</div>${coach}<div class="keys">
      <div>${tr('Playtime', 'সময়')}<kbd>${clock(g.elapsed)}</kbd></div>
      <div>${tr('Best time', 'সেরা সময়')}<kbd>${g.journal.best ? clock(g.journal.best) : '—'}</kbd></div>
      <div>${tr('Lotus Shards', 'পদ্মের খণ্ড')}<kbd>${num(g.count)} / ${num(3)}</kbd></div>
      <div>${tr('Spirits calmed', 'শান্ত আত্মা')}<kbd>${num(g.kills)}</kbd></div></div>`
    }
  }
  hint(text: string) {
    get('guidance').textContent = text
  }
  resources(g: Game) {
    const time = clock(g.elapsed)
    const ready =
      g.cooldown > 0
        ? num(Math.ceil(g.cooldown)) + tr('s', 'সে')
        : g.player.mana >= g.maxMana
          ? tr('Ready', 'প্রস্তুত')
          : num(Math.floor((g.player.mana / g.maxMana) * 100)) + '%'
    const inventory =
      tr('Petals', 'পাপড়ি') + ' ' + num(g.pack.petals) + ' · H ×' + num(g.pack.potions) + ' · R ' + ready
    for (const [k, value] of [
      ['timer', time],
      ['stock', inventory],
    ])
      if (get(k).textContent !== value) get(k).textContent = value
  }
  points(score: number, bonus: number) {
    const el = get('score')
    el.querySelector('strong')!.textContent = num(score)
    const popup = el.querySelector('small')!
    popup.getAnimations().forEach((animation) => animation.cancel())
    popup.textContent = bonus ? '+' + num(bonus) : ''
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
    if (score.textContent !== num(count) + '/' + num(3)) score.textContent = num(count) + '/' + num(3)
  }
  target(name: string, d: number, rotation: number) {
    const label = name + ' · ' + num(Math.ceil(d)) + tr(' m', ' মি')
    const compass = get('compass').querySelector('span')!
    if (compass.textContent !== label) compass.textContent = label
    get('compass').querySelector('em')!.style.transform = 'rotate(' + rotation + 'rad)'
  }
  boss(hp: number, exposed: boolean) {
    const name =
      (exposed ? tr('Exposed · ', 'উন্মুক্ত · ') : hp <= 50 ? tr('Enraged · ', 'ক্রুদ্ধ · ') : '') +
      tr('Shila-Bagh', 'শিলা-বাঘ')
    if (get('boss').firstChild!.textContent !== name) get('boss').firstChild!.textContent = name
    get('boss').classList.toggle('exposed', exposed)
    get('boss').classList.toggle('enraged', hp <= 50)
    get('boss').style.display = hp > 0 ? 'block' : 'none'
    get('boss').querySelector('b')!.style.width = hp + '%'
  }
  prompt(label: string, active: boolean) {
    const message = (active ? (mobile() ? tr('[ Use ]  ', '[ কাজ ]  ') : '[ E ]  ') : '') + label
    if (get('prompt').textContent !== message) get('prompt').textContent = message
  }
  notice(msg: string) {
    const el = get('notice')
    el.textContent = prefs.bn ? msg.replace(/[0-9]/g, (d) => num(+d)) : msg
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
    el.textContent = prefs.bn ? msg.replace(/[0-9]/g, (d) => num(+d)) : msg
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
