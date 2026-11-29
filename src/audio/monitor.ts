import { WardSound } from './ward-sound';
// The monitor uses short oscillator envelopes. No recorded audio or asset downloads.
export class MonitorAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private filter?: BiquadFilterNode;
  private transformer?: GainNode;
  private sole?: AudioBuffer;
  muted = false;
  ward?: WardSound;
  private effects?: GainNode;
  private hum?: OscillatorNode;
  private volume = 0.85;
  private fxVolume = 0.8;
  levels(volume: number, effects: number) {
    this.volume = volume;
    this.fxVolume = effects;
    this.mute(this.muted);
    if (this.ctx && this.effects)
      this.effects.gain.setTargetAtTime(effects, this.ctx.currentTime, 0.035);
  }
  async activate() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.sole = this.ctx.createBuffer(
        1,
        Math.ceil(this.ctx.sampleRate * 0.115),
        this.ctx.sampleRate,
      );
      const samples = this.sole.getChannelData(0);
      let last = 0;
      for (let i = 0; i < samples.length; i++) {
        last = 0.78 * last + 0.22 * (Math.random() * 2 - 1);
        samples[i] = last * Math.exp((-6 * i) / samples.length);
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.44 * this.volume;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 18000;
      this.master.connect(this.filter);
      this.filter.connect(this.ctx.destination);
      this.effects = this.ctx.createGain();
      this.effects.gain.value = this.fxVolume;
      this.effects.connect(this.master);
      this.ward = new WardSound(this.ctx, this.effects);
      const hum = this.ctx.createOscillator(),
        source = this.ctx.createPanner();
      this.transformer = this.ctx.createGain();
      this.transformer.gain.value = 0;
      source.panningModel = 'equalpower';
      source.distanceModel = 'inverse';
      source.refDistance = 1;
      source.positionX.value = 2.89;
      source.positionY.value = 1.41;
      source.positionZ.value = -7.6;
      hum.type = 'triangle';
      hum.frequency.value = 50;
      hum.connect(this.transformer);
      this.transformer.connect(source);
      source.connect(this.effects);
      this.hum = hum;
      hum.start();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }
  announce(text: string, impaired: boolean) {
    if (this.muted || !this.volume || !this.fxVolume || !window.speechSynthesis)
      return;
    const voice = window.speechSynthesis
      .getVoices()
      .find((v) => v.localService && v.lang.startsWith('en'));
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.rate = 0.85;
    utterance.pitch = impaired ? 0.63 : 0.82;
    utterance.volume = this.volume * this.fxVolume * (impaired ? 0.26 : 0.56);
    window.speechSynthesis.speak(utterance);
  }
  stopAnnouncement() {
    window.speechSynthesis?.cancel();
  }
  mute(value: boolean) {
    this.muted = value;
    if (value) this.stopAnnouncement();
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(
        value ? 0 : 0.44 * this.volume,
        this.ctx.currentTime,
        0.03,
      );
  }
  powerHum(active: boolean) {
    if (this.ctx && this.transformer)
      this.transformer.gain.setTargetAtTime(
        active ? 0.095 : 0,
        this.ctx.currentTime,
        0.13,
      );
  }
  listen(x: number, y: number, z: number, yaw: number, pitch: number) {
    if (!this.ctx) return;
    const listener = this.ctx.listener,
      dx = -Math.sin(yaw) * Math.cos(pitch),
      dy = Math.sin(pitch),
      dz = -Math.cos(yaw) * Math.cos(pitch);
    if (listener.positionX) {
      listener.positionX.value = x;
      listener.positionY.value = y;
      listener.positionZ.value = z;
      listener.forwardX.value = dx;
      listener.forwardY.value = dy;
      listener.forwardZ.value = dz;
    } else {
      listener.setPosition(x, y, z);
      listener.setOrientation(dx, dy, dz, 0, 1, 0);
    }
  }
  private pulse(start: number, freq: number, duration: number, volume: number) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.52, start + duration);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(volume, start + 0.013);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.01);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }
  muffle(value: boolean) {
    if (this.ctx && this.filter)
      this.filter.frequency.setTargetAtTime(
        value ? 420 : 18000,
        this.ctx.currentTime,
        0.16,
      );
  }
  beat(strong = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    this.pulse(
      t + 0.004,
      strong ? 97 : 78,
      strong ? 0.22 : 0.16,
      strong ? 0.8 : 0.48,
    );
    this.pulse(t + 0.19, 61, 0.13, 0.31);
  }
  flatline() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime,
      osc = this.ctx.createOscillator(),
      gain = this.ctx.createGain();
    osc.frequency.value = 690;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.13, t + 0.035);
    gain.gain.setValueAtTime(0.13, t + 0.53);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.63);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  footstep(volume: number, surface: 'grate' | 'linen' | 'tile' = 'tile') {
    if (!this.ctx || !this.master || !this.sole || this.ctx.state !== 'running')
      return;
    const sound = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    sound.buffer = this.sole;
    sound.playbackRate.value =
      (surface === 'grate' ? 1.8 : surface === 'linen' ? 0.58 : 0.86) +
      Math.random() * 0.2;
    gain.gain.value = volume * (surface === 'linen' ? 0.65 : 1);
    sound.connect(gain);
    gain.connect(this.effects!);
    sound.start();
    sound.onended = () => {
      sound.disconnect();
      gain.disconnect();
    };
  }
  dispose() {
    this.stopAnnouncement();
    this.ward?.dispose();
    this.hum?.stop();
    this.hum?.disconnect();
    this.master?.disconnect();
    this.effects?.disconnect();
    this.filter?.disconnect();
    void this.ctx?.close();
  }
  click() {
    if (this.ctx) this.pulse(this.ctx.currentTime + 0.005, 370, 0.075, 0.17);
  }
}
