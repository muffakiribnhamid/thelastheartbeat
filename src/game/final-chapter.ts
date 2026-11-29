export type Ending = 'freedom' | 'cycle';
export type FinalAction =
  | 'command'
  | 'master'
  | 'cellLog'
  | 'archive'
  | 'zeroTrace'
  | 'hostTrace'
  | 'core'
  | 'transferRelay'
  | 'surfaceRelay'
  | 'exitBar';
export const clearanceSeconds = 72;
export const diagnoses = [
  'SUBJECT STABILITY NORMAL',
  'MOTOR FUNCTION DETERIORATION DETECTED',
  'SECONDARY SYSTEM FAILURE',
  'NEURAL DETERIORATION CRITICAL',
  'SUBJECT TRANSFORMATION IMMINENT',
];
export const epigraph = {
  freedom: 'FOR THE FIRST TIME, YOUR LIFE IS YOUR OWN.',
  cycle: 'PATIENT 01 — RESURRECTION SUCCESSFUL',
};
export class FinalChapter {
  arrived = false;
  command = false;
  master = false;
  cell = false;
  truth = false;
  comparison = false;
  zeroTrace = false;
  hostTrace = false;
  override = false;
  choice?: Ending;
  seconds = 0;
  transferRelay = false;
  surfaceRelay = false;
  get ready() {
    return Boolean(
      this.choice &&
      this.transferRelay &&
      this.surfaceRelay &&
      this.seconds >= clearanceSeconds,
    );
  }
  decide(ending: Ending) {
    if (!this.override || this.choice) return false;
    this.choice = ending;
    return true;
  }
  tick(dt: number) {
    if (this.choice)
      this.seconds = Math.min(clearanceSeconds, this.seconds + dt);
  }
  operate(action: FinalAction, wardCard: boolean) {
    switch (action) {
      case 'command':
        if (!this.arrived)
          return 'Leave the receiving lift to enter Central Command.';
        if (!wardCard) return 'Ward security credential required.';
        this.command = true;
        return 'Command authenticated. Master clearance is in the west assay lab.';
      case 'master':
        if (!this.command)
          return 'Credential drawer locked. Sign in at Central Command.';
        this.master = true;
        return 'Master card acquired. Open the original patient file in east containment.';
      case 'cellLog':
        if (!this.master) return 'Master clearance required.';
        this.cell = true;
        return 'File 00 recovered. Its audio transcript is in west observation.';
      case 'archive':
        if (!this.cell)
          return 'Insert Patient Zero’s original file from containment.';
        this.truth = true;
        return 'Implant pairing confirmed. The central chamber can release the lockdown.';
      case 'zeroTrace':
      case 'hostTrace':
        if (!this.comparison)
          return 'Read head idle. Request a paired trace at the north return engine.';
        this[action] = true;
        if (this.zeroTrace && this.hostTrace)
          return 'Traces matched. Two wrists, one return signal. The master card can override lockdown at the engine.';
        return action === 'zeroTrace'
          ? 'Reference captured. The carrier still answers to his old ward number.'
          : 'Wrist trace captured. Your implant answered before your heart beat.';
      case 'core':
        if (!this.truth)
          return 'Lockdown sealed. Recover the original file and decode it in observation.';
        this.comparison = true;
        if (!this.zeroTrace || !this.hostTrace)
          return 'Two carriers detected. Sample the east original trace and the west wrist trace to identify the shared return.';
        this.override = true;
        return this.choice
          ? 'Implant directive sealed.'
          : 'Lockdown override accepted. Select the implant directive.';
      case 'transferRelay':
        if (!this.choice) return 'Evacuation circuit standing by.';
        this.transferRelay = true;
        return 'Inner relay released. Acknowledge either outer relay near receiving.';
      case 'surfaceRelay':
        if (!this.transferRelay)
          return 'Release an inner relay outside the resurrection chamber first.';
        this.surfaceRelay = true;
        return 'Surface line armed. Reach the south exit beside the elevator.';
      case 'exitBar':
        return this.ready ? 'Surface seal released.' : this.objective;
    }
  }
  get nextStop(): FinalAction | 'arrival' {
    if (!this.arrived) return 'arrival';
    if (!this.command) return 'command';
    if (!this.master) return 'master';
    if (!this.cell) return 'cellLog';
    if (!this.truth) return 'archive';
    if (!this.comparison) return 'core';
    if (!this.zeroTrace) return 'zeroTrace';
    if (!this.hostTrace) return 'hostTrace';
    if (!this.choice) return 'core';
    if (!this.transferRelay) return 'transferRelay';
    if (!this.surfaceRelay) return 'surfaceRelay';
    return 'exitBar';
  }

  get objective() {
    switch (this.nextStop) {
      case 'arrival':
        return 'Leave the maintenance elevator.';
      case 'command':
        return 'Sign in at Central Command · east reception.';
      case 'master':
        return 'Retrieve the master access card · west assay lab.';
      case 'cellLog':
        return 'Read the admission file · east containment.';
      case 'archive':
        return 'Decode the original transcript · west observation.';
      case 'zeroTrace':
        return 'Sample Zero’s original trace · east rear tank.';
      case 'hostTrace':
        return 'Sample your implant at the wrist reader · west assay lab.';
      case 'core':
        return this.override
          ? 'Choose an implant directive at the central terminal.'
          : this.comparison
            ? 'Bring the paired traces to the north engine. Override lockdown.'
            : 'Request a paired trace at the north resurrection engine.';
      case 'transferRelay':
        return 'Release either inner relay · east or west evacuation lane.';
      case 'surfaceRelay':
        return 'Acknowledge either outer relay · south, toward receiving.';
      case 'exitBar':
        return this.ready
          ? 'Pull the surface exit bar beside the maintenance elevator.'
          : 'Reach the south surface exit · pressure equalizes in ' +
              Math.ceil(clearanceSeconds - this.seconds) +
              ' s.';
    }
  }
}
