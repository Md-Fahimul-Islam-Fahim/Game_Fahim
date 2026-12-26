import * as T from 'three'
import { pi, v } from '../utils/math'
import { texture, type Surface } from '../utils/textures'

export const geom = {
  box: new T.BoxGeometry(),
  rock: new T.DodecahedronGeometry(0.5),
  leaf: new T.OctahedronGeometry(0.5),
  orb: new T.IcosahedronGeometry(0.5, 1),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 9),
  cone: new T.ConeGeometry(0.5, 1, 9),
  bowl: new T.CylinderGeometry(0.5, 0.28, 1, 10),
  roof: new T.CylinderGeometry(0.29, 0.5, 1, 4, 1, false, pi / 4).scale(1.414, 1, 1.414),
  petal: new T.SphereGeometry(0.5, 7, 5),
  flag: new T.PlaneGeometry(1, 1, 5, 8),
  hoop: new T.TorusGeometry(0.5, 0.047, 6, 24),
}
export type Shape = keyof typeof geom
type Finish = Surface | 'lit' | 'wind' | 'plain'
const up = v(0, 1, 0)
export function rodRotation(a: T.Vector3, b: T.Vector3) {
  return new T.Euler().setFromQuaternion(
    new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()),
  )
}
const common = new Map<string, T.Material>()
export function part(
  parent: T.Object3D,
  shape: Shape,
  col: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  finish: Finish = 'plain',
) {
  const id = col + '/' + finish
  if (!common.has(id)) {
    const props = {
      color: col,
      map: ['lit', 'plain', 'wind'].includes(finish) ? null : texture(finish as Surface),
    }
    common.set(
      id,
      finish === 'lit' || finish === 'lantern'
        ? new T.MeshBasicMaterial(props)
        : new T.MeshLambertMaterial({ ...props, flatShading: true }),
    )
  }
  const m = new T.Mesh(geom[shape], common.get(id))
  m.scale.set(w, h, d)
  m.position.set(x, y, z)
  m.userData.batchId = shape + finish
  parent.add(m)
  return m
}
export function glow(
  parent: T.Object3D,
  color: number,
  size: number,
  x: number,
  y: number,
  z: number,
  opacity = 0.65,
) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: texture('glow'),
      color,
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  s.scale.setScalar(size)
  s.position.set(x, y, z)
  parent.add(s)
  return s
}
export function shadow(parent: T.Object3D, size: number) {
  const m = new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({ map: texture('shadow'), transparent: true, depthWrite: false }),
  )
  m.rotation.x = -pi / 2
  parent.add(m)
  return m
}
const windTime = { value: 0 }
export class Garden {
  batches = new Map<string, { shape: Shape; finish: Finish; m: T.Matrix4[]; c: T.Color[] }>()
  dummy = new T.Object3D()
  put(
    shape: Shape,
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: Finish = 'plain',
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const key =
      shape +
      finish +
      (shape === 'leaf' || shape === 'rock' || shape === 'rod'
        ? ':' + Math.floor(x / 46) + ':' + Math.floor(z / 46)
        : '')
    if (!this.batches.has(key)) this.batches.set(key, { shape, finish, m: [], c: [] })
    const batch = this.batches.get(key)!
    this.dummy.position.set(x, y, z)
    this.dummy.rotation.set(rx, ry, rz, 'YXZ')
    this.dummy.scale.set(w, h, d)
    this.dummy.updateMatrix()
    batch.m.push(this.dummy.matrix.clone())
    batch.c.push(new T.Color(col))
  }
  limb(
    a: T.Vector3,
    b: T.Vector3,
    w: number,
    col: number,
    finish: Finish = 'plain',
    shape: Shape = 'rod',
    depth = w,
  ) {
    const p = a.clone().lerp(b, 0.5),
      e = rodRotation(a, b).reorder('YXZ')
    this.put(shape, col, p.x, p.y, p.z, w, a.distanceTo(b) * 1.04, depth, finish, e.x, e.y, e.z)
  }
  flush(scene: T.Scene) {
    for (const { shape, finish, m, c } of this.batches.values()) {
      const emissive = finish === 'lit'
      const map = ['lit', 'plain', 'wind'].includes(finish) ? null : texture(finish as Surface)
      const mat = emissive
        ? new T.MeshBasicMaterial()
        : new T.MeshLambertMaterial({
            map,
            flatShading: true,
            side: shape === 'flag' ? T.DoubleSide : T.FrontSide,
          })
      if (['wind', 'bamboo', 'cloth'].includes(finish)) {
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.time = windTime
          shader.vertexShader =
            'uniform float time;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
       vec3 transformed=position;
       float a=instanceMatrix[3].x+instanceMatrix[3].z*.31+time*1.65;
       transformed.x+=${shape === 'flag' ? '0.14*sin(a+position.y*6.)*(.5-position.y)' : '.13*sin(a)*(.5+position.y)'};
       transformed.z+=.15*cos(a+position.y*4.)*(.5-position.y);
      `,
            )
        }
        mat.customProgramCacheKey = () => shape
      }
      const mesh = new T.InstancedMesh(geom[shape], mat, m.length)
      mesh.matrixAutoUpdate = false
      for (let i = 0; i < m.length; i++) {
        mesh.setMatrixAt(i, m[i])
        mesh.setColorAt(i, c[i])
      }
      mesh.castShadow = !emissive && finish !== 'wind' && finish !== 'cloth'
      mesh.receiveShadow = !emissive
      scene.add(mesh)
    }
    this.batches.clear()
  }
}
export function wind(t: number) {
  windTime.value = t
}

// Keep articulated limbs in the scene graph but draw their opaque parts in
// shared batches. A single, fixed pool also covers hidden enemies and drops.
export function rigBatches(scene: T.Scene) {
  const groups = new Map<string, T.Mesh[]>()
  scene.traverse((obj) => {
    const id = obj.userData.batchId
    if (!id || !(obj instanceof T.Mesh) || obj.material.transparent) return
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id)!.push(obj)
  })
  const batches: T.InstancedMesh[] = []
  for (const parts of groups.values()) {
    if (parts.length < 3) continue
    const first = parts[0]
    const mat = (first.material as T.MeshLambertMaterial).clone()
    mat.color.setScalar(1)
    const batch = new T.InstancedMesh(first.geometry, mat, parts.length)
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for (const mesh of parts) {
      mesh.layers.disableAll()
      mesh.userData.batch = batch
    }
    batches.push(batch)
    scene.add(batch)
  }
  return () => {
    scene.updateMatrixWorld()
    for (const b of batches) b.count = 0
    scene.traverseVisible((obj) => {
      const batch = obj.userData.batch as T.InstancedMesh | undefined
      if (!batch || !(obj instanceof T.Mesh)) return
      const i = batch.count++
      batch.setMatrixAt(i, obj.matrixWorld)
      batch.setColorAt(i, obj.material.color)
    })
    for (const b of batches) {
      b.instanceMatrix.needsUpdate = true
      if (b.instanceColor) b.instanceColor.needsUpdate = true
    }
  }
}
