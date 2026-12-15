import { contact } from './contact'
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One composite pass applies edge-aware smoothing in display space,
// a subtle highlight veil, cool shadows and a warm white shoulder.
export function cinema(renderer: T.WebGLRenderer, scene: T.Scene) {
  const frame = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    stencilBuffer: false,
  })
  frame.texture.colorSpace = T.SRGBColorSpace
  const shadows = contact(frame)
  // The hands clear depth before the composite runs, so shade() keeps the
  // station's eye depth (metres) for the ink lines.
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
        float z=texture2D(depth,p).x*2.-1.;
        gl_FragColor=vec4(2.*clip.x*clip.y/(clip.y+clip.x-z*(clip.y-clip.x)),0.,0.,1.);
      }`,
    }),
  )
  const pixel = new T.Vector2()
  // Threshold at reduced resolution, spread bright lamps over nearby pixels.
  const glow = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const veil = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const filter = new T.ShaderMaterial({
    uniforms: {
      source: { value: frame.texture },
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
      return extract?c*smoothstep(.57,.99,max(c.r,max(c.g,c.b))):c;
    }
    void main(){
      vec3 c=.23*tap(0.)+.22*(tap(-1.25)+tap(1.25))+.12*(tap(-3.)+tap(3.))+.045*(tap(-5.)+tap(5.));
      gl_FragColor=vec4(c,1.);
    }`,
  })
  const blur = new FullScreenQuad(filter)
  const shader = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      image: { value: frame.texture },
      bloom: { value: veil.texture },
      optical: { value: false },
      pixel: { value: pixel },
      aa: { value: true },
      depth: { value: linear.texture },
      // Depth after the hands draw: keeps world ink lines off the gun.
      front: { value: frame.depthTexture },
      ink: { value: 0.5 },
    },
    vertexShader: `varying vec2 coord;
  void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 coord;uniform sampler2D image,bloom,depth,front;uniform bool optical;uniform vec2 pixel;uniform bool aa;uniform float ink;
   float eye(vec2 uv){return texture2D(depth,uv).x;}
   // Stylised ink on depth breaks, shared with the daylight pipeline.
   float edges(vec2 uv){
     float d=eye(uv);
     float a=eye(uv+vec2(pixel.x,0.)),b=eye(uv-vec2(pixel.x,0.));
     float c=eye(uv+vec2(0.,pixel.y)),e=eye(uv-vec2(0.,pixel.y));
     float j=max(abs(a+b-2.*d),abs(c+e-2.*d))/d;
     return smoothstep(.04,.16,j)*(1.-smoothstep(25.,120.,d));
   }
   float luma(vec3 rgb){return dot(rgb,vec3(.299,.587,.114));}
   vec3 readColor(vec2 uv){return sqrt(max(texture2D(image,uv).rgb,vec3(0.)));}
   void main(){
    vec3 c=readColor(coord);
    vec3 nw=readColor(coord-pixel),ne=readColor(coord+pixel*vec2(1.,-1.));
    vec3 sw=readColor(coord+pixel*vec2(-1.,1.)),se=readColor(coord+pixel);
    float a=luma(nw),b=luma(ne),d=luma(sw),e=luma(se),m=luma(c);
    float lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));
    if(aa && hi-lo>max(.066,hi*.14)){
      vec2 dir=vec2(d+e-a-b,a+d-b-e);
      dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.036*(a+b+d+e)+.009),vec2(-5.),vec2(5.))*pixel;
      vec3 nearTap=(readColor(coord-dir*.167)+readColor(coord+dir*.167))*.5;
      vec3 wideTap=.5*nearTap+.25*(readColor(coord-dir*.5)+readColor(coord+dir*.5));
      c=mix(c,(luma(wideTap)<lo||luma(wideTap)>hi)?nearTap:wideTap,.88);
    }
    vec3 glow=max(vec3(0.),(nw+ne+sw+se)*.25-.74);
    c=c*1.069-.023+glow*.108;
    if(optical)c+=texture2D(bloom,coord).rgb*(1.-c)*.42;
    float light=smoothstep(.09,.87,luma(c));
    // Split tone shared with the daylight grade: cool teal in the tunnel
    // shadows, warm cream on the lit tile, a little more colour overall.
    c+=mix(vec3(-.006,.01,.024),vec3(.03,.022,.006),light);
    c=mix(vec3(luma(c)),c,1.06);
    c=mix(c,c*c*(3.-2.*c),.18);
    vec2 gate=coord*(1.-coord);
    c*=mix(.87,1.02,smoothstep(.0,.047,gate.x*gate.y));
    c+=vec3(.009,.005,.002)*smoothstep(.45,.85,luma(c));
    c=mix(c,c*vec3(.24,.21,.2),edges(coord)*ink*(1.-step(texture2D(front,coord).x,.99999)));
    gl_FragColor=vec4(clamp(c,0.,1.),1.);
   }`,
  })
  const quad = new FullScreenQuad(shader)
  const dustGeo = new T.BufferGeometry(),
    p = []
  for (let i = 0; i < 650; i++)
    p.push(
      (Math.random() - 0.5) * 9,
      Math.random() * 5.4,
      -Math.random() * 34 + 1,
    )
  dustGeo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const dust = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      size: 0.011,
      color: 0xfff9d3,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(dust)
  return {
    begin(t: number, aa: boolean) {
      dust.position.set(
        Math.sin(t * 0.27) * 0.45,
        0.21 * Math.sin(t * 0.53),
        Math.cos(t * 0.32) * 0.47,
      )
      const { width, height } = renderer.domElement
      frame.setSize(width, height)
      linear.setSize(width, height)
      shader.uniforms.optical.value = height >= 480
      if (height >= 480) {
        glow.setSize(Math.ceil(width / 5), Math.ceil(height / 5))
        veil.setSize(glow.width, glow.height)
      }
      pixel.set(1 / width, 1 / height)
      shader.uniforms.aa.value = aa
      renderer.setRenderTarget(frame)
      renderer.clear()
    },
    shade(camera: T.PerspectiveCamera) {
      linClip.set(camera.near, camera.far)
      renderer.setRenderTarget(linear)
      linPass.render(renderer)
      renderer.setRenderTarget(frame)
      shadows(renderer, camera)
    },
    compositeCalls() {
      return (shader.uniforms.optical.value ? 3 : 1) + 1
    },
    finish() {
      if (shader.uniforms.optical.value) {
        const u = filter.uniforms
        u.source.value = frame.texture
        u.stride.value.set(1 / glow.width, 0)
        u.extract.value = true
        renderer.setRenderTarget(glow)
        blur.render(renderer)
        u.source.value = glow.texture
        u.stride.value.set(0, 1 / glow.height)
        u.extract.value = false
        renderer.setRenderTarget(veil)
        blur.render(renderer)
      }
      renderer.setRenderTarget(null)
      renderer.clear()
      quad.render(renderer)
    },
  }
}
