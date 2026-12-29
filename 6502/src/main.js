(() => {
  const { CPU_HZ } = Agat7
  const agat = new Agat7(FIGHTER)
  globalThis.agat = agat // for poking around in the console

  const screenElement = document.getElementById('screen')
  const startElement = document.getElementById('start')
  const resetElement = document.getElementById('reset')
  const muteElement = document.getElementById('mute')

  // ---- picture
  const context = screenElement.getContext('2d')
  const image = context.createImageData(256, 256)
  const pixels = new Uint32Array(image.data.buffer)
  function draw() {
    for (let i = 0, p = 0; i < agat.frame.length; i++) {
      const byte = agat.frame[i]
      for (let bit = 0x80; bit; bit >>= 1) pixels[p++] = byte & bit ? 0xffffffff : 0xff000000
    }
    context.putImageData(image, 0, 0)
  }

  // ---- speaker: average the 1-bit level over each output sample
  const LEAD = 0.05
  let audio = null, gain = null, playhead = 0, level = 1, sample = 0, dc = 0
  let muted = false
  function sound(target) {
    const clicks = agat.clicks
    if (!audio) { clicks.length = 0; return }
    const perSample = CPU_HZ / audio.sampleRate
    const end = Math.floor(target / perSample), count = end - sample
    if (count <= 0) return
    const buffer = audio.createBuffer(1, count, audio.sampleRate), data = buffer.getChannelData(0)
    let next = 0
    for (let i = 0; i < count; i++) {
      let at = (sample + i) * perSample, sum = 0
      const stop = at + perSample
      while (next < clicks.length && clicks[next] < stop) {
        const click = Math.max(at, clicks[next++])
        sum += level * (click - at)
        at = click
        level = -level
      }
      sum += level * (stop - at)
      const value = sum / perSample
      dc += (value - dc) * 0.002 // the speaker is AC-coupled: a constant level is silence
      data[i] = value - dc
    }
    clicks.splice(0, next)
    sample = end
    const now = audio.currentTime
    if (playhead < now + 0.005) playhead = now + LEAD
    if (playhead > now + 0.2) return
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(gain)
    source.start(playhead)
    playhead += buffer.duration
  }

  // ---- keyboard: the Agat repeats the last key after 250 ms, ten times a second
  // The game steers with the keypad, 4 6 5, and fires with any letter; the author used Я, which is Q in Latin.
  const KEYS = { ArrowLeft: 0x13, ArrowRight: 0x1c, ArrowDown: 0x14, Numpad4: 0x13, Numpad6: 0x1c, Numpad5: 0x14,
    Space: 0x51, KeyZ: 0x51, Escape: 0x1b }
  let held = null, repeatAt = 0
  addEventListener('keydown', event => {
    const code = KEYS[event.code]
    if (code === undefined || event.metaKey || event.ctrlKey || event.altKey) return
    if (!running) return
    event.preventDefault()
    if (event.repeat) return
    agat.press(code)
    held = event.code
    repeatAt = agat.cpu.cycles + 0.25 * CPU_HZ
  })
  addEventListener('keyup', event => { if (event.code === held) held = null })

  // ---- clock
  let running = false, previous = 0, target = 0
  function tick(now) {
    if (!running) return
    const elapsed = Math.min(Math.max(now - previous, 0), 100) / 1000
    previous = now
    target += elapsed * CPU_HZ
    while (held && repeatAt < target) {
      agat.run(repeatAt)
      agat.press(KEYS[held])
      repeatAt += CPU_HZ / 10
    }
    agat.run(target)
    sound(target)
    draw()
    requestAnimationFrame(tick)
  }

  function start() {
    if (running) return
    audio ??= new AudioContext()
    if (!gain) {
      gain = audio.createGain()
      gain.gain.value = muted ? 0 : 0.2
      gain.connect(audio.destination)
    }
    audio.resume()
    sample = Math.floor(target / (CPU_HZ / audio.sampleRate))
    agat.clicks.length = 0
    held = null
    startElement.hidden = true
    running = true
    previous = performance.now()
    requestAnimationFrame(tick)
  }

  function stop() { // losing focus freezes the machine instead of killing the pilot
    if (!running) return
    running = false
    held = null
    audio.suspend()
    startElement.textContent = 'Paused. Click to continue'
    startElement.hidden = false
  }

  startElement.addEventListener('click', () => { start(); startElement.blur() })
  resetElement.addEventListener('click', () => { agat.pressReset(); resetElement.blur(); start() })
  muteElement.addEventListener('click', () => {
    muted = !muted
    if (gain) gain.gain.value = muted ? 0 : 0.2
    muteElement.textContent = `Sound: ${muted ? 'off' : 'on'}`
    muteElement.blur()
  })
  addEventListener('blur', stop)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
})()
