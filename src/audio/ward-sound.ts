import type { PatientZero } from '../monster/patient';
export type Cue =
  'door' | 'step' | 'impact' | 'whisper' | 'relay' | 'drip' | 'chime';
type Position = { x: number; z: number };

// All sounds are synthesized. Stationary machines and the patient's breath occupy
// separate positions, while the heartbeat stays centred in the listener's head.
export class WardSound {
  private bed: GainNode;
  private chase: GainNode;
  private patient: PannerNode;
  private engine: GainNode;
  private load = -1;
  private shaft: OscillatorNode;
  private exhaust: OscillatorNode;
  private vent: PannerNode;
  private motor: PannerNode;
  private ballast: PannerNode;
  private offset = 0;
  location(basement: boolean, offset: number) {
    this.offset = offset;
    this.vent.positionZ.value = offset - 9.5;
    this.motor.positionX.value = basement ? -10.4 : 7.35;
    this.motor.positionZ.value = offset - (basement ? 31.2 : 10.6);
    this.ballast.positionZ.value = offset - 1;
  }
  private breath: GainNode;
  private noise: AudioBuffer;
  private loops: AudioScheduledSourceNode[] = [];
  private nodes: AudioNode[] = [];
  private foot = 0;
  private distant = 13;
  private phase = 0;
  private lastChase = false;
  private live = false;
  constructor(
    private ctx: AudioContext,
    private output: GainNode,
  ) {
    this.bed = ctx.createGain();
    this.bed.gain.value = 0;
    this.bed.connect(output);
    this.noise = ctx.createBuffer(
      1,
      Math.round(ctx.sampleRate * 2.6),
      ctx.sampleRate,
    );
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const vent = (this.vent = this.panner(-5.8, 2.8, -9.5)),
      fan = this.filter(190, 1);
    this.loopNoise(fan);
    const air = this.gain(0.2);
    fan.connect(air).connect(vent);
    vent.connect(this.bed);
    const motor = (this.motor = this.panner(7.35, 1, -10.6)),
      engine = (this.engine = this.gain(0));
    this.shaft = this.tone(42, engine, 'triangle');
    this.exhaust = this.tone(63.7, engine, 'sine');
    engine.connect(motor).connect(this.bed);
    const ballast = (this.ballast = this.panner(0.12, 3.3, -1)),
      buzz = this.gain(0.012);
    this.tone(98.3, buzz, 'sawtooth');
    buzz.connect(ballast).connect(this.bed);
    this.chase = this.gain(0);
    this.tone(38.5, this.chase, 'sine');
    this.tone(40.1, this.chase, 'triangle');
    this.chase.connect(this.bed);
    this.nodes.push(vent, motor, ballast);
    this.patient = this.panner(0, 1.7, -17);
    this.patient.refDistance = 1.5;
    this.patient.connect(this.bed);
    this.breath = this.gain(0);
    const throat = this.filter(790, 1.55);
    this.loopNoise(throat);
    throat.connect(this.breath).connect(this.patient);
  }
  private gain(value: number) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    this.nodes.push(g);
    return g;
  }
  private panner(x: number, y: number, z: number) {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 1.25;
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
    return p;
  }
  private filter(hz: number, q: number) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = hz;
    f.Q.value = q;
    this.nodes.push(f);
    return f;
  }
  private tone(hz: number, to: AudioNode, type: OscillatorType) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.connect(to);
    o.start();
    this.loops.push(o);
    return o;
  }
  private loopNoise(to: AudioNode) {
    const b = this.ctx.createBufferSource();
    b.buffer = this.noise;
    b.loop = true;
    b.connect(to);
    b.start();
    this.loops.push(b);
  }
  private presence = 1;
  proximityMix(value: number) {
    const next = Math.round(value * 24) / 24;
    if (next === this.presence) return;
    this.presence = next;
    if (this.live)
      this.bed.gain.setTargetAtTime(next, this.ctx.currentTime, 0.18);
  }
  active(value: boolean) {
    this.live = value;
    this.bed.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bed.gain.setTargetAtTime(
      value ? this.presence : 0,
      this.ctx.currentTime,
      0.035,
    );
    if (!value) {
      this.chase.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      this.lastChase = false;
    }
  }
  reset() {
    this.presence = 1;
    this.load = -1;
    this.engine.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    this.foot = 0;
    this.distant = 12;
    this.phase = 0;
    this.active(false);
  }
  play(kind: Cue, p: Position) {
    if (!this.live) return;
    const ctx = this.ctx,
      t = ctx.currentTime,
      duration = {
        door: 0.74,
        step: 0.15,
        impact: 0.55,
        whisper: 1.05,
        relay: 0.09,
        drip: 0.19,
        chime: 0.95,
      }[kind];
    const pan = this.panner(p.x, kind === 'step' ? 0.15 : 1.65, p.z),
      g = ctx.createGain(),
      f = ctx.createBiquadFilter();
    const pitched =
      kind === 'impact' ||
      kind === 'relay' ||
      kind === 'drip' ||
      kind === 'chime';
    const src = pitched ? ctx.createOscillator() : ctx.createBufferSource();
    if (src instanceof OscillatorNode) {
      src.type =
        kind === 'impact' ? 'triangle' : kind === 'relay' ? 'square' : 'sine';
      src.frequency.setValueAtTime(
        kind === 'drip'
          ? 930
          : kind === 'chime'
            ? 541
            : kind === 'impact'
              ? 618
              : 172,
        t,
      );
      src.frequency.exponentialRampToValueAtTime(
        kind === 'drip'
          ? 453
          : kind === 'chime'
            ? 714
            : kind === 'impact'
              ? 234
              : 69,
        t + duration,
      );
    } else {
      src.buffer = this.noise;
      src.loop = true;
    }
    f.type = kind === 'step' ? 'lowpass' : 'bandpass';
    f.frequency.setValueAtTime(
      {
        step: 174,
        impact: 520,
        relay: 720,
        door: 330,
        whisper: 1360,
        drip: 715,
        chime: 620,
      }[kind],
      t,
    );
    f.frequency.exponentialRampToValueAtTime(
      kind === 'whisper' ? 830 : kind === 'chime' ? 740 : 150,
      t + duration,
    );
    f.Q.value = kind === 'whisper' ? 3 : 1.1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(
      {
        door: 0.82,
        step: 1.1,
        impact: 0.67,
        whisper: 0.29,
        relay: 0.39,
        drip: 0.43,
        chime: 0.51,
      }[kind],
      t + (kind === 'whisper' ? 0.26 : 0.012),
    );
    if (kind === 'whisper') {
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.37);
      g.gain.exponentialRampToValueAtTime(0.26, t + 0.51);
      g.gain.exponentialRampToValueAtTime(0.029, t + 0.61);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.75);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(f).connect(g).connect(pan).connect(this.bed);
    src.start(t);
    src.stop(t + duration + 0.01);
    src.onended = () => {
      src.disconnect();
      f.disconnect();
      g.disconnect();
      pan.disconnect();
    };
  }
  update(ai: PatientZero, dt: number, powered: boolean, coldStart = 1) {
    if (!this.live) return;
    const load = powered ? Math.round(coldStart * 24) / 24 : 0;
    if (load !== this.load) {
      this.load = load;
      this.shaft.frequency.setTargetAtTime(
        22 + 20 * load,
        this.ctx.currentTime,
        0.55,
      );
      this.exhaust.frequency.setTargetAtTime(
        33 + 30.7 * load,
        this.ctx.currentTime,
        0.55,
      );
      this.engine.gain.setTargetAtTime(load * 0.085, this.ctx.currentTime, 0.9);
    }
    this.patient.positionX.value = ai.position.x;
    this.patient.positionZ.value = ai.position.z;
    const chase = ai.state === 'chase';
    if (chase !== this.lastChase) {
      this.chase.gain.setTargetAtTime(
        chase ? 0.18 : 0,
        this.ctx.currentTime,
        chase ? 0.6 : 1.8,
      );
      this.lastChase = chase;
    }
    this.phase += dt * (chase ? 4 : 2.1) * (ai.finalForm ? 1.19 : 1);
    this.breath.gain.value =
      0.016 +
      (ai.finalForm ? 0.42 : 0.31) *
        Math.pow(Math.max(0, Math.sin(this.phase)), 2);
    if (ai.moving && (this.foot -= dt) <= 0) {
      this.play('step', ai.position);
      this.foot = chase ? 0.33 : 0.7;
    }
    if ((this.distant -= dt) <= 0) {
      this.play(Math.random() < 0.28 ? 'whisper' : 'impact', {
        x: -5.8,
        z: this.offset - 14 + Math.random() * 5,
      });
      this.distant = 16 + Math.random() * 16;
    }
  }
  dispose() {
    for (const s of this.loops) {
      s.stop();
      s.disconnect();
    }
    for (const n of this.nodes) n.disconnect();
    this.patient.disconnect();
    this.bed.disconnect();
  }
}
