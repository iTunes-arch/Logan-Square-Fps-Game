import type * as T from 'three'
import { stationIds, type StationId } from './level'

// Riding the train between stations. Each station hosts WAVES_PER_STOP
// waves; then the train waits with its doors open, the player boards and
// rides to the next station on the line. The trip spans a page load: the
// run is saved in sessionStorage and picked up by the next station, which
// starts with the player inside the car as it pulls in.
export const WAVES_PER_STOP = 5

// The line runs out and back: Logan Square → California → Western, then
// back toward Logan Square. dir is +1 toward downtown, -1 back out.
export function nextStation(id: StationId, dir = 1): { to: StationId; dir: number } {
  const i = stationIds.indexOf(id)
  if (i + dir < 0 || i + dir >= stationIds.length) dir = -dir
  return { to: stationIds[i + dir], dir }
}
// Direction of travel of the run arriving here, without taking it.
export function arrivingDir(id: StationId): number {
  try {
    const run = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Run | null
    return run && run.to === id && run.dir ? run.dir : 1
  } catch {
    return 1
  }
}

export interface Run {
  to: StationId
  // +1 toward downtown, -1 back out (see nextStation).
  dir?: number
  round: number
  kills: number
  hp: number
  weapon: number
  grenades?: number
  ammo: number[]
  survivors: number[]
}

const KEY = 'ride'
export function saveRun(run: Run) {
  sessionStorage.setItem(KEY, JSON.stringify(run))
}
// The saved run for this station, if the player arrived by train.
export function takeRun(id: StationId): Run | null {
  const raw = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  if (!raw) return null
  try {
    const run = JSON.parse(raw) as Run
    return run.to === id ? run : null
  } catch {
    return null
  }
}

// Car layout in train space (see buildTrain): four 14.6 m cars run -z
// from the cab, the doors are on the -x side, 3.9 m either side of each
// car's centre.
const CARS = 4
const carCentre = (n: number) => -7.32 - n * 14.84
const INSIDE_X = [-1.15, 1.1]
const DOOR_X = [-2.5, -1.0]
const DOOR_HALF = 0.55

// Which car (0-3) the point is in, or -1. With doors open the doorways
// and the gap to the platform count as part of the car.
export function carAt(train: T.Object3D, x: number, z: number, doorsOpen: boolean) {
  const lx = x - train.position.x,
    lz = z - train.position.z
  for (let n = 0; n < CARS; n++) {
    const c = carCentre(n)
    if (lz < c - 7.15 || lz > c + 7.15) continue
    if (lx > INSIDE_X[0] && lx < INSIDE_X[1]) return n
    if (
      doorsOpen &&
      lx > DOOR_X[0] &&
      lx <= INSIDE_X[0] &&
      (Math.abs(lz - c - 3.9) < DOOR_HALF || Math.abs(lz - c + 3.9) < DOOR_HALF)
    )
      return n
  }
  return -1
}

// Seats and stanchions inside a car: the settees line the +x side between
// the door bays, and poles stand in the aisle every 2.52 m (x ±0.63).
export function fitted(train: T.Object3D, x: number, z: number) {
  const lx = x - train.position.x,
    rel = z - train.position.z
  for (let n = 0; n < CARS; n++) {
    const lz = rel - carCentre(n)
    if (Math.abs(lz) > 7.3) continue
    if (lx > 0.42 && Math.abs(Math.abs(lz) - 3.9) > 0.68) return true
    for (let i = 0; i < 6; i++) {
      const p = -6.35 + i * 2.52
      if (Math.abs(lz - p) < 0.15 && Math.abs(Math.abs(lx) - 0.63) < 0.15) return true
    }
  }
  return false
}

// Fully inside a car, clear of the doorways.
export function aboard(train: T.Object3D, x: number, z: number) {
  const lx = x - train.position.x
  return carAt(train, x, z, false) >= 0 && lx > INSIDE_X[0] + 0.25
}

// World position near a car's door (inside), for arrivals and survivors.
export function seat(train: T.Object3D, car: number, dz: number, lx: number, out: T.Vector3) {
  return out.set(
    train.position.x + lx,
    train.position.y,
    train.position.z + carCentre(car) + dz,
  )
}
