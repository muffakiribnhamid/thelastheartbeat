import assert from 'node:assert/strict';
import { createServer as httpServer } from 'node:http';
import { after, test } from 'node:test';
import { createServer } from 'vite';
import { PerspectiveCamera } from 'three';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: { server: httpServer() }, watch: null },
  appType: 'custom',
});
after(() => vite.close());
const load = (path) => vite.ssrLoadModule('/src/' + path + '.ts');
const { GameState } = await load('game/state');
const { Navigation, radius } = await load('monster/navigation');
const { bounds, canStand, clearSegment } = await load('player/collision');
const { PatientZero } = await load('monster/patient');
const { Vitals } = await load('game/vitals');
const { Controller } = await load('player/controller');
const { interact } = await load('game/interactions');
const subject = (x, z) => ({
  x,
  z,
  eye: 1.67,
  crouched: false,
  light: false,
  hidden: false,
});
function advance(ai, p, seconds) {
  let caught = false;
  for (let i = 0; i < seconds * 60; i++) {
    caught = ai.update(1 / 60, p, 0) || caught;
    assert.ok(
      canStand(ai.position.x, ai.position.z, ai.nav.walls, radius),
      'patient clipped',
    );
  }
  return caught;
}
test('patrol, sound, sight, remembered location, search and contact', () => {
  const wall = bounds(0, -6, 4, 0.28);
  const ai = new PatientZero(new Navigation([wall]), () => 0.2);
  Object.assign(ai.position, { x: 0, z: -4 });
  ai.heading = Math.PI;
  ai.grace = 0;
  ai.hear({ x: 0, z: -8 }, 1.35);
  assert.equal(ai.state, 'patrol');
  ai.hear({ x: 0, z: -8 }, 11);
  assert.equal(ai.state, 'investigate');
  advance(ai, subject(0, -8), 0.25);
  assert.equal(ai.sees, false);
  const aim = subject(ai.position.x, ai.position.z - 0.9);
  advance(ai, aim, 0.48);
  assert.equal(ai.state, 'chase');
  advance(ai, { ...aim, hidden: true }, 1.4);
  assert.equal(ai.state, 'search');
  advance(ai, { ...aim, hidden: true }, 9);
  assert.equal(ai.state, 'patrol');
  const contact = subject(ai.position.x + 0.15, ai.position.z);
  assert.equal(advance(ai, contact, 0.25), false);
  assert.equal(advance(ai, contact, 1.2), true);
  ai.reset();
  assert.equal(advance(ai, subject(ai.position.x, ai.position.z), 5), false);
});
test('closed gates disconnect the route, open gates admit a collision-free path', () => {
  const door = bounds(0, -5, 2, 0.27);
  const walls = [
    bounds(-2, -5, 2, 0.27),
    bounds(2, -5, 2, 0.27),
    bounds(-3, -5, 0.25, 31),
    bounds(3, -5, 0.25, 31),
    bounds(0, -20, 6, 0.25),
    bounds(0, 10, 6, 0.25),
    door,
    bounds(0, -2, 0.8, 1.8),
  ];
  const nav = new Navigation(walls),
    start = { x: 0, z: 1 },
    end = { x: 0, z: -8 };
  assert.deepEqual(nav.path(start, end), []);
  door.active = false;
  nav.refresh();
  const path = nav.path(start, end);
  assert.ok(path.length >= 2);
  let prev = start;
  for (const to of path) {
    for (let i = 0; i <= 50; i++)
      assert.ok(
        canStand(
          prev.x + ((to.x - prev.x) * i) / 50,
          prev.z + ((to.z - prev.z) * i) / 50,
          walls,
          radius,
        ),
      );
    prev = to;
  }
  assert.deepEqual(prev, end);
  const cover = [bounds(0, 0, 2, 0.45, 1.4)];
  assert.equal(
    clearSegment({ x: 0, z: 1 }, { x: 0, z: -0.3 }, cover, 0, 1.76, 1.02),
    false,
  );
  assert.equal(
    clearSegment({ x: 0, z: 1 }, { x: 0, z: -0.3 }, cover, 0, 1.76, 1.67),
    true,
  );
});
test('all five arrests are single-entry, losses stack, objectives survive respawn and reset clears them', () => {
  const s = new GameState(),
    p = new Controller(new PerspectiveCamera(), [], s);
  const dummy = {
    lever: { rotation: { z: 0 } },
    card: { visible: true },
    badge: { visible: true },
  };
  const use = (id) => interact({ id }, s, dummy);
  use('lab');
  use('lock');
  use('console');
  assert.ok(!s.lab && !s.unlocked && !s.exit);
  use('card');
  use('lab');
  use('generator');
  use('breaker');
  for (let i = 1; i <= 5; i++) {
    s.mode = 'playing';
    assert.equal(s.die(), true);
    assert.equal(s.die(), false);
    assert.equal(s.deaths, i);
    p.spawn();
    p.keys.add('ShiftLeft');
    p.keys.add('KeyW');
    p.update(0.1);
    assert.equal(p.sprinting, false);
    assert.equal(s.canLight, i < 2);
    assert.equal(s.distorted, i >= 3);
    assert.equal(s.impaired, i >= 4);
    assert.ok(s.card && s.lab && s.generator && s.powered);
    if (i === 4) {
      assert.ok(Math.abs(0.55 - p.camera.position.z - 0.245 * 0.76) < 0.0001);
      use('lock');
      use('console');
      assert.ok(s.exit);
    }
  }
  s.reset();
  assert.ok(
    s.canSprint &&
      s.canLight &&
      !s.card &&
      !s.lab &&
      !s.generator &&
      !s.exit &&
      !s.unlocked &&
      !s.powered &&
      !s.impaired &&
      !s.distorted,
  );
});
test('stamina exhausts, crouching inhibits sprint, danger accelerates pulse and recovery takes time', () => {
  const s = new GameState(),
    p = new Controller(new PerspectiveCamera(), [], s);
  p.keys.add('KeyW');
  p.keys.add('ShiftLeft');
  for (let i = 0; i < 300; i++) p.update(1 / 60);
  assert.equal(p.sprinting, false);
  p.keys.clear();
  for (let i = 0; i < 480; i++) p.update(1 / 60);
  assert.equal(p.stamina, 1);
  p.keys.add('KeyC');
  p.keys.add('ShiftLeft');
  p.keys.add('KeyW');
  p.update(0.05);
  assert.ok(p.crouched && !p.sprinting);
  const h = new Vitals();
  let beats = 0;
  for (let i = 0; i < 240; i++) if (h.update(1 / 60, 1, true, false)) beats++;
  assert.ok(h.bpm > 145 && beats >= 8);
  h.update(0.05, 30, false, false);
  assert.ok(h.bpm > 140);
  for (let i = 0; i < 900; i++) h.update(1 / 60, 30, false, false);
  assert.ok(h.bpm < 70);
});

test('ECG carries a restart pulse, scrolls to a flatline and clears on a new arrest', async () => {
  const { BedsideTrace } = await load('ui/trace');
  let line = '';
  const monitor = new BedsideTrace({
    setAttribute: (_name, value) => (line = value),
  });
  monitor.update(0.21, true, true);
  const voltages = () =>
    Array.from(line.matchAll(/ [\d.-]+/g), (match) => Number(match[0]));
  assert.ok(voltages().some((y) => y < 15));
  for (let i = 0; i < 130; i++) monitor.update(1 / 60, false, false);
  assert.ok(voltages().length === 96 && voltages().every((y) => y === 32));
  monitor.update(0.21, true, true);
  monitor.reset();
  monitor.update(0.03, false, false);
  assert.ok(voltages().every((y) => y === 32));
});
test('reduced-motion defaults and corrupt or out-of-range stored preferences', async () => {
  const { readPreferences } = await load('ui/preferences');
  let stored = 'broken';
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const media = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  try {
    Object.defineProperty(globalThis, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }),
    });
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: () => stored },
    });
    assert.ok(
      readPreferences().steadyLights && readPreferences().reducedMotion,
    );
    stored = JSON.stringify({
      volume: 40,
      effectsVolume: -3,
      sensitivity: 0,
      quality: 'unknown',
      reducedMotion: false,
    });
    const p = readPreferences();
    assert.equal(p.volume, 1);
    assert.equal(p.effectsVolume, 0);
    assert.equal(p.sensitivity, 0.4);
    assert.equal(p.quality, 'adaptive');
    assert.equal(p.reducedMotion, false);
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else delete globalThis.localStorage;
    if (media) Object.defineProperty(globalThis, 'matchMedia', media);
    else delete globalThis.matchMedia;
  }
});

test('open exits advance once during play and the surface car diverts to maintenance', () => {
  const s = new GameState();
  const player = new Controller(new PerspectiveCamera(), [], s);
  const ai = new PatientZero(new Navigation([]));
  const cross = () => s.crossExit(s.floor.offset + s.floor.exitZ - 0.1);
  s.mode = 'playing';
  s.deaths = 4;
  assert.equal(cross(), undefined);
  s.card = s.lab = s.generator = s.unlocked = s.exit = true;
  s.mode = 'paused';
  assert.equal(cross(), undefined);
  s.mode = 'playing';
  assert.equal(s.crossExit(s.floor.offset + s.floor.exitZ + 0.1), undefined);
  assert.equal(cross(), 'next');
  for (const level of [1, 2]) {
    assert.equal(s.level, level);
    assert.equal(s.mode, 'playing');
    assert.equal(cross(), undefined);
    player.spawn();
    ai.reset(level);
    assert.equal(player.camera.position.x, s.floor.spawnX);
    assert.equal(player.camera.position.z, s.floor.spawnZ + s.floor.offset);
    assert.ok(
      Math.abs(ai.position.z - player.camera.position.z) > 10 && ai.grace > 0,
    );
    assert.ok(s.card && s.exit && !s.canLight && !s.canSprint && s.impaired);
    interact({ id: level === 1 ? 'purge' : 'dispatch' }, s, {});
    assert.equal(s.crossExit(player.camera.position.z), undefined);
    assert.equal(cross(), 'next');
  }
  assert.equal(s.mode, 'playing');
  assert.equal(s.level, 3);
  assert.equal(cross(), undefined);
  s.reset();
  assert.equal(s.level, 0);
  assert.ok(!s.purged && !s.liftCalled && !s.card && s.canSprint);
});

test('an upper-floor arrest keeps the current checkpoint and its unlocked airlock', () => {
  const s = new GameState();
  s.mode = 'playing';
  s.exit = true;
  s.crossExit(-25);
  interact({ id: 'purge' }, s, {});
  assert.ok(s.die());
  assert.equal(s.crossExit(-57), undefined);
  const player = new Controller(new PerspectiveCamera(), [], s);
  player.spawn();
  assert.equal(s.level, 1);
  assert.equal(player.camera.position.z, s.floor.offset + s.floor.spawnZ);
  assert.ok(s.purged && !s.canSprint);
});

test('the transfer bus rejects seven unsafe circuits and can recover from each trip', async () => {
  const { Maintenance } = await load('game/maintenance');
  for (let mask = 0; mask < 8; mask++) {
    const m = new Maintenance();
    m.operate('crank');
    m.operate('selector', 2);
    assert.ok(!m.running && !m.feederB[2]);
    m.operate('inspect');
    for (const i of [2, 0, 0, 1]) m.operate('fuse', i);
    assert.equal(m.count, 3);
    m.operate('inspect');
    for (let i = 0; i < 3; i++) if ((mask >> i) & 1) m.operate('selector', i);
    m.operate('testBus');
    assert.equal(m.routed, mask === 5);
    if (mask !== 5) {
      assert.ok(m.fault > 0);
      m.tick(3);
      assert.equal(m.fault, 0);
      for (let i = 0; i < 3; i++)
        if (m.feederB[i] !== (i !== 1)) m.operate('selector', i);
      m.operate('testBus');
      assert.ok(m.routed);
    }
  }
});

test('basement guidance advances from the remaining fuses to the exact switch, shelter and lift', () => {
  const s = new GameState();
  s.level = 3;
  const m = s.maintenance;
  const expect = (id, slot) => {
    assert.equal(m.nextStop.id, id);
    assert.equal(m.nextStop.slot, slot);
    assert.equal(s.objective, m.nextStop.instruction);
  };
  expect('inspect');
  m.operate('inspect');
  expect('fuse', 0);
  m.operate('fuse', 2);
  expect('fuse', 0);
  m.operate('fuse', 0);
  expect('fuse', 1);
  m.operate('fuse', 1);
  expect('inspect');
  m.operate('inspect');
  m.operate('selector', 1);
  expect('selector', 0);
  m.operate('selector', 0);
  expect('selector', 1);
  m.operate('selector', 1);
  expect('selector', 2);
  m.operate('selector', 2);
  expect('testBus');
  m.operate('testBus');
  expect('crank');
  m.operate('crank');
  expect('shelter');
  m.tick(52);
  expect('lift');
});

test('the diesel checkpoint preserves all 52 seconds, inventory and injury stages across the handoff', () => {
  for (let deaths = 0; deaths <= 4; deaths++) {
    const s = new GameState();
    s.mode = 'playing';
    s.level = 3;
    s.deaths = deaths;
    s.card = true;
    const m = s.maintenance;
    for (let i = 0; i < 3; i++) m.operate('fuse', i);
    m.operate('inspect');
    m.operate('selector', 0);
    m.operate('selector', 2);
    m.operate('testBus');
    m.operate('crank');
    m.tick(18.5);
    m.operate('crank');
    if (deaths < 4) {
      assert.ok(s.die());
      assert.equal(s.crossExit(-999), undefined);
      new Controller(new PerspectiveCamera(), [], s).spawn();
      assert.ok(m.installed && m.routed && m.running);
      assert.equal(m.elapsed, 18.5);
      s.mode = 'playing';
    }
    m.tick(33.4);
    assert.equal(s.crossExit(-999), undefined);
    m.tick(0.2);
    assert.equal(m.elapsed, 52);
    assert.equal(s.crossExit(-999), 'transfer');
    assert.equal(s.crossExit(-999), undefined);
    assert.equal(s.die(), false);
    s.finishTransfer();
    assert.equal(s.level, 4);
    assert.equal(s.deaths, Math.min(4, deaths + 1));
    assert.ok(s.card && s.backupPower);
    assert.equal(s.crossExit(-188), undefined);
    assert.equal(s.mode, 'playing');
    s.reset();
    assert.ok(!s.backupPower && !s.maintenance.count && !s.maintenance.running);
  }
});

test('the authored basement admits clearance paths to every control and seals the lift until power returns', async () => {
  const { buildMaintenance } = await load('world/maintenance-floor');
  const { landmark, maintenanceOffset, lift } = await load(
    'world/maintenance-plan',
  );
  const { Scene, MeshBasicMaterial } = await import('three');
  const walls = [],
    targets = [],
    mat = new MeshBasicMaterial();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        createElement: () => ({
          getContext: () => ({ fillRect() {}, fillText() {} }),
        }),
      },
    });
    const room = buildMaintenance({
      scene: new Scene(),
      walls,
      targets,
      floor: mat,
      tile: mat,
      iron: mat,
      pale: mat,
      black: mat,
      part() {},
      box(x, y, z, w, h, d, _material, solid) {
        if (solid) walls.push(bounds(x, z, w, d, y + h / 2));
      },
    });
    const nav = new Navigation(walls);
    nav.refresh(maintenanceOffset, true);
    const spawn = landmark('S');
    for (const t of targets) {
      const p = t.position;
      const options = Array.from({ length: 16 }, (_, i) => ({
        x: p.x + 1.12 * Math.sin((i * Math.PI) / 8),
        z: p.z + 1.12 * Math.cos((i * Math.PI) / 8),
      }));
      const dest = options.find(
        (q) =>
          canStand(q.x, q.z, walls, radius) &&
          clearSegment(q, p, walls, 0, 1.67, p.y) &&
          nav.path(spawn, q).at(-1)?.z === q.z,
      );
      assert.ok(dest, 'unreachable ' + t.label);
      const route = nav.path(spawn, dest);
      assert.deepEqual(route.at(-1), dest);
      let from = spawn;
      for (const to of route) {
        assert.ok(clearSegment(from, to, walls, radius));
        from = to;
      }
    }
    assert.deepEqual(nav.path(spawn, lift), []);
    room.gate.block.active = false;
    nav.refresh();
    assert.deepEqual(nav.path(spawn, lift).at(-1), lift);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  }
});

test('the master file, implant decision and both pressure relays enforce progression at every injury stage', async () => {
  const { clearanceSeconds } = await load('game/final-chapter');
  for (const ending of ['cycle', 'freedom'])
    for (let injuries = 0; injuries <= 4; injuries++) {
      const s = new GameState();
      s.level = 4;
      s.mode = 'playing';
      s.deaths = injuries;
      const f = s.final,
        use = (k) => f.operate(k, s.card);
      for (const key of [
        'core',
        'archive',
        'master',
        'cellLog',
        'zeroTrace',
        'hostTrace',
        'command',
        'surfaceRelay',
        'transferRelay',
      ])
        use(key);
      assert.ok(
        !f.truth &&
          !f.master &&
          !f.command &&
          !f.override &&
          !f.surfaceRelay &&
          !f.transferRelay,
      );
      assert.equal(f.decide(ending), false);
      s.card = true;
      f.arrived = true;
      for (const key of [
        'command',
        'master',
        'cellLog',
        'archive',
        'core',
        'hostTrace',
        'zeroTrace',
        'core',
      ])
        use(key);
      assert.ok(f.command && f.master && f.cell && f.truth && f.override);
      assert.equal(f.decide(ending), true);
      assert.equal(f.decide(ending === 'cycle' ? 'freedom' : 'cycle'), false);
      f.tick(clearanceSeconds - 0.15);
      use('surfaceRelay');
      assert.equal(f.surfaceRelay, false);
      use('transferRelay');
      use('surfaceRelay');
      assert.equal(f.ready, false);
      f.tick(1);
      assert.equal(f.ready, true);
      assert.equal(f.seconds, clearanceSeconds);
      assert.equal(s.die(), true);
      assert.equal(s.terminalArrest, ending === 'freedom' || injuries === 4);
      assert.equal(s.deaths, injuries + 1);
      assert.equal(f.choice, ending);
      s.reset();
      assert.ok(
        !s.final.ready &&
          !s.final.master &&
          !s.final.choice &&
          !s.deaths &&
          !s.resurrections,
      );
    }
});

test('clock measures foreground play and research and resets independently of simulation frame rate', async () => {
  const { RunClock } = await load('game/run-clock');
  let t = 1000;
  const s = new GameState();
  s.clock = new RunClock(() => t);
  s.mode = 'playing';
  t += 3500;
  s.mode = 'paused';
  t += 4000;
  assert.equal(s.clock.seconds, 3.5);
  s.mode = 'archive';
  t += 1650;
  s.setVisible(false);
  t += 10000;
  s.setVisible(true);
  s.mode = 'choice';
  t += 300;
  s.mode = 'playing';
  t += 1050;
  s.mode = 'ending';
  t += 12000;
  s.mode = 'complete';
  assert.equal(s.clock.seconds, 6.5);
  for (let i = 0; i < 2; i++)
    interact({ id: 'record', label: 'Transfer ledger', entry: '0017' }, s, {});
  assert.equal(s.documents.size, 1);
  s.reset();
  assert.equal(s.documents.size, 0);
  assert.equal(s.clock.seconds, 0);
});

test('both shutter closures preserve routes between every final objective and hiding place', async () => {
  const { buildFinalSector } = await load('world/final-sector');
  const { Scene, MeshBasicMaterial } = await import('three');
  const walls = [],
    targets = [],
    mat = new MeshBasicMaterial(),
    offset = -180;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        createElement: () => ({
          getContext: () => ({ fillRect() {}, fillText() {} }),
        }),
      },
    });
    const room = buildFinalSector(
      {
        scene: new Scene(),
        walls,
        targets,
        floor: mat,
        tile: mat,
        iron: mat,
        pale: mat,
        black: mat,
        part() {},
        box(x, y, z, w, h, d, _m, solid) {
          if (solid) walls.push(bounds(x, z, w, d, y + h / 2));
        },
      },
      offset,
    );
    const nav = new Navigation(walls),
      spawn = { x: 0, z: offset + 1.1 };
    for (const closures of [0, 1, 2]) {
      room.shutters.forEach((s, i) => (s.block.active = i < closures));
      nav.refresh(offset, true);
      for (const q of targets) {
        const p = {
          x: q.position.x,
          z: q.position.z + (q.id === 'exitBar' ? -1.25 : 1.3),
        };
        const path = nav.path(spawn, p);
        assert.deepEqual(path.at(-1), p, 'unreachable ' + q.label);
        let from = spawn;
        for (const dest of path) {
          assert.ok(clearSegment(from, dest, walls, radius));
          from = dest;
        }
      }
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  }
});

test('lockdown compares two distinct carriers and preserves a partial reading through arrest', () => {
  const s = new GameState();
  s.level = 4;
  s.mode = 'playing';
  const f = s.final;
  f.arrived = f.command = f.master = f.cell = f.truth = true;
  f.operate('zeroTrace', true);
  assert.equal(f.zeroTrace, false);
  f.operate('core', true);
  f.operate('zeroTrace', true);
  f.operate('zeroTrace', true);
  f.operate('core', true);
  assert.equal(f.override, false);
  assert.equal(f.decide('freedom'), false);
  assert.ok(s.die());
  const p = new Controller(new PerspectiveCamera(), [], s);
  p.spawn();
  assert.ok(f.zeroTrace && !f.hostTrace && f.truth && f.master && !s.canSprint);
  f.operate('hostTrace', true);
  f.operate('core', true);
  assert.ok(f.override && f.decide('cycle'));
});

test('command wayfinding follows the player’s files, either sampling order, and both pressure relays', () => {
  for (const first of ['zeroTrace', 'hostTrace']) {
    const { final: f } = new GameState();
    assert.equal(f.nextStop, 'arrival');
    f.arrived = true;
    for (const stop of ['command', 'master', 'cellLog', 'archive', 'core']) {
      assert.equal(f.nextStop, stop);
      f.operate(stop, true);
    }
    assert.equal(f.nextStop, 'zeroTrace');
    f.operate(first, true);
    const other = first === 'zeroTrace' ? 'hostTrace' : 'zeroTrace';
    assert.equal(f.nextStop, other);
    f.operate(other, true);
    assert.equal(f.nextStop, 'core');
    f.operate('core', true);
    assert.equal(f.nextStop, 'core');
    f.decide('freedom');
    for (const stop of ['transferRelay', 'surfaceRelay']) {
      assert.equal(f.nextStop, stop);
      f.operate(stop, true);
    }
    assert.equal(f.nextStop, 'exitBar');
    assert.match(f.objective, /72 s/);
    f.tick(72);
    assert.match(f.objective, /Pull/);
  }
});
