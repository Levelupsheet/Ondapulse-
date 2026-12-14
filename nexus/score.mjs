// A 4-bar seamless stereo pad under the existing 160 ms sequencer.
export function score() {
  const rate = 24000,
    n = rate * 4 * 16 * 0.16
  const wav = Buffer.alloc(44 + 4 * n)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 4, 28)
  wav.writeUInt16LE(4, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(n * 4, 40)
  const chords = [
    [45, 52, 59, 60],
    [41, 48, 55, 57],
    [38, 45, 53, 60],
    [43, 50, 57, 59],
  ]
  for (let bar = 0; bar < 4; bar++) {
    const notes = chords[bar % 4]
    for (let channel = 0; channel < 2; channel++) {
      let freqs = notes.map(
        (key, i) =>
          Math.PI *
          2 *
          440 *
          2 ** ((key - 69 + channel * 0.027 + (i === 3 && bar >= 2 ? 12 : 0)) / 12),
      )
      for (let j = 0; j < rate * 3.2; j++) {
        let t = j / rate,
          env = Math.min(1, t / 0.64, (3.2 - t) / 0.64),
          v = 0
        for (const f of freqs)
          v += Math.sin(t * f + 0.45 * Math.sin(t * 3)) + 0.22 * Math.sin(t * f * 2.003)
        let offset = 44 + 4 * ((bar * 61440 + j) % n) + channel * 2
        wav.writeInt16LE(Math.round(wav.readInt16LE(offset) + v * env * 2800), offset)
      }
    }
  }
  return wav.toString('base64')
}
