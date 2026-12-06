/** Encode an AudioBuffer (or trimmed slice) into a 16-bit PCM WAV Blob. */
export function encodeWav(
  buffer: AudioBuffer,
  startSec = 0,
  endSec = buffer.duration,
  gain = 1,
  fadeInSec = 0,
  fadeOutSec = 0
): Blob {
  const sr = buffer.sampleRate;
  const ch = buffer.numberOfChannels;
  const startSample = Math.max(0, Math.floor(startSec * sr));
  const endSample = Math.min(buffer.length, Math.floor(endSec * sr));
  const frameCount = Math.max(1, endSample - startSample);
  const dataBytes = frameCount * ch * 2;
  const out = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, ch, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * ch * 2, true);
  view.setUint16(32, ch * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < ch; c++) channels.push(buffer.getChannelData(c));

  const fadeInSamples = Math.floor(fadeInSec * sr);
  const fadeOutSamples = Math.floor(fadeOutSec * sr);
  let pos = 44;

  for (let i = 0; i < frameCount; i++) {
    let env = gain;
    if (fadeInSamples > 0 && i < fadeInSamples) env *= i / fadeInSamples;
    if (fadeOutSamples > 0 && i > frameCount - fadeOutSamples) {
      env *= Math.max(0, (frameCount - i) / fadeOutSamples);
    }
    for (let c = 0; c < ch; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][startSample + i] * env));
      view.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      pos += 2;
    }
  }

  return new Blob([out], { type: "audio/wav" });
}

/** Concatenate multiple AudioBuffers with an optional silence gap in seconds. */
export function concatAudioBuffers(
  ctx: AudioContext,
  buffers: AudioBuffer[],
  gapSec = 0
): AudioBuffer {
  const sr = buffers[0].sampleRate;
  const ch = Math.max(...buffers.map((b) => b.numberOfChannels));
  const gapSamples = Math.floor(gapSec * sr);
  const totalLen =
    buffers.reduce((acc, b) => acc + b.length, 0) + gapSamples * Math.max(0, buffers.length - 1);
  const out = ctx.createBuffer(ch, Math.max(1, totalLen), sr);

  let offset = 0;
  for (const buf of buffers) {
    for (let c = 0; c < ch; c++) {
      const src = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1));
      out.getChannelData(c).set(src, offset);
    }
    offset += buf.length + gapSamples;
  }
  return out;
}
