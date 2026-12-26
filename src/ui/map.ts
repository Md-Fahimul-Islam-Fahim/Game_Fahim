import { getTerrainHeight as H, trails } from '../world/terrain'
import { sites, gatePoint } from '../world/landmarks'
import { boatman, shrine } from '../world/ghat'
import { v, pi, type Point } from '../utils/math'
import type { Game } from '../game'

const scale = 2.55
export class MiniMap {
  private chart = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D
  private last = -1
  constructor(canvas: HTMLCanvasElement) {
    this.chart.width = canvas.width = 360
    this.chart.height = canvas.height = 360
    this.ctx = canvas.getContext('2d')!
    const c = this.chart.getContext('2d')!
    c.translate(180, 180)
    for (let i = -90; i < 90; i++)
      for (let j = -90; j < 90; j++) {
        const h = H((i * 2) / scale, (j * 2) / scale)
        c.fillStyle =
          h < -0.05 ? '#218e9a' : h < 0.23 ? '#42937a' : h < 4 ? '#32483f' : h < 8 ? '#536041' : '#807044'
        c.fillRect(i * 2, j * 2, 2, 2)
      }
    c.strokeStyle = '#d6bd7d99'
    c.lineWidth = 3
    for (const line of trails) {
      c.beginPath()
      for (const [x, z] of line) c.lineTo(x * scale, z * scale)
      c.stroke()
    }
  }
  update(g: Game) {
    if (g.elapsed >= this.last && g.elapsed - this.last < 0.07) return
    this.last = g.elapsed
    const c = this.ctx
    c.drawImage(this.chart, 0, 0)
    c.save()
    c.translate(180, 180)
    c.lineWidth = 4
    c.strokeStyle = '#201329'
    if (g.guidance.path.length) {
      c.beginPath()
      c.strokeStyle = '#ffdc54'
      g.guidance.path.forEach((p) => c.lineTo(p.x * scale, p.z * scale))
      c.stroke()
      c.strokeStyle = '#201329'
    }
    const marker = (p: Point, shape: string, color: string, dx = 0, dy = 0, rot = 0) => {
      c.save()
      c.translate(p.x * scale + dx, p.z * scale + dy)
      c.rotate(rot)
      const path = new Path2D(shape)
      c.fillStyle = color
      c.stroke(path)
      c.fill(path)
      c.restore()
    }
    const landmark = 'M-11 7V-1H-7V-6H-4L0 -13L4 -6H7V-1H11V7Z'
    for (const p of [...sites, gatePoint, v(0, 0, 46)]) marker(p, landmark, '#f1a961')
    sites.forEach((p, i) => {
      if (g.gems[i].visible) marker(p, 'M0 -12L7 0L0 12L-7 0Z', '#70fff1', 0, -19)
    })
    for (const boat of g.fleet.boats)
      marker(boat.position, 'M-12 -2L-7 6H7L12 -2H2V-10L-6 -4H0V-2Z', '#fff2ba')
    marker(boatman, 'M-8 7Q-7 -4 0 -4Q7 -4 8 7ZM-5 -9A5 5 0 1 0 5 -9A5 5 0 1 0 -5 -9', '#fff', -10)
    marker(shrine, 'M0 8L-10 -5L-3 -2L0 -11L3 -2L10 -5Z', '#ff89aa', 10)
    if (!g.bell) marker(g.places.bell.position, 'M-7 5L-4 -7H4L7 5Z', '#ffdb48')
    if (g.awake) marker(g.boss.p, 'M-9 -9L0 -5L9 -9V6L0 12L-9 6Z', '#ff5019')
    marker(g.player.p, 'M0 -16L10 11L0 6L-10 11Z', '#fff', 0, 0, pi - g.player.root.rotation.y)
    c.restore()
  }
}
