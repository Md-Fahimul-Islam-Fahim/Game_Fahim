type Cue =
  | 'step'
  | 'slash'
  | 'hit'
  | 'roll'
  | 'bolt'
  | 'bell'
  | 'shard'
  | 'roar'
  | 'victory'
  | 'visit'
  | 'ring'
  | 'hurt'
  | 'jump'
export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private rain?: GainNode
  private raining = false
  private nextThunder = 0
  weather(enabled: boolean) {
    this.raining = enabled
    if (!this.ctx || !this.rain) return
    const t = this.ctx.currentTime
    if (!enabled) {
      if (!this.nextThunder) return
      this.nextThunder = 0
      this.rain.gain.setTargetAtTime(0, t, 0.08)
      return
    }
    if (this.nextThunder === 0) this.rain.gain.setTargetAtTime(0.095, t, 0.16)
    if (t >= this.nextThunder) {
      this.nextThunder = t + 12 + Math.random() * 12
      const source = this.ctx.createBufferSource(),
        g = this.ctx.createGain(),
        filter = this.ctx.createBiquadFilter()
      source.buffer = this.noise!
      filter.frequency.value = 125
      g.gain.setValueAtTime(0.01, t)
      g.gain.linearRampToValueAtTime(7, t + 0.48)
      g.gain.exponentialRampToValueAtTime(0.01, t + 2.6)
      source.connect(filter).connect(g).connect(this.rain)
      source.start()
    }
  }
  muted = false
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    const master = (this.master = c.createGain())
    master.gain.value = this.muted ? 0 : 0.42
    master.connect(c.destination)
    const buf = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate))
    const data = buf.getChannelData(0)
    for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
    const breeze = c.createBufferSource(),
      low = c.createBiquadFilter()
    breeze.buffer = buf
    breeze.loop = true
    low.frequency.value = 380
    const air = c.createGain()
    air.gain.value = 0.19
    breeze.connect(low).connect(air).connect(master)
    breeze.start()
    this.rain = c.createGain()
    this.rain.gain.value = 0
    breeze.connect(this.rain).connect(master)
    this.weather(this.raining)
    for (const freq of [110, 164.82, 220.31, 329.85, 441, 4800]) {
      const osc = c.createOscillator(),
        gain = c.createGain(),
        lfo = c.createOscillator(),
        depth = c.createGain()
      const cricket = freq > 1000
      osc.frequency.value = freq
      gain.gain.value = cricket ? 0.003 : 6 / freq
      depth.gain.value = gain.gain.value * 0.76
      lfo.frequency.value = cricket ? 12 : 0.08 + Math.random() * 0.12
      lfo.connect(depth).connect(gain.gain)
      osc.connect(gain).connect(master)
      osc.start()
      lfo.start()
    }
  }
  toggle() {
    this.muted = !this.muted
    this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx!.currentTime, 0.02)
  }
  private note(
    freq: number,
    duration: number,
    amp: number,
    delay = 0,
    end = freq,
    type: OscillatorType = 'sine',
    attack = 0.012,
  ) {
    const c = this.ctx!,
      t = c.currentTime + delay,
      osc = c.createOscillator(),
      g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(amp, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(g).connect(this.master!)
    osc.start(t)
    osc.stop(t + duration)
  }
  private rush(freq: number, dur: number, amp: number) {
    const c = this.ctx!,
      b = c.createBufferSource(),
      g = c.createGain(),
      f = c.createBiquadFilter(),
      t = c.currentTime
    b.buffer = this.noise!
    f.type = 'bandpass'
    f.frequency.setValueAtTime(freq, t)
    f.frequency.exponentialRampToValueAtTime(freq * 0.22, t + dur)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(amp, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    b.connect(f).connect(g).connect(this.master!)
    b.start(t, Math.random())
    b.stop(t + dur)
  }
  play(cue: Cue, surface = '') {
    if (!this.ctx || this.muted) return
    switch (cue) {
      case 'roll':
      case 'jump':
        this.rush(800, 0.42, 0.76)
        break
      case 'slash':
        this.rush(3400, 0.27, 0.86)
        this.note(540, 0.23, 0.09, 0, 123)
        break
      case 'hurt':
      case 'hit':
        this.note(174, 0.21, 0.63, 0, 41, 'triangle')
        this.rush(1257, 0.17, 0.6)
        break
      case 'step':
        this.rush(
          surface === 'water' ? 2800 : surface === 'grass' ? 1300 : 470,
          surface === 'water' ? 0.38 : 0.17,
          0.26,
        )
        if (surface === 'wood' || surface === 'stone')
          this.note(surface === 'wood' ? 205 : 125, 0.119, 0.23, 0, 50)
        break
      case 'bolt':
        this.note(390, 0.39, 0.24, 0, 1260)
        this.note(795, 0.52, 0.14, 0.08, 533)
        break
      case 'roar':
        this.note(112, 1.34, 0.42, 0, 33, 'sawtooth')
        this.rush(425, 1.7, 1.7)
        break
      case 'bell':
      case 'ring':
        ;[1, 2.03, 2.71, 4.18, 5.36].forEach((r, i) =>
          this.note(r * (cue === 'ring' ? 587 : 293), 3 - i * 0.37, (cue === 'ring' ? 0.12 : 0.38) / (i + 1)),
        )
        break
      default: {
        const melody =
          cue === 'visit'
            ? [440, 494, 554, 659, 554]
            : cue === 'shard'
              ? [554, 659, 880, 1108]
              : [330, 440, 554, 659, 880, 1108, 1320, 1760]
        melody.forEach((f, i) => {
          const t = i * (cue === 'visit' ? 0.245 : 0.125)
          this.note(f * 0.99, 1.4, 0.19, t, f * 1.026, 'sine', 0.105)
          this.note(f / 2, 0.65, 0.16, t, f / 2, 'triangle')
        })
        if (cue === 'victory') for (const f of [220, 330, 554, 880]) this.note(f, 5, 0.21, 0.92)
      }
    }
  }
}
