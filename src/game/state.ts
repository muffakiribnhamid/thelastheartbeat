import { FinalChapter } from './final-chapter';
import { RunClock } from './run-clock';
import { Maintenance } from './maintenance';
import { levels, type Level } from './levels';
export type Mode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'dying'
  | 'gameover'
  | 'complete'
  | 'transfer'
  | 'archive'
  | 'choice'
  | 'ending';
export const losses = [
  'Motor deficit. Sprinting permanently disabled.',
  'Grip failure. Flashlight permanently disabled.',
  'Optic response unstable. Image registration lost.',
  'Motor conduction reduced. Auditory response impaired.',
  'Resuscitation unsuccessful.',
];

export class GameState {
  private current: Mode = 'title';
  private visible = true;
  clock = new RunClock();
  resurrections = 0;
  documents = new Set<string>();
  final = new FinalChapter();
  get mode() {
    return this.current;
  }
  set mode(value: Mode) {
    this.current = value;
    this.syncClock();
  }
  setVisible(visible: boolean) {
    this.visible = visible;
    this.syncClock();
  }
  private syncClock() {
    this.clock.active(
      this.visible &&
        ['playing', 'dying', 'transfer', 'archive', 'choice'].includes(
          this.current,
        ),
    );
  }
  get terminalArrest() {
    return this.deaths >= 5 || this.final.choice === 'freedom';
  }
  deaths = 0;
  level: Level = 0;
  purged = false;
  liftCalled = false;
  maintenance = new Maintenance();
  get backupPower() {
    return this.maintenance.restored;
  }
  get floor() {
    return levels[this.level];
  }

  crossExit(z: number): 'next' | 'transfer' | undefined {
    if (this.level === 4) return;
    const open = this[this.floor.gate];
    if (
      this.mode !== 'playing' ||
      !open ||
      z >= this.floor.offset + this.floor.exitZ
    )
      return;
    if (this.level === 3) {
      this.mode = 'transfer';
      return 'transfer';
    }

    this.level = (this.level + 1) as Level;
    return 'next';
  }
  finishTransfer() {
    if (this.mode !== 'transfer') return;
    this.level = 4;
    this.mode = 'playing';
  }
  powered = false; // Optional ward lighting circuit.
  card = false;
  lab = false;
  generator = false;
  unlocked = false; // Isolation bulkhead into the control room.
  exit = false;

  get canSprint() {
    return this.deaths < 1;
  }
  get canLight() {
    return this.deaths < 2;
  }
  get distorted() {
    return this.deaths >= 3;
  }
  get impaired() {
    return this.deaths >= 4;
  }
  get objective() {
    if (this.level === 4) return this.final.objective;
    if (this.level === 3) return this.maintenance.objective;
    if (this.level === 1)
      return this.purged
        ? 'Cross the green airlock into Surface Access.'
        : 'Vent the decontamination line at the amber purge valve.';
    if (this.level === 2)
      return this.liftCalled
        ? 'Board the open surface lift.'
        : 'Call the surface lift at the dispatch reader.';
    if (!this.card) return 'Find the security keycard in Recovery 01.';
    if (!this.lab) return 'Scan the keycard at the restricted laboratory.';
    if (!this.generator) return 'Start the backup generator inside the lab.';
    if (!this.unlocked) return 'Access the control room beyond Isolation B.';
    if (!this.exit) return 'Release the emergency exit at the control desk.';
    return 'Cross the emergency exit into Decontamination.';
  }
  die() {
    if (this.mode !== 'playing') return false;
    this.mode = 'dying';
    this.deaths++;
    return true;
  }
  reset() {
    this.mode = 'title';
    this.clock.reset();
    this.resurrections = 0;
    this.documents.clear();
    this.final = new FinalChapter();
    this.maintenance = new Maintenance();
    this.deaths = 0;
    this.level = 0;
    this.purged = this.liftCalled = false;
    this.powered =
      this.card =
      this.unlocked =
      this.lab =
      this.generator =
      this.exit =
        false;
  }
}
