import type { AudioEngine } from '../../application/ports';
import { WebAudioEngine } from './webAudioEngine';

// Platform composition point: inject the Swift-backed Capacitor adapter here
// after its AVAudioEngine implementation is installed and verified on iOS.
export function createAudioEngine(nativeAdapter?: AudioEngine): AudioEngine {
  return nativeAdapter ?? new WebAudioEngine();
}
