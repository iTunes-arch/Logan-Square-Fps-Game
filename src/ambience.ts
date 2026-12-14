// A shared filtered loop for the moving air and rail rumble. The rails
// get quieter and more muffled with distance from the platform.
export function stationSound(ctx: AudioContext) {
  const air = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = air.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource(),
    master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  source.buffer = air
  source.loop = true
  source.start()
  function layer(hz: number, volume: number) {
    const filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    filter.type = 'bandpass'
    filter.Q.value = 1.34
    filter.frequency.value = hz
    gain.gain.value = volume
    source.connect(filter).connect(gain).connect(master)
    return { filter, gain }
  }
  layer(405, 0.051)
  layer(1450, 0.009)
  const rumble = layer(85, 0.09)
  const fan = ctx.createOscillator(),
    level = ctx.createGain()
  fan.frequency.value = 119.8
  level.gain.value = 0.007
  fan.connect(level).connect(master)
  fan.start()
  let last = -1
  return (on: boolean, z: number, cab: number, velocity: number) => {
    const now = ctx.currentTime
    if (!on) {
      master.gain.setTargetAtTime(0, now, 0.033)
      last = -1
      return
    }
    if (now - last < 0.09) return
    last = now
    const near = Math.max(0, 1 - Math.max(0, z - cab, cab - 58 - z) / 36)
    master.gain.setTargetAtTime(z > 6 ? 0.39 : 0.78, now, 0.18)
    rumble.filter.frequency.setTargetAtTime(64 + velocity * 2.8, now, 0.16)
    rumble.gain.gain.setTargetAtTime(
      0.11 + near * (0.23 + velocity * 0.027),
      now,
      0.12,
    )
    fan.frequency.setTargetAtTime(119.8 + Math.sin(now * 0.45) * 0.52, now, 0.1)
  }
}
