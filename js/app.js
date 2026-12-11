import { CONFIG } from './config.js';
import { startCamera } from './camera.js';
import { Tracker, toDisplaySpace } from './tracking.js';
import { GestureEngine } from './gestures.js';
import { PointFilter, ramp } from './smoothing.js';
import { PanelRenderer } from './panel-gl.js';
import { drawPortals, drawPanelBorder, drawVignette, drawLandmarks } from './fx.js';
import { Recorder, screenshot } from './recorder.js';
import { SummonSound } from './audio.js';

const cfg = CONFIG;

const els = {
  out: document.getElementById('out'),
  startOverlay: document.getElementById('startOverlay'),
  startBtn: document.getElementById('startBtn'),
  startError: document.getElementById('startError'),
  hud: document.getElementById('hud'),
  status: document.getElementById('status'),
  fps: document.getElementById('fps'),
  hint: document.getElementById('hint'),
  debug: document.getElementById('debug'),
  debugToggle: document.getElementById('debugToggle'),
  recordBtn: document.getElementById('recordBtn'),
  shotBtn: document.getElementById('shotBtn'),
  mirrorToggle: document.getElementById('mirrorToggle'),
  landmarkToggle: document.getElementById('landmarkToggle'),
  colorPick: document.getElementById('colorPick'),
  videoFile: document.getElementById('videoFile'),
  soundToggle: document.getElementById('soundToggle'),
  settings: document.getElementById('settings'),
  recTime: document.getElementById('recTime'),
  doom: document.getElementById('doom'),
};

const outCtx = els.out.getContext('2d');
const glCanvas = document.createElement('canvas');
glCanvas.width = els.out.width;
glCanvas.height = els.out.height;

let renderer;
let tracker;
let cameraVideo;
let engine;
let running = false;
let lastVideoTime = -1;
let lastFrameAt = 0;
let fpsSmooth = 0;
let startedAt = 0;
let hintHidden = false;

const recorder = new Recorder();
let sound = null;
let panelWasOpen = false;
let recTimer = null;

// Effects fade in and out instead of popping.
const alpha = { portal: new Map(), panel: 0 };

// Smoothed points.
const palmFilters = new Map();
const quadFilters = [new PointFilter(cfg.smoothing), new PointFilter(cfg.smoothing), new PointFilter(cfg.smoothing), new PointFilter(cfg.smoothing)];
let quadWasNull = true;
let lastQuad = null;

function setStatus(text) {
  els.status.textContent = text;
}

function smoothPalm(palm, t, side) {
  if (!palmFilters.has(side)) palmFilters.set(side, new PointFilter(cfg.smoothing));
  const f = palmFilters.get(side);
  const c = f.filter(palm.center, t);
  return { ...palm, center: c };
}

function smoothQuad(quad, t) {
  return quad.map((p, i) => quadFilters[i].filter(p, t));
}

async function start() {
  els.startBtn.disabled = true;
  els.startBtn.textContent = 'Starting camera';
  els.startError.textContent = '';
  setStatus('starting camera');
  try {
    if (!sound) {
      sound = new SummonSound(cfg.audio.summon, cfg.audio.volume);
      sound.enabled = cfg.audio.enabled;
    }
    // Runs inside the click, so the browser allows later playback.
    sound.unlock();
    renderer = renderer || new PanelRenderer(glCanvas, cfg);
    const cam = await startCamera(cfg);
    cameraVideo = cam.video;

    els.doom.src = cfg.videoSrc;
    await els.doom.play().catch(() => {});

    tracker = new Tracker(cfg);
    setStatus('loading hand model');
    await tracker.load();

    engine = new GestureEngine(cfg.gestures);
    els.startOverlay.hidden = true;
    els.hud.hidden = false;
    els.hint.hidden = false;
    startedAt = performance.now();
    running = true;
    requestAnimationFrame(loop);
  } catch (err) {
    els.startBtn.disabled = false;
    els.startBtn.textContent = 'Start camera';
    els.startError.textContent = err?.message || String(err);
    setStatus('error');
    console.error(err);
  }
}

function loop(now) {
  if (!running) return;
  requestAnimationFrame(loop);

  const dt = Math.min(0.1, lastFrameAt ? (now - lastFrameAt) / 1000 : 1 / 60);
  lastFrameAt = now;
  const t = now / 1000;

  // Run the model only on new camera frames.
  let hands = [];
  if (cameraVideo.currentTime !== lastVideoTime) {
    lastVideoTime = cameraVideo.currentTime;
    hands = tracker.detect(cameraVideo, now);
  }
  const shown = toDisplaySpace(hands, cfg.mirror);

  const state = engine.update(shown, now);

  const palms = state.palms.map((p) => {
    const smoothed = smoothPalm(p, t, p.side);
    const cur = alpha.portal.get(p.side) ?? 0;
    alpha.portal.set(p.side, ramp(cur, 1, cfg.fade.in, dt));
    return smoothed;
  });
  for (const side of alpha.portal.keys()) {
    if (!palms.some((p) => p.side === side)) {
      const cur = alpha.portal.get(side);
      const next = ramp(cur, 0, cfg.fade.out, dt);
      alpha.portal.set(side, next);
      if (next === 0) alpha.portal.delete(side);
    }
  }

  let quad = null;
  if (state.quad) {
    quad = quadWasNull ? state.quad : smoothQuad(state.quad, t);
    lastQuad = quad;
    quadWasNull = false;
    alpha.panel = ramp(alpha.panel, 1, cfg.fade.in, dt);
  } else {
    quadWasNull = true;
    alpha.panel = ramp(alpha.panel, 0, cfg.fade.out, dt);
    quad = alpha.panel > 0 ? lastQuad : null;
  }

  // Summon sound when the Doom panel opens.
  const panelOpen = alpha.panel > 0.05 && Boolean(quad);
  if (panelOpen && !panelWasOpen) sound?.play();
  panelWasOpen = panelOpen;

  // Render: camera and Doom panel in WebGL, glow and portals on top in 2D.
  renderer.draw({
    cameraVideo,
    doomVideo: els.doom,
    quad,
    time: t,
    alpha: alpha.panel,
    mirror: cfg.mirror,
    rim: cfg.glow.rim,
  });

  outCtx.clearRect(0, 0, els.out.width, els.out.height);
  outCtx.drawImage(glCanvas, 0, 0);

  for (const [side, a] of alpha.portal) {
    const list = palms.filter((p) => p.side === side);
    drawPortals(outCtx, list, t, a, cfg, cfg.glow.portal, cfg.glow.halo);
  }
  drawPanelBorder(outCtx, quad, t, alpha.panel, cfg, cfg.glow.rim, cfg.glow.halo);
  drawVignette(outCtx, 0.28);
  if (cfg.showLandmarks) drawLandmarks(outCtx, shown);

  // HUD
  if (dt > 0) fpsSmooth = fpsSmooth ? fpsSmooth * 0.9 + (1 / dt) * 0.1 : 1 / dt;
  els.fps.textContent = `${fpsSmooth.toFixed(0)} fps`;
  const label = state.mode === 'frame' ? 'frame' : state.mode === 'palm' ? 'portals' : shown.length ? 'hands' : 'no hands';
  setStatus(label);

  if (cfg.gestures.debug) {
    els.debug.hidden = false;
    els.debug.textContent = debugText(state);
  } else {
    els.debug.hidden = true;
  }

  if (!hintHidden) {
    if (state.mode !== 'none' && shown.length) {
      els.hint.style.opacity = '0';
      hintHidden = true;
      setTimeout(() => (els.hint.hidden = true), 350);
    } else if (now - startedAt > 7000) {
      els.hint.style.opacity = '0';
      hintHidden = true;
      setTimeout(() => (els.hint.hidden = true), 350);
    } else {
      els.hint.textContent =
        state.mode === 'frame'
          ? 'Move your hands to stretch the panel'
          : shown.length
            ? 'Spread both hands into an L shape'
            : 'Show your palms, then make a frame with both hands';
    }
  }
}

function debugText(state) {
  if (!state.debug.length) return 'no hands in view';
  return state.debug
    .map((d) => {
      const flags = `${d.palm ? 'PALM' : '----'} ${d.l ? 'L' : '-'}`;
      return `${d.label.padEnd(5)} fingers ${d.fingersOut} spread ${d.spread.toFixed(2)} idx ${d.indexBend.toFixed(0)}deg thumb ${d.thumbBend.toFixed(0)}deg curl ${d.curled} L-angle ${d.lAngle.toFixed(0)}deg  ${flags}`;
    })
    .join('\n');
}

// Controls
els.startBtn.addEventListener('click', start);

els.recordBtn.addEventListener('click', async () => {
  if (!running) return;
  if (!recorder.recording) {
    try {
      recorder.start(els.out, 30);
      startRecTimer();
    } catch (err) {
      els.startError.textContent = `Recording is not available: ${err?.message || err}`;
      return;
    }
    els.recordBtn.textContent = 'Stop';
    els.recordBtn.classList.add('rec');
    els.recordBtn.setAttribute('aria-pressed', 'true');
  } else {
    els.recordBtn.textContent = 'Saving';
    await recorder.stop();
    stopRecTimer();
    els.recordBtn.textContent = 'Record';
    els.recordBtn.classList.remove('rec');
    els.recordBtn.setAttribute('aria-pressed', 'false');
  }
});

function startRecTimer() {
  const from = performance.now();
  els.recTime.hidden = false;
  els.recTime.textContent = '0:00';
  recTimer = setInterval(() => {
    const s = Math.floor((performance.now() - from) / 1000);
    els.recTime.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 250);
}

function stopRecTimer() {
  clearInterval(recTimer);
  recTimer = null;
  els.recTime.hidden = true;
}

// Close the settings panel on a click outside it, or on Escape.
document.addEventListener('click', (e) => {
  if (els.settings.open && !els.settings.contains(e.target)) els.settings.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && els.settings.open) {
    els.settings.open = false;
    els.settings.querySelector('summary').focus();
  }
});

els.shotBtn.addEventListener('click', () => {
  if (running) screenshot(els.out);
});

els.mirrorToggle.addEventListener('change', () => {
  cfg.mirror = els.mirrorToggle.checked;
});

els.landmarkToggle.addEventListener('change', () => {
  cfg.showLandmarks = els.landmarkToggle.checked;
});

els.debugToggle.addEventListener('change', () => {
  cfg.gestures.debug = els.debugToggle.checked;
});

els.soundToggle.addEventListener('change', () => {
  cfg.audio.enabled = els.soundToggle.checked;
  if (sound) sound.enabled = cfg.audio.enabled;
});

els.colorPick.addEventListener('input', () => {
  cfg.glow.rim = els.colorPick.value;
  cfg.glow.halo = els.colorPick.value;
  cfg.glow.portal = els.colorPick.value;
});

els.videoFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  els.doom.src = url;
  await els.doom.play().catch(() => {});
});

// ?autostart=1 skips the start button. Used for demos and checks.
if (new URLSearchParams(location.search).has('autostart')) start();
