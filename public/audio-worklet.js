class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    // ~341 ms ring (low notes use all of it, others the newest ~171 ms), also at 96 kHz.
    this.short = Math.round(sampleRate * (8192 / 48000));
    this.buffer = new Float32Array(this.short * 2);
    this.pos = 0;
    this.frames = 0;
    this.last = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      this.buffer[this.pos] = input[i];
      this.pos = (this.pos + 1) % this.buffer.length;
      this.frames++;
    }
    if (this.frames >= this.short && this.frames - this.last >= sampleRate / 20) {
      // Until the ring has filled once, send only what has been recorded.
      const size = Math.min(this.frames, this.buffer.length);
      const copy = new Float32Array(size);
      if (this.frames < this.buffer.length) copy.set(this.buffer.subarray(0, size));
      else {
        copy.set(this.buffer.subarray(this.pos));
        copy.set(this.buffer.subarray(0, this.pos), this.buffer.length - this.pos);
      }
      this.port.postMessage(copy, [copy.buffer]);
      this.last = this.frames;
    }
    return true;
  }
}
registerProcessor('bassroom-capture', Capture);
