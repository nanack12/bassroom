class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    // ~171 ms (just over five B0 periods), including 96 kHz input routes.
    this.buffer = new Float32Array(Math.round(sampleRate * (8192 / 48000)));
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
    if (this.frames >= this.buffer.length && this.frames - this.last >= sampleRate / 20) {
      const copy = new Float32Array(this.buffer.length);
      copy.set(this.buffer.subarray(this.pos));
      copy.set(this.buffer.subarray(0, this.pos), this.buffer.length - this.pos);
      this.port.postMessage(copy, [copy.buffer]);
      this.last = this.frames;
    }
    return true;
  }
}
registerProcessor('bassroom-capture', Capture);
