// Headless run. usage: node tools/shot.mjs OUTDIR "second:action" ...
// action: kNN press key code NN (hex), sNAME save NAME.png, wAAAA=NN poke a byte
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import '../src/cpu.js'
import '../src/agat7.js'
import '../src/program.js'

export function png(frame) {
  const raw = Buffer.alloc(33 * 256)
  for (let y = 0; y < 256; y++) raw.set(frame.subarray(y * 32, y * 32 + 32), y * 33 + 1)
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length)
    body.copy(out, 4)
    out.writeUInt32BE(zlib.crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(256, 0); head.writeUInt32BE(256, 4); head[8] = 1
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

if (import.meta.filename === process.argv[1]) {
  const [out, ...steps] = process.argv.slice(2)
  const agat = new Agat7(FIGHTER)
  for (const step of steps) {
    const [at, action] = step.split(':')
    agat.run(at * Agat7.CPU_HZ)
    if (action[0] === 'k') agat.press(parseInt(action.slice(1), 16))
    if (action[0] === 's') fs.writeFileSync(path.join(out, action.slice(1) + '.png'), png(agat.frame))
    if (action[0] === 'w') { const [a, v] = action.slice(1).split('=').map(h => parseInt(h, 16)); agat.ram[a] = v }
  }
  console.log({ boots: agat.boots, exit: agat.lastExit, clicks: agat.clicks.length })
}
