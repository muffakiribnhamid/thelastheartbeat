// The transfer board is wired to two feeders. Both pumps must share one
// feeder; the ignition winding must be isolated on the other.
export const generatorSeconds = 52;
export const fuseNames = ['Stores', 'Sump', 'Containment'] as const;
export const branchNames = ['Oil pump', 'Ignition', 'Coolant'] as const;
export type MaintenanceAction =
  'inspect' | 'fuse' | 'selector' | 'testBus' | 'crank';

type MaintenanceStop = {
  id: MaintenanceAction | 'shelter' | 'lift';
  slot?: number;
  instruction: string;
};

export class Maintenance {
  inspected = false;
  collected = [false, false, false];
  installed = false;
  feederB = [false, false, false];
  routed = false;
  fault = 0;
  running = false;
  elapsed = 0;
  get restored() {
    return this.elapsed >= generatorSeconds;
  }
  get count() {
    return this.collected.filter(Boolean).length;
  }

  operate(action: MaintenanceAction, slot = 0) {
    switch (action) {
      case 'inspect':
        this.inspected = true;
        if (!this.installed && this.count < 3)
          return 'Three ceramic fuses required. Spares in Stores, Sump and Containment.';
        if (this.installed)
          return 'Cold start plate · Oil and coolant on feeder B. Keep ignition isolated on A.';
        this.installed = true;
        return 'Three fuses seated. Route oil and coolant to B. Leave ignition on A.';
      case 'fuse':
        this.collected[slot] = true;
        return fuseNames[slot] + ' fuse recovered · ' + this.count + ' / 3';
      case 'selector':
        if (!this.installed)
          return 'Bus isolated. Fit all three fuses at the service plate.';
        if (this.routed) return 'Transfer board locked under load.';
        this.feederB[slot] = !this.feederB[slot];
        return (
          branchNames[slot] + ' on feeder ' + (this.feederB[slot] ? 'B' : 'A')
        );
      case 'testBus':
        if (!this.installed) return 'No continuity. Install three fuses first.';
        if (this.routed) return 'Transfer board ready.';
        if (this.feederB[0] && !this.feederB[1] && this.feederB[2]) {
          this.routed = true;
          this.fault = 0;
          return 'Continuity confirmed. Start the diesel in the machine hall.';
        }
        this.fault = 2.4;
        return 'Bus tripped. Pumps to B, ignition to A. Reset the selectors and test again.';
      case 'crank':
        if (!this.routed)
          return 'Starter interlock engaged. Test the transfer board first.';
        this.running = true;
        return 'Diesel turning. Keep clear until the transfer relay closes.';
    }
  }
  tick(dt: number) {
    this.fault = Math.max(0, this.fault - dt);
    if (this.running && !this.restored)
      this.elapsed = Math.min(generatorSeconds, this.elapsed + dt);
  }
  get nextStop(): MaintenanceStop {
    if (!this.inspected)
      return { id: 'inspect', instruction: 'Electrical Control · inspect FIT FUSES.' };
    const fuse = this.collected.indexOf(false);
    if (fuse >= 0)
      return { id: 'fuse', slot: fuse, instruction: this.count + '/3 fuses · collect the ' + fuseNames[fuse] + ' fuse.' };
    if (!this.installed)
      return { id: 'inspect', instruction: 'Electrical Control · use FIT FUSES to install all three.' };
    if (!this.routed) {
      const slot = this.feederB.findIndex((onB, i) => onB !== (i !== 1));
      if (slot >= 0)
        return { id: 'selector', slot, instruction: 'Set ' + branchNames[slot] + ' to ' + (slot === 1 ? 'A' : 'B') + ' at the marked switch.' };
      return { id: 'testBus', instruction: 'Switches aligned · press TEST BUS.' };
    }
    if (!this.running)
      return { id: 'crank', instruction: 'Machine hall · turn the diesel handwheel.' };
    if (!this.restored)
      return { id: 'shelter', instruction: 'Survive startup · ' + Math.ceil(generatorSeconds - this.elapsed) + ' s. A locker is marked for cover.' };
    return { id: 'lift', instruction: 'Power restored · enter the maintenance elevator.' };
  }

  get objective() {
    return this.nextStop.instruction;
  }
}
