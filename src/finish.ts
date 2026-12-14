import { grainMap } from './depot'
import { reflection } from './reflection'
import * as T from 'three'
import surfaces from './surfaces.webp'
import { texture, grad, noise, rnd } from './art'

// Blend the material scans into the original light maps once, off the render loop.
const sheet = new Image()
sheet.src = surfaces
const ready = sheet.decode().catch(() => null)
export function distress(
  target: T.Texture,
  index: number,
  count: number,
  strength: number,
) {
  ready.then((result) => {
    if (result === null) return
    const cv = target.image as HTMLCanvasElement
    const c = cv.getContext('2d')!
    c.save()
    c.globalAlpha = strength
    c.globalCompositeOperation = 'multiply'
    const tile = sheet.width / 2
    for (let j = 0; j < count; j++)
      for (let i = 0; i < count; i++) {
        const w = cv.width / count,
          h = cv.height / count
        c.save()
        c.translate((i + (i % 2)) * w, (j + (j % 2)) * h)
        c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
        c.drawImage(
          sheet,
          (index % 2) * tile + 6,
          Math.floor(index / 2) * tile + 6,
          tile - 12,
          tile - 12,
          0,
          0,
          w + 0.2,
          h + 0.2,
        )
        c.restore()
      }
    c.restore()
    target.needsUpdate = true
  })
}
export const concrete = texture(512, 512, (c) => {
  grad(c, ['#79889a', '#aec7ce', '#e5e0d3', '#c1bcb2', '#6e7781'], true)
  noise(c, 13)
})
distress(concrete, 2, 1, 0.58)
export const timber = texture(512, 96, (c, w, h) => {
  grad(c, ['#473528', '#bd8758', '#cba376', '#bc8854', '#8b532d', '#382419'])
  for (let i = 0; i < 500; i++) {
    c.fillStyle = 'rgba(54,17,9,' + rnd() * 0.21 + ')'
    c.fillRect(rnd() * w - 125, rnd() * h, 50 + rnd() * 277, 0.25 + rnd() * 1.2)
  }
  noise(c, 30)
})
distress(timber, 2, 1, 0.48)
export const alloy = texture(512, 512, (c) => {
  grad(
    c,
    ['#526475', '#e0e9ef', '#677684', '#344357', '#92afc1', '#485564'],
    true,
  )
  noise(c, 22)
})
distress(alloy, 3, 1, 0.44)
export const cladding = texture(256, 128, (c) => {
  grad(c, ['#b7c0c6', '#d9e4e7', '#798991'])
  noise(c, 10)
})
distress(cladding, 2, 1, 0.46)

// Project a softened image of the fluorescent bays onto polished terrazzo.
// This has no second camera or offscreen scene render.
const headlight = { value: 0 },
  pulse = { value: 1 }
export function updateReflections(z: number, t: number) {
  headlight.value = z
  pulse.value =
    1 -
    0.2 *
      Math.pow(Math.max(0, Math.sin(1.74 * t)), 21) *
      (0.5 + 0.5 * Math.sin(t * 21))
}
export const polish = new T.MeshBasicMaterial()
polish.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, reflection)
  s.uniforms.floorGrain = grainMap
  s.uniforms.cab = headlight
  s.uniforms.pulse = pulse
  s.vertexShader =
    'varying vec3 surfacePoint;\n' +
    s.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n surfacePoint=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  s.fragmentShader =
    'uniform sampler2D floorGrain,floorView;uniform mat4 floorMatrix;uniform float floorHeight,cab,pulse;varying vec3 surfacePoint;\n' +
    s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
 #include <map_fragment>
 vec3 eye=cameraPosition-surfacePoint;
 vec3 relief=texture2D(floorGrain,surfacePoint.xz*.56).rgb-.5;
 float scatter=diffuseColor.g-.29+.13*relief.b;
 vec2 ceiling=surfacePoint.xz-eye.xz*(surfacePoint.y>2.0?3.12:5.74)/max(.25,eye.y);
 float strip=abs(fract(ceiling.y/1.133+scatter*.24)-.5);
 float panel=1.-smoothstep(1.6,3.2,abs(ceiling.x+scatter*.6));
 float pass=1.-smoothstep(24.,30.,abs(ceiling.y));
 float light=mix(.14,1.,smoothstep(.04,.33,strip));
 float angle=1.-clamp(normalize(eye).y,0.,1.);
 float scuff=clamp(.73+scatter*2.1,.05,1.);
 float zone=surfacePoint.z;
 float x=surfacePoint.x;
 float soft=.5+.5*cos(zone*1.2566+2.51);
 float cut=1.-smoothstep(1.,3.,abs(x));
 float sky=mix(.55,1.02,soft)*cut;
 diffuseColor.rgb=diffuseColor.rgb*(vec3(.938,.861,.751)+vec3(.315,.253,.17)*sky*pulse);
 float pool=1.-smoothstep(2.,6.,abs(x));
 float overhead=surfacePoint.y>2.?1.:panel*pass;
 diffuseColor.rgb+=vec3(1.,.951,.86)*overhead*light*scuff*(.032+.143*angle*angle)*pulse;
 float lamps=1.-smoothstep(.0,5.,abs(zone-cab-2.));
 float railSide=smoothstep(1.,3.4,x);
 diffuseColor.rgb+=railSide*lamps*vec3(.88,.53,.17)*scuff;
 float beyond=smoothstep(12.,19.,zone);
 diffuseColor.rgb+=beyond*vec3(.64,.79,1.)*scuff*(.31+.35*abs(sin(x*.9)));
 // The upper windows cast soft, angled shafts across the fare hall.
 float edge=abs(abs(x+.22*(zone-20.))-3.72);
 float daylight=(1.-smoothstep(.85,1.98,edge))*smoothstep(9.4,19.2,zone);
 float mullion=smoothstep(.018,.094,abs(fract((x+.22*zone)*.91)-.5));
 diffuseColor.rgb+=daylight*vec3(1.00,.81,.58)*(.3+.7*mullion);
 float shadows=1.-smoothstep(.0,1.9,abs(zone-15.55));
 diffuseColor.rgb*=1.-shadows*(.31+.3*cos(x*4.456));

 diffuseColor.rgb+=vec3(.028,.015,.009)*scuff;
 `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
 if(abs(floorHeight-surfacePoint.y)<.1){
   vec4 proj=floorMatrix*vec4(surfacePoint.x,-surfacePoint.z,0.,1.);
   vec2 st=proj.xy/max(proj.w,.0001);
   vec2 border=min(st,1.-st);
   float fade=smoothstep(.0,.08,min(border.x,border.y));
   vec2 wobble=vec2(.011,.037)*(scatter-.036)+relief.xy*vec2(.008,.022);
   vec2 blur=vec2(.001,.007+.008*angle);
   vec3 wet=texture2D(floorView,st+wobble).rgb*.5;
   wet+=.25*(texture2D(floorView,st+wobble+blur).rgb+texture2D(floorView,st+wobble-blur).rgb);
   outgoingLight=mix(outgoingLight,wet,fade*clamp(.091+.32*angle*angle+scatter*.39,.064,.44));
 }
 #include <opaque_fragment>`,
      )
}
