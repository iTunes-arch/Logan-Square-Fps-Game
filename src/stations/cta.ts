import type { Spec } from './elevated'

// Materials shared by the baked elevated stations: CTA steel, timber decks,
// railings, the track and the blocks around the station. A station adds or
// overrides entries for its own surfaces. Names match the material names
// in tools/california/build.py.
const paintWhite: Spec = { set: 'paint', tile: 2, color: 0xf2f1ec, rough: 0.42 }
export const SPECS: Record<string, Spec> = {
  steel: { set: 'paint', tile: 2, color: 0xcf9f3a, rough: 0.5 }, // CTA repainted the viaduct gold in 2014
  white: paintWhite,
  trim: paintWhite,
  rafter: paintWhite,
  soffit: { set: 'corrugated', tile: 0.6, color: 0xf2f1ec, rough: 0.55 },
  sash: paintWhite,
  lattice: { set: 'lattice', tile: 0.4, color: 0xf2f1ec, rough: 0.45, cut: true },
  ironwork: { set: 'ironwork', tile: 1, rough: 0.42, cut: true },
  pickets: { set: 'pickets', tile: [1.22, 0.79], rough: 0.45, cut: true },
  fence: { set: 'fence', tile: 1, rough: 0.5, cut: true },
  concrete: { set: 'concrete', tile: 3, rough: 0.9 },
  apron: { set: 'concrete', tile: 3, rough: 0.88 },
  ground: { set: 'concrete', tile: 6, color: 0xd8d4cc, rough: 0.92 },
  tread: { set: 'concrete', tile: 1.5, color: 0xb8b6b0, rough: 0.8 },
  nosing: { set: 'grime', tile: 1, color: 0xe3b81f, rough: 0.5 },
  riser: { set: 'paint', tile: 2, color: 0x1b5ab8, rough: 0.5 },
  ties: { set: 'ties', tile: 1, rough: 0.85 },
  timber: { set: 'ties', tile: 1, color: 0xc4a47e, rough: 0.8 },
  rail: { set: 'grime', tile: 1, color: 0x5b4434, rough: 0.75, metal: 0.4 },
  railhead: { set: 'brushed', tile: 1, color: 0xc8c8c8, rough: 0.22, metal: 1 },
  cover: { set: 'grime', tile: 1, color: 0xc9b47a, rough: 0.7 },
  insulator: { set: 'grime', tile: 1, color: 0xd9d2c2, rough: 0.5 },
  deck: { set: 'deck', tile: 2, rough: 0.82 },
  tactile: { set: 'tactile', tile: 0.6, rough: 0.55 },
  black: { set: 'grime', tile: 1, color: 0x1d1e20, rough: 0.5 },
  bench: { set: 'benchwood', tile: 1, rough: 0.6 },
  galv: { set: 'galv', tile: 1, rough: 0.38, metal: 0.85 },
  stainless: { set: 'brushed', tile: 1, rough: 0.28, metal: 1 },
  roof: { set: 'seam', tile: 1.8, rough: 0.5 },
  corrugated: { set: 'corrugated', tile: 0.6, rough: 0.45, metal: 0.5 },
  signpost: { set: 'grime', tile: 1, color: 0x26292c, rough: 0.5 },
  signs: { set: 'signs', tile: 1, rough: 0.35, glow: 0.18 },
  brick: { set: 'brick', tile: 1, rough: 0.85 },
  stone: { set: 'stone', tile: 2, rough: 0.7 },
  terracotta: { set: 'terracotta', tile: 0.8, rough: 0.65 },
  cornice: { set: 'terracotta', tile: 0.8, rough: 0.65 },
  roofing: { set: 'grime', tile: 2, color: 0x2e2d2b, rough: 0.95 },
  ceiling: { set: 'plaster', tile: 2, rough: 0.9 },
  plaster: { set: 'plaster', tile: 2, rough: 0.9 },
  tile: { set: 'tile', tile: 1.2, rough: 0.16 },
  wood: { set: 'wood', tile: 1, rough: 0.35 },
  blue: { set: 'paint', tile: 2, color: 0x1b5ab8, rough: 0.45 },
  reader: { color: 0x121314, rough: 0.3 },
  vend: { set: 'grime', tile: 1, color: 0xa3a6a8, rough: 0.35 },
  glass: { glass: true },
  doorglass: { glass: true },
  bulb: { color: 0xfff1d2, emit: 2.5 },
  lightpanel: { color: 0xfff4e2, emit: 2.2 },
  heater: { color: 0xff6a24, emit: 3 },
  screen: { color: 0x58b4ff, emit: 1.4 },
  valance: { set: 'valance', tile: 1, color: 0xf2f1ec, rough: 0.5, cut: true },
  posters: { set: 'posters', tile: 1, rough: 0.25, glow: 0.35 },
  tracker: { set: 'tracker', tile: 1, rough: 0.3, glow: 2.2 },
  // The blocks around the station (tools/california/city.py).
  cityground: { set: 'cityground', tile: 1, rough: 0.9 },
  storefront: { set: 'storefront', tile: [12.4, 4.2], rough: 0.4 },
  garage: { set: 'garage', tile: [3.1, 3.0], rough: 0.7 },
  coping: { set: 'stone', tile: 2, rough: 0.7 },
  ...Object.fromEntries(
    ['brick_red', 'brick_brown', 'brick_cream', 'brick_dark', 'greystone', 'siding'].flatMap((st) => [
      ['fac_' + st, { set: 'fac_' + st, tile: [6.2, 7.1], rough: 0.8 } as Spec],
      ['wall_' + st, { set: 'wall_' + st, tile: 2, rough: 0.85 } as Spec],
    ]),
  ),
}

export const BUMPY = new Set([
  'deck', 'brick', 'stone', 'terracotta', 'tactile', 'corrugated', 'seam', 'tile', 'benchwood', 'ties', 'ironwork',
])
