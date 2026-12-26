import * as T from 'three'
import { cos, pi, rand, sin, v } from '../utils/math'
import { geom, glow } from './props'
import { texture } from '../utils/textures'

export const sunDir = v(-0.48, 0.247, -1).normalize()
export function sky(scene: T.Scene) {
  const sun = new T.DirectionalLight(0xffc174, 2.35)
  sun.position.set(-42, 58, -46)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 190 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.065
  const hemi = new T.HemisphereLight(0xfadcf9, 0xd883a1, 1.32)
  scene.add(sun, hemi)
  scene.fog = new T.Fog(0xffaa77, 9, 151)
  const dusk = { value: 0 },
    storm = { value: 0 },
    time = { value: 0 },
    light = { value: 0 }
  const dome = new T.Mesh(
    new T.SphereGeometry(340, 40, 28),
    new T.ShaderMaterial({
      uniforms: { dusk, storm, time, sun: { value: sunDir }, light },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
  uniform float time,light,dusk,storm;
  uniform vec3 sun;
  float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
  float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
   vec3 d=normalize(ray);float h=max(0.,d.y),s=distance(d,sun);
   vec3 col=mix(vec3(1.,.71,.34),vec3(.985,.406,.31),smoothstep(.02,.27,h));
   col=mix(col,vec3(.32,.185,.404),smoothstep(.16,.49,h));
   col=mix(col,vec3(.055,.065,.205),smoothstep(.36,.78,h));
   vec2 uv=vec2(atan(d.x,-d.z)*3.+time*.009,h*16.);
   float n=noise(uv)*.55+noise(uv*2.1)*.27+noise(uv*4.2)*.125+noise(uv*9.)*.055;
   col=mix(col,mix(vec3(1.,.68,.405),vec3(.48,.22,.41),smoothstep(.15,.48,h)),
    smoothstep(.55,.62,n)*.48);
   col+=vec3(.19,.08,.04)*smoothstep(.58,.65,n)*(1.-smoothstep(.64,.73,n));
   col+=vec3(.52,.37,.095)*exp(-s*4.)+vec3(.54,.4,.31)*exp(-s*13.);
   col=mix(col,vec3(1.,1.,.865),1.-smoothstep(.042,.043,s));
   vec3 night=mix(vec3(.75,.27,.32),vec3(.055,.064,.25),smoothstep(.01,.4,h))+.085*n;
   night+=vec3(.96,.87,.63)*step(.996,hash(floor(uv*92.)))*smoothstep(.19,.53,h);
   col=mix(col,night,dusk);
   col=mix(col,vec3(.28,.33,.44)+.18*n,storm*.53);
   gl_FragColor=sRGBTransferEOTF(vec4(col+light*vec3(.06,.12,.08)+.009*hash(gl_FragCoord.xy),1.));
   #include <colorspace_fragment>
  }`,
    }),
  )
  dome.renderOrder = -20
  scene.add(dome)
  for (let j = 0; j < 4; j++) {
    const pts = [],
      colors = [],
      index = []
    const radius = 215 - j * 34
    for (let i = 0; i <= 420; i++) {
      const a = (i / 420) * pi * 2,
        x = sin(a) * radius,
        z = -cos(a) * radius
      const h =
        radius *
        (0.125 -
          j * 0.022 +
          sin(a * 9 + j * 1.8) * 0.04 +
          cos(a * 18 - j) * 0.022 +
          sin(a * 33 + j) * 0.013 +
          rand(-0.009, 0.009) -
          0.097 * Math.exp(-(Math.atan2(sin(a + 0.36), cos(a + 0.36)) ** 2) * 31))
      pts.push(x, Math.max(h, 2), z, x, -20, z)
      const c = new T.Color([0xf5a088, 0xd18383, 0x866087, 0x494972][j])
      colors.push(...c.toArray(), ...new T.Color(0xffbb84).toArray())
      if (i) {
        let k = 2 * i
        index.push(k - 2, k - 1, k, k, k - 1, k + 1)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(index)
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, fog: false })))
  }
  const count = 185,
    dummy = new T.Object3D()
  const paper = new T.InstancedMesh(
    geom.bowl,
    new T.MeshBasicMaterial({ map: texture('lantern'), fog: false }),
    count,
  )
  const trim = new T.InstancedMesh(geom.rod, new T.MeshBasicMaterial({ color: 0x681732 }), count)
  const wick = new T.InstancedMesh(geom.rod, new T.MeshBasicMaterial({ color: 0xfff7ad }), count)
  const lanterns = Array.from({ length: count }, (_, i) => {
    const close = [
      [-15.12, 6.89, 30, 0.89],
      [0.39, 7.48, 28, 1.16],
      [-15, 12, 12, 0.9],
      [7, 8, 19, 0.65],
      [-18, 5, 6, 0.64],
      [-2, 6, -2, 0.54],
    ]
    const [x, y, z, k] = close[i] ?? [rand(-73, 73), rand(3, 50), rand(-64, 31), rand(0.39, 1.5)]
    return { x, y, z, k, s: i < 12 ? glow(scene, 0xff6914, k * 3, 0, 0, 0, 0.44) : null }
  })
  for (const m of [paper, trim, wick]) {
    m.frustumCulled = false
    scene.add(m)
  }
  const birds = new T.Group()
  for (let i = 0; i < 12; i++) {
    const x = rand(-7, 7),
      y = rand(0, 3) + Math.abs(x) * 0.46
    for (const j of [-1, 1]) {
      const wing = new T.Mesh(geom.leaf, new T.MeshBasicMaterial({ color: 0x542039 }))
      wing.scale.set(0.78, 0.105, 0.24)
      wing.position.set(x + 0.33 * j, y, 0)
      wing.userData.side = j
      birds.add(wing)
    }
  }
  scene.add(birds)
  const warm = new T.Color(0xffaa77),
    cool = new T.Color(0x614987),
    overcast = new T.Color(0x757697)
  let celebration = 0
  return (
    t: number,
    cam: T.Camera,
    victory: boolean,
    dt: number,
    elapsed: number,
    phase: boolean,
    raining: boolean,
  ) => {
    const target = phase ? 1 : victory ? 0 : Math.pow(Math.sin((elapsed * Math.PI) / 240), 2)
    dusk.value += (target - dusk.value) * (1 - Math.exp(-dt * 1.55))
    storm.value += (Number(raining) - storm.value) * (1 - Math.exp(-dt * 2))
    scene
      .fog!.color.copy(warm)
      .lerp(cool, dusk.value)
      .lerp(overcast, storm.value * 0.53)
    sunDir.set(-0.48, 0.247 - 0.32 * dusk.value, -1).normalize()
    sun.color.set(0xffc174).lerp(cool, dusk.value * 0.9)
    hemi.color.set(0xfadcf9).lerp(cool, dusk.value * 0.57)
    dome.position.copy(cam.position)
    time.value = t
    light.value = victory ? Math.min(1, light.value + 0.012) : 0
    sun.intensity = 2.35 + light.value - 1.42 * dusk.value - 0.54 * storm.value
    hemi.intensity = 1.32 + light.value * 0.8
    birds.position.set(-23 + sin(t * 0.095) * 19, 13 + sin(t * 0.48), -18)
    birds.children.forEach(
      (b, i) => (b.rotation.z = b.userData.side * (0.29 + 0.45 * sin(t * 5 + Math.floor(i / 2) * 3))),
    )
    if (!victory && !phase) celebration = t
    const n =
      (paper.count =
      trim.count =
      wick.count =
        victory || phase ? count : 102 + Math.floor(dusk.value * 29))
    for (let i = 0; i < n; i++) {
      const { x, y, z, k, s } = lanterns[i]
      const extra = i >= 102
      dummy.position.set(
        (extra ? x * 0.47 : x) + sin(t * 0.37 + i) * 0.68,
        extra
          ? 11 + ((victory || phase ? (t - celebration) * 3 + y * 0.19 : t * 0.51 + y) % 32)
          : (y + t * (i < 6 ? 0.13 : 0.42)) % 52,
        extra ? -25 + z * 0.38 : z,
      )
      dummy.rotation.set(0.045 * sin(i + t), i, 0.105 * cos(i + t * 0.65))
      dummy.scale.set(k, 1.23 * k, k)
      dummy.updateMatrix()
      paper.setMatrixAt(i, dummy.matrix)
      s?.position.copy(dummy.position)
      dummy.translateY(-0.61 * k)
      dummy.scale.set(0.61 * k, 0.085 * k, 0.61 * k)
      dummy.updateMatrix()
      trim.setMatrixAt(i, dummy.matrix)
      dummy.translateY(0.105 * k)
      dummy.scale.set(0.64 * k, 0.155 * k, 0.64 * k)
      dummy.updateMatrix()
      wick.setMatrixAt(i, dummy.matrix)
    }
    for (const m of [paper, trim, wick]) m.instanceMatrix.needsUpdate = true
  }
}
