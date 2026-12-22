// Runs on the audio thread: hands small blocks of microphone sound to the listener.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
  process([[c]]) { if (c) for (const v of c) { this.b[this.n++] = v; if (this.n == 1024) { this.port.postMessage(this.b); this.b = new Float32Array(1024); this.n = 0; } } return true; }
});
