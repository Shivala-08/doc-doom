// Hand rules: open palm, L shape, and the two-hand frame.

export const LM = {
  WRIST: 0,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_TIP: 20,
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function angleDeg(a, b, c) {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const la = Math.hypot(abx, aby);
  const lc = Math.hypot(cbx, cby);
  if (la < 1e-6 || lc < 1e-6) return 180;
  const cos = Math.max(-1, Math.min(1, dot / (la * lc)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function palmLength(lm) {
  return dist(lm[LM.WRIST], lm[LM.MIDDLE_MCP]);
}

export function palmCenter(lm) {
  const ids = [LM.WRIST, LM.INDEX_MCP, LM.MIDDLE_MCP, LM.RING_MCP, LM.PINKY_MCP];
  let x = 0;
  let y = 0;
  for (const i of ids) {
    x += lm[i].x;
    y += lm[i].y;
  }
  return { x: x / ids.length, y: y / ids.length };
}

export function portalInfo(lm) {
  const c = palmCenter(lm);
  const size = palmLength(lm);
  // Tilt of the palm, from wrist towards the middle knuckle.
  const angle = Math.atan2(lm[LM.MIDDLE_MCP].y - lm[LM.WRIST].y, lm[LM.MIDDLE_MCP].x - lm[LM.WRIST].x);
  return { center: c, size, angle };
}

const FINGERS = [
  [LM.INDEX_MCP, LM.INDEX_PIP, LM.INDEX_TIP],
  [LM.MIDDLE_MCP, LM.MIDDLE_PIP, LM.MIDDLE_TIP],
  [LM.RING_MCP, LM.RING_PIP, LM.RING_TIP],
  [LM.PINKY_MCP, LM.PINKY_PIP, LM.PINKY_TIP],
];

// Values behind each rule, for the debug line and for tuning.
export function metrics(lm, cfg) {
  const bends = FINGERS.map(([mcp, pip, tip]) => angleDeg(lm[mcp], lm[pip], lm[tip]));
  const fingersOut = FINGERS.filter(([mcp, pip, tip]) => {
    const straight = angleDeg(lm[mcp], lm[pip], lm[tip]) >= cfg.straightAngle;
    const reaches = dist(lm[tip], lm[LM.WRIST]) > dist(lm[pip], lm[LM.WRIST]) * 1.02;
    return straight && reaches;
  }).length;
  const spread = dist(lm[LM.INDEX_TIP], lm[LM.PINKY_TIP]) / (palmLength(lm) || 1);
  const thumbBend = angleDeg(lm[LM.THUMB_MCP], lm[LM.THUMB_IP], lm[LM.THUMB_TIP]);

  const ix = lm[LM.INDEX_TIP].x - lm[LM.INDEX_MCP].x;
  const iy = lm[LM.INDEX_TIP].y - lm[LM.INDEX_MCP].y;
  const tx = lm[LM.THUMB_TIP].x - lm[LM.THUMB_MCP].x;
  const ty = lm[LM.THUMB_TIP].y - lm[LM.THUMB_MCP].y;
  const cos = (ix * tx + iy * ty) / (Math.hypot(ix, iy) * Math.hypot(tx, ty) || 1);
  const lAngle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;

  const curled = [1, 2, 3].filter((i) => {
    const [mcp, pip, tip] = FINGERS[i];
    const bent = angleDeg(lm[mcp], lm[pip], lm[tip]) < cfg.curlAngle;
    const folded = dist(lm[tip], lm[LM.WRIST]) < dist(lm[pip], lm[LM.WRIST]);
    return bent || folded;
  }).length;

  return {
    indexBend: bends[0],
    thumbBend,
    lAngle,
    spread,
    curled,
    fingersOut,
    palm: fingersOut === 4 && spread >= cfg.spreadFactor,
    l:
      bends[0] >= cfg.straightAngle &&
      thumbBend >= cfg.thumbStraightAngle &&
      curled >= 2 &&
      lAngle >= cfg.lMinAngle &&
      lAngle <= cfg.lMaxAngle,
  };
}

export function isOpenPalm(lm, cfg) {
  return metrics(lm, cfg).palm;
}

export function isLShape(lm, cfg) {
  return metrics(lm, cfg).l;
}

// Four corners from the thumb and index tips of both hands.
// Returns null when the frame is too small or hands are on top of each other.
export function panelQuad(hands, cfg) {
  if (hands.length < 2) return null;
  const withX = hands.map((h) => ({ hand: h, x: palmCenter(h.landmarks).x }));
  withX.sort((a, b) => a.x - b.x);
  const left = withX[0].hand.landmarks;
  const right = withX[1].hand.landmarks;

  const cornersOf = (lm) => {
    const thumb = lm[LM.THUMB_TIP];
    const index = lm[LM.INDEX_TIP];
    const top = index.y < thumb.y ? index : thumb;
    const bottom = top === index ? thumb : index;
    return { top: { x: top.x, y: top.y }, bottom: { x: bottom.x, y: bottom.y } };
  };

  const L = cornersOf(left);
  const R = cornersOf(right);
  const quad = [L.top, R.top, R.bottom, L.bottom];

  const width = Math.min(
    Math.hypot(R.top.x - L.top.x, R.top.y - L.top.y),
    Math.hypot(R.bottom.x - L.bottom.x, R.bottom.y - L.bottom.y)
  );
  const height = Math.min(
    Math.hypot(L.bottom.x - L.top.x, L.bottom.y - L.top.y),
    Math.hypot(R.bottom.x - R.top.x, R.bottom.y - R.top.y)
  );
  if (width < cfg.minPanelWidth || height < cfg.minPanelHeight) return null;

  // Reject a crossed quad: a crossed shape has less area than its box.
  let shoelace = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    shoelace += a.x * b.y - b.x * a.y;
  }
  const area = Math.abs(shoelace) / 2;
  if (area < width * height * 0.35) return null;

  return quad;
}

// Turns a raw gesture sample into a stable mode.
export class GestureEngine {
  constructor(cfg) {
    this.cfg = cfg;
    this.mode = 'none';
    this.pending = 'none';
    this.pendingSince = 0;
    this.stateSince = 0;
  }

  update(hands, now) {
    const cfg = this.cfg;
    const palms = [];
    let lHands = 0;
    const debug = [];
    for (const h of hands) {
      const m = metrics(h.landmarks, cfg);
      debug.push({ label: h.label, ...m });
      if (m.l) lHands += 1;
      if (m.palm) palms.push({ ...portalInfo(h.landmarks), side: h.label });
    }
    let candidate = 'none';
    if (lHands >= 2) candidate = 'frame';
    else if (palms.length > 0) candidate = 'palm';

    if (candidate !== this.pending) {
      this.pending = candidate;
      this.pendingSince = now;
    }
    if (this.pending !== this.mode) {
      const wait = this.pending === 'none' ? cfg.offMs : cfg.onMs;
      if (now - this.pendingSince >= wait) {
        this.mode = this.pending;
        this.stateSince = now;
      }
    }

    return {
      mode: this.mode,
      // Frame mode wins over portals.
      palms: this.mode === 'frame' ? [] : palms,
      quad: this.mode === 'frame' ? panelQuad(hands, cfg) : null,
      debug,
    };
  }
}
