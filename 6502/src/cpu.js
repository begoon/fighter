// NMOS 6502, documented opcodes, cycle-exact totals.
// Works both as a classic browser script and as a Node side-effect import.
(() => {
  // Base cycles per opcode; page-cross and branch penalties are added separately.
  const CYCLES = [
    7,6,0,0,0,3,5,0,3,2,2,0,0,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
    6,6,0,0,3,3,5,0,4,2,2,0,4,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
    6,6,0,0,0,3,5,0,3,2,2,0,3,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
    6,6,0,0,0,3,5,0,4,2,2,0,5,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
    0,6,0,0,3,3,3,0,2,0,2,0,4,4,4,0, 2,6,0,0,4,4,4,0,2,5,2,0,0,5,0,0,
    2,6,2,0,3,3,3,0,2,2,2,0,4,4,4,0, 2,5,0,0,4,4,4,0,2,4,2,0,4,4,4,0,
    2,6,0,0,3,3,5,0,2,2,2,0,4,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
    2,6,0,0,3,3,5,0,2,2,2,0,4,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
  ]

  const C = 1, Z = 2, I = 4, D = 8, B = 16, U = 32, V = 64, N = 128

  class CPU {
    // read(address) and write(address, value) see `cycles` as the end of the
    // current instruction; `lag` is how many cycles before that the access is.
    constructor(read, write) {
      this.read = read
      this.write = write
      this.a = this.x = this.y = 0
      this.s = 0xff
      this.p = U | I
      this.pc = 0
      this.cycles = 0
      this.lag = 0
      this.illegal = null
    }

    push(v) { this.write(0x100 | this.s, v); this.s = (this.s - 1) & 255 }
    pop() { this.s = (this.s + 1) & 255; return this.read(0x100 | this.s) }
    nz(v) { this.p = (this.p & ~(N | Z)) | (v & N) | (v ? 0 : Z); return v }
    fetch() { const v = this.read(this.pc); this.pc = (this.pc + 1) & 0xffff; return v }
    fetch16() { const lo = this.fetch(); return lo | (this.fetch() << 8) }
    zp16(z) { return this.read(z & 255) | (this.read((z + 1) & 255) << 8) }
    indexed(base, index, penalty) {
      const e = (base + index) & 0xffff
      if (penalty && (base ^ e) & 0xff00) this.cycles++
      return e
    }

    adc(v) {
      const a = this.a, carry = this.p & C, sum = a + v + carry
      if (this.p & D) {
        let lo = (a & 15) + (v & 15) + carry
        if (lo > 9) lo += 6
        let hi = (a >> 4) + (v >> 4) + (lo > 15 ? 1 : 0)
        this.p = (this.p & ~(N | Z | V | C)) | ((sum & 255) ? 0 : Z) | ((hi << 4) & N) |
          ((~(a ^ v) & (a ^ (hi << 4)) & 0x80) >> 1)
        if (hi > 9) hi += 6
        if (hi > 15) this.p |= C
        this.a = ((hi << 4) | (lo & 15)) & 255
      } else {
        this.p = (this.p & ~(V | C)) | (sum > 255 ? C : 0) | ((~(a ^ v) & (a ^ sum) & 0x80) >> 1)
        this.a = this.nz(sum & 255)
      }
    }

    sbc(v) {
      const a = this.a, borrow = this.p & C ? 0 : 1, r = a - v - borrow
      this.p = (this.p & ~(V | C)) | (r >= 0 ? C : 0) | (((a ^ v) & (a ^ r) & 0x80) >> 1)
      this.nz(r & 255)
      if (this.p & D) {
        let lo = (a & 15) - (v & 15) - borrow, hi = (a >> 4) - (v >> 4)
        if (lo < 0) { lo -= 6; hi-- }
        if (hi < 0) hi -= 6
        this.a = ((hi << 4) | (lo & 15)) & 255
      } else this.a = r & 255
    }

    compare(r, v) { this.p = (this.p & ~C) | (r >= v ? C : 0); this.nz((r - v) & 255) }

    shift(kind, v) { // 0 ASL, 1 ROL, 2 LSR, 3 ROR
      const carry = this.p & C
      let out
      if (kind < 2) { out = v >> 7; v = ((v << 1) | (kind === 1 ? carry : 0)) & 255 }
      else { out = v & 1; v = (v >> 1) | (kind === 3 ? carry << 7 : 0) }
      this.p = (this.p & ~C) | out
      return this.nz(v)
    }

    modify(e, f) { // read, write back old value, write new value: three bus accesses
      this.lag = 2
      const old = this.read(e)
      this.lag = 1
      this.write(e, old)
      this.lag = 0
      this.write(e, f(old))
    }

    step() {
      const at = this.pc, op = this.fetch()
      this.cycles += CYCLES[op]
      const group = op & 3, mode = (op >> 2) & 7, row = op >> 5
      let t

      if ((op & 0x1f) === 0x10) {
        t = this.fetch()
        const flag = [N, V, C, Z][op >> 6]
        if (!!(this.p & flag) === !!(op & 0x20)) {
          const to = (this.pc + (t < 128 ? t : t - 256)) & 0xffff
          this.cycles += (to ^ this.pc) & 0xff00 ? 2 : 1
          this.pc = to
        }
        return
      }

      switch (op) {
        case 0x00:
          t = (this.pc + 1) & 0xffff
          this.push(t >> 8); this.push(t & 255); this.push(this.p | B | U)
          this.p |= I
          this.pc = this.read(0xfffe) | (this.read(0xffff) << 8)
          return
        case 0x20:
          t = this.fetch16()
          { const ret = (this.pc - 1) & 0xffff; this.push(ret >> 8); this.push(ret & 255) }
          this.pc = t
          return
        case 0x40: this.p = (this.pop() & ~B) | U; t = this.pop(); this.pc = t | (this.pop() << 8); return
        case 0x60: t = this.pop(); this.pc = ((t | (this.pop() << 8)) + 1) & 0xffff; return
        case 0x4c: this.pc = this.fetch16(); return
        case 0x6c: // with the NMOS page-wrap bug
          t = this.fetch16()
          this.pc = this.read(t) | (this.read((t & 0xff00) | ((t + 1) & 255)) << 8)
          return
        case 0x08: this.push(this.p | B | U); return
        case 0x28: this.p = (this.pop() & ~B) | U; return
        case 0x48: this.push(this.a); return
        case 0x68: this.a = this.nz(this.pop()); return
        case 0x18: this.p &= ~C; return
        case 0x38: this.p |= C; return
        case 0x58: this.p &= ~I; return
        case 0x78: this.p |= I; return
        case 0xb8: this.p &= ~V; return
        case 0xd8: this.p &= ~D; return
        case 0xf8: this.p |= D; return
        case 0x88: this.y = this.nz((this.y - 1) & 255); return
        case 0xc8: this.y = this.nz((this.y + 1) & 255); return
        case 0xca: this.x = this.nz((this.x - 1) & 255); return
        case 0xe8: this.x = this.nz((this.x + 1) & 255); return
        case 0xa8: this.y = this.nz(this.a); return
        case 0x98: this.a = this.nz(this.y); return
        case 0xaa: this.x = this.nz(this.a); return
        case 0x8a: this.a = this.nz(this.x); return
        case 0xba: this.x = this.nz(this.s); return
        case 0x9a: this.s = this.x; return
        case 0xea: return
        case 0xa0: this.y = this.nz(this.fetch()); return
        case 0xa2: this.x = this.nz(this.fetch()); return
        case 0xc0: this.compare(this.y, this.fetch()); return
        case 0xe0: this.compare(this.x, this.fetch()); return
      }

      if (!CYCLES[op]) { this.illegal = { at, op }; return }

      if (group === 1) {
        const load = row !== 4
        let e
        switch (mode) {
          case 0: e = this.zp16(this.fetch() + this.x); break
          case 1: e = this.fetch(); break
          case 2: e = this.pc; this.pc = (this.pc + 1) & 0xffff; break
          case 3: e = this.fetch16(); break
          case 4: e = this.indexed(this.zp16(this.fetch()), this.y, load); break
          case 5: e = (this.fetch() + this.x) & 255; break
          case 6: e = this.indexed(this.fetch16(), this.y, load); break
          case 7: e = this.indexed(this.fetch16(), this.x, load); break
        }
        if (!load) { this.write(e, this.a); return }
        const v = this.read(e)
        switch (row) {
          case 0: this.a = this.nz(this.a | v); return
          case 1: this.a = this.nz(this.a & v); return
          case 2: this.a = this.nz(this.a ^ v); return
          case 3: this.adc(v); return
          case 5: this.a = this.nz(v); return
          case 6: this.compare(this.a, v); return
          case 7: this.sbc(v); return
        }
      }

      if (group === 2) {
        if (mode === 2) { this.a = this.shift(row, this.a); return }
        const index = row === 4 || row === 5 ? this.y : this.x
        const e = mode === 1 ? this.fetch() : mode === 3 ? this.fetch16()
          : mode === 5 ? (this.fetch() + index) & 255
          : this.indexed(this.fetch16(), index, row === 5)
        if (row === 4) this.write(e, this.x)
        else if (row === 5) this.x = this.nz(this.read(e))
        else if (row < 4) this.modify(e, v => this.shift(row, v))
        else this.modify(e, v => this.nz((v + (row === 6 ? -1 : 1)) & 255))
        return
      }

      // group 0: BIT, STY, LDY, CPY, CPX
      const e = mode === 1 ? this.fetch() : mode === 3 ? this.fetch16()
        : mode === 5 ? (this.fetch() + this.x) & 255
        : this.indexed(this.fetch16(), this.x, true)
      if (row === 4) { this.write(e, this.y); return }
      const v = this.read(e)
      if (row === 1) this.p = (this.p & ~(N | V | Z)) | (v & (N | V)) | (this.a & v ? 0 : Z)
      else if (row === 5) this.y = this.nz(v)
      else this.compare(row === 6 ? this.y : this.x, v)
    }
  }

  globalThis.CPU = CPU
})()
