import * as T from 'three'
import { terrain } from './world/terrain'
import { sky } from './world/sky'
import { water } from './world/water'
import { Garden, wind, rigBatches } from './world/props'
import { landmarks } from './world/landmarks'
import { flora } from './world/flora'
import { particles } from './world/particles'
import { Game } from './game'
import './ui/style.css'
import './ui/expansion.css'
import { prefs } from './journal'
import { monsoon } from './world/rain'
import { View } from './ui/view'
const ui = new View()

const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
document.body.prepend(renderer.domElement)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(56, 1, 0.08, 450)
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(2304000 / (innerWidth * innerHeight))))
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize', resize)
const garden = new Garden(),
  skyTick = sky(scene),
  waterTick = water(scene),
  fx = particles(scene)
terrain(scene)
const places = landmarks(garden, scene)
flora(garden)
garden.flush(scene)
const game = new Game(scene, camera, ui, places, fx, renderer.domElement, waterTick.boats)
const rain = monsoon(scene)
const syncParts = rigBatches(scene)

let prev = performance.now(),
  t = 0
function loop(now: number) {
  const dt = Math.min(0.05, (now - prev) / 1000)
  prev = now
  const active = game.mode === 'title' || game.mode === 'victory' || (game.mode === 'playing' && !game.photo)
  if (active) t += dt
  game.update(dt, t)
  skyTick(
    t,
    camera,
    game.mode === 'victory',
    dt,
    game.elapsed,
    game.awake && game.boss.enraged && game.mode !== 'victory',
    prefs.rain,
  )
  rain.update(t, camera, prefs.rain)
  game.audio.weather(prefs.rain)
  wind(t)
  waterTick.update(t)
  fx.update(t, active ? dt : 0)
  places.animate(t, camera)
  syncParts()
  renderer.render(scene, camera)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
