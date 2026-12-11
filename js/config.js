// Tune everything here. No logic in this file.

export const CONFIG = {
  // Video played inside the hand-frame panel.
  videoSrc: 'assets/doom/doom_loop_720p.mp4',

  // Internal render size. The page scales it to fit the screen.
  output: { width: 1280, height: 720 },
  camera: { width: 1280, height: 720 },

  // Show the webcam as a mirror (selfie view).
  mirror: true,
  showLandmarks: false,

  model: {
    wasmPath: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    modelUrl:
      'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    delegate: 'GPU',
    minHands: 2,
  },

  audio: {
    summon: 'assets/audio/doom-summon.mp3',
    volume: 0.85,
    enabled: true,
  },

  glow: {
    rim: '#c8ff3d', // sharp inner line
    halo: '#38d13a', // soft outer glow
    portal: '#9dff2e',
  },

  gestures: {
    // A gesture must hold this long before it starts, and be lost this long
    // before it ends. Stops flicker.
    onMs: 180,
    offMs: 150,
    // Finger counts as straight when the bend angle is above this.
    straightAngle: 140,
    thumbStraightAngle: 118,
    // Middle, ring and pinky count as curled below this.
    curlAngle: 138,
    // Angle between thumb and index in the L shape.
    lMinAngle: 40,
    lMaxAngle: 150,
    // Fingers spread, relative to palm length.
    spreadFactor: 0.95,
    // Show values on screen while tuning.
    debug: true,
    // The panel needs at least this width and height, in frame units.
    minPanelWidth: 0.08,
    minPanelHeight: 0.06,
  },

  portal: {
    sizeFactor: 1.45, // radius = palm length * this
    spin: 0.45, // radians per second
    ticksOuter: 72,
    ticksInner: 36,
  },

  smoothing: {
    minCutoff: 1.6,
    beta: 0.02,
    dCutoff: 1.0,
    // A jump bigger than this (frame units) resets the filter.
    jumpReset: 0.12,
  },

  fade: {
    in: 6.0, // alpha per second
    out: 8.0,
  },
};
