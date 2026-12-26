import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { texture } from '../utils/textures'
import { sunDir } from './sky'
import { pi } from '../utils/math'
import { part, glow } from './props'
export function water(scene: T.Scene) {
  const river = new Reflector(new T.PlaneGeometry(220, 220), {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    shader: {
      name: 'Monsoon',
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        color: { value: null },
        wave: { value: texture('water') },
        time: { value: 0 },
        sun: { value: sunDir },
      },
      vertexShader: `
   uniform mat4 textureMatrix;
   varying vec4 proj;
   varying vec3 world;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    proj=textureMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
      fragmentShader: `
   uniform sampler2D tDiffuse,wave;
   uniform float time;
   uniform vec3 sun;
   varying vec4 proj;
   varying vec3 world;
   void main(){
     vec2 p=world.xz*.095;
     float a=texture2D(wave,p+vec2(.025,.044)*time).r;
     float b=texture2D(wave,p*1.63-vec2(.02,.047)*time).r;
     vec3 view=normalize(world-cameraPosition);
     vec2 uv=proj.xy/proj.w+(vec2(a-b,a+b-.42)*vec2(.023,.068));
     vec3 ref=texture2D(tDiffuse,uv).rgb;
     float g=length(view.xz-sun.xz);
     vec3 col=mix(vec3(.009,.152,.18),ref,.79+.19*view.y);
     col+=vec3(.99,.31,.067)*exp(-g*12.)*(.4+a+b);
     col+=vec3(2.,1.2,.29)*smoothstep(.49,.61,a+b)*exp(-g*7.);
     col+=vec3(.42,.28,.14)*smoothstep(.64,.69,a+b);
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
   }`,
    },
  })
  river.rotation.x = -pi / 2
  const render = river.onBeforeRender
  let frame = 0
  river.onBeforeRender = function (...args) {
    if (frame++ % (args[2].position.y > 7 ? 5 : 2) === 0) render.apply(this, args)
  }
  scene.add(river)
  const boats = [
    [-4, 31, pi / 2],
    [-25, 23, 0],
    [34, 16, pi / 2],
    [22, 28, 0],
  ].map(([x, z, angle]) => {
    const boat = new T.Group()
    boat.position.set(x, 0, z)
    boat.rotation.y = angle
    scene.add(boat)
    for (let i = -5; i <= 5; i++) {
      const f = i / 5,
        w = 1.62 - f * f * 1.38,
        y = 0.06 + f ** 4 * 0.87
      const hull = part(boat, 'box', 0x522128, i * 0.58, y, 0, 0.65, 0.51, w, 'wood')
      hull.rotation.z = 0.83 * f ** 3
      for (const d of [-1, 1]) {
        const rim = part(boat, 'box', 0xc07636, i * 0.58, y + 0.28, d * w * 0.48, 0.66, 0.075, 0.09)
        rim.rotation.z = hull.rotation.z
        rim.rotation.y = d * f * 0.42
      }
    }
    for (let i = 0; i <= 10; i++) {
      const a = (i * pi) / 10
      part(
        boat,
        'box',
        i % 3 === 0 ? 0x613029 : 0xb45b28,
        0.4,
        0.29 + Math.sin(a) * 0.95,
        Math.cos(a) * 0.8,
        2.54,
        0.285,
        0.09,
        'wood',
      ).rotation.x = -a
    }
    part(boat, 'rod', 0x542421, -1.56, 1, 0, 0.075, 1.93, 0.075)
    part(boat, 'bowl', 0xffffff, -1.56, 1.94, 0, 0.45, 0.56, 0.45, 'lantern')
    glow(boat, 0xff8b21, 1.7, -1.56, 1.86, 0)
    return boat
  })
  return {
    boats,
    update(t: number) {
      ;(river.material as T.ShaderMaterial).uniforms.time.value = t
      boats.forEach((b, i) => {
        b.position.y = 0.036 * Math.sin(t + i)
        b.rotation.x = 0.055 * Math.sin(t * 1.3 + i)
      })
    },
  }
}
