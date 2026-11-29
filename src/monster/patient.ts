import { station, shelters } from '../world/maintenance-plan';
import { levels, type Level } from '../game/levels';
import { canStand, clearSegment, type Point } from '../player/collision';
import { distance, Navigation, radius } from './navigation';

export type Behaviour = 'patrol' | 'investigate' | 'chase' | 'search';
export interface Subject extends Point {
  eye: number;
  yaw?: number;
  hidden: boolean;
  crouched: boolean;
  light: boolean;
}
const wardStations: Point[] = [
  { x: 0, z: 3 },
  { x: -5.6, z: -3.1 },
  { x: -5.8, z: -13.6 },
  { x: 1.7, z: -8.3 },
  { x: 0, z: -17 },
  { x: 4.5, z: -12.3 },
  { x: 0, z: -21.5 },
];
export class PatientZero {
  readonly position: Point = { x: 1.35, z: -16.8 };
  state: Behaviour = 'patrol';
  heading = 0;
  moving = false;
  sees = false;
  grace = 0;
  attack = 0;
  private suspicion = 0;
  private unseen = 0;
  private pursuitTime = 0;
  recovering = false;
  private searchTime = 0;
  private think = 0;
  private rest = 0;
  private path: Point[] = [];
  private lastKnown: Point = { x: 0, z: 0 };
  private destination?: Point;
  private patrolIndex = -1;
  constructor(
    readonly nav: Navigation,
    private random = Math.random,
  ) {
    this.reset();
  }
  private level: Level = 0;
  private stations = wardStations;
  generatorAlert = false;
  get finalForm() {
    return this.level === 4;
  }
  finalPursuit = false;
  mirroring = false;
  private mirrorTime = 0;
  private observed = false;
  private shelterChecked = false;
  private lastStep?: Point;
  reset(level = this.level) {
    if (level !== this.level) {
      this.level = level;
      const offset = levels[level].offset;
      this.nav.refresh(offset, level >= 3);
      this.stations =
        level === 0
          ? wardStations
          : level === 4
            ? [
                [-12, -23],
                [10, -17],
                [2, -29],
                [-2, -16],
                [12, -30],
                [-8, -10],
                [3, -39],
              ].map(([x, z]) => ({ x, z: z + offset }))
            : level === 3
              ? [
                  [3, 6],
                  [7, 11],
                  [11, 10],
                  [13, 6],
                  [4, 14],
                  [7, 17],
                ].map(([c, r]) => station(c, r))
              : [
                  { x: -3.6, z: offset - 2 },
                  { x: 3.6, z: offset - 5 },
                  { x: -3.8, z: offset - 12.8 },
                  { x: 2.4, z: offset - 14 },
                ];
    }
    this.position.x = 1.35;
    this.position.z = level === 0 ? -16.8 : levels[level].offset - 13.6;
    if (level === 3) Object.assign(this.position, station(3, 16));
    if (level === 4)
      Object.assign(this.position, { x: 12.4, z: levels[4].offset - 32.6 });
    this.finalPursuit = false;
    this.mirrorTime = 0;
    this.lastStep = undefined;
    this.observed = this.mirroring = false;
    this.generatorAlert = false;
    this.shelterChecked = false;
    this.heading = Math.PI;
    this.state = 'patrol';
    this.path = [];
    this.destination = undefined;
    this.patrolIndex = -1;
    this.think =
      this.attack =
      this.suspicion =
      this.unseen =
      this.rest =
      this.searchTime =
        0;
    this.pursuitTime = 0;
    this.recovering = false;
    this.sees = this.moving = false;
    this.grace = 7;
  }
  hear(where: Point, loudness: number, footstep = false) {
    if (this.grace > 0 || this.state === 'chase') return;
    const attenuation = clearSegment(
      this.position,
      where,
      this.nav.walls,
      0,
      1.5,
      1.1,
    )
      ? 1
      : 0.52;
    if (distance(this.position, where) > loudness * attenuation) return;
    if (
      this.level === 4 &&
      this.state === 'investigate' &&
      distance(where, this.lastKnown) < 0.38
    )
      return;
    let investigate = where;
    if (this.finalForm && footstep) {
      const last = this.lastStep;
      const gap = last ? distance(where, last) : 0;
      if (last && gap > 0.25 && gap < 2.6) {
        const ahead = {
          x: where.x + (where.x - last.x) * 0.7,
          z: where.z + (where.z - last.z) * 0.7,
        };
        if (clearSegment(where, ahead, this.nav.walls, radius))
          investigate = ahead;
      }
      this.lastStep = { x: where.x, z: where.z };
    } else this.lastStep = undefined;
    this.remember(investigate);
    this.state = 'investigate';
    this.rest = 0;
    this.travel(this.lastKnown);
  }
  private remember(p: Point) {
    this.lastKnown = { x: p.x, z: p.z };
  }
  private travel(p: Point) {
    this.destination = { x: p.x, z: p.z };
    this.path = this.nav.path(this.position, p);
  }
  private patrol() {
    // Try all stations from a random offset so a locked destination never stalls a patrol.
    const stations = this.stations;
    const first = Math.floor(this.random() * stations.length);
    for (let i = 0; i < stations.length; i++) {
      const n = (first + i) % stations.length;
      if (n === this.patrolIndex || distance(this.position, stations[n]) < 1)
        continue;
      this.travel(stations[n]);
      if (this.path.length) {
        this.patrolIndex = n;
        return;
      }
    }
  }
  private search() {
    this.state = 'search';
    this.shelterChecked = false;
    this.searchTime = (this.finalPursuit ? 9 : 5) + this.random() * 2;
    this.rest = 0;
    this.travel(this.lastKnown);
  }
  private decide(p: Subject, deaths: number, interval: number) {
    if (this.grace > 0) {
      this.sees = false;
      return;
    }
    const d = distance(this.position, p),
      dx = p.x - this.position.x,
      dz = p.z - this.position.z;
    const facing =
      (Math.sin(this.heading) * dx + Math.cos(this.heading) * dz) /
      Math.max(0.01, d);
    const dark = this.level >= 3 && !p.light && p.crouched;
    const range = dark
      ? (this.generatorAlert ? 3.6 : 1.9) + deaths * 0.13
      : (this.level === 3 ? (this.generatorAlert ? 8.7 : 5.3) : 8.3) +
        deaths * 0.48 +
        (p.light ? 2.2 : 0) -
        (p.crouched ? 2.5 : 0);
    this.sees =
      !p.hidden &&
      d < range &&
      (d < 1.65 || facing > (this.state === 'chase' ? -0.22 : 0.26)) &&
      clearSegment(this.position, p, this.nav.walls, 0, 1.76, p.eye);
    if (this.sees) {
      this.suspicion +=
        interval *
        (dark && d > 1.1 ? 0.88 : d < 2 ? 3.4 : p.crouched ? 1.2 : 2.0);
      if (this.state === 'chase' || this.suspicion >= 0.64) {
        this.state = 'chase';
        this.unseen = 0;
        this.remember(p);
        if (
          !this.destination ||
          distance(p, this.destination) > 0.36 ||
          !this.path.length
        )
          this.travel(p);
      }
    } else {
      this.suspicion = Math.max(0, this.suspicion - interval * 0.7);
      if (
        this.state === 'chase' &&
        (this.unseen += interval) > (this.finalPursuit ? 1.8 : 0.85)
      )
        this.search();
    }
  }
  update(dt: number, p: Subject, deaths: number): boolean {
    this.grace = Math.max(0, this.grace - dt);
    // Keep the creature in the far ward while the operating table settles.
    if (this.grace > 0) {
      this.moving = false;
      return false;
    }
    if (
      this.finalForm &&
      !this.observed &&
      !this.finalPursuit &&
      this.state !== 'chase' &&
      p.x > 6 &&
      p.z < levels[4].offset - 16 &&
      distance(this.position, p) < 9 &&
      !p.hidden &&
      clearSegment(this.position, p, this.nav.walls, 0, 1.76, p.eye)
    ) {
      this.observed = true;
      this.mirrorTime = 1.45;
    }
    this.mirroring = this.mirrorTime > 0;
    if (this.mirroring) {
      this.mirrorTime -= dt;
      this.moving = false;
      this.heading = -(p.yaw ?? 0);
      return false;
    }
    this.think -= dt;
    if (this.think <= 0) {
      this.decide(p, deaths, 0.16);
      this.think = 0.16;
    }
    if (this.state === 'search') {
      this.searchTime -= dt;
      if (this.searchTime <= 0) {
        this.state = 'patrol';
        this.path = [];
        this.rest = 0.5;
        this.suspicion = 0;
      }
    }
    if (!this.path.length) {
      this.rest -= dt;
      if (this.rest <= 0) {
        if (this.state === 'patrol') {
          this.patrol();
          this.rest = 0.6 + this.random() * 1.0;
        } else if (this.state === 'investigate') this.search();
        else if (this.state === 'search') {
          const shelter =
            this.level === 3 && !this.shelterChecked
              ? shelters.find((p) => distance(p, this.lastKnown) < 7)
              : undefined;
          if (shelter) {
            this.shelterChecked = true;
            this.travel({ x: shelter.x, z: shelter.z + 0.62 });
            this.rest = 1.25;
          } else {
            const angle = this.random() * Math.PI * 2;
            this.travel({
              x: this.lastKnown.x + Math.sin(angle) * 1.65,
              z: this.lastKnown.z + Math.cos(angle) * 1.65,
            });
            this.heading += 0.55;
            this.rest = 0.75;
          }
        }
      }
    }
    // A burst of pursuit ends in a visible stumble. An impaired survivor can
    // use that breathing space to round a screen or close a locker.
    this.pursuitTime =
      this.state === 'chase' ? (this.pursuitTime + dt) % 4.2 : 0;
    this.recovering = this.pursuitTime > 2.65 + Math.min(4, deaths) * 0.06;
    const inReach =
      !this.recovering &&
      this.state === 'chase' &&
      !p.hidden &&
      distance(this.position, p) < 0.87 &&
      clearSegment(this.position, p, this.nav.walls, 0.025);
    this.attack = inReach ? this.attack + dt : 0;
    const node = this.path[0];
    this.moving = false;
    if (node && !inReach) {
      const dx = node.x - this.position.x,
        dz = node.z - this.position.z,
        len = Math.hypot(dx, dz);
      const speed = this.recovering
        ? 0.48
        : this.state === 'chase'
          ? 2.8 + Math.min(deaths, 4) * 0.07
          : this.state === 'investigate'
            ? 1.75
            : 1.12;
      const step = Math.min(1, (speed * dt) / Math.max(0.001, len));
      const x = this.position.x + dx * step,
        z = this.position.z + dz * step;
      if (canStand(x, z, this.nav.walls, radius)) {
        if (len > 0.01) this.heading = Math.atan2(dx, dz);
        this.position.x = x;
        this.position.z = z;
        this.moving = true;
        if (step === 1) this.path.shift();
      } else {
        this.path = [];
        this.destination = undefined;
      }
    }
    return this.attack > 0.64;
  }
}
