/**
 * Pure-JS Open-Source WAV PCM Audio Loop Generator (MIT)
 * Generates genuine playable & downloadable .wav audio clips right in the browser.
 */

export function createDemoWavBlob(durationSec = 3.2, sampleRate = 22050) {
  const numSamples = Math.floor(durationSec * sampleRate);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Warm lo-fi pentatonic chord arpeggio
  const notes = [261.63, 329.63, 392.0, 493.88, 523.25, 392.0, 329.63, 293.66];
  const stepDur = durationSec / notes.length;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const stepIdx = Math.min(notes.length - 1, Math.floor(t / stepDur));
    const localT = t - stepIdx * stepDur;
    const env = Math.min(1, localT / 0.02) * Math.exp(-localT * 4.5);
    const freq = notes[stepIdx];
    const sig =
      0.48 * Math.sin(2 * Math.PI * freq * t) +
      0.22 * Math.sin(2 * Math.PI * (freq * 0.5) * t) +
      0.12 * Math.sin(2 * Math.PI * (freq * 2) * t);
    const sample = Math.max(-1, Math.min(1, sig * env * 0.72));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
