import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Sample the actual station depth before clearing it for the foreground.
// Include moving objects, stair treads and newly broken props in the result.
export function contact(frame: T.WebGLRenderTarget) {
  const occlusion = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const depth = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const vertexShader =
    'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const uniforms = {
    depth: { value: depth },
    projection: { value: new T.Vector2() },
    pixel: { value: new T.Vector2() },
  }
  const estimate = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader,
      fragmentShader: `
  varying vec2 p;
  uniform sampler2D depth;
  uniform vec2 projection,pixel;
  vec3 pos(vec2 t){
   float z=.04/(1.-texture2D(depth,t).r*(1.-.04/165.));
   return vec3((2.*t-1.)*projection,-1.)*z;
  }
  void main(){
   vec3 a=pos(p);
   if(a.z< -29.){gl_FragColor=vec4(1.);return;}
   vec3 dx=pos(p+vec2(pixel.x,0.))-a,dx2=a-pos(p-vec2(pixel.x,0.));
   vec3 dy=pos(p+vec2(0.,pixel.y))-a,dy2=a-pos(p-vec2(0.,pixel.y));
   vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2));
   float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   vec2 dir=vec2(cos(angle),sin(angle));
   float oc=0.;
   for(int j=0;j<12;j++){
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
     float d=(float(j)+.9)/12.;
     vec3 delta=pos(p+dir*max(vec2(.0012),.215*d*d/(-a.z*projection)))-a;
     float dist=max(.001,length(delta));
     oc+=max(0.,dot(n,delta)/dist-.064)*(1.-smoothstep(.04,.54,dist));
   }
   float light=clamp(1.-oc*.118,.42,1.);
   gl_FragColor=vec4(light,light,light,1.);
  }`,
    }),
  )
  const step = { value: new T.Vector2() }
  const darken = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: { mask: { value: occlusion.texture }, stepSize: step },
      transparent: true,
      premultipliedAlpha: true,
      blending: T.MultiplyBlending,
      depthTest: false,
      depthWrite: false,
      vertexShader,
      fragmentShader: `varying vec2 p;uniform sampler2D mask;uniform vec2 stepSize;
   void main(){
    vec2 a=stepSize*.72,b=vec2(a.x,-a.y);
    float ao=.25*(texture2D(mask,p+a).r+texture2D(mask,p-a).r+texture2D(mask,p+b).r+texture2D(mask,p-b).r);
    gl_FragColor=vec4(vec3(ao),1.);
   }`,
    }),
  )
  frame.depthTexture = depth
  return (renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) => {
    const { width: w, height: h } = frame
    if (h < 670) return
    occlusion.setSize(Math.ceil(w * 0.5), Math.ceil(h * 0.5))
    step.value.set(1 / occlusion.width, 1 / occlusion.height)
    uniforms.pixel.value.set(1 / w, 1 / h)
    uniforms.projection.value.set(
      1 / camera.projectionMatrix.elements[0],
      1 / camera.projectionMatrix.elements[5],
    )
    renderer.setRenderTarget(occlusion)
    estimate.render(renderer)
    renderer.setRenderTarget(frame)
    darken.render(renderer)
  }
}
