import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { halo } from './art'
import file from './heritage.glb?url'
import surface from './heritage.webp'
import arsenalFile from './arsenal.glb?url'

// Original non-functional camera art. The pistol comes from the heritage
// set (one mesh with its own hands); the long guns are the Blender-built
// set in arsenal.glb (tools/arsenal/build.py) and share the sleeve mesh.
// Vertex colors carry finish ID and baked occlusion.
export interface Weapon {
  name: string
  model: string
  capacity: number
  /** Seconds between shots. */
  delay: number
  /** Damage per pellet. */
  power: number
  pellets: number
  /** Hip-fire cone (radians); aiming tightens it. */
  spread: number
  /** Enemies a round can pass through after the first. */
  pierce: number
  /** Fires an explosive shell instead of bullets. */
  shell?: boolean
  reload: number
  /** First wave (counted over the whole run) the weapon is carried. */
  unlock: number
  zoom: number
  color: number
  /** Pitch and level of the report. */
  sound: [number, number]
  /** Recoil scale. */
  kick: number
  /** Rest offset right, forward (negative) and aim offsets. */
  hold: { x: number; z: number; aimY: number; aimZ: number }
  /** Muzzle in model space: height, distance forward. */
  muzzle: [number, number]
  sight?: { kind: 'dot' | 'scope'; z: number; r: number }
  sleeve: boolean
}
const long = (aimZ = 0.067) => ({ x: 0.203, z: -0.34, aimY: 0, aimZ })
export const arsenal: Weapon[] = [
  {
    name: 'WABASH', model: 'look3', capacity: 12, delay: 0.2, power: 2, pellets: 1,
    spread: 0.014, pierce: 0, reload: 1.1, unlock: 0, zoom: 15, color: 0xffcd7c,
    sound: [1.34, 1], kick: 1, hold: { x: 0.17, z: -0.58, aimY: -0.008, aimZ: 0.067 },
    muzzle: [-0.066, 0.39], sleeve: false,
  },
  {
    name: 'KEDZIE', model: 'look-kedzie', capacity: 32, delay: 0.072, power: 0.8, pellets: 1,
    spread: 0.032, pierce: 0, reload: 1.4, unlock: 0, zoom: 13, color: 0xffd9a0,
    sound: [1.55, 0.42], kick: 0.55, hold: long(0.07), muzzle: [-0.046, 0.63],
    sight: { kind: 'dot', z: -0.088, r: 0.018 }, sleeve: true,
  },
  {
    name: 'ASHLAND', model: 'look-ashland', capacity: 30, delay: 0.116, power: 1.15, pellets: 1,
    spread: 0.022, pierce: 0, reload: 1.6, unlock: 0, zoom: 17, color: 0xffc16a,
    sound: [1, 1], kick: 1, hold: long(), muzzle: [-0.05, 0.765],
    sight: { kind: 'dot', z: -0.133, r: 0.021 }, sleeve: true,
  },
  {
    name: 'UNION', model: 'look-union', capacity: 8, delay: 0.72, power: 1.05, pellets: 9,
    spread: 0.075, pierce: 0, reload: 2.2, unlock: 0, zoom: 12, color: 0xffb559,
    sound: [0.63, 1.15], kick: 2.4, hold: { x: 0.203, z: -0.34, aimY: 0.011, aimZ: 0.06 },
    muzzle: [-0.035, 0.8], sleeve: true,
  },
  {
    name: 'RIDGE', model: 'look-ridge', capacity: 10, delay: 0.3, power: 4, pellets: 1,
    spread: 0.012, pierce: 1, reload: 1.9, unlock: 0, zoom: 26, color: 0xffba55,
    sound: [0.78, 1.05], kick: 1.4, hold: long(0.04), muzzle: [-0.055, 0.85],
    sight: { kind: 'scope', z: 0.048, r: 0.015 }, sleeve: true,
  },
  {
    name: 'PULASKI', model: 'look-pulaski', capacity: 75, delay: 0.085, power: 1.3, pellets: 1,
    spread: 0.045, pierce: 0, reload: 3.2, unlock: 0, zoom: 15, color: 0xffc16a,
    sound: [0.88, 1.1], kick: 0.95, hold: long(0.062), muzzle: [-0.052, 0.84],
    sight: { kind: 'dot', z: -0.105, r: 0.022 }, sleeve: true,
  },
  {
    name: 'HALSTED', model: 'look-halsted', capacity: 5, delay: 1.15, power: 14, pellets: 1,
    spread: 0.06, pierce: 3, reload: 2.6, unlock: 0, zoom: 46, color: 0xffc47a,
    sound: [0.55, 1.3], kick: 3.2, hold: long(0.03), muzzle: [-0.058, 1.04],
    sight: { kind: 'scope', z: 0.068, r: 0.018 }, sleeve: true,
  },
  {
    name: 'ARCHER', model: 'look-archer', capacity: 6, delay: 0.7, power: 9, pellets: 1,
    spread: 0.01, pierce: 0, shell: true, reload: 3, unlock: 0, zoom: 12, color: 0xffb066,
    sound: [0.45, 0.8], kick: 2, hold: long(0.06), muzzle: [-0.075, 0.52],
    sight: { kind: 'dot', z: -0.123, r: 0.022 }, sleeve: true,
  },
  {
    name: 'DAMEN', model: 'look-damen', capacity: 8, delay: 0.5, power: 3.6, pellets: 1,
    spread: 0.011, pierce: 1, reload: 2.4, unlock: 0, zoom: 16, color: 0xffc070,
    sound: [0.8, 1.15], kick: 1.7, hold: { x: 0.203, z: -0.34, aimY: 0.011, aimZ: 0.06 },
    muzzle: [-0.04, 0.72], sleeve: true,
  },
  {
    name: 'DIVISION', model: 'look-division', capacity: 20, delay: 0.16, power: 2.3, pellets: 1,
    spread: 0.016, pierce: 1, reload: 1.8, unlock: 0, zoom: 19, color: 0xffbb60,
    sound: [0.86, 1.15], kick: 1.45, hold: long(), muzzle: [-0.045, 0.9],
    sight: { kind: 'dot', z: -0.123, r: 0.021 }, sleeve: true,
  },
  {
    name: 'MILWAUKEE', model: 'look-milwaukee', capacity: 14, delay: 0.26, power: 0.95, pellets: 8,
    spread: 0.088, pierce: 0, reload: 2.8, unlock: 0, zoom: 12, color: 0xffad50,
    sound: [0.7, 1.2], kick: 2, hold: long(0.064), muzzle: [-0.042, 0.74],
    sight: { kind: 'dot', z: -0.121, r: 0.02 }, sleeve: true,
  },
  {
    name: 'GRAND', model: 'look-grand', capacity: 150, delay: 0.058, power: 1.45, pellets: 1,
    spread: 0.05, pierce: 1, reload: 4.4, unlock: 0, zoom: 14, color: 0xffb860,
    sound: [0.74, 1.2], kick: 1.15, hold: long(0.062), muzzle: [-0.052, 0.95],
    sight: { kind: 'dot', z: -0.1055, r: 0.022 }, sleeve: true,
  },
  {
    name: 'BELMONT', model: 'look-belmont', capacity: 2, delay: 0.26, power: 1.35, pellets: 10,
    spread: 0.085, pierce: 0, reload: 2.3, unlock: 0, zoom: 12, color: 0xffb257,
    sound: [0.58, 1.35], kick: 3, hold: { x: 0.203, z: -0.34, aimY: 0.011, aimZ: 0.06 },
    muzzle: [-0.04, 0.72], sleeve: true,
  },
]
const light = { value: new T.Vector3(1, 1, 1) },
  sky = { value: new T.Vector3(0, 1, 0.3) }
// base is the station light at the player, before the muzzle flash.
export function setBounce(
  base: T.Vector3,
  flash: number,
  yaw: number,
  aim: number,
  tx = 0,
  tz = 0,
  pitch = 0,
) {
  paint.uniforms.focus.value = aim
  light.value.set(
    base.x + flash * 0.98,
    base.y + flash * 0.57,
    base.z + flash * 0.19,
  )
  sky.value
    .set(0.56 * Math.sin(yaw + 0.6) + tx, 1, 0.54 * Math.cos(yaw) + tz)
    .normalize()
  if (handsScene) {
    const lum = (light.value.x + light.value.y + light.value.z) / 3
    // The guns sit in view space; turn the environment with the camera.
    // (three applies the inverse of this rotation to the lookup vector.)
    handsScene.environmentRotation.set(-pitch, -yaw, 0, 'YXZ')
    handsScene.environmentIntensity = 0.55 * lum
    key.color.setRGB(light.value.x, light.value.y, light.value.z)
    key.intensity = 2.2
    key.position.copy(sky.value).multiplyScalar(2)
    key.position.x -= 0.8
    fillLight.intensity = 0.3 * lum
  }
}
const paint = new T.ShaderMaterial({
  vertexColors: true,
  uniforms: {
    optic: { value: 0 },
    focus: { value: 0 },
    atlas: { value: null },
    bounce: light,
    sky,
  },
  vertexShader: `
 uniform float focus,optic;
 varying vec3 at,eye,N;
 varying vec2 finish;
 void main(){
  vec3 local=position;
  // Compress the apparent depth of optical glass as the camera moves in.
  local.z+=optic*focus*.85*smoothstep(-.079,-.044,position.y)*max(0.,-position.z-.048);
  vec4 p=modelViewMatrix*vec4(local,1.);
  at=position;
  eye=-p.xyz;
  N=normalMatrix*normal;
  finish=color.rg;
  gl_Position=projectionMatrix*p;
 }`,
  fragmentShader: `
 varying vec3 at,eye,N;
 varying vec2 finish;
 uniform vec3 bounce,sky;
 uniform sampler2D atlas;
 vec3 grain(vec2 uv,vec2 tile){
    vec2 p=abs(fract(uv*.5)*2.-1.);
    return texture2D(atlas,tile+vec2(.012)+.476*p).rgb;
 }
 void main(){
  float id=floor(finish.x*10.+.5);
  float ao=pow(clamp(finish.y,.12,1.),1.6);
  vec3 n=normalize(N), v=normalize(eye);
  vec3 r=reflect(-v,n);
  vec2 tile=id<.5?vec2(0,.5):id==2.?vec2(0):id==3.?vec2(.5,0):vec2(.5,.5);
  vec3 q=at*(id==0.?2.1:id==3.?4.6:3.7);
  vec3 a=grain(vec2(q.z,q.y+.3*q.x),tile);
  vec3 b=grain(vec2(q.z,q.x),tile);
  vec3 c=grain(q.xy,tile);
  vec3 w=pow(abs(n),vec3(4.));
  vec3 tex=(a*w.x+b*w.y+c*w.z)/max(.01,w.x+w.y+w.z);
  vec3 base=tex;
  float sheen=.12;
  if(id==0.){base*=vec3(1.35,1.56,1.55);sheen=.16;}
  if(id==1.){base*=vec3(.7,.78,.83);sheen=.33;}
  if(id==2.){base*=vec3(.64,.68,.72);sheen=.085;}
  if(id==3.){base*=vec3(.57,.66,.68);sheen=.025;}
  if(id==4.){base=tex*vec3(6.5,3.15,.94);sheen=.44;}
  if(id==5.){base*=.26;sheen=.095;}
  if(id==6.){base*=vec3(3.1,3.15,3.18);sheen=.44;}
  if(id==7.){base=vec3(.83,.81,.63);}
  if(id==8.){base*=vec3(2.35,1.95,1.42);sheen=.07;}
  if(id==9.){base*=vec3(1.25,1.42,.98);sheen=.06;}
  float fresnel=pow(1.-clamp(dot(v,n),0.,1.),3.);
  float over=pow(max(.0,dot(r,sky)),8.);
  float panel=.48+.52*smoothstep(.08,.18,abs(fract(r.z*5.+q.z*.24)-.5));
  float side=pow(max(0.,dot(r,normalize(vec3(-1.,.27,.38)))),17.);
  float wrap=.56+.72*max(0.,dot(n,sky))+.31*max(0.,n.z);
  float grainMask=clamp(.34+tex.g*5.,.34,1.2);
  vec3 reflection=(vec3(.87,.95,1.)*(over*panel+fresnel*.42)+vec3(1.,.78,.52)*side)*sheen*grainMask;
  vec3 result=base*wrap*ao+reflection*sqrt(ao);
  gl_FragColor=vec4(result*bounce,1.);
  #include <colorspace_fragment>
 }`,
})
// Physically based finish for the viewmodels: each finish id becomes a
// metal, polymer, wood or cloth response with the atlas grain as albedo and
// roughness wear, lit by a neutral studio environment and a key light, both
// scaled and tinted by the station light at the player (an open-sky map
// turned everything blue under the canopies). The vertex green channel stays the baked occlusion.
function finishMaterial(scoped: boolean) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.atlas = paint.uniforms.atlas
    sh.uniforms.focus = paint.uniforms.focus
    sh.uniforms.optic = { value: scoped ? 1 : 0 }
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float focus,optic;varying vec3 vAt;varying vec3 vN0;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAt=position;vN0=normal;
        // Compress the apparent depth of optical glass as the camera moves in.
        transformed.z+=optic*focus*.85*smoothstep(-.079,-.044,position.y)*max(0.,-position.z-.048);`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D atlas;varying vec3 vAt;varying vec3 vN0;
        float fid;float fao;vec3 ftex;
        vec3 grain(vec2 uv,vec2 tile){
          vec2 p=abs(fract(uv*.5)*2.-1.);
          return texture2D(atlas,tile+vec2(.012)+.476*p).rgb;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `fid=floor(vColor.r*10.+.5);
        fao=pow(clamp(vColor.g,.12,1.),1.6);
        {
          vec2 tile=fid<.5?vec2(0,.5):fid==2.?vec2(0):fid==3.?vec2(.5,0):vec2(.5,.5);
          vec3 q=vAt*(fid==0.?2.1:fid==3.?4.6:3.7);
          vec3 n0=normalize(vN0);
          vec3 w=pow(abs(n0),vec3(4.));
          ftex=(grain(vec2(q.z,q.y+.3*q.x),tile)*w.x+grain(vec2(q.z,q.x),tile)*w.y+grain(q.xy,tile)*w.z)/max(.01,w.x+w.y+w.z);
        }
        // Real-world albedos: walnut, parkerized steel, flat dark earth and
        // olive drab polymer stay dark; the atlas only adds grain and wear.
        float g=clamp(dot(ftex,vec3(.3,.5,.2))*2.2,.4,1.6);
        vec3 fb=ftex;
        if(fid==0.)fb=vec3(.13,.058,.028)*(.5+ftex.r*1.25);
        if(fid==1.)fb=vec3(.07,.073,.08)*(.75+.35*g);
        if(fid==2.)fb*=vec3(.64,.68,.72);
        if(fid==3.)fb*=vec3(.57,.66,.68);
        if(fid==4.)fb=vec3(.8,.58,.26)*(.75+ftex.g);
        if(fid==5.)fb=vec3(.034,.035,.038)*(.8+.3*g);
        if(fid==6.)fb=vec3(.46,.465,.48)*(.85+.15*g);
        if(fid==7.)fb=vec3(.83,.81,.63);
        if(fid==8.)fb=vec3(.27,.21,.14)*(.82+.2*g);
        if(fid==9.)fb=vec3(.075,.085,.055)*(.82+.2*g);
        diffuseColor.rgb=min(fb,vec3(.92));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float wear=clamp(ftex.g*3.,0.,1.);
        float roughnessFactor=fid==0.?.5-.1*wear:fid==1.?.46-.14*wear:fid==2.?.7:fid==3.?.86:fid==4.?.3:fid==5.?.62-.16*wear
          :fid==6.?.3:fid==7.?.45:fid==8.?.7-.12*wear:.72-.12*wear;`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor=fid==1.||fid==4.||fid==6.?1.:0.;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Edge wear: the bevels bend the normal quickly across a few
        // millimetres, so curvature (normal change per metre on screen)
        // finds them. Bluing and paint rub through to bright steel there,
        // polymer and wood polish lighter.
        {
          float curv=length(fwidth(normal))/max(length(fwidth(vViewPosition)),1e-6);
          float edge=smoothstep(110.,380.,curv)*clamp(.35+ftex.g*2.5,0.,1.);
          if(fid==1.||fid==5.){
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.43,.45),edge*.8);
            metalnessFactor=mix(metalnessFactor,1.,edge);
            roughnessFactor=mix(roughnessFactor,.24,edge);
          }else if(fid==0.||fid==8.||fid==9.){
            diffuseColor.rgb*=1.+edge*.7;
            roughnessFactor=mix(roughnessFactor,.4,edge);
          }
        }`,
      )
      .replace(
        '#include <aomap_fragment>',
        `reflectedLight.indirectDiffuse*=fao;
        reflectedLight.indirectSpecular*=mix(fao,1.,.35);
        reflectedLight.directDiffuse*=mix(fao,1.,.5);`,
      )
  }
  m.customProgramCacheKey = () => (scoped ? 'gun-finish-scoped' : 'gun-finish')
  return m
}
const finish = finishMaterial(false),
  finishScoped = finishMaterial(true)
const key = new T.DirectionalLight(0xffffff, 1),
  fillLight = new T.HemisphereLight(0xffffff, 0x50463c, 0.25)
let studio: T.Texture | undefined
// Light the first-person scene; setBounce keeps it in step every frame.
export function lightHands(hands: T.Scene, renderer: T.WebGLRenderer) {
  const pmrem = new T.PMREMGenerator(renderer)
  studio = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  hands.environment = studio
  hands.add(key, key.target, fillLight)
  handsScene = hands
}
let handsScene: T.Scene | undefined
export const guns = arsenal.map(() => ({ g: new T.Group(), pump: undefined as T.Object3D | undefined }))
/** Thrown frag grenade model (centred), ready once the models load. */
export const frag = new T.Group()
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export const modelsReady = Promise.all([
  loader.loadAsync(file),
  loader.loadAsync(arsenalFile),
  new T.TextureLoader().loadAsync(surface),
]).then(([art, kit, t]) => {
  t.anisotropy = 8
  t.colorSpace = T.SRGBColorSpace
  paint.uniforms.atlas.value = t
  // A part moves into its first gun's group; later users get a clone.
  const found = new Map<string, T.Object3D>()
  const part = (name: string) => {
    const had = found.get(name)
    if (had) return had.clone()
    const m = (art.scene.getObjectByName(name) ?? kit.scene.getObjectByName(name))!
    found.set(name, m)
    m.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.material = finish
    })
    return m
  }
  const sleeve = part('sleeve')
  frag.add(part('look-frag'))
  guns.forEach((gun, i) => {
    const spec = arsenal[i],
      g = gun.g
    const view = part(spec.model)
    const scoped = spec.sight?.kind === 'scope'
    if (scoped) {
      view.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.material = finishScoped
      })
    }
    g.add(view)
    if (spec.model === 'look-union') {
      gun.pump = part('look-union-pump')
      g.add(gun.pump)
    }
    if (spec.sleeve) g.add(sleeve.clone())
    if (!spec.sight) return
    const { z, r } = spec.sight
    const lens = new T.Mesh(
      new T.CircleGeometry(r, 48),
      new T.MeshBasicMaterial({
        color: 0x6599ab,
        transparent: true,
        opacity: scoped ? 0.16 : 0.085,
        depthWrite: false,
      }),
    )
    lens.position.z = z
    g.add(lens)
    if (scoped) {
      // Fine crosshair under the lit centre dot.
      const wire = new T.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.85 })
      for (const [w, h] of [[r * 2, r * 0.035], [r * 0.035, r * 2]]) {
        const bar = new T.Mesh(new T.PlaneGeometry(w, h), wire)
        bar.position.z = z + 0.0005
        g.add(bar)
      }
    }
    const dot = new T.Mesh(
      new T.CircleGeometry(scoped ? 0.0011 : 0.00195, 24),
      new T.MeshBasicMaterial({ color: 0xff2310 }),
    )
    dot.position.z = z + 0.001
    g.add(dot)
    halo(g, 0, 0, z + 0.003, scoped ? 0.008 : 0.017, scoped ? 0.008 : 0.017, 0xff2410, 0.88)
  })
})
