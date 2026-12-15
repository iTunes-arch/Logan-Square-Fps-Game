import type * as T from 'three'
import type { Surface } from './impacts'

// Everything the shared game loop needs to know about one station. Each
// station module builds its own scene, lighting and render pipeline and
// answers layout questions in world space (metres, y up, trains run +z).
export interface Breakable {
  group: T.Group
  hit: T.Box3
  hp: number
  max: number
  glass: boolean
}

export interface Pipeline {
  begin(t: number, aa: boolean): void
  shade(camera: T.PerspectiveCamera): void
  finish(): void
  compositeCalls(): number
}

export interface Frame {
  time: number
  phase: string
  round: number
  cam: T.PerspectiveCamera
  height: number
  trainZ: number
  scale: number
  playing: boolean
  prepareMirror: () => void
}

export interface Walker {
  lane: number
  passage: number
}

export interface Station {
  id: StationId
  name: string
  // Title screen copy. The title accepts <br>.
  title: string
  tagline: string
  objective: string
  footer: string
  // Second line of the body-camera overlay.
  unit: string
  // Camera far plane in metres when the station needs a longer view.
  far?: number
  walls: T.Box3[]
  props: Breakable[]
  // Turnstile line: centre x, floor height y and the plane z.
  gate: { x: number; y: number; z: number }
  train: { x: number; y: number; stop: number; title: number; approach: number }
  survivors: [number, number, number][]
  extras: [number, number, number][]
  start: { at: [number, number, number]; yaw: number; pitch: number }
  benchmark: { at: [number, number, number]; yaw: number; pitch: number }
  // Walkable floor under (x, z) for something currently at height y.
  floor(x: number, z: number, y: number): number
  // True where the player may not stand.
  outside(x: number, z: number, y: number): boolean
  // Distance along a shot (origin o, unit direction d) to a solid surface
  // that has no collision box, up to max; writes its outward normal to n.
  bulletStop?(o: T.Vector3, d: T.Vector3, max: number, n: T.Vector3): number
  // What a bullet hit at p (outward normal n, collision box if any) is
  // made of. Without it, thin boxes are steel and the rest masonry.
  surface?(p: T.Vector3, n: T.Vector3, box?: T.Box3): Surface | undefined
  // Highest head position for a jump.
  ceiling(x: number, z: number, y: number): number
  // Rise per metre travelled in +z (0 on level ground).
  slope(x: number, z: number, y: number): number
  // Moving walkway (escalator) speed along z under a walker, if any.
  belt?(x: number, z: number, y: number): number
  // Where the infected leave the car and the first heading.
  spawn(i: number, trainZ: number, out: T.Vector3): number
  // Next waypoint for an infected walker toward the survivors.
  steer(
    p: T.Vector3,
    e: Walker,
    passage: number,
    close: boolean,
    goal: T.Vector3,
    out: T.Vector3,
  ): T.Vector3
  // Base colour of the light falling on the first-person hands.
  // tilt nudges the reflected sky highlight across x and z.
  handLight(
    x: number,
    y: number,
    z: number,
    out: T.Vector3,
    tilt: T.Vector2,
  ): void
  titleCamera(cam: T.PerspectiveCamera, t: number): void
  pipeline: Pipeline
  ready: Promise<unknown>
  // Called once after the shared train, gates and crowd exist.
  attach(parts: { train: T.Group; gates: { arms: T.Object3D[] } }): void
  frame(f: Frame): void
}

export type StationId = 'logan' | 'california' | 'western'
export const stationIds: StationId[] = ['logan', 'california', 'western']
export const stationNames: Record<StationId, string> = {
  logan: 'Logan Square',
  california: 'California',
  western: 'Western',
}

const known = (s: string | null): s is StationId => !!s && (stationIds as string[]).includes(s)
export function chosenStation(): StationId {
  const q = new URLSearchParams(location.search).get('station')
  if (known(q)) return q
  const saved = localStorage.getItem('station')
  return known(saved) ? saved : 'logan'
}
