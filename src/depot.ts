import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import file from './depot.glb?url'
import grain from './grain.ktx2?url'
import hallURL from './hall.webp'
import cube from './probe.webp'

const library = new Map<string, T.BufferGeometry>()
const kit = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .loadAsync(file)
kit.scene.traverse((node) => {
  if (node instanceof T.Mesh) {
    library.set(node.name, node.geometry)
    node.material.dispose()
  }
})
export function shape(name: string) {
  const g = library.get(name)
  if (!g) throw Error('Missing Blender mesh ' + name)
  return g
}
const sample = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1)
sample.needsUpdate = true
export const grainMap = { value: sample as T.Texture }
export async function prepareFinish(renderer: T.WebGLRenderer) {
  const loader = new KTX2Loader()
    .setTranscoderPath(import.meta.env.BASE_URL + 'basis/')
    .setWorkerLimit(1)
    .detectSupport(renderer)
  try {
    const t = await loader.loadAsync(grain)
    t.wrapS = t.wrapT = T.RepeatWrapping
    grainMap.value = t
    sample.dispose()
  } finally {
    loader.dispose()
  }
}
const hallProbe = new T.TextureLoader().load(hallURL)
hallProbe.colorSpace = T.SRGBColorSpace
hallProbe.wrapS = T.RepeatWrapping
const probe = new T.TextureLoader().load(cube)
probe.colorSpace = T.SRGBColorSpace
probe.wrapS = T.RepeatWrapping
const finish = new T.ShaderMaterial({
  uniforms: {
    lean: { value: false },
    micro: grainMap,
    probe: { value: probe },
    hallProbe: { value: hallProbe },
    clock: { value: 0 },
  },
  vertexShader: `
 attribute vec4 color;
 varying vec4 surface;
 varying vec3 world,N;
 varying vec2 st;
 void main(){
  mat4 mat=modelMatrix;
  #ifdef USE_INSTANCING
    mat=mat*instanceMatrix;
  #endif
  vec3 scale=vec3(dot(mat[0].xyz,mat[0].xyz),dot(mat[1].xyz,mat[1].xyz),dot(mat[2].xyz,mat[2].xyz));
  N=mat3(mat)*(normal/scale);
  st=uv;
  surface=color;
  world=(mat*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
  fragmentShader: `
 uniform sampler2D micro,probe,hallProbe;
 uniform bool lean;
 uniform float clock;
 varying vec4 surface;
 varying vec3 world,N;
 varying vec2 st;

 void main(){
  vec3 eye=world-cameraPosition;
  vec3 v=normalize(eye);
  vec3 grain=lean?vec3(0.):texture2D(micro,st).rgb-.5;
  float rough=surface.a;
  vec3 base=surface.rgb*(1.+.19*grain.b);
  if(rough>.965) {
    vec3 diffuser=base*vec3(1.075,1.136,1.23)*(.985+.015*cos(clock*3.7+world.z));
    gl_FragColor=vec4(mix(vec3(.082,.108,.13),diffuser,exp(-.00044*dot(eye,eye))),1.);
    #include <colorspace_fragment>
    return;
  }
  vec3 n=normalize(N);
  n=normalize(n+grain.xyy*vec3(.037,.068,.04)*rough);
  if(rough<.14)n=vec3(0.,0.,1.);
  vec3 ray=reflect(v,n);
  if(lean){
    float falloff=clamp(world.y-clamp(world.z*.5,.0,4.),.0,1.);
    float sky=.7+.39*n.y-.21*n.x*sign(world.x);
    float facing=1.-clamp(dot(-v,n),.0,1.);
    float shade=.78+.135*cos(world.z*.924+3.14);
    float rim=smoothstep(.18,.66,ray.y)*(1.-rough);
    vec3 soft=base*sky*shade*vec3(.99,1.,1.025);
    soft+=vec3(.105,.125,.154)*rim*(.4+facing);
    soft+=vec3(.01,.05,.1)*(1.-falloff)*smoothstep(3.4,3.6,world.x);
    soft*=.62+.38*falloff;
    gl_FragColor=vec4(mix(vec3(.082,.108,.13),soft,exp(-.00044*dot(eye,eye))),1.);
    #include <colorspace_fragment>
    return;
  }
  float hall=smoothstep(6.,9.,world.z);
  // Parallax correction to the platform walls and overhead light bank.
  vec3 center=vec3(0.,1.67+4.*hall,hall*15.-(1.-hall)*7.);
  vec3 extent=vec3(6.63,4.1-hall*2.6,14.);
  vec3 local=world-center;
  local.z=mix(mod(local.z+3.4,6.8)-3.4,local.z,hall);
  vec3 b=(sign(ray)*extent-local)/(ray+vec3(.00001));
  vec3 hit=local+ray*max(.01,min(min(b.x,b.y),b.z));
  vec3 r=normalize(hit);
  vec2 uv=vec2(.5+atan(r.z,r.x)*.15915494,.5+asin(clamp(r.y,-1.,1.))*.31830989);
  float lod=.72+rough*8.1;
  vec3 env=hall>.5?textureLod(hallProbe,uv,lod).rgb:textureLod(probe,uv,lod).rgb;
  float ceiling=1.-smoothstep(1.97,2.39+hall*2.7,abs(hit.x));
  float boxes=smoothstep(.012,.136,abs(fract(hit.z/1.133)-.5));
  float strips=smoothstep(extent.y-.4,extent.y,hit.y)*ceiling*(.42+.58*boxes);
  float angle=pow(1.-clamp(dot(-v,n),0.,1.),5.);
  float metal=smoothstep(.16,.29,rough)*(1.-smoothstep(.37,.55,rough));
  float reflectivity=mix(.032,.39,metal);
  reflectivity=mix(reflectivity,.93,angle)*(1.-rough*.68);
  float lights=.84+.21*cos(world.z*.924+3.14);
  float sky=mix(.42,1.2,smoothstep(-.85,.75,n.y));
  sky+=.29*max(0.,dot(n,normalize(vec3(-world.x,2.,1.))));
  float floorHeight=clamp(world.z*.5,0.,4.);
  float ao=mix(.39,1.,smoothstep(-.08,.5,world.y-floorHeight));
  if(abs(rough-.73)<.004){
    float ring=st.y*117.+sin(st.x*3.+st.y*12.)*1.42+grain.g*.69;
    base*=.76+.084*cos(ring)+.12*sin(ring*2.11)+.54*grain.b;
  }
  vec3 indirect=base*mix(vec3(.50,.64,.81),vec3(.996,.94,.863),sky*.8);
  vec3 c=indirect*sky*lights*(1.-.48*metal);
  vec3 spec=env*(.94-.28*rough)+vec3(1.,.918,.77)*strips*(1.1-rough);
  spec+=vec3(.04,.24,.39)*smoothstep(.2,1.,abs(world.x))*(1.-smoothstep(.06,.67,abs(world.y-.27)));
  c+=spec*reflectivity*(.34+.88*min(1.,base.g*2.));
  c+=vec3(.09,.17,.23)*smoothstep(10.,19.,world.z)*max(.0,n.z);
  // Reflected edge stripe, cool bounce under the belt and the long,
  // broken highlights from the steel ribs between the car doors.
  if(world.x>3.39&&world.z<1.&&world.y<3.4){
    float zone=1.-smoothstep(.56,1.39,world.y);
    float ribs=smoothstep(.04,.33,abs(n.y));
    float hot=pow(max(.0,dot(ray,normalize(vec3(-1.,.48,0.)))),6.);
    float rake=pow(max(.0,dot(ray,normalize(vec3(-.33,.26,-.94)))),8.);
    float stripe=pow(max(0.,1.-abs(ray.y+.58)),6.);
    float line=1.-smoothstep(.01,.08,abs(fract(world.y*175.)-.5));
    c*=mix(vec3(1.),vec3(.58,.68,.83),zone*metal);
    c+=metal*vec3(.005,.073,.153)*zone*stripe;
    c+=metal*vec3(.97,.947,.84)*(.08+.19*ribs)*(hot+.76*rake);
    c+=metal*(.043*line+.038*grain.y)*(1.-smoothstep(1.5,4.,length(eye)));
  }
  if(rough<.14){
    float light=pow(max(.0,cos(ray.y*14.+world.y*3.8+ray.x*1.4)),14.);
    c=base*.61+env*vec3(.086,.122,.155)*(1.+angle*2.)+
     vec3(.053,.086,.11)*(strips+.68*light)+.02*grain.b;
  }
  c*=ao*(1.-.67*smoothstep(24.,40.,-world.z));

  if(world.y>5.4&&world.z<.01&&rough<.965)c*=mix(vec3(.65,.75,.88),vec3(.8,.78,.69),smoothstep(2.,5.,abs(world.x)));
  gl_FragColor=vec4(mix(vec3(.082,.108,.13),c,exp(-.00044*dot(eye,eye))),1.);
  #include <colorspace_fragment>
 }`,
})
// Moving breakable objects need independent transforms. Repeated instances
// use one draw for each visible distance tier, including during reflection.
export function place(
  parent: T.Group,
  key: string,
  x = 0,
  y = 0,
  z = 0,
  yaw = 0,
) {
  const m = new T.Mesh(shape(key), finish)
  m.position.set(x, y, z)
  m.rotation.y = yaw
  parent.add(m)
  return m
}
const sets = new Map<T.Group, Map<string, T.Matrix4[]>>()
export function repeat(
  parent: T.Group,
  key: string,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  width = 1,
  roll = 0,
) {
  if (!sets.has(parent)) sets.set(parent, new Map())
  const set = sets.get(parent)!
  if (!set.has(key)) set.set(key, [])
  set.get(key)!.push(
    new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(0, yaw, roll, 'YXZ'))
      .scale(new T.Vector3(width, 1, 1))
      .setPosition(x, y, z),
  )
}
const draws: ((camera: T.Camera, height: number) => void)[] = []
export function pack() {
  for (const [parent, set] of sets)
    for (const [name, list] of set) {
      function create(key: string) {
        const m = new T.InstancedMesh(shape(key), finish, list.length)
        m.frustumCulled = false
        m.instanceMatrix.setUsage(T.DynamicDrawUsage)
        parent.add(m)
        return m
      }
      const near = create(name),
        far = library.has(name + 'Low') ? create(name + 'Low') : near
      const offset = new T.Vector3()
      const bounds = shape(name)
      bounds.computeBoundingSphere()
      const sphere = new T.Sphere(),
        base = bounds.boundingSphere!
      const fitting = ['Gusset', 'Junction', 'Lip'].includes(name)
      const skipInMirror =
        fitting ||
        ['Settee', 'Sash', 'DoorA', 'DoorB', 'Call', 'Pier'].includes(name)
      draws.push((camera, height) => {
        near.count = far.count = 0
        if (!height && skipInMirror) {
          near.visible = far.visible = false
          return
        }
        const high = height > 670
        const limit =
          height === 0 ? 0 : fitting ? (high ? 6 : 0) : high ? 12 : 4.5
        parent.getWorldPosition(offset)
        for (const m of list) {
          sphere.copy(base).applyMatrix4(m)
          sphere.center.add(offset)
          if (!view.intersectsSphere(sphere)) continue
          const d = sphere.center.distanceTo(camera.position)
          if (
            d > (high ? 50 : height ? 36 : 23) ||
            (name === 'Settee' && d > (high ? 26 : 16)) ||
            (fitting && d > (high ? 32 : 18))
          )
            continue
          const out = d < limit ? near : far
          out.setMatrixAt(out.count++, m)
        }
        near.visible = !!near.count
        far.visible = !!far.count
        near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true
      })
    }
  sets.clear()
}
const view = new T.Frustum(),
  vp = new T.Matrix4()
export function updateKit(cam: T.Camera, height: number, t: number) {
  cam.updateMatrixWorld()
  view.setFromProjectionMatrix(
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  )
  for (const draw of draws) draw(cam, height)
  finish.uniforms.lean.value = height > 0 && height <= 600
  finish.uniforms.clock.value = t
}
