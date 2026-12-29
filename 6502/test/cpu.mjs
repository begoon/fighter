// usage: node test/cpu.mjs 6502_functional_test.bin
// (from github.com/Klaus2m5/6502_65C02_functional_tests, bin_files/)
import fs from 'node:fs'
import '../src/cpu.js'
const m = new Uint8Array(fs.readFileSync(process.argv[2]))
const cpu = new CPU(a => m[a], (a, v) => { m[a] = v })
cpu.pc = 0x400
let last = -1
while (cpu.pc !== last && !cpu.illegal) { last = cpu.pc; cpu.step() }
const ok = cpu.pc === 0x3469
console.log(ok ? 'PASS' : 'FAIL', 'stopped at', cpu.pc.toString(16), 'cycles', cpu.cycles, cpu.illegal ?? '')
process.exit(ok ? 0 : 1)
