import * as T from 'three'
import { grainMap } from './depot'

// Follow the staggered brick bonds and raised tactile paving in the diffuse
// maps. Fade the profiles as the pixel footprint grows to avoid sparkling.
export function glaze(map: T.Texture, edge = false) {
  const mat = new T.MeshBasicMaterial({ map })
  mat.customProgramCacheKey = () => (edge ? 'raised-dot' : 'glazed-brick')
  mat.onBeforeCompile = (s) => {
    s.uniforms.relief = grainMap
    s.vertexShader =
      'varying vec3 pointOnSurface;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\npointOnSurface=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    s.fragmentShader =
      'uniform sampler2D relief; varying vec3 pointOnSurface;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec3 eyeRay=normalize(cameraPosition-pointOnSurface);
    vec2 uvFace=vec2(vMapUv.x,1.-vMapUv.y);
    vec3 detail=texture2D(relief,uvFace*${edge ? 'vec2(.64,1.7)' : 'vec2(5.4,6.2)'}).rgb-.5;
    ${
      edge
        ? `
    vec2 dots=uvFace*vec2(256.,512.)/19.67;
    float resolve=1.-smoothstep(.16,.65,length(fwidth(dots)));
    vec2 offset=fract(dots)-.5;
    float dist=length(offset);
    float dome=(1.-smoothstep(.214,.32,dist))*resolve;
    vec2 slope=offset*dome*2.+.15*detail.xy;
    vec3 bounced=reflect(-eyeRay,normalize(vec3(slope.x,1.,slope.y)));
    float projected=pointOnSurface.x+5.6*bounced.x/max(.31,bounced.y);
    float sheen=(1.-smoothstep(1.8,4.2,abs(projected)))*smoothstep(.04,.31,bounced.y);
    float rim=1.-clamp(eyeRay.y,.0,1.);
    outgoingLight*=vec3(.67,1.11,1.32)*(.97+.12*detail.b+.44*dome);
    outgoingLight+=vec3(.64,.94,1.)*(.034+.21*dome+.13*rim*rim)*sheen;
    `
        : `
    vec2 bricks=uvFace*vec2(32.,1024./13.);
    float resolve=1.-smoothstep(.11,.59,length(fwidth(bricks)));
    bricks.x-=.5*mod(floor(bricks.y),2.);
    vec2 edgeDist=fract(bricks)*vec2(32.,13.);
    vec2 slope=resolve*(smoothstep(vec2(29.,10.),vec2(32.,13.),edgeDist)
                 -1.+smoothstep(vec2(1.),vec2(3.),edgeDist));
    float side=sign(pointOnSurface.x);
    vec3 n=pointOnSurface.z>21.?vec3(0.,0.,-1.):vec3(-side,0.,0.);
    vec3 tangent=vec3(n.z,0.,-n.x);
    vec2 bump=slope*.33+detail.xy*.097;
    n=normalize(n+tangent*bump.x-vec3(0.,bump.y,0.));
    vec3 reflected=reflect(-eyeRay,n);
    float gloss=pow(1.-clamp(dot(eyeRay,n),0.,1.),3.);
    float smear=smoothstep(.18,.82,reflected.y);
    float pool=1.-smoothstep(.25,3.38,abs(mod(pointOnSurface.z,6.8)-3.4));
    outgoingLight*=1.-.32*slope.y+.065*detail.b;
    outgoingLight+=vec3(.68,.85,1.)*(.015+.077*gloss)*smear+
      vec3(1.,.76,.48)*pool*(.018+.083*gloss)*max(.0,reflected.y);
    `
    }
    #include <opaque_fragment>`,
      )
  }
  return mat
}
