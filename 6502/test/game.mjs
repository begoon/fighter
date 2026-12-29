// Checks the rules in the original code with a small autopilot. usage: node test/game.mjs
import assert from 'node:assert/strict'
import '../src/cpu.js'
import '../src/agat7.js'
import '../src/program.js'

const HZ = Agat7.CPU_HZ
const TITLE = 0x764c, MAIN_LOOP = 0x7891, HIT = 0x800d, SHOT = 0x7efd, SLOW_HIT = 0x7aee, FAST_HIT = 0x7af6,
  PRINT_SCORE = 0x82ad, MOUNTAINS = 0x7577, SPACE = 0x75fa
const LEFT = 0x13, RIGHT = 0x1c, STOP = 0x14, FIRE = 0x51
const bcd = v => (v >> 4) * 10 + (v & 15)

function game() {
  const agat = new Agat7(FIGHTER), { cpu, ram } = agat
  const until = (...stops) => {
    const limit = cpu.cycles + 60 * HZ
    do { agat.run(cpu.cycles + 1); assert(cpu.cycles < limit, 'timed out') } while (!stops.includes(cpu.pc))
    return cpu.pc
  }
  return {
    agat, ram, until,
    get score() { return bcd(ram[0xce]) * 100 + bcd(ram[0xcf]) },
    set score(v) { [ram[0xce], ram[0xcf]] = [Math.floor(v / 100), v % 100].map(n => parseInt(String(n), 16)) },
    get lives() { return bcd(ram[0xca]) },
    start() { until(TITLE); agat.run(cpu.cycles + 5 * HZ); agat.press(FIRE); until(MAIN_LOOP) },
    // Chase the lowest saucer and shoot when under it.
    pilot() {
      const ship = ram[0xd4] * 8 + ram[0xd6] / 2 + 16
      let target = null
      for (let i = 0x8c8f; i < 0x8ca8; i += 5) {
        if (ram[i + 3] && ram[i + 2] < 200 && (!target || ram[i + 2] > target.y)) target = { y: ram[i + 2], x: ram[i] * 8 + ram[i + 1] / 2 + 8 }
      }
      if (!target) return agat.press(STOP)
      const off = target.x - ship
      agat.press(Math.abs(off) < 8 ? FIRE : off < 0 ? LEFT : RIGHT)
    },
  }
}

{ // a shot costs 2, a hit gives 10 or, at double speed, 15; 100 points give a life
  const g = game()
  g.start()
  assert.equal(g.lives, 10)
  assert.equal(g.score, 0)
  let shots = 0
  const hits = { 10: 0, 15: 0 }
  while (!hits[10] || !hits[15]) {
    const at = g.until(MAIN_LOOP, FAST_HIT, SLOW_HIT, SHOT)
    g.ram[0xca] = 0x10
    if (at === MAIN_LOOP) { g.pilot(); continue }
    if (at === SHOT) shots++
    g.score = 50
    g.until(PRINT_SCORE)
    const gain = g.score - 50
    assert.equal(gain, { [SHOT]: -2, [SLOW_HIT]: 10, [FAST_HIT]: 15 }[at])
    if (gain > 0) hits[gain]++
  }
  assert(shots > 0)
  g.score = 99
  g.ram[0xca] = 5
  while (g.until(MAIN_LOOP, HIT) !== HIT) { g.pilot(); g.ram[0xca] = 5; g.score = 99 }
  g.until(MAIN_LOOP)
  assert.equal(g.lives, 6)
}

{ // ten levels, mountains and space in turn, then the title again
  const g = game()
  g.start()
  for (let level = 1; level <= 10; level++) {
    assert.equal(g.ram[0xcd], level * 16, `level ${level}`)
    const seconds = g.agat.cpu.cycles / HZ
    let kills = 0, stop
    do {
      stop = g.until(MAIN_LOOP, HIT, MOUNTAINS, SPACE, TITLE)
      if (stop === MAIN_LOOP) { g.pilot(); g.ram[0xca] = 0x10 } // lives do not matter here
      if (stop === HIT && ++kills === 3) g.score = level * 1000 - 1
    } while (stop === MAIN_LOOP || stop === HIT)
    assert.equal(stop, level === 10 ? TITLE : level % 2 ? SPACE : MOUNTAINS, `after level ${level}`)
    console.log(`level ${level} done in ${(g.agat.cpu.cycles / HZ - seconds).toFixed(0)} s`)
  }
  assert.equal(g.agat.boots, 1)
}

{ // the last life ends the game, the title keeps the score, reset works like the original
  const g = game()
  g.start()
  g.score = 57
  g.ram[0xca] = 1
  g.until(TITLE)
  assert.equal(g.agat.boots, 1)
  g.agat.run(g.agat.cpu.cycles + 5 * HZ)
  assert.equal(bcd(g.ram[0x9f]), 57)
  g.agat.press(FIRE)
  g.until(MAIN_LOOP)
  g.agat.pressReset()
  g.until(TITLE)
  g.agat.run(g.agat.cpu.cycles + HZ)
  assert.equal(g.agat.boots, 1)
  g.agat.pressReset() // on the title it leaves for DOS, here that is a fresh start
  g.agat.run(g.agat.cpu.cycles + HZ)
  assert.equal(g.agat.boots, 2)
}

{ // an empty tank ends the game as well
  const g = game()
  g.start()
  g.ram[0xbe] = 1
  g.ram[0xbf] = 1
  g.ram[0xca] = 0x10
  g.until(TITLE)
}
console.log('PASS game')
