import { FogExp2, MathUtils, Vector3 } from 'three';
import type { Facility } from '../world/facility';
import type { MonitorAudio } from '../audio/monitor';
import type { PatientZero } from '../monster/patient';
import type { Controller } from '../player/controller';
import type { pipeline } from '../render/pipeline';
import type { GameState } from './state';
import { epigraph } from './final-chapter';

export class FinalSequence {
  caption = '';
  private alarm = 0;
  private mirrored = 0;
  private mirrorSeen = false;
  private endTime = 0;
  private beats = 0;
  private beatIndex = 0;
  private finalBeat = false;
  private readBeat = 0;
  private viewTarget = new Vector3();
  private fade = document.getElementById('last-frame')!;
  constructor(
    private state: GameState,
    private world: Facility,
    private player: Controller,
    private render: ReturnType<typeof pipeline>,
    private audio: MonitorAudio,
  ) {
    render.camera.add(world.outside.hands);
  }
  reset() {
    this.alarm =
      this.mirrored =
      this.beats =
      this.beatIndex =
      this.endTime =
      this.readBeat =
        0;
    this.mirrorSeen = this.finalBeat = false;
    this.caption = '';
    this.fade.hidden = true;
    this.fade.textContent = '';
    this.world.sector.reset();
  }
  update(
    dt: number,
    time: number,
    ai: PatientZero,
    pulse: number,
    steady: boolean,
  ) {
    const f = this.state.final,
      p = this.player.camera.position,
      o = this.state.floor.offset,
      room = this.world.sector;
    if (p.z < o - 2.6) f.arrived = true;
    const previous = f.seconds;
    f.tick(dt);
    for (const seal of room.shutters) {
      if (previous < seal.time - 4 && f.seconds >= seal.time - 4) {
        this.caption =
          seal.m.position.x < 0
            ? 'Lockdown. West inner shutter closing. Central passage clear.'
            : 'Lockdown. East outer shutter closing. Central passage clear.';
        this.audio.announce(this.caption, this.state.impaired);
      }
    }
    ai.finalPursuit = Boolean(f.choice);
    const calm = MathUtils.clamp(
      (Math.hypot(p.x, p.z - o + 33.1) - 1.8) / 8,
      0,
      1,
    );
    this.audio.ward?.proximityMix(f.choice ? 1 : calm);
    room.feed(time, this.state.deaths, pulse);
    room.pulse.color.setRGB(
      0.48 + (steady ? 0.1 : pulse * 0.42),
      0.16 + (steady ? 0.06 : pulse * 0.14),
      0.15,
    );
    if (!this.mirrorSeen && Math.hypot(p.x - 12, p.z - o + 21.5) < 6) {
      this.mirrorSeen = true;
      this.mirrored = 5;
      this.audio.ward?.play('relay', { x: 13.87, z: o - 23.8 });
    }
    this.mirrored = Math.max(0, this.mirrored - dt);
    room.reflection.visible = this.mirrored > 0 || this.state.deaths >= 3;
    room.reflection.position.x =
      13.87 + MathUtils.clamp((p.x - 12) * -0.14, -0.46, 0.46);
    room.reflection.scale.y = this.player.crouched ? 0.64 : 1;
    room.reflection.rotation.z = this.player.reducedMotion
      ? -0.1
      : Math.sin(this.player.yaw) * 0.21;
    if (!f.choice) return;
    if ((this.alarm -= dt) <= 0) {
      this.alarm = 7.4;
      const west = Math.floor(f.seconds / 7.4) % 2 === 0;
      const relay = {
        x: west ? -12.4 : 12.4,
        z: o - (f.seconds < 36 ? 26 : 12),
      };
      this.audio.ward?.play('chime', relay);
      // Phase changes are audible lures. Sight and actual movement still govern pursuit.
      ai.hear(relay, 55);
    }
    for (const s of room.shutters) {
      if (f.seconds < s.time) continue;
      const d = s.m.position;
      const occupied = [p, ai.position].some(
        (q) => Math.abs(q.x - d.x) < 2.03 && Math.abs(q.z - d.z) < 0.85,
      );
      if (occupied && !s.block.active) continue;
      if (!s.block.active) {
        s.block.active = true;
        ai.nav.refresh();
        this.audio.ward?.play('door', d);
      }
      d.y = MathUtils.damp(d.y, 1.425, 1.6, dt);
    }
    room.arc.visible =
      !steady && f.seconds > 21 && f.seconds < 23 && Math.sin(time * 4) > 0.3;
    if (f.seconds > 23)
      room.shard.position.y = MathUtils.damp(
        room.shard.position.y,
        0.08,
        3,
        dt,
      );
  }
  terminalView(dt: number) {
    // The terminal holds the world in place while the player reads. Cardiac audio continues.
    if ((this.readBeat -= dt) <= 0) {
      this.audio.beat();
      this.readBeat = 0.85;
    }
    if (this.player.reducedMotion) return;
    const p = this.player.camera.position;
    this.viewTarget.set(
      this.state.mode === 'choice' ? 0 : p.x,
      1.68,
      this.state.mode === 'choice' ? this.state.floor.offset - 34 : p.z - 2,
    );
    this.player.camera.rotation.x = MathUtils.damp(
      this.player.camera.rotation.x,
      Math.atan2(this.viewTarget.y - p.y, 2),
      2.1,
      dt,
    );
  }
  startEnding() {
    this.state.mode = 'ending';
    this.endTime = this.beats = this.beatIndex = 0;
    this.finalBeat = false;
    this.audio.ward?.play('door', this.player.camera.position);
    this.world.outside.echo.visible = this.state.final.choice === 'cycle';

    this.render.flashlight.visible = false;
    this.fade.hidden = false;
    this.fade.textContent = '';
    this.fade.style.backgroundColor = 'transparent';
  }
  ending(dt: number) {
    this.endTime += dt;
    if (this.endTime < 1.25) {
      const t = MathUtils.smoothstep(this.endTime, 0, 1.25);
      const offset = this.state.floor.offset;
      this.player.camera.position.set(
        7.5,
        1.67,
        offset + 1.46 + (this.player.reducedMotion ? 0 : t * 0.6),
      );
      this.player.camera.lookAt(this.viewTarget.set(7.5, 1.68, offset + 4));
      this.world.sector.hatchLeaves.forEach(
        (m, i) =>
          (m.position.x = 6.72 + 1.56 * i + (i === 0 ? -1 : 1) * t * 1.3),
      );
      this.fade.style.backgroundColor = 'rgba(0,0,0,' + t + ')';
      return false;
    }
    this.world.outside.yard.visible = true;
    this.world.finalGroup.visible = false;
    const fog = this.render.scene.fog as FogExp2;
    fog.color.setHex(0x919f95);
    fog.density = 0.028;
    const t = this.endTime - 1.25,
      cycle = this.state.final.choice === 'cycle',
      motion = !this.player.reducedMotion;
    this.world.outside.service.update(t, cycle, !motion);
    const drift = motion ? Math.min(1, t / 4) : 0.7,
      camera = this.player.camera;
    camera.position.set(0.1, 1.67, -290 + 1.7 - drift * 2.2);
    const turn = cycle
      ? motion
        ? MathUtils.smoothstep(t, 1, 4)
        : Number(t >= 2.3)
      : 0;
    camera.lookAt(
      this.viewTarget.set(
        cycle ? -1.3 + turn * 3.95 : -3.5,
        1.42 + 0.22 * (1 - turn),
        cycle ? -290 - 11 + turn * 7 : -299,
      ),
    );
    const hands = this.world.outside.hands;
    hands.visible = cycle && t > 2;
    hands.position.y = motion
      ? -0.25 + 0.25 * MathUtils.smoothstep(t, 2, 4)
      : 0;
    hands.scale.y = motion ? 1 + 0.48 * MathUtils.smoothstep(t, 3, 6) : 1.22;
    this.world.outside.skin.color.setRGB(
      0.42 - 0.19 * turn,
      0.32 + 0.015 * turn,
      0.23 + 0.067 * turn,
    );
    this.render.shader.uniforms.damage.value = cycle
      ? Math.min(1.15, t * 0.17)
      : 0;
    if (t < 6.6 && (this.beats -= dt) <= 0) {
      this.audio.beat();
      this.beats = cycle
        ? [0.81, 0.72, 0.48, 0.94, 0.34, 0.57, 0.3, 0.88][this.beatIndex++ % 8]
        : 1.02;
    }
    const darkness = t < 1 ? 1 - t : MathUtils.smoothstep(t, 5.8, 7.15);
    this.fade.style.backgroundColor = 'rgba(0,0,0,' + darkness + ')';
    if (t >= 7.2 && !this.finalBeat) {
      this.finalBeat = true;
      if (cycle) this.audio.beat(true);
      this.fade.textContent = epigraph[this.state.final.choice!];
    }
    return t >= 11.2;
  }
}
