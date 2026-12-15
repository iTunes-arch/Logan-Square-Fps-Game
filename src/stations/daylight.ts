import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { Pipeline } from '../level'

// Outdoor pipeline: the scene renders linear HDR into a half-float target
// (multisampled on larger frames), bright areas spread into a quarter-size
// bloom, and one composite pass applies exposure, the AgX filmic curve, a
// daylight grade, vignette and FXAA when multisampling is off.
export function daylight(
  renderer: T.WebGLRenderer,
  sunDir?: T.Vector3,
): Pipeline & {
  exposure: { value: number }
} {
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: true,
  })
  // Depth is kept as a texture. The hands are drawn into the same frame
  // after clearing depth, so shade() copies the scene's eye depth (metres)
  // into linear first; the ink lines, sun shafts and occlusion read that.
  frame.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const linear = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  linear.texture.minFilter = linear.texture.magFilter = T.NearestFilter
  const linClip = new T.Vector2(0.04, 165)
  const linPass = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: { depth: { value: frame.depthTexture }, clip: { value: linClip } },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D depth;uniform vec2 clip;varying vec2 p;
      void main(){
        float d=texture2D(depth,p).x;
        float z=d*2.-1.;
        float e=2.*clip.x*clip.y/(clip.y+clip.x-z*(clip.y-clip.x));
        gl_FragColor=vec4(d>.99999?6.e4:e,0.,0.,1.);
      }`,
    }),
  )
  const half = () =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthBuffer: false,
    })
  const glowA = half(),
    glowB = half(),
    shaftTarget = half()
  // Sun shafts: at quarter size, march from each pixel toward the sun's
  // place on screen and gather the open sky the ray passes; everything that
  // blocks the sky (viaduct ties, canopy, columns) leaves a dark streak.
  const sunUV = new T.Vector2(),
    shaftGain = { value: 0 }
  const shaftShader = new T.ShaderMaterial({
    uniforms: {
      image: { value: frame.texture },
      depth: { value: linear.texture },
      sun: { value: sunUV },
      aspect: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D image,depth;uniform vec2 sun;uniform float aspect;varying vec2 p;
    void main(){
      vec2 dir=(sun-p)/22.*.85;
      vec2 uv=p+dir*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
      vec3 sum=vec3(0.);float fall=1.;
      for(int i=0;i<22;i++){
        float sky=step(6.e4,texture2D(depth,uv).x);
        vec2 off=(uv-sun)*vec2(aspect,1.);
        float near=exp(-dot(off,off)*5.);
        sum+=min(texture2D(image,uv).rgb,vec3(6.))*sky*near*fall;
        fall*=.95;uv+=dir;
      }
      gl_FragColor=vec4(sum/22.,1.);
    }`,
  })
  const shafts = new FullScreenQuad(shaftShader)
  const blurShader = new T.ShaderMaterial({
    uniforms: {
      source: { value: null as T.Texture | null },
      stride: { value: new T.Vector2() },
      extract: { value: true },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D source;uniform vec2 stride;uniform bool extract;varying vec2 p;
    vec3 tap(float x){
      vec3 c=texture2D(source,p+stride*x).rgb;
      if(!extract) return c;
      float l=max(c.r,max(c.g,c.b));
      return c*smoothstep(1.1,3.2,l)*min(1.,6./max(l,1e-3));
    }
    void main(){
      vec3 c=.2*tap(0.)+.18*(tap(-1.3)+tap(1.3))+.13*(tap(-3.2)+tap(3.2))+.08*(tap(-5.6)+tap(5.6))+.01*(tap(-8.)+tap(8.));
      gl_FragColor=vec4(c,1.);
    }`,
  })
  const blur = new FullScreenQuad(blurShader)
  // Ambient occlusion at half size (High and Ultra): view positions from
  // depth, a 12-tap spiral within 0.75 m, then a depth-aware blur. The
  // lightmaps already hold the static occlusion; this grounds what moves
  // (the crowd, the train, props) and deepens contact in corners.
  const aoRaw = half(),
    aoSoft = half()
  const projInfo = new T.Vector4()
  const aoShader = new T.ShaderMaterial({
    uniforms: {
      depth: { value: linear.texture },
      projInfo: { value: projInfo },
      scale: { value: 1 },
      texel: { value: new T.Vector2() },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D depth;uniform vec4 projInfo;uniform vec2 texel;uniform float scale;varying vec2 p;
    float eye(vec2 uv){return texture2D(depth,uv).x;}
    vec3 pos(vec2 uv){float z=eye(uv);return vec3((uv*projInfo.xy+projInfo.zw)*z,-z);}
    void main(){
      if(eye(p)>5.e4){gl_FragColor=vec4(1.,5.e4,0.,1.);return;}
      vec3 c=pos(p);
      vec3 px=pos(p+vec2(texel.x,0.))-c,nx=c-pos(p-vec2(texel.x,0.));
      vec3 py=pos(p+vec2(0.,texel.y))-c,ny=c-pos(p-vec2(0.,texel.y));
      vec3 n=normalize(cross(abs(px.z)<abs(nx.z)?px:nx,abs(py.z)<abs(ny.z)?py:ny));
      float r=.75*scale/(-c.z);// scale = P11 / 2
      float spin=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832;
      float sum=0.;
      for(int i=0;i<12;i++){
        float f=(float(i)+.5)/12.;
        float a=spin+float(i)*2.3998;
        vec2 o=vec2(cos(a)*projInfo.y/projInfo.x,sin(a))*r*f;
        vec3 v=pos(p+o)-c;
        float vv=dot(v,v);
        sum+=max(0.,dot(v,n)+c.z*.002)/(vv+.01)*step(vv,.75*.75*2.);
      }
      float ao=max(0.,1.-sum*(2./12.)*.55);
      ao=mix(ao,1.,smoothstep(28.,60.,-c.z));
      gl_FragColor=vec4(ao,-c.z,0.,1.);
    }`,
  })
  const aoPass = new FullScreenQuad(aoShader)
  const aoBlurShader = new T.ShaderMaterial({
    uniforms: { source: { value: aoRaw.texture }, texel: { value: new T.Vector2() } },
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D source;uniform vec2 texel;varying vec2 p;
    void main(){
      vec2 c=texture2D(source,p).rg;
      float sum=0.,w=0.;
      for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
        vec2 s=texture2D(source,p+vec2(float(x),float(y))*texel).rg;
        float k=exp(-abs(s.g-c.g)*8./max(c.g,1.));
        sum+=s.r*k;w+=k;
      }
      gl_FragColor=vec4(sum/w,c.g,0.,1.);
    }`,
  })
  const aoBlur = new FullScreenQuad(aoBlurShader)
  const aoStrength = { value: 0 }
  const pixel = new T.Vector2()
  const exposure = { value: 1.25 }
  const composite = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      image: { value: frame.texture },
      bloom: { value: glowB.texture },
      exposure,
      time: { value: 0 },
      depth: { value: linear.texture },
      // Depth after the first-person hands are drawn (cleared to 1 first):
      // marks the gun so world-space ink, shafts and AO stay off it.
      front: { value: frame.depthTexture },
      pixel: { value: pixel },
      ink: { value: 0.6 },
      shafts: { value: shaftTarget.texture },
      shaftGain,
      occlusion: { value: aoSoft.texture },
      aoStrength,
    },
    vertexShader:
      'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 coord;
    uniform sampler2D image,bloom,depth,front,shafts,occlusion;uniform float exposure,time,ink,shaftGain,aoStrength;uniform vec2 pixel;
    float eye(vec2 uv){return min(texture2D(depth,uv).x,2000.);}
    // Stylised ink: darken where depth jumps relative to distance, so
    // silhouettes read like a painted illustration; fades out with range.
    float edges(vec2 uv){
      float d=eye(uv);
      float a=eye(uv+vec2(pixel.x,0.)),b=eye(uv-vec2(pixel.x,0.));
      float c=eye(uv+vec2(0.,pixel.y)),e=eye(uv-vec2(0.,pixel.y));
      // Second difference ignores smooth slopes (floors seen at a grazing angle).
      float j=max(abs(a+b-2.*d),abs(c+e-2.*d))/d;
      return smoothstep(.04,.16,j)*(1.-smoothstep(25.,120.,d));
    }
    // AgX base contrast (Troy Sobotka), as fitted for real-time use.
    vec3 agx(vec3 c){
      const mat3 inM=mat3(.842479062253094,.0423282422610123,.0423756549057051,
        .0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
      const mat3 outM=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,
        -.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
      c=inM*max(c,vec3(1e-10));
      c=clamp(log2(c),-12.47393,4.026069);
      c=(c+12.47393)/16.500999;
      vec3 x2=c*c,x4=x2*x2;
      c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
      // AgX "punchy" look: deeper midtones and richer colour for strong daylight.
      c=pow(max(c,vec3(0.)),vec3(1.3));
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=l+(c-l)*1.35;
      c=outM*c;
      return clamp(c,0.,1.);
    }
    vec3 grade(vec3 c){
      float l=dot(c,vec3(.2126,.7152,.0722));
      // Stylised split tone: teal-blue shadows, cream highlights, richer
      // mid colour, and an S-curve with clean whites.
      c=mix(vec3(l),c,1.16);
      c+=mix(vec3(-.012,.004,.026),vec3(.018,.009,-.014),smoothstep(.12,.8,l));
      c=c*c*(3.-2.*c)*.32+c*.68;
      return c;
    }
    float hands(vec2 uv){return step(texture2D(front,uv).x,.99999);}
    vec3 shade(vec2 uv){
      float held=hands(uv);
      vec3 hdr=texture2D(image,uv).rgb*exposure;
      hdr*=mix(1.,texture2D(occlusion,uv).r,aoStrength*(1.-held));
      hdr+=texture2D(bloom,uv).rgb*.07;
      hdr+=texture2D(shafts,uv).rgb*vec3(1.,.82,.6)*shaftGain*(1.-.7*held);
      return grade(agx(hdr));
    }
    float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){
      vec3 c=shade(coord);
      c=mix(c,c*vec3(.22,.2,.2),edges(coord)*ink*(1.-hands(coord)));
      vec2 v=coord*(1.-coord);
      c*=mix(.8,1.,smoothstep(0.,.06,v.x*v.y));
      // Ordered dither keeps the sky gradient free of bands.
      c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
      c=clamp(c,0.,1.);
      // Luma in alpha for the FXAA pass.
      gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));
    }`,
  })
  const quad = new FullScreenQuad(composite)
  // FXAA on the graded 8-bit frame: every tap is one texture read.
  const ldr = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const fxaaShader = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { image: { value: ldr.texture }, pixel: { value: pixel } },
    vertexShader:
      'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 coord;uniform sampler2D image;uniform vec2 pixel;
    void main(){
      vec4 m=texture2D(image,coord);
      float a=texture2D(image,coord-pixel).a,b=texture2D(image,coord+pixel*vec2(1.,-1.)).a;
      float d=texture2D(image,coord+pixel*vec2(-1.,1.)).a,e=texture2D(image,coord+pixel).a;
      float lo=min(m.a,min(min(a,b),min(d,e))),hi=max(m.a,max(max(a,b),max(d,e)));
      vec3 c=m.rgb;
      if(hi-lo>max(.05,hi*.12)){
        vec2 dir=vec2(d+e-a-b,a+d-b-e);
        dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.03*(a+b+d+e)+.008),vec2(-5.),vec2(5.))*pixel;
        vec4 n1=(texture2D(image,coord-dir*.167)+texture2D(image,coord+dir*.167))*.5;
        vec4 n2=.5*n1+.25*(texture2D(image,coord-dir*.5)+texture2D(image,coord+dir*.5));
        c=(n2.a<lo||n2.a>hi)?n1.rgb:n2.rgb;
      }
      gl_FragColor=vec4(c,1.);
    }`,
  })
  const fxaaQuad = new FullScreenQuad(fxaaShader)
  let fxaaOn = false
  let bloomOn = true
  let aoOn = false
  return {
    exposure,
    begin(t: number, aa: boolean) {
      const { width, height } = renderer.domElement
      // Multisample the HDR frame only at Ultra (1080p); FXAA below.
      const samples = aa && height > 900 ? 4 : 0
      if (frame.width !== width || frame.height !== height || frame.samples !== samples) {
        frame.setSize(width, height)
        if (frame.samples !== samples) {
          frame.samples = samples
          frame.dispose()
        }
      }
      if (linear.width !== width || linear.height !== height) linear.setSize(width, height)
      fxaaOn = aa && samples === 0
      if (fxaaOn && (ldr.width !== width || ldr.height !== height)) ldr.setSize(width, height)
      composite.uniforms.time.value = t % 100
      bloomOn = height > 500
      aoOn = height > 700
      aoStrength.value = aoOn ? 1 : 0
      if (aoOn && (aoRaw.width !== Math.ceil(width / 2) || aoRaw.height !== Math.ceil(height / 2))) {
        aoRaw.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
        aoSoft.setSize(aoRaw.width, aoRaw.height)
        aoShader.uniforms.texel.value.set(1 / aoRaw.width, 1 / aoRaw.height)
        aoBlurShader.uniforms.texel.value.set(1 / aoRaw.width, 1 / aoRaw.height)
      }
      if (bloomOn) {
        glowA.setSize(Math.ceil(width / 4), Math.ceil(height / 4))
        glowB.setSize(glowA.width, glowA.height)
      }
      pixel.set(1 / width, 1 / height)
      renderer.setRenderTarget(frame)
      renderer.clear()
    },
    shade(camera: T.PerspectiveCamera) {
      linClip.set(camera.near, camera.far)
      // View ray per uv: x = (2u - 1) / P00, y = (2v - 1) / P11.
      const e = camera.projectionMatrix.elements
      projInfo.set(2 / e[0], 2 / e[5], -1 / e[0], -1 / e[5])
      aoShader.uniforms.scale.value = e[5] / 2
      // Before the hands clear depth: keep the scene's eye depth, and work
      // out the occlusion while it is at hand.
      const back = renderer.getRenderTarget()
      renderer.setRenderTarget(linear)
      linPass.render(renderer)
      if (aoOn) {
        renderer.setRenderTarget(aoRaw)
        aoPass.render(renderer)
        renderer.setRenderTarget(aoSoft)
        aoBlur.render(renderer)
      }
      renderer.setRenderTarget(back)
      shaftGain.value = 0
      if (!sunDir || !bloomOn) return
      // Strongest looking toward the sun, gone when it is behind.
      const ahead = camera.getWorldDirection(new T.Vector3()).dot(sunDir)
      if (ahead < 0.05) return
      const at = camera.position.clone().addScaledVector(sunDir, 500).project(camera)
      sunUV.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5)
      shaftShader.uniforms.aspect.value = camera.aspect
      shaftGain.value = 0.55 * T.MathUtils.smoothstep(ahead, 0.05, 0.6)
    },
    compositeCalls() {
      return (bloomOn ? 3 : 1) + (fxaaOn ? 1 : 0) + (shaftGain.value > 0 ? 1 : 0) + (aoOn ? 2 : 0) + 1
    },
    finish() {
      const u = blurShader.uniforms
      if (bloomOn) {
        u.source.value = frame.texture
        u.stride.value.set(1 / frame.width, 0)
        u.extract.value = true
        renderer.setRenderTarget(glowA)
        blur.render(renderer)
        u.source.value = glowA.texture
        u.stride.value.set(0, 1 / glowA.height)
        u.extract.value = false
        renderer.setRenderTarget(glowB)
        blur.render(renderer)
      } else {
        renderer.setRenderTarget(glowB)
        renderer.clear()
      }
      if (shaftGain.value > 0) {
        if (shaftTarget.width !== glowA.width || shaftTarget.height !== glowA.height)
          shaftTarget.setSize(glowA.width, glowA.height)
        renderer.setRenderTarget(shaftTarget)
        shafts.render(renderer)
      }
      if (fxaaOn) {
        renderer.setRenderTarget(ldr)
        quad.render(renderer)
        renderer.setRenderTarget(null)
        fxaaQuad.render(renderer)
      } else {
        renderer.setRenderTarget(null)
        quad.render(renderer)
      }
    },
  }
}

// Late-afternoon sky as a linear HDR equirectangular map: deep blue zenith,
// pale warm haze at the horizon, a bright sun and soft fair-weather cumulus.
export interface SkyPalette {
  zenith: [number, number, number]
  horizon: [number, number, number]
  warm: [number, number, number]
  sun: [number, number, number]
  // Share of the sky covered by cloud (0.52 is broken cumulus).
  cover?: number
}
// Golden hour: deep blue overhead, a warm amber band toward the low sun
// and a cooler, rosier haze opposite it.
export const GOLDEN: SkyPalette = {
  zenith: [0.09, 0.22, 0.62],
  horizon: [0.78, 0.74, 0.74],
  warm: [1.0, 0.66, 0.38],
  sun: [1, 0.7, 0.4],
}
// Early afternoon: a clear lake-blue sky, pale at the horizon, with a
// soft white sun and fair-weather cumulus.
export const AFTERNOON: SkyPalette = {
  zenith: [0.06, 0.2, 0.66],
  horizon: [0.7, 0.78, 0.88],
  warm: [0.96, 0.88, 0.74],
  sun: [1, 0.92, 0.8],
  cover: 0.56,
}

export function sky(sunDir: T.Vector3, w = 1024, h = 512, palette: SkyPalette = GOLDEN) {
  const data = new Float32Array(w * h * 4)
  const lattice = new Float32Array(64 * 64)
  let seed = 7
  for (let i = 0; i < lattice.length; i++) {
    seed = (seed * 16807) % 2147483647
    lattice[i] = seed / 2147483647
  }
  const value = (x: number, y: number) => {
    const xi = Math.floor(x),
      yi = Math.floor(y)
    const fx = x - xi,
      fy = y - yi
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy)
    const at = (a: number, b: number) => lattice[(((b % 64) + 64) % 64) * 64 + (((a % 64) + 64) % 64)]
    return (
      (at(xi, yi) * (1 - sx) + at(xi + 1, yi) * sx) * (1 - sy) +
      (at(xi, yi + 1) * (1 - sx) + at(xi + 1, yi + 1) * sx) * sy
    )
  }
  const fbm = (x: number, y: number) => {
    let s = 0,
      a = 0.5
    for (let o = 0; o < 5; o++) {
      s += a * value(x, y)
      x *= 2.03
      y *= 2.03
      a *= 0.5
    }
    return s
  }
  const zenith = new T.Color(...palette.zenith),
    horizon = new T.Color(...palette.horizon),
    warm = new T.Color(...palette.warm),
    ground = new T.Color(0.3, 0.26, 0.22),
    sunTint = new T.Color(...palette.sun)
  const coverAt = palette.cover ?? 0.52
  const flat = new T.Vector2(sunDir.x, sunDir.z).normalize()
  const d = new T.Vector3(),
    c = new T.Color()
  // Row 0 is the bottom of the map (v = 0, straight down); three looks up
  // u = atan(z, x) / 2pi + 0.5 and v = asin(y) / pi + 0.5.
  for (let j = 0; j < h; j++) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI
    for (let i = 0; i < w; i++) {
      const a = ((i + 0.5) / w - 0.5) * Math.PI * 2
      d.set(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat))
      const y = d.y
      const mu = Math.max(0, d.dot(sunDir))
      if (y >= 0) {
        const t = Math.pow(1 - y, 4.5)
        const side = Math.max(0, (d.x * flat.x + d.z * flat.y) / Math.max(1e-4, Math.hypot(d.x, d.z)))
        c.copy(zenith).lerp(horizon, t).lerp(warm, t * Math.pow(side, 2.5) * 0.85)
        c.multiplyScalar(1.6)
        // Mie glow around the sun.
        const glow = 0.9 * Math.pow(mu, 6) + 3 * Math.pow(mu, 90)
        c.r += sunTint.r * glow
        c.g += sunTint.g * glow
        c.b += sunTint.b * glow
        if (mu > 0.99995) c.setRGB(60, 40, 24)
        // Cumulus on a flat layer projected over the city.
        if (y > 0.02) {
          const u = (d.x / y) * 1.6,
            v = (d.z / y) * 1.6
          const n = fbm(u + 11, v + 3)
          const cover = Math.max(0, Math.min(1, (n - coverAt) * 4.5)) * Math.min(1, (y - 0.02) * 9)
          const lit = Math.pow(mu, 3)
          const cloud = new T.Color(1.15, 1.05, 1.12).lerp(new T.Color(2.6, 1.85, 1.2), lit)
          c.lerp(cloud, cover * 0.85)
        }
      } else {
        c.copy(ground).lerp(horizon, Math.pow(1 + y, 12) * 0.9)
      }
      const k = (j * w + i) * 4
      data[k] = c.r
      data[k + 1] = c.g
      data[k + 2] = c.b
      data[k + 3] = 1
    }
  }
  const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  t.mapping = T.EquirectangularReflectionMapping
  t.colorSpace = T.LinearSRGBColorSpace
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
