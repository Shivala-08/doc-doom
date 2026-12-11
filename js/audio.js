// Summon sound. Browsers only allow audio after a user gesture,
// so the clip is unlocked by the Start camera click.

export class SummonSound {
  constructor(src, volume = 0.85) {
    this.el = new Audio(src);
    this.el.preload = 'auto';
    this.el.volume = volume;
    this.enabled = true;
    this.cooldownMs = 800;
    this.lastPlayed = 0;
  }

  // Call from a click handler once.
  async unlock() {
    try {
      this.el.muted = true;
      await this.el.play();
      this.el.pause();
      this.el.currentTime = 0;
      this.el.muted = false;
    } catch {
      // The next click will try again.
    }
  }

  play() {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.lastPlayed < this.cooldownMs) return;
    this.lastPlayed = now;
    this.el.currentTime = 0;
    this.el.play().catch(() => {});
  }
}
