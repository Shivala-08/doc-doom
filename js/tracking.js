import { CONFIG } from './config.js';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export class Tracker {
  constructor(cfg = CONFIG) {
    this.cfg = cfg;
    this.landmarker = null;
  }

  async load() {
    const vision = await FilesetResolver.forVisionTasks(this.cfg.model.wasmPath);
    const options = {
      baseOptions: {
        modelAssetPath: this.cfg.model.modelUrl,
        delegate: this.cfg.model.delegate,
      },
      runningMode: 'VIDEO',
      numHands: this.cfg.model.minHands,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.6,
    };
    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, options);
    } catch (err) {
      // Some machines and headless browsers have no usable GPU delegate.
      console.warn('GPU delegate failed, using CPU:', err);
      options.baseOptions.delegate = 'CPU';
      this.landmarker = await HandLandmarker.createFromOptions(vision, options);
    }
    return this;
  }

  // Returns [{ landmarks, label }]. Label is 'Left' or 'Right'.
  detect(video, timestampMs) {
    if (!this.landmarker || video.readyState < 2) return [];
    const res = this.landmarker.detectForVideo(video, timestampMs);
    const hands = [];
    const lms = res.landmarks ?? [];
    const handed = res.handedness ?? [];
    for (let i = 0; i < lms.length; i += 1) {
      const label = handed[i]?.[0]?.categoryName ?? (i === 0 ? 'Right' : 'Left');
      hands.push({ landmarks: lms[i], label });
    }
    return hands;
  }

  close() {
    this.landmarker?.close?.();
    this.landmarker = null;
  }
}

// Camera landmarks are in the un-mirrored video. Flip them for the mirror view,
// and swap the handedness label with the flip.
export function toDisplaySpace(hands, mirror) {
  if (!mirror) return hands;
  return hands.map((h) => ({
    label: h.label === 'Left' ? 'Right' : 'Left',
    landmarks: h.landmarks.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z })),
  }));
}
