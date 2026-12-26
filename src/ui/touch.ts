import type { Game } from '../game'
import { tr } from '../journal'
export const mobile = () => matchMedia('(pointer:coarse), (max-width:780px)').matches
export function touchControls(g: Game) {
  const pad = document.getElementById('touch')!
  const stick = document.getElementById('stick')!
  let active: number | undefined
  const move = (e: PointerEvent) => {
    if (active !== e.pointerId) return
    const r = stick.getBoundingClientRect()
    g.stick
      .set(
        (e.clientX - r.left - r.width / 2) / (r.width * 0.38),
        (r.top + r.height / 2 - e.clientY) / (r.height * 0.38),
      )
      .clampLength(0, 1)
    stick.style.setProperty('--x', g.stick.x * 34 + '%')
    stick.style.setProperty('--y', -g.stick.y * 34 + '%')
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    active = e.pointerId
    move(e)
  }
  stick.onpointermove = move
  stick.onlostpointercapture = () => {
    active = undefined
    g.stick.set(0, 0)
    stick.style.removeProperty('--x')
    stick.style.removeProperty('--y')
  }
  const actions = [
    ['KeyH', 'Heal', 'ওষুধ'],
    ['KeyR', 'Burst', 'তরঙ্গ'],
    ['KeyE', 'Use', 'কাজ'],
    ['Space', 'Jump', 'লাফ'],
    ['KeyC', 'Roll', 'ডিগবাজি'],
    ['KeyQ', 'Bolt', 'বাণ'],
    ['KeyF', 'Slash', 'কোপ'],
  ]
  const buttons = actions.map(([key, en, bn]) => {
    const b = document.createElement('button')
    b.dataset.key = key
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      g.press(key)
    }
    b.onlostpointercapture = () => g.keys.delete(key)
    pad.append(b)
    return () => (b.textContent = tr(en, bn))
  })
  return () => buttons.forEach((fn) => fn())
}
