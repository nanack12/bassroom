import type { AudioEngine, PitchListener } from '../../application/ports';
import { detectPitchStable } from '../../domain/pitch';
import type { Sensitivity } from '../../domain/tuning';

export class WebAudioEngine implements AudioEngine {
  private active = false;
  private generation = 0;
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private capture: AudioWorkletNode | AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<PitchListener>();
  private endListeners = new Set<() => void>();
  private minRms = 0.0015;
  private harmonicFloor = 0.000125;
  subscribe(listener: PitchListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  onEnded(listener: () => void) {
    this.endListeners.add(listener);
    return () => {
      this.endListeners.delete(listener);
    };
  }
  setSensitivity(value: Sensitivity) {
    this.minRms = { high: 0.0005, normal: 0.0015, low: 0.005 }[value];
    this.harmonicFloor = { high: 0.000045, normal: 0.000125, low: 0.005 }[value];
  }
  async start() {
    if (this.active) return;
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error('마이크를 사용하려면 HTTPS 환경이 필요합니다.');
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) throw new Error('Web Audio를 지원하지 않는 브라우저입니다.');
    const generation = ++this.generation;
    this.active = true;
    try {
      this.context = new AudioContextClass();
      await this.context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const ctx = this.context;
      if (!ctx) throw new Error('오디오 초기화가 중단되었습니다.');
      stream.getAudioTracks().forEach((track) =>
        track.addEventListener(
          'ended',
          () => {
            if (generation === this.generation) {
              this.stop();
              this.endListeners.forEach((fn) => fn());
            }
          },
          { once: true },
        ),
      );
      this.source = ctx.createMediaStreamSource(stream);
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(ctx.destination);
      try {
        await ctx.audioWorklet.addModule(
          new URL(`${import.meta.env.BASE_URL}audio-worklet.js`, document.baseURI),
        );
        if (generation !== this.generation) return;
        const node = new AudioWorkletNode(ctx, 'bassroom-capture');
        node.port.onmessage = (e) => this.process(e.data as Float32Array);
        this.capture = node;
        this.source.connect(node);
        node.connect(this.gain);
      } catch {
        if (generation !== this.generation) return;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = Math.min(32768, 2 ** Math.ceil(Math.log2(ctx.sampleRate * 0.16)));
        this.capture = analyser;
        this.source.connect(analyser);
        analyser.connect(this.gain);
        const buffer = new Float32Array(analyser.fftSize);
        this.timer = setInterval(() => {
          analyser.getFloatTimeDomainData(buffer);
          this.process(buffer);
        }, 50);
      }
    } catch (error) {
      if (generation === this.generation) this.stop();
      throw error;
    }
  }
  private process(buffer: Float32Array) {
    if (!this.active || !this.context) return;
    const frame = detectPitchStable(buffer, this.context.sampleRate, {
      minRms: this.minRms,
      harmonicFloor: this.harmonicFloor,
    });
    if (frame) this.listeners.forEach((fn) => fn(frame));
  }
  stop() {
    this.active = false;
    this.generation++;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const node of [this.source, this.capture, this.gain]) {
      try {
        node?.disconnect();
      } catch {}
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.context?.close().catch(() => {});
    this.stream = null;
    this.context = null;
    this.source = null;
    this.capture = null;
    this.gain = null;
  }
  playCompletionTone() {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running') return;
    // Two quick rising notes (G5, D6): a clear "done" that is not a harsh beep.
    const start = ctx.currentTime;
    [[784, 0], [1175, 0.09]].forEach(([hz, at]) => {
      const oscillator = ctx.createOscillator(),
        gain = ctx.createGain();
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, start + at);
      gain.gain.exponentialRampToValueAtTime(0.16, start + at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.28);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start + at);
      oscillator.stop(start + at + 0.3);
    });
  }
}
