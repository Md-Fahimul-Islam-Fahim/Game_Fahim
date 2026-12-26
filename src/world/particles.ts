import * as T from 'three'
import { rand, v, sin, cos } from '../utils/math'
import { texture } from '../utils/textures'
import { geom } from './props'
import { getTerrainHeight as H } from './terrain'
export function particles(scene: T.Scene) {
  const dust = new T.BufferGeometry(),
    points = new Float32Array(600 * 3)
  const seeds = Array.from({ length: 600 }, (_, i) => {
    const x = i < 175 ? rand(-56, -31) : rand(-60, 60),
      z = i < 175 ? rand(-6, 28) : rand(-62, 49)
    return v(x, Math.max(0, H(x, z)) + rand(0.36, 4.4), z)
  })
  dust.setAttribute('position', new T.BufferAttribute(points, 3))
  const flies = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.42,
      color: 0xffec72,
      transparent: true,
      depthWrite: false,
      map: texture('glow'),
      blending: T.AdditiveBlending,
    }),
  )
  flies.frustumCulled = false
  scene.add(flies)
  const sparks = new T.InstancedMesh(geom.leaf, new T.MeshBasicMaterial(), 200)
  sparks.frustumCulled = false
  scene.add(sparks)
  const pool = Array.from({ length: 200 }, () => ({ life: 0, p: v(), speed: v(), color: new T.Color() }))
  let index = 0
  const obj = new T.Object3D()
  function burst(p: T.Vector3, color: number, n = 16) {
    for (let j = 0; j < n; j++) {
      const e = pool[index++ % pool.length]
      e.life = rand(0.35, 0.76)
      e.p.copy(p)
      e.speed.set(rand(-4, 4), rand(0.4, 6.5), rand(-4, 4))
      e.color.set(color)
    }
  }
  return {
    burst,
    clear() {
      pool.forEach((e) => (e.life = 0))
    },
    update(t: number, dt: number) {
      seeds.forEach((p, i) => {
        points[i * 3] = p.x + sin(i + t)
        points[i * 3 + 1] = p.y + 0.29 * sin(i + t * 1.22)
        points[i * 3 + 2] = p.z + cos(t * 0.59 + i)
      })
      dust.attributes.position.needsUpdate = true
      let count = 0
      for (const e of pool)
        if (e.life > 0) {
          e.p.addScaledVector(e.speed, dt)
          e.speed.y -= 12 * dt
          obj.position.copy(e.p)
          obj.rotation.set(e.life * 10, e.p.x, t * 4)
          obj.scale.set(0.21 * e.life, 0.49 * e.life, 0.13 * e.life)
          obj.updateMatrix()
          sparks.setMatrixAt(count, obj.matrix)
          sparks.setColorAt(count++, e.color)
          e.life -= dt
        }
      sparks.count = count
      sparks.instanceMatrix.needsUpdate = true
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true
    },
  }
}
