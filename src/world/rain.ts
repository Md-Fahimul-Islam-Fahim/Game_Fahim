import * as T from 'three'
import { getTerrainHeight as H } from './terrain'
import { rng, v } from '../utils/math'

export function monsoon(scene: T.Scene) {
  const rand = rng(548)
  const seeds = Array.from({ length: 800 }, () => v(rand(-17, 17), rand(0, 21), rand(-17, 17)))
  const lines = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(seeds.length * 6), 3)
  lines.setAttribute('position', pos)
  const rain = new T.LineSegments(
    lines,
    new T.LineBasicMaterial({ color: 0xc7edff, transparent: true, opacity: 0.37, depthWrite: false }),
  )
  const rings = new T.InstancedMesh(
    new T.RingGeometry(0.93, 1, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xb9f6ff, transparent: true, opacity: 0.47, depthWrite: false }),
    140,
  )
  rain.frustumCulled = rings.frustumCulled = false
  scene.add(rain, rings)
  const dummy = new T.Object3D()
  return {
    rain,
    rings,
    update(t: number, cam: T.Camera, enabled: boolean) {
      rain.visible = rings.visible = enabled
      if (!enabled) return
      const origin = cam.position
      rain.position.copy(origin)
      seeds.forEach((s, i) => {
        const y = 14 - ((s.y + t * 17) % 21)
        pos.setXYZ(i * 2, s.x - y * 0.12, y, s.z)
        pos.setXYZ(i * 2 + 1, s.x - y * 0.12 + 0.075, y - 0.64, s.z)
      })
      pos.needsUpdate = true
      let n = 0
      for (let i = 0; i < 140; i++) {
        const s = seeds[i],
          x = s.x + Math.floor(origin.x),
          z = s.z + Math.floor(origin.z)
        if (H(x, z) >= 0) continue
        dummy.position.set(x, 0.03, z)
        dummy.scale.setScalar(0.05 + ((s.y + t * 1.42) % 1) * 0.37)
        dummy.updateMatrix()
        rings.setMatrixAt(n++, dummy.matrix)
      }
      rings.count = n
      rings.instanceMatrix.needsUpdate = true
    },
  }
}
