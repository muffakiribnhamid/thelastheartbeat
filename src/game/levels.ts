import { maintenanceOffset, bay } from '../world/maintenance-plan';
export const levels = [
  {
    name: 'Surgical Ward',
    gate: 'exit',
    offset: 0,
    spawnX: -0.13,
    spawnZ: 0.55,
    exitZ: -24.85,
  },
  {
    name: 'Decontamination',
    gate: 'purged',
    offset: -40,
    spawnX: -2.6,
    spawnZ: 2.6,
    exitZ: -16.6,
  },
  {
    name: 'Surface Access',
    gate: 'liftCalled',
    offset: -68,
    spawnX: 2.6,
    spawnZ: 2.6,
    exitZ: -16.6,
  },
  {
    name: 'Into the Darkness',
    gate: 'backupPower',
    offset: maintenanceOffset,
    spawnX: 0,
    spawnZ: bay,
    exitZ: -16.64 * bay,
  },
  {
    name: 'The Final Pulse',
    gate: 'backupPower',
    offset: -180,
    spawnX: 0,
    spawnZ: 1.1,
    exitZ: -5.9,
  },
] as const;
export type Level = 0 | 1 | 2 | 3 | 4;
