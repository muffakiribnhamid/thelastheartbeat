// A single simulation clock triggers both the audio envelope and the visual pulse,
// including in muted play. Pausing also pauses the monitor.
export class Vitals {
  bpm = 72;
  pulse = 0;
  private phase = 0;
  reset() {
    this.bpm = 72;
    this.pulse = 0;
    this.phase = 0;
  }
  update(dt: number, distance: number, chase: boolean, sprinting: boolean) {
    const proximity = Math.max(0, 1 - distance / 13);
    const target = chase
      ? 150
      : 68 + proximity * proximity * 64 + (sprinting ? 15 : 0);
    this.bpm +=
      (target - this.bpm) *
      (1 - Math.exp(-dt * (target > this.bpm ? 1.55 : 0.34)));
    return this.tick(dt);
  }
  tick(dt: number) {
    this.pulse *= Math.exp(-dt * 7);
    this.phase += (dt * this.bpm) / 60;
    if (this.phase < 1) return false;
    this.phase %= 1;
    this.pulse = 1;
    return true;
  }
}
