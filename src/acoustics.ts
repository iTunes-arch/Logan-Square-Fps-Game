// Room sound for each station: one master bus with a gentle compressor so
// stacked shots punch without clipping, and a convolution reverb whose
// impulse response is generated here, so no audio files ship.
//
// Logan Square: a long tiled tunnel, dense early reflections and a tail
// that darkens as it fades. California: open air on the elevated platform,
// a short diffuse tail plus slapbacks off the brick facades across the
// street.

export interface Acoustics {
  // Dry signal goes here.
  master: AudioNode
  // Reverb send: route a copy of each sound here.
  send: AudioNode
}

function impulse(ctx: AudioContext, outdoor: boolean) {
  const rate = ctx.sampleRate
  const length = Math.ceil(rate * (outdoor ? 0.9 : 1.9))
  const ir = ctx.createBuffer(2, length, rate)
  const decay = outdoor ? 0.42 : 1.55 // seconds to fall 60 dB
  // Discrete echoes: [seconds, gain].
  const echoes: [number, number][] = outdoor
    ? [
        [0.11, 0.42],
        [0.29, 0.24],
        [0.47, 0.1],
      ]
    : [
        [0.017, 0.5],
        [0.031, 0.38],
        [0.052, 0.3],
        [0.079, 0.22],
      ]
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    let low = 0
    for (let i = 0; i < length; i++) {
      const t = i / rate
      const env = Math.exp((-6.9 * t) / decay)
      // The tunnel tail loses its highs as it fades; outdoors stays airy.
      const k = outdoor ? 0.55 : Math.max(0.04, 0.6 * Math.exp(-t * 2.2))
      low += (Math.random() * 2 - 1 - low) * k
      data[i] = low * env * (outdoor ? 0.5 : 0.8) * Math.min(1, t * 400)
    }
    for (const [at, gain] of echoes) {
      const i = Math.floor((at + ch * 0.0035) * rate)
      for (let j = 0; j < 90 && i + j < length; j++)
        data[i + j] += gain * (Math.random() * 2 - 1) * Math.exp(-j / 18)
    }
  }
  return ir
}

export function acoustics(ctx: AudioContext, outdoor: boolean): Acoustics {
  const bus = ctx.createDynamicsCompressor()
  bus.threshold.value = -14
  bus.knee.value = 10
  bus.ratio.value = 3.5
  bus.attack.value = 0.003
  bus.release.value = 0.2
  // Make up the level the compressor takes off loud peaks.
  const makeup = ctx.createGain()
  makeup.gain.value = 1.9
  bus.connect(makeup).connect(ctx.destination)
  const send = ctx.createGain()
  send.gain.value = outdoor ? 0.26 : 0.38
  const room = ctx.createConvolver()
  room.normalize = true
  room.buffer = impulse(ctx, outdoor)
  // Keep the rumble out of the reverb so it does not turn to mud.
  const cut = ctx.createBiquadFilter()
  cut.type = 'highpass'
  cut.frequency.value = outdoor ? 220 : 140
  send.connect(cut).connect(room).connect(bus)
  return { master: bus, send }
}
