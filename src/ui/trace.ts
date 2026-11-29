// Sample the same beat clock as the audio. The last QRS complex scrolls off
// the bedside display before the trace becomes a straight line.
export class BedsideTrace {
  private samples = new Float32Array(96);
  private head = 0;
  private age = 1;
  private remainder = 0;
  constructor(private path: SVGPathElement) {}
  reset() {
    this.samples.fill(0);
    this.head = 0;
    this.age = 1;
    this.remainder = 0;
  }
  update(dt: number, beat: boolean, signal: boolean) {
    if (beat) this.age = 0;
    this.remainder += dt;
    if (this.remainder < 1 / sampleRate) return;
    while (this.remainder >= 1 / sampleRate) {
      this.remainder -= 1 / sampleRate;
      this.age += 1 / sampleRate;
      const peak = (center: number, width: number) =>
        Math.exp(-((this.age - center) ** 2) / (2 * width * width));
      this.samples[this.head] = signal
        ? 3 * peak(0.035, 0.015) -
          8 * peak(0.075, 0.013) +
          25 * peak(0.102, 0.01) -
          14 * peak(0.135, 0.016) +
          6 * peak(0.26, 0.045)
        : 0;
      this.head = (this.head + 1) % this.samples.length;
    }
    let line = '';
    for (let i = 0; i < 96; i++) {
      const y = 32 - this.samples[(this.head + i) % 96];
      line +=
        (i ? 'L' : 'M') + ((i * 240) / 95).toFixed(1) + ' ' + y.toFixed(1);
    }
    this.path.setAttribute('d', line);
  }
}
const sampleRate = 48;
