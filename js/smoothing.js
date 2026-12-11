// One Euro filter. Low latency at speed, strong smoothing at rest.

function alpha(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

class LowPass {
  constructor() {
    this.y = null;
  }
  filter(x, a) {
    this.y = this.y === null ? x : a * x + (1 - a) * this.y;
    return this.y;
  }
}

export class OneEuro {
  constructor({ minCutoff = 1.0, beta = 0.01, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.x = new LowPass();
    this.dx = new LowPass();
    this.lastT = null;
    this.lastX = null;
  }

  filter(x, t) {
    if (this.lastT === null) {
      this.lastT = t;
      this.lastX = x;
      this.x.filter(x, 1);
      return x;
    }
    const dt = Math.max(1e-3, t - this.lastT);
    const dxRaw = (x - this.lastX) / dt;
    const aD = alpha(this.dCutoff, dt);
    const dx = this.dx.filter(dxRaw, aD);
    const cutoff = this.minCutoff + this.beta * Math.abs(dx);
    const a = alpha(cutoff, dt);
    const y = this.x.filter(x, a);
    this.lastT = t;
    this.lastX = x;
    return y;
  }
}

export class PointFilter {
  constructor(opts) {
    this.fx = new OneEuro(opts);
    this.fy = new OneEuro(opts);
    this.last = null;
    this.jumpReset = opts.jumpReset ?? 0.12;
  }

  filter(p, t) {
    if (this.last) {
      const d = Math.hypot(p.x - this.last.x, p.y - this.last.y);
      if (d > this.jumpReset) this.reset();
    }
    this.last = p;
    return { x: this.fx.filter(p.x, t), y: this.fy.filter(p.y, t) };
  }

  reset() {
    this.fx = new OneEuro({ minCutoff: 60, beta: 0, dCutoff: 1 });
    this.fy = new OneEuro({ minCutoff: 60, beta: 0, dCutoff: 1 });
    this.last = null;
  }
}

// Damped approach for alpha ramps.
export function ramp(current, target, rate, dt) {
  if (Math.abs(target - current) < 1e-3) return target;
  const step = (target > current ? 1 : -1) * rate * dt;
  return Math.abs(step) >= Math.abs(target - current) ? target : current + step;
}
