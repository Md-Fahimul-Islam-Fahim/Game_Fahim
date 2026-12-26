import { mobile } from './ui/touch'
// Pointer lock lets a long turn continue past the edge of the browser window.
// Embedded browsers may deny it, so relative movement also works without it.
export class Mouse {
  private locked = false
  private touch?: { x: number; y: number }
  slash = false
  bolt = false

  constructor(
    private canvas: HTMLCanvasElement,
    playing: () => boolean,
    look: (dx: number, dy: number) => void,
    attack: (button: number) => void,
    pause: () => void,
  ) {
    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.locked
      this.locked = document.pointerLockElement === canvas
      if (this.locked && !playing()) document.exitPointerLock()
      if (wasLocked && !this.locked && playing()) pause()
    })
    canvas.addEventListener('mousemove', (e) => {
      if (playing()) look(e.movementX, e.movementY)
    })
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.addEventListener('mousedown', (e) => {
      if (!playing()) return
      if (!this.locked) this.capture()
      if (e.button === 0) this.slash = true
      if (e.button === 2) this.bolt = true
      attack(e.button)
    })
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.slash = false
      if (e.button === 2) this.bolt = false
    })
    canvas.addEventListener('pointerdown', (e) => {
      if (playing() && e.pointerType === 'touch') this.touch = { x: e.clientX, y: e.clientY }
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!playing() || e.pointerType !== 'touch' || !this.touch) return
      look(e.clientX - this.touch.x, e.clientY - this.touch.y)
      this.touch = { x: e.clientX, y: e.clientY }
    })
    canvas.addEventListener('pointerup', () => {
      this.touch = undefined
    })
  }
  capture() {
    if (mobile()) return
    if (!this.canvas.requestPointerLock || document.pointerLockElement) return
    try {
      this.canvas.requestPointerLock()?.catch(() => {})
    } catch {
      // Some browsers throw synchronously when pointer lock is disabled.
    }
  }
  clear() {
    this.slash = this.bolt = false
    this.touch = undefined
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
}
