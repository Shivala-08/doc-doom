// 2D effects: palm portals, panel border glow, vignette.

function polygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

function rgba(hex, a) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// Mix a colour towards white: the bright core lines of the sigil. Returns hex.
function bright(hex, k = 0.55) {
  const n = parseInt(hex.replace('#', ''), 16);
  const m = (v) => Math.round(v + (255 - v) * k);
  const parts = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    m(v).toString(16).padStart(2, '0')
  );
  return `#${parts.join('')}`;
}

function ring(ctx, radius, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function tickBand(ctx, radius, length, count, rotation, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const a = rotation + (i / count) * Math.PI * 2;
    const long = i % 4 === 0;
    const r1 = radius - (long ? length * 1.35 : length);
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.stroke();
}

// Palm sigil: a woven mandala, built from sacred-geometry rings.
// It is baked once per colour into an offscreen canvas and drawn as one image
// per frame, so two portals stay at 60 fps.
const SIGIL = 720;
const SIGIL_R = 200;
const sigilCache = new Map();

function canvasLayer() {
  const c = document.createElement('canvas');
  c.width = SIGIL;
  c.height = SIGIL;
  const x = c.getContext('2d');
  x.translate(SIGIL / 2, SIGIL / 2);
  return { c, x };
}

function regularPolygon(x, sides, radius, rotation) {
  x.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * Math.PI * 2;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) x.moveTo(px, py);
    else x.lineTo(px, py);
  }
  x.closePath();
}

// Joins every skip-th vertex: {12/4} gives three overlapping triangles,
// {12/5} gives a single twelve-point star. This is the woven look.
function starPolygon(x, sides, skip, radius, rotation) {
  x.beginPath();
  for (let i = 0; i <= sides; i += 1) {
    const idx = (i * skip) % sides;
    const a = rotation + (idx / sides) * Math.PI * 2;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) x.moveTo(px, py);
    else x.lineTo(px, py);
  }
  x.closePath();
}

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function buildSigil(color, halo) {
  const R = SIGIL_R;
  const core = bright(color, 0.7);
  const h = bright(halo || color, 0.2);
  const st = canvasLayer();
  const x = st.x;

  // Faint lens so the palm still shows through.
  const lens = x.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
  lens.addColorStop(0, rgba('#04140a', 0.08));
  lens.addColorStop(0.7, rgba('#03140a', 0.22));
  lens.addColorStop(1, rgba('#04200a', 0.38));
  x.fillStyle = lens;
  x.beginPath();
  x.arc(0, 0, R, 0, Math.PI * 2);
  x.fill();

  x.globalCompositeOperation = 'lighter';
  x.lineCap = 'butt';

  // Outer rim: wide bloom, bright rim, and a hairline inside it.
  x.shadowColor = h;
  x.shadowBlur = R * 1.3;
  ring(x, R * 0.99, R * 0.07, rgba(h, 0.55));
  x.shadowBlur = R * 0.5;
  x.strokeStyle = core;
  x.lineWidth = R * 0.03;
  x.beginPath();
  x.arc(0, 0, R * 0.99, 0, Math.PI * 2);
  x.stroke();
  x.shadowBlur = R * 0.18;
  ring(x, R * 0.962, Math.max(1, R * 0.006), rgba(core, 0.8));

  // Fine hairline band just inside the rim.
  x.shadowBlur = R * 0.06;
  x.strokeStyle = rgba(core, 0.5);
  x.lineWidth = Math.max(1, R * 0.005);
  x.beginPath();
  for (let i = 0; i < 160; i += 1) {
    const a = (i / 160) * Math.PI * 2;
    const outer = R * 0.952;
    const inner = R * (i % 16 === 0 ? 0.898 : 0.912);
    x.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    x.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
  }
  x.stroke();

  // Glyph band: scattered squares, dots and dashes between two rings.
  ring(x, R * 0.895, Math.max(1, R * 0.006), rgba(core, 0.5));
  ring(x, R * 0.845, Math.max(1, R * 0.005), rgba(core, 0.42));
  const rnd = seeded(9173);
  x.shadowBlur = R * 0.08;
  for (let i = 0; i < 46; i += 1) {
    const a = rnd() * Math.PI * 2;
    const rad = R * (0.853 + rnd() * 0.037);
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    const kind = i % 3;
    x.save();
    x.translate(px, py);
    x.rotate(a);
    if (kind === 0) {
      const s = R * (0.02 + rnd() * 0.018);
      x.strokeStyle = rgba(core, 0.65 + rnd() * 0.3);
      x.lineWidth = Math.max(1, R * 0.005);
      x.strokeRect(-s / 2, -s / 2, s, s);
    } else if (kind === 1) {
      x.fillStyle = rgba(core, 0.5 + rnd() * 0.4);
      x.beginPath();
      x.arc(0, 0, R * (0.007 + rnd() * 0.01), 0, Math.PI * 2);
      x.fill();
    } else {
      const len = R * (0.03 + rnd() * 0.035);
      x.strokeStyle = rgba(core, 0.55 + rnd() * 0.35);
      x.lineWidth = Math.max(1, R * 0.006);
      x.beginPath();
      x.moveTo(-len / 2, 0);
      x.lineTo(len / 2, 0);
      x.stroke();
    }
    x.restore();
  }

  // Concentric rings on the way in.
  x.shadowBlur = R * 0.1;
  ring(x, R * 0.8, Math.max(1, R * 0.008), rgba(core, 0.6));
  ring(x, R * 0.74, Math.max(1, R * 0.004), rgba(core, 0.4));

  // Woven star lattice.
  x.shadowBlur = R * 0.14;
  x.strokeStyle = rgba(core, 0.95);
  x.lineWidth = Math.max(1.6, R * 0.011);
  starPolygon(x, 12, 4, R * 0.675, 0);
  x.stroke();

  x.strokeStyle = rgba(core, 0.75);
  x.lineWidth = Math.max(1.2, R * 0.008);
  starPolygon(x, 12, 5, R * 0.635, Math.PI / 12);
  x.stroke();

  // Chords between every second vertex.
  x.strokeStyle = rgba(core, 0.6);
  x.lineWidth = Math.max(1, R * 0.006);
  x.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a1 = (i / 12) * Math.PI * 2;
    const a2 = (((i + 2) % 12) / 12) * Math.PI * 2;
    x.moveTo(Math.cos(a1) * R * 0.575, Math.sin(a1) * R * 0.575);
    x.lineTo(Math.cos(a2) * R * 0.575, Math.sin(a2) * R * 0.575);
  }
  x.stroke();

  // Octagon frames.
  x.strokeStyle = rgba(core, 0.75);
  x.lineWidth = Math.max(1, R * 0.008);
  regularPolygon(x, 8, R * 0.52, Math.PI / 8);
  x.stroke();
  x.strokeStyle = rgba(core, 0.6);
  regularPolygon(x, 8, R * 0.47, 0);
  x.stroke();

  // Rotated squares inside the octagons.
  x.strokeStyle = rgba(core, 0.7);
  x.lineWidth = Math.max(1, R * 0.008);
  regularPolygon(x, 4, R * 0.44, 0);
  x.stroke();
  regularPolygon(x, 4, R * 0.38, Math.PI / 4);
  x.stroke();

  // Inner rings and the eye pair.
  x.shadowBlur = R * 0.16;
  ring(x, R * 0.36, Math.max(1.2, R * 0.011), rgba(core, 0.9));
  ring(x, R * 0.3, Math.max(1, R * 0.005), rgba(core, 0.6));
  ring(x, R * 0.235, Math.max(1, R * 0.008), rgba(core, 0.75));

  x.shadowBlur = R * 0.4;
  x.fillStyle = '#ffffff';
  for (const dx of [-0.065, 0.065]) {
    x.beginPath();
    x.arc(dx * R, -R * 0.015, R * 0.04, 0, Math.PI * 2);
    x.fill();
  }

  // Loose dots inside the inner field.
  const dots = seeded(4411);
  x.shadowBlur = R * 0.08;
  x.fillStyle = rgba(core, 0.5);
  for (let i = 0; i < 14; i += 1) {
    const a = dots() * Math.PI * 2;
    const rad = R * (0.12 + dots() * 0.2);
    x.beginPath();
    x.arc(Math.cos(a) * rad, Math.sin(a) * rad, R * (0.004 + dots() * 0.006), 0, Math.PI * 2);
    x.fill();
  }

  return { R, st: st.c };
}

function sigil(color, halo) {
  const key = `${color}|${halo || ''}`;
  if (!sigilCache.has(key)) sigilCache.set(key, buildSigil(color, halo));
  return sigilCache.get(key);
}

export function drawPortals(ctx, palms, time, alpha, cfg, color, halo) {
  if (alpha <= 0.01) return;
  for (const p of palms) {
    const cx = p.center.x * ctx.canvas.width;
    const cy = p.center.y * ctx.canvas.height;
    const radius = p.size * ctx.canvas.height * cfg.portal.sizeFactor;
    if (radius < 4) continue;

    const cache = sigil(color, halo);
    const size = (SIGIL * radius) / cache.R;
    const base = time * cfg.portal.spin + p.angle;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha * 0.94;
    ctx.rotate(base * 0.18);
    ctx.drawImage(cache.st, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

export function drawPanelBorder(ctx, quad, time, alpha, cfg, rim, halo) {
  if (!quad || alpha <= 0.01) return;
  const pts = quad.map((p) => ({ x: p.x * ctx.canvas.width, y: p.y * ctx.canvas.height }));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  // Flicker: mild, never fully dark.
  const flicker = 0.9 + 0.1 * Math.sin(time * 37) * Math.sin(time * 13.7);
  ctx.globalAlpha = alpha * flicker;

  // Three layers: wide halo, mid glow, crisp line.
  const layers = [
    { color: halo, width: 22, blur: 46 },
    { color: halo, width: 9, blur: 18 },
    { color: rim, width: 2.5, blur: 6 },
  ];
  for (const layer of layers) {
    ctx.shadowColor = layer.color;
    ctx.shadowBlur = layer.blur;
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.width;
    polygon(ctx, pts);
    ctx.stroke();
  }

  // Faint inner shimmer line.
  ctx.shadowBlur = 0;
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1;
  polygon(
    ctx,
    pts.map((p) => ({
      x: p.x + (ctx.canvas.width / 2 - p.x) * 0.012,
      y: p.y + (ctx.canvas.height / 2 - p.y) * 0.012,
    }))
  );
  ctx.stroke();

  ctx.restore();
}

export function drawVignette(ctx, strength = 0.35) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function drawLandmarks(ctx, hands) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.save();
  ctx.fillStyle = '#9dff2e';
  for (const hand of hands) {
    for (const p of hand.landmarks) {
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
