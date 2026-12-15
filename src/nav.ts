import * as T from 'three'

// Navigation for the infected: a layered walk grid sampled from a
// station's own floor, outside and walls, and Dijkstra flow fields over it.
// Any station gets it for free; nothing here knows a station's layout.
//
// The grid is CELL metres square. Each column can hold a few floors (track
// bed, platform, mezzanine, street). Neighbouring floors connect when the
// rise between them is walkable, so stairs and ramps link levels and the
// platform edge does not.

const CELL = 0.5
const LAYERS = 4
const RISE = 0.78 // walkable rise per metre (stairs are ~0.5-0.66)

export interface NavSource {
  floor(x: number, z: number, y: number): number
  outside(x: number, z: number, y: number): boolean
  walls: T.Box3[]
}

export interface Field {
  dist: Float32Array
  // Where the field was last seeded, to skip needless rebuilds.
  node: number
}

export function navGrid(
  level: NavSource,
  box: { x0: number; x1: number; z0: number; z1: number },
  probes: number[],
) {
  const nx = Math.ceil((box.x1 - box.x0) / CELL)
  const nz = Math.ceil((box.z1 - box.z0) / CELL)
  const n = nx * nz * LAYERS
  const height = new Float32Array(n).fill(NaN)
  const cx = (i: number) => box.x0 + (i + 0.5) * CELL
  const cz = (j: number) => box.z0 + (j + 0.5) * CELL

  // Floors: probe from several heights and keep the distinct ones.
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = cx(i),
        z = cz(j)
      let k = 0
      const base = (j * nx + i) * LAYERS
      for (const y of probes) {
        const h = level.floor(x, z, y)
        if (!Number.isFinite(h) || h > y + 0.05 || level.outside(x, z, h)) continue
        let seen = false
        for (let l = 0; l < k; l++) if (Math.abs(height[base + l] - h) < 0.4) seen = true
        if (seen || k >= LAYERS) continue
        height[base + k++] = h
      }
    }
  // Walls: block every layer a wall box stands on, padded by a body radius.
  const pad = 0.22
  for (const b of level.walls) {
    const i0 = Math.max(0, Math.floor((b.min.x - pad - box.x0) / CELL))
    const i1 = Math.min(nx - 1, Math.floor((b.max.x + pad - box.x0) / CELL))
    const j0 = Math.max(0, Math.floor((b.min.z - pad - box.z0) / CELL))
    const j1 = Math.min(nz - 1, Math.floor((b.max.z + pad - box.z0) / CELL))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = cx(i),
          z = cz(j)
        // Only where the cell centre is really within the padded box.
        if (x < b.min.x - pad || x > b.max.x + pad || z < b.min.z - pad || z > b.max.z + pad) continue
        const base = (j * nx + i) * LAYERS
        for (let l = 0; l < LAYERS; l++) {
          const h = height[base + l]
          // A wall blocks a floor if it spans the body (0.2-1.6 m above it).
          if (h === h && b.max.y > h + 0.2 && b.min.y < h + 1.6) height[base + l] = NaN
        }
      }
  }
  // Links: up to 8 neighbours per node, stored flat.
  const links = new Int32Array(n * 8).fill(-1)
  const cost = new Float32Array(n * 8)
  const DI = [1, -1, 0, 0, 1, 1, -1, -1],
    DJ = [0, 0, 1, -1, 1, -1, 1, -1]
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++)
      for (let l = 0; l < LAYERS; l++) {
        const a = (j * nx + i) * LAYERS + l
        const h = height[a]
        if (h !== h) continue
        for (let d = 0; d < 8; d++) {
          const ii = i + DI[d],
            jj = j + DJ[d]
          if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue
          const run = d < 4 ? CELL : CELL * Math.SQRT2
          // Diagonals only where both straight cells are open (no corner cutting).
          if (d >= 4 && (!open(i + DI[d], j, h) || !open(i, j + DJ[d], h))) continue
          const base = (jj * nx + ii) * LAYERS
          let best = -1,
            gap = Infinity
          for (let m = 0; m < LAYERS; m++) {
            const hh = height[base + m]
            if (hh !== hh) continue
            const g = Math.abs(hh - h)
            if (g < gap) {
              gap = g
              best = base + m
            }
          }
          if (best < 0 || gap > RISE * run) continue
          // The midpoint must be walkable at that height too (no gaps).
          const mx = (cx(i) + cx(ii)) / 2,
            mz = (cz(j) + cz(jj)) / 2
          const mh = level.floor(mx, mz, Math.max(h, height[best]) + 0.3)
          if (!(Math.abs(mh - (h + height[best]) / 2) < 0.5) || level.outside(mx, mz, mh)) continue
          links[a * 8 + d] = best
          cost[a * 8 + d] = run + gap
        }
      }
  function open(i: number, j: number, h: number) {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false
    const base = (j * nx + i) * LAYERS
    for (let m = 0; m < LAYERS; m++) {
      const hh = height[base + m]
      if (hh === hh && Math.abs(hh - h) < 0.5) return true
    }
    return false
  }

  // Node under a point: its column's floor nearest below the feet.
  function node(p: T.Vector3) {
    const i = Math.floor((p.x - box.x0) / CELL),
      j = Math.floor((p.z - box.z0) / CELL)
    if (i < 0 || j < 0 || i >= nx || j >= nz) return -1
    const base = (j * nx + i) * LAYERS
    let best = -1,
      gap = 1.2
    for (let l = 0; l < LAYERS; l++) {
      const h = height[base + l]
      if (h !== h) continue
      const g = Math.abs(h - p.y)
      if (g < gap) {
        gap = g
        best = base + l
      }
    }
    return best
  }

  // Binary heap for Dijkstra.
  const heap = new Int32Array(n * 2)
  const key = new Float32Array(n * 2)
  function seed(field: Field, goals: number[], limit = 80) {
    const dist = field.dist
    dist.fill(Infinity)
    let size = 0
    const push = (v: number, k: number) => {
      let c = size++
      heap[c] = v
      key[c] = k
      while (c > 0) {
        const p = (c - 1) >> 1
        if (key[p] <= key[c]) break
        ;[heap[p], heap[c]] = [heap[c], heap[p]]
        ;[key[p], key[c]] = [key[c], key[p]]
        c = p
      }
    }
    const pop = () => {
      const v = heap[0]
      size--
      heap[0] = heap[size]
      key[0] = key[size]
      let c = 0
      for (;;) {
        const a = 2 * c + 1,
          b = a + 1
        let m = c
        if (a < size && key[a] < key[m]) m = a
        if (b < size && key[b] < key[m]) m = b
        if (m === c) break
        ;[heap[m], heap[c]] = [heap[c], heap[m]]
        ;[key[m], key[c]] = [key[c], key[m]]
        c = m
      }
      return v
    }
    for (const g of goals)
      if (g >= 0) {
        dist[g] = 0
        push(g, 0)
      }
    while (size > 0 && size < heap.length - 8) {
      const k0 = key[0]
      const a = pop()
      if (k0 > dist[a] || k0 > limit) continue
      for (let d = 0; d < 8; d++) {
        const b = links[a * 8 + d]
        if (b < 0) continue
        const k = k0 + cost[a * 8 + d]
        if (k < dist[b]) {
          dist[b] = k
          push(b, k)
        }
      }
    }
  }

  function field(): Field {
    return { dist: new Float32Array(n).fill(Infinity), node: -2 }
  }

  // Re-seed a field toward a point unless it is still seeded there.
  function toward(f: Field, p: T.Vector3, limit = 80) {
    const g = node(p)
    if (g === f.node) return
    f.node = g
    seed(f, [g], limit)
  }

  const at = (a: number, out: T.Vector3) => {
    const c = Math.floor(a / LAYERS)
    return out.set(cx(c % nx), height[a], cz(Math.floor(c / nx)))
  }

  // Next point down the field from p, looking two cells ahead so the walk
  // is smooth. Returns false where the field does not reach.
  function next(f: Field, p: T.Vector3, out: T.Vector3) {
    let a = node(p)
    if (a < 0 || f.dist[a] === Infinity) return false
    for (let step = 0; step < 2; step++) {
      let best = a
      for (let d = 0; d < 8; d++) {
        const b = links[a * 8 + d]
        if (b >= 0 && f.dist[b] < f.dist[best]) best = b
      }
      if (best === a) break
      a = best
    }
    at(a, out)
    return true
  }

  function distance(f: Field, p: T.Vector3) {
    const a = node(p)
    return a < 0 ? Infinity : f.dist[a]
  }

  // Nearest walkable node centre to p within a few cells (for picking flank
  // points that are actually reachable).
  function snap(p: T.Vector3, out: T.Vector3) {
    for (let r = 0; r <= 3; r++)
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          const q = out.set(p.x + di * CELL, p.y, p.z + dj * CELL)
          const a = node(q)
          if (a >= 0) return at(a, out)
        }
    return null
  }

  let nodes = 0,
    edges = 0
  for (let a = 0; a < n; a++)
    if (height[a] === height[a]) {
      nodes++
      for (let d = 0; d < 8; d++) if (links[a * 8 + d] >= 0) edges++
    }

  return { field, toward, next, distance, snap, node, nodes, edges }
}

export type Nav = ReturnType<typeof navGrid>
