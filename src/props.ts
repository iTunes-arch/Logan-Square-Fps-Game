import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { halo } from './art'
import file from './heritage.glb?url'
import surface from './heritage.webp'

// Original non-functional camera art. Each silhouette and the shared glove
// are one mesh apiece. The vertex colors carry finish ID and baked occlusion.
export const arsenal = [
  {
    name: 'ASHLAND',
    capacity: 30,
    delay: 0.116,
    power: 1,
    zoom: 17,
    color: 0xffc16a,
  },
  {
    name: 'RIDGE',
    capacity: 14,
    delay: 0.31,
    power: 4,
    zoom: 26,
    color: 0xffba55,
  },
  {
    name: 'UNION',
    capacity: 9,
    delay: 0.46,
    power: 5,
    zoom: 12,
    color: 0xffb559,
  },
  {
    name: 'WABASH',
    capacity: 12,
    delay: 0.2,
    power: 2,
    zoom: 15,
    color: 0xffcd7c,
  },
]
const light = { value: new T.Vector3(1, 1, 1) },
  sky = { value: new T.Vector3(0, 1, 0.3) }
export function setBounce(
  x: number,
  z: number,
  flash: number,
  yaw: number,
  aim: number,
) {
  paint.uniforms.focus.value = aim
  const pool = 0.5 + 0.5 * Math.cos((z + 3.4) * 0.924)
  const day = T.MathUtils.smoothstep(z, 9, 19)
  const level = 0.72 + 0.54 * pool + 0.46 * day
  light.value.set(
    level + flash * 0.98,
    level + 0.09 + flash * 0.57,
    level + 0.18 + flash * 0.19,
  )
  sky.value
    .set(
      0.56 * Math.sin(yaw + 0.6) - 0.08 * x,
      1,
      0.54 * Math.cos(yaw) - 0.27 * Math.sin(z),
    )
    .normalize()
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
export const guns = arsenal.map(() => ({ g: new T.Group() }))
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export const modelsReady = Promise.all([
  loader.loadAsync(file),
  new T.TextureLoader().loadAsync(surface),
]).then(([art, t]) => {
  t.anisotropy = 4
  t.colorSpace = T.SRGBColorSpace
  paint.uniforms.atlas.value = t
  const part = (name: string) => {
    const m = art.scene.getObjectByName(name)!
    m.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.material = paint
    })
    return m
  }
  const sleeve = part('sleeve')
  guns.forEach(({ g }, i) => {
    const view = part('look' + i)
    if (i === 1) {
      const glassPaint = paint.clone()
      glassPaint.uniforms = { ...paint.uniforms, optic: { value: 1 } }
      view.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.material = glassPaint
      })
    }
    g.add(view)
    if (i !== 3) g.add(sleeve.clone())
    if (i > 1) return
    const z = i === 0 ? -0.137 : -0.021
    const lens = new T.Mesh(
      new T.CircleGeometry(i ? 0.041 : 0.04, 48),
      new T.MeshBasicMaterial({
        color: 0x6599ab,
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
      }),
    )
    lens.position.z = z
    g.add(lens)
    const dot = new T.Mesh(
      new T.CircleGeometry(0.00195, 24),
      new T.MeshBasicMaterial({ color: 0xff2310 }),
    )
    dot.position.z = z + 0.001
    g.add(dot)
    halo(g, 0, 0, z + 0.003, 0.017, 0.017, 0xff2410, 0.88)
  })
})
