// The parts of an Agat-7 that Fighter touches. Timing and I/O follow MAME's agat7 driver.
(() => {
  const CPU_HZ = 1021800
  const LINE_HZ = 15625            // 10.5 MHz dot clock / 672
  const LINES = 312                // 256 visible, about 50.08 frames per second
  const LINE_CYCLES = CPU_HZ / LINE_HZ
  const FLOATING = 0xff            // nothing drives the Agat-7 bus on unused ports
  const RESET_VECTOR = 0xfffc

  class Agat7 {
    constructor(program) {
      this.program = program       // { load, bytes, wait }, entered at its load address
      this.ram = new Uint8Array(0x10000) // $C000-$CFFF unused, $D000 up is the language card
      this.frame = new Uint8Array(32 * 256) // what the beam has drawn, 1 bit per pixel
      this.clicks = []             // cycle numbers at which the speaker flipped
      this.boots = 0
      this.cpu = new CPU(a => this.read(a), (a, v) => this.write(a, v))
      this.powerOn()
    }

    // The state DOS leaves behind when it starts the game.
    powerOn() {
      const { cpu, ram, program } = this
      const { wait } = program
      ram.fill(0)
      ram.set(program.bytes, program.load)
      ram.set(wait.bytes, wait.at)
      this.cardReadable = true     // the card is either readable or writable, never both
      this.frame.fill(0)
      this.key = 0                 // latched code with bit 7, or 0 when nothing is waiting
      this.videoBase = null        // until the game selects 256x256 mono mode
      this.line = 0
      this.nextLine = cpu.cycles + LINE_CYCLES
      cpu.a = cpu.x = cpu.y = 0
      cpu.s = 0xff
      cpu.p = 0x24
      cpu.pc = program.load
      cpu.illegal = null
      this.boots++
    }

    // Ctrl-Reset. The game points the vector at its own handler: back to the title, or out to DOS.
    pressReset() {
      const { cpu } = this
      cpu.s = (cpu.s - 3) & 255
      cpu.p |= 4
      cpu.pc = this.ram[RESET_VECTOR] | (this.ram[RESET_VECTOR + 1] << 8)
    }

    press(code) { this.key = code | 0x80 }

    read(a) {
      if (a < 0xc000) return this.ram[a]
      if (a < 0xd000) return this.io(a)
      return this.cardReadable ? this.ram[a] : FLOATING // there is no ROM image behind the card
    }

    write(a, v) {
      if (a < 0xc000) this.ram[a] = v
      else if (a < 0xd000) this.io(a, true)
      else if (!this.cardReadable) this.ram[a] = v
    }

    io(a, writing) {
      switch (a & 0xfff0) {
        case 0xc000: return this.key
        case 0xc010: { const strobe = this.key & 0x80; this.key = 0; return strobe }
        case 0xc030: this.clicks.push(this.cpu.cycles - this.cpu.lag); return FLOATING
      }
      if (writing && a >= 0xc200 && a < 0xc300) this.cardReadable = (a & 0x20) !== 0
      if (a >= 0xc700 && a < 0xc800) {
        if ((a & 3) === 3) this.videoBase = (a & 0x30) << 9
        return 0
      }
      return FLOATING
    }

    // Run until the CPU clock reaches `target`, drawing each scanline as the beam gets to it.
    run(target) {
      const { cpu, program: { wait } } = this
      const waitEnd = wait.at + wait.bytes.length
      while (cpu.cycles < target) {
        cpu.step()
        // Leaving for DOS (reset on the title screen) or running into garbage: start over.
        if (cpu.illegal || (cpu.pc >= 0xc000 && !(cpu.pc >= wait.at && cpu.pc < waitEnd))) {
          this.lastExit = { pc: cpu.pc, illegal: cpu.illegal }
          this.powerOn()
        }
        while (cpu.cycles >= this.nextLine) {
          this.nextLine += LINE_CYCLES
          if (this.line < 256 && this.videoBase !== null) {
            const from = this.videoBase + this.line * 32
            this.frame.set(this.ram.subarray(from, from + 32), this.line * 32)
          }
          this.line = (this.line + 1) % LINES
        }
      }
    }
  }

  Object.assign(Agat7, { CPU_HZ, FRAME_HZ: LINE_HZ / LINES })
  globalThis.Agat7 = Agat7
})()
