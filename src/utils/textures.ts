import * as T from 'three'
import { rng, pi, tau } from './math'
export type Surface =
  'brick' | 'moss' | 'grass' | 'bamboo' | 'wood' | 'bark' | 'water' | 'lantern' | 'glow' | 'shadow' | 'cloth'
const cache = new Map<string, T.CanvasTexture>()
export function texture(kind: Surface) {
  if (cache.has(kind)) return cache.get(kind)!
  const r = rng(10),
    canvas = document.createElement('canvas'),
    n = 256
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')!
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  if (kind === 'shadow' || kind === 'glow') {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    if (kind === 'shadow') {
      g.addColorStop(0, '#150513ed')
      g.addColorStop(0.65, '#260c2650')
      g.addColorStop(1, '#22001600')
    } else {
      g.addColorStop(0, '#fff')
      g.addColorStop(0.13, '#fffd')
      g.addColorStop(0.35, '#fff4')
      g.addColorStop(1, '#fff0')
    }
    c.fillStyle = g
    c.fillRect(0, 0, n, n)
  } else if (kind === 'lantern' || kind === 'cloth') {
    const g = c.createLinearGradient(0, 0, 0, n)
    for (const [y, color] of (kind === 'lantern'
      ? [
          [0, '#a51d22'],
          [0.25, '#ff5722'],
          [0.74, '#ffb525'],
          [1, '#fff6a3'],
        ]
      : [
          [0, '#bd2123'],
          [1, '#7b1223'],
        ]) as [number, string][])
      g.addColorStop(y, color)
    c.fillStyle = g
    c.fillRect(0, 0, n, n)
    for (let i = 0; i < 256; i += 32) rect('#71121735', i, 0, 1, 256)
    for (const i of [4, 12, 238, 248]) rect('#ffcf65', 0, i, n, 4)
    c.strokeStyle = '#ffe291'
    c.lineWidth = 4
    for (let x = kind === 'cloth' ? 128 : 32; x < 256; x += 64) {
      c.beginPath()
      c.moveTo(x, 76)
      c.lineTo(x + 18, 128)
      c.lineTo(x, 180)
      c.lineTo(x - 18, 128)
      c.closePath()
      c.stroke()
    }
  } else {
    rect('#eee', 0, 0, n, n)
    if (kind === 'brick' || kind === 'moss') {
      const rows = kind === 'brick' ? 8 : 4,
        h = n / rows,
        w = h * 2
      rect('#72605a', 0, 0, n, n)
      for (let j = 0; j < rows; j++)
        for (let x = (-(j % 2) * w) / 2; x < n; x += w) {
          const y = j * h,
            d = r(69, 97)
          rect('hsl(33,15%,' + d + '%)', x + 1, y + 1, w - 2, h - 2)
          rect('#fff8', x + 1, y + 1, w - 2, 2)
          rect('#41241e61', x + 1, y + h - 4, w - 2, 3)
          if (kind === 'brick' && r() > 0.7) {
            for (let a = 0; a < tau; a += pi / 4) {
              c.beginPath()
              c.ellipse(x + w / 2 + 7 * Math.sin(a), y + h / 2 + 7 * Math.cos(a), 2, 6, -a, 0, tau)
              c.fillStyle = '#78371d5a'
              c.fill()
            }
          }
        }
      if (kind === 'moss')
        for (let i = 0; i < 700; i++) rect('#748e44a0', r(0, n), r(0, n / 5), r(1, 9), r(1, 6))
    } else if (kind === 'water') {
      rect('#737a82', 0, 0, n, n)
      for (let i = 0; i < 1800; i++) {
        const x = r(0, n),
          y = r(0, n),
          w = r(2, 25)
        c.fillStyle = r() < 0.5 ? '#eafaff59' : '#16102263'
        for (const off of [-n, 0, n]) {
          c.beginPath()
          c.ellipse(x + off, y, w, r(0.3, 1.6), r(-0.05, 0.05), 0, tau)
          c.fill()
        }
      }
    } else if (kind !== 'grass') {
      for (let i = 0; i < 220; i++) {
        c.strokeStyle = r() < 0.7 ? '#39172627' : '#fff4'
        c.lineWidth = r(1, 6)
        const x = r(0, n),
          y = r(-100, n),
          s = kind === 'bark' ? 24 : 5
        c.beginPath()
        c.moveTo(x, y)
        c.bezierCurveTo(x - s, y + 60, x + s, y + 80, x, y + 165)
        c.stroke()
      }
      if (kind === 'bamboo')
        for (let y = 0; y < n; y += 64) {
          rect('#48321687', 0, y, n, 4)
          rect('#ffffc183', 0, y + 4, n, 2)
        }
    }
    for (let i = 0; i < 5500; i++)
      rect(r() > 0.55 ? '#fff3' : '#34161a22', r(0, n), r(0, n), r(1, 5), r(1, kind === 'grass' ? 9 : 3))
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  cache.set(kind, tex)
  return tex
}
