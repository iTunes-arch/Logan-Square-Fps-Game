import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js'

// Low-cost, box-projected strip lights. The lit ceiling and the row of wall
// sconces are evaluated at the reflected ray's intersection with the room.
// Brushed metal, paint and glazing share a single geometry layout.
export function finishMaterial(glass = false, instanced = false, cab = false) {
  return new T.ShaderMaterial({
    transparent: glass,
    forceSinglePass: true,
    depthWrite: !glass,
    side: T.DoubleSide,
    defines: {
      GLAZING: glass ? 1 : 0,
      ARM: instanced ? 1 : 0,
      CAB: cab ? 1 : 0,
    },
    vertexShader: `
   varying vec3 pos,n;
   varying vec4 ink;
   #if ARM
    attribute vec3 color;
   #else
    attribute vec4 coat;
   #endif
   void main(){
    mat4 world=modelMatrix;
    #if ARM
      world=world*instanceMatrix;
      ink=vec4(color,.92);
    #else
      ink=coat;
    #endif
    vec4 p=world*vec4(position,1.);
    pos=p.xyz;n=mat3(world)*normal;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
    fragmentShader: `
   varying vec3 pos,n;
   varying vec4 ink;
   float soft(float x){return 1./(1.+x*x);}
   void main(){
    vec3 dir=normalize(pos-cameraPosition);
    vec3 N=normalize(n);
    if(dot(dir,N)>0.)N=-N;
    vec3 r=reflect(dir,N);
    float upper=step(.01,pos.z);
    float ceiling=mix(5.75,7.14,upper);
    vec3 top=pos+r*((ceiling-pos.y)/max(.04,r.y));
    vec3 wall=pos+r*((sign(r.x)*6.6-pos.x)/(sign(r.x)*max(abs(r.x),.02)+.00001));
    float grid=.84+.16*cos(top.z*5.54);
    float roof=smoothstep(.015,.28,r.y)*(1.-smoothstep(1.72,3.1+upper*2.,abs(top.x)))*grid;
    float lamp=soft((wall.y-2.83-upper*2.9)*3.)*soft((mod(wall.z,6.8)-3.4)*.92);
    float rim=pow(1.-clamp(-dot(dir,N),0.,1.),4.);
    float base=mix(.52,.98,smoothstep(-.8,.9,N.y));
    float bay=soft((mod(pos.z,6.8)-3.4)*.52);
    float ao=mix(.52,1.,smoothstep(-.08,.66,pos.y-4.*step(7.95,pos.z)));
    float glint=.22*soft((r.y-.23)*8.)+.11*soft((r.y+.51)*6.);
    float brush=fract(sin(dot(floor(pos*vec3(64.,1240.,64.)),vec3(12.9898,78.233,34.017)))*4358.545);
    vec3 sky=vec3(1.,.915,.76)*(roof*1.17+lamp*1.29)+vec3(.83,.91,1.)*(glint+rim*.42);
    vec3 c=ink.rgb*(base*(.73+bay*.28)+.045)*(1.06-.12*brush);
    c+=sky*ink.a*(.32+ink.r*.65);
    c+=vec3(.0,.065,.128)*soft((pos.y-.28)*4.)*ink.a*step(3.4,abs(pos.x));
    c*=1.-.24*soft((pos.y-4.18)*6.)*step(13.,pos.z);
    c*=ao*(1.-.47*smoothstep(24.,41.,-pos.z));
    #if CAB
      // Broad rolls in the pressed sheet and soft dirt at frame seams.
      float x=abs(pos.x-4.95);
      float y=pos.y;
      float roll=.81+.084*cos(x*16.+r.x*2.)+.075*sin(y*4.+r.y);
      float gaskets=max(abs(x-.828)-.365,abs(y-1.879)-.698);
      float seal=soft(gaskets*19.)+.8*soft((x-.397)*23.);
      float socket=soft((length(vec2(abs(x-.828)-.155,y-.716))-.124)*25.);
      float wear=.93+.07*fract(sin(floor(x*92.)*41.633)*739.41);
      float grain=.96+.04*sin(x*670.+sin(y*1.3+x*38.));
      float fall=1.-.21*soft((y-.19)*3.);
      float weight=step(.16,ink.r)*step(ink.r,.64);
      c*=mix(1.,roll*wear*grain*fall*(1.-.32*seal)*(1.-.3*socket),weight);
      c+=weight*vec3(.26,.217,.168)*soft((y-2.88+r.y*.63)*5.3);
    #endif
    float alpha=1.;
    #if GLAZING
      alpha=clamp(.135+rim*.49+roof*.33+lamp*.27,.12,.73);
    #endif
    float dist=length(pos-cameraPosition);
    gl_FragColor=vec4(mix(vec3(.076,.084,.104),c,exp(-.00043*dist*dist)),alpha);
    #include <colorspace_fragment>
   }`,
  })
}

export class Fabrication {
  private parts: T.BufferGeometry[] = []
  constructor(private glass = false) {}
  add(
    geo: T.BufferGeometry,
    colour: number,
    shine: number,
    x: number,
    y: number,
    z: number,
  ) {
    geo.deleteAttribute('uv')
    const g = geo.index ? geo : mergeVertices(geo)
    g.translate(x, y, z)
    const c = new T.Color(colour)
    const attr = new T.BufferAttribute(
      new Float32Array(4 * g.getAttribute('position').count),
      4,
    )
    for (let i = 0; i < attr.count; i++) attr.setXYZW(i, c.r, c.g, c.b, shine)
    g.setAttribute('coat', attr)
    this.parts.push(g)
    return g
  }
  round(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    shine = 0.8,
    tilt = 0,
    segments = 1,
  ) {
    return this.add(
      new RoundedBoxGeometry(w, h, d, segments, r).rotateX(tilt),
      c,
      shine,
      x,
      y,
      z,
    )
  }
  pipe(
    c: number,
    points: number[][],
    r: number,
    shine = 0.86,
    steps = points.length * 3,
    sides = 10,
  ) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3().fromArray(p)),
    )
    this.add(new T.TubeGeometry(path, steps, r, sides), c, shine, 0, 0, 0)
  }
  disc(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    len: number,
    shine = 0.8,
    tilt = Math.PI / 2,
  ) {
    this.add(
      new T.CylinderGeometry(
        r,
        r,
        len,
        r < 0.02 ? 8 : r < 0.05 ? 12 : 24,
      ).rotateX(tilt),
      c,
      shine,
      x,
      y,
      z,
    )
  }
  finish(group: T.Group, style?: 'cab') {
    const g = mergeGeometries(this.parts)
    const m = new T.Mesh(g, finishMaterial(this.glass, false, style === 'cab'))
    m.userData.castBake = !this.glass
    group.add(m)
    this.parts = []
  }
}
