import { CONFIG } from './config.js';

export async function startCamera(cfg = CONFIG) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser has no camera API. Use Chrome or Edge on localhost or HTTPS.');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: cfg.camera.width },
      height: { ideal: cfg.camera.height },
      facingMode: 'user',
    },
    audio: false,
  });
  const video = document.createElement('video');
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  await video.play();
  if (video.readyState < 2) {
    await new Promise((resolve) => video.addEventListener('loadeddata', resolve, { once: true }));
  }
  return { video, stream };
}

export async function loadDoomVideo(src) {
  const video = document.createElement('video');
  video.src = src;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    video.addEventListener('loadeddata', resolve, { once: true });
    video.addEventListener('error', () => reject(new Error(`Cannot load video: ${src}`)), { once: true });
  });
  await video.play().catch(() => {});
  return video;
}
