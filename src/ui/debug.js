// FPS- und Positions-Anzeige (Debug-Overlay oben links).

export class DebugOverlay {
  constructor(element) {
    this.element = element;
    this.frames = 0;
    this.accum = 0;
    this.fps = 0;
    this.extra = () => '';
  }

  update(dt, player) {
    this.frames++;
    this.accum += dt;
    if (this.accum >= 0.5) {
      this.fps = Math.round(this.frames / this.accum);
      this.frames = 0;
      this.accum = 0;

      const p = player.position;
      this.element.textContent =
        `FPS: ${this.fps}\n` +
        `Pos: ${p.x.toFixed(1)} / ${p.y.toFixed(1)} / ${p.z.toFixed(1)}` +
        this.extra();
    }
  }
}
