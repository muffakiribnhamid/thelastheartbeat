// Measure active foreground time independently of the bounded physics step.
export class RunClock {
  private saved = 0;
  private start?: number;
  constructor(private now = () => performance.now()) {}
  get seconds() {
    return (
      (this.saved + (this.start === undefined ? 0 : this.now() - this.start)) /
      1000
    );
  }
  active(value: boolean) {
    if (value && this.start === undefined) this.start = this.now();
    if (!value && this.start !== undefined) {
      this.saved += this.now() - this.start;
      this.start = undefined;
    }
  }
  reset() {
    this.saved = 0;
    this.start = undefined;
  }
}
