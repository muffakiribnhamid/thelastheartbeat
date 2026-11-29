import {
  caseFile,
  directive,
  runResults,
  creditFrames,
} from './ui/final-panels';
import type { Ending } from './game/final-chapter';
import './ui/style.css';
import { routeGuide } from './ui/route-map';
import { readPreferences, settingsPanel } from './ui/preferences';
import { MeshBasicMaterial } from 'three';
import { pipeline } from './render/pipeline';
import { atmosphere } from './render/atmosphere';
import { buildFacility } from './world/facility';
import { seeded } from './world/surfaces';
import { Controller } from './player/controller';
import { Survival } from './game/survival';
import { GameState, losses } from './game/state';
import { aimedTarget, interact } from './game/interactions';
import { MonitorAudio } from './audio/monitor';

const el = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E;
const canvas = el<HTMLCanvasElement>('view');
const state = new GameState(),
  audio = new MonitorAudio();
const panel = el<HTMLDialogElement>('panel'),
  body = el('panel-body');
const icon = (id: string) =>
  '<svg aria-hidden="true"><use href="#i-' + id + '"/></svg>';
const rows = [
  ['Move', 'W A S D'],
  ['Look', 'Mouse'],
  ['Sprint', 'Hold Shift'],
  ['Crouch', 'Hold C / Ctrl'],
  ['Flashlight', 'F'],
  ['Interact', 'E'],
  ['Pause', 'Esc / P'],
];

function distressTitle() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 160;
  const ctx = c.getContext('2d')!,
    r = seeded(17);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 320, 160);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5100; i++) {
    ctx.fillStyle = 'rgba(0,0,0,' + (0.15 + r() * 0.77) + ')';
    ctx.fillRect(r() * 320, r() * 160, 0.28 + r() * 1.4, 0.25 + r() * 1.2);
  }
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = '#0006';
    ctx.fillRect(r() * 320, r() * 160, 1 + r() * 12, 0.7);
  }
  const title = document.querySelector('h1')!;
  title.style.maskImage = 'url(' + c.toDataURL() + ')';
  title.style.maskSize = '240px 120px';
}
distressTitle();

function start() {
  const render = pipeline(canvas),
    world = buildFacility(render.scene),
    dust = atmosphere(render.scene);
  const player = new Controller(render.camera, world.walls, state);
  const survival = new Survival(state, player, world, render, audio);
  const map = routeGuide(el('maintenance-map'), el('maintenance-marker'), world, survival.ai.nav);
  const prefs = readPreferences();
  render.styleMaterials();
  function applyPreferences() {
    render.setQuality(prefs.quality);
    player.sensitivity = prefs.sensitivity;
    player.reducedMotion = prefs.reducedMotion;
    survival.steadyLights = prefs.steadyLights;
    render.shader.uniforms.effects.value = Number(prefs.analog);
    render.shader.uniforms.motion.value = Number(!prefs.reducedMotion);
    audio.levels(prefs.volume, prefs.effectsVolume);
    document.body.classList.toggle('reduced-motion', prefs.reducedMotion);
    document.body.classList.toggle('steady-lights', prefs.steadyLights);
  }
  applyPreferences();
  const coarse = matchMedia('(pointer:coarse)').matches;
  let flash = false,
    noticeUntil = 0,
    pausedDuringArrest = false,
    dragging = false,
    lookPointer = -1,
    resumePanel = false;
  let creditTime = 0,
    creditIndex = 0;
  let panelType = '',
    lockRequested = false,
    elapsed = 0;
  const notify = (message: string, duration = 3.5) => {
    el('notice').textContent = message;
    noticeUntil = elapsed + duration;
  };
  const activateAudio = () => {
    void audio
      .activate()
      .catch(() => notify('Audio unavailable in this browser.'));
  };
  const showObjective = () => {
    map.visible(state.level);
    el('floor-name').textContent =
      'LEVEL ' + (state.level + 1) + ' · ' + state.floor.name.toUpperCase();
    el('objective').textContent = state.objective;
    el<HTMLButtonElement>('lamp-touch').disabled = !state.canLight;
    document.querySelector<HTMLButtonElement>(
      '[data-key="ShiftLeft"]',
    )!.disabled = !state.canSprint;
  };
  function stopInput() {
    player.keys.clear();
    dragging = false;
    lookPointer = -1;
  }
  function openPanel(type: string, html: string) {
    panelType = type;
    panel.dataset.screen = type;
    body.innerHTML = html;
    if (!panel.open) panel.showModal();
    el('close').focus();
  }
  function gameView(value: boolean) {
    document.body.classList.toggle('in-game', value);
    el('hud').hidden = !value;
  }
  function controls() {
    openPanel(
      'manual',
      '<h2>Field manual</h2><p>Recover the security card, start the laboratory generator, and release the ward exit from the control room. Continue through Decontamination to the surface lift. During an outage the car diverts to the maintenance transfer board.</p><dl>' +
        rows
          .map(([a, b]) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>')
          .join('') +
        '</dl><p>Listen to your pulse. Sprinting carries down the hall. Crouch behind equipment, take the service return, or enter a linen locker after breaking sight. Each cardiac restart costs an ability. The fifth arrest is final. Drag to look if mouse capture is unavailable.</p>',
    );
  }
  function settings() {
    openPanel('settings', '');
    settingsPanel(body, prefs, applyPreferences);
  }
  function begin(fresh: boolean) {
    if (panel.open) panel.close();
    resumePanel = false;
    if (fresh) {
      document.body.classList.remove('boarding', 'surface-ending');
      el('level-transfer').hidden = true;
      state.reset();
      survival.reset();
      flash = false;
      pausedDuringArrest = false;
      document.body.classList.remove('arrest');
      el('prompt').hidden = true;
    }
    state.mode = 'playing';
    gameView(true);
    stopInput();
    showObjective();
    render.flashlight.visible = flash;
    activateAudio();
    audio.ward?.active(true);
    audio.powerHum(state.powered || state.generator);
    audio.click();
    if (
      !coarse &&
      canvas.requestPointerLock &&
      document.pointerLockElement !== canvas
    ) {
      lockRequested = true;
      try {
        Promise.resolve(canvas.requestPointerLock())
          .catch(() => {
            if (state.mode === 'playing')
              notify('Drag to look around. Press P to pause.', 4);
          })
          .finally(() => (lockRequested = false));
      } catch {
        lockRequested = false;
        notify('Drag to look around. Press P to pause.', 4);
      }
    }
    if (fresh)
      notify(
        coarse
          ? 'Drag to look around. Approach objects to interact.'
          : 'WASD move   ·   Mouse look   ·   E interact   ·   F flashlight',
        6,
      );
  }
  function release() {
    audio.stopAnnouncement();
    audio.ward?.active(false);
    audio.powerHum(false);
    stopInput();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  function pause() {
    if (state.mode !== 'playing' && state.mode !== 'paused') return;
    state.mode = 'paused';
    release();
    resumePanel = false;
    openPanel(
      'pause',
      '<h2>Signal paused</h2><small>CURRENT OBJECTIVE</small><p>' +
        state.objective +
        '</p><div class="actions"><button id="resume" class="primary">Resume</button><button id="pause-manual" class="secondary">Field manual</button></div><div class="pause-links"><button id="pause-settings">Settings</button><button id="restart-run">Restart run</button></div>',
    );
    el('resume').onclick = () => begin(false);
    el('pause-settings').onclick = () => {
      resumePanel = true;
      settings();
    };
    el('restart-run').onclick = () => {
      resumePanel = true;
      openPanel(
        'restart',
        '<h2>Restart run?</h2><p>This clears the current subject’s objectives and resurrection history.</p><div class="actions"><button class="primary" id="confirm-restart">Restart</button><button class="secondary" id="keep-run">Keep playing</button></div>',
      );
      el('confirm-restart').onclick = () => begin(true);
      el('keep-run').onclick = () => begin(false);
    };
    el('pause-manual').onclick = () => {
      resumePanel = true;
      controls();
    };
  }
  function closePanel() {
    if (panelType === 'credits') {
      results();
      return;
    }
    if (state.mode === 'archive' || state.mode === 'choice') {
      begin(false);
      return;
    }
    if (panelType === 'complete' || panelType === 'gameover') {
      title();
      return;
    }
    if (resumePanel) {
      resumePanel = false;
      pause();
      return;
    }
    if (state.mode === 'paused') {
      begin(false);
      return;
    }
    panel.close();
  }
  function title() {
    state.mode = 'title';
    survival.title();
    document.body.classList.remove('arrest', 'boarding', 'surface-ending');
    el('level-transfer').hidden = true;
    release();
    panel.close();
    gameView(false);
    render.flashlight.visible = false;
  }
  function results() {
    state.mode = 'complete';
    openPanel('complete', runResults(state));
    el('again').onclick = () => begin(true);
    el('return-title').onclick = title;
    el('credits').onclick = () => {
      creditTime = 0;
      creditIndex = 0;
      openPanel(
        'credits',
        '<div id="credit-frame">' +
          creditFrames[0] +
          '</div><button class="secondary" id="back-results">Back to results</button>',
      );
      el('back-results').onclick = results;
    };
  }
  function storyFile(source: 'cellLog' | 'archive') {
    state.mode = 'archive';
    release();
    openPanel('file', caseFile(state, source));
    el('file-back').onclick = () => begin(false);
  }
  function choose() {
    state.mode = 'choice';
    release();
    openPanel('choice', directive(state));
    const confirm = (ending: Ending) => {
      if (!state.final.decide(ending)) return;
      begin(false);
      survival.ai.grace = Math.max(survival.ai.grace, 3.2);
      const message =
        ending === 'freedom'
          ? 'Implant disconnected. Evacuate. No further resurrection.'
          : 'Carrier preserved. Begin emergency evacuation.';
      audio.announce(message, state.impaired);
      notify(message, 6);
    };
    el('sever').onclick = () => confirm('freedom');
    el('retain').onclick = () => confirm('cycle');
  }
  function use() {
    if (state.mode !== 'playing') return;
    if (player.hidden) {
      survival.leave();
      notify('Out of cover.');
      return;
    }
    const target = aimedTarget(render.camera, render.scene, world, state);
    if (target) {
      if (target.id === 'hide') {
        notify(survival.hide(target));
        if (player.hidden) {
          flash = false;
          render.flashlight.visible = false;
        }
        return;
      }
      notify(interact(target, state, world), target.id === 'record' ? 8 : 3.5);
      if (state.level === 4) {
        if (target.id === 'exitBar' && state.final.ready) {
          survival.final.startEnding();
          release();
          document.body.classList.add('surface-ending');
          return;
        }
        if (
          (target.id === 'cellLog' && state.final.cell) ||
          (target.id === 'archive' && state.final.truth)
        ) {
          survival.ai.hear(target.position, 15);
          storyFile(target.id);
          return;
        }
        if (
          target.id === 'core' &&
          state.final.override &&
          !state.final.choice
        ) {
          choose();
          return;
        }
        if (
          (target.id === 'zeroTrace' || target.id === 'hostTrace') &&
          state.final.comparison
        ) {
          audio.beat(state.final.zeroTrace && state.final.hostTrace);
          // The reference tank answers the wrist trace through its own transducer.
          const receiver = {
            x: 13.8,
            z: state.floor.offset - (target.id === 'hostTrace' ? 39.3 : 20.7),
          };
          audio.ward?.play('relay', receiver);
          survival.ai.hear(receiver, 64);
        }
        if (target.id === 'transferRelay' || target.id === 'surfaceRelay') {
          // The remote latch bangs in the opposite lane, giving the player a route past the patient.
          const remote = { x: -target.position.x, z: target.position.z };
          audio.ward?.play('door', remote);
          survival.ai.hear(remote, 75);
        }
      }
      if (state.level === 3)
        survival.maintenance.noise(target, state, survival.ai);
      if (target.id !== 'record' && target.id !== 'testBus')
        survival.ai.hear(
          render.camera.position,
          target.id === 'generator'
            ? 14
            : state.level === 4 && target.id === 'command'
              ? 13
              : 5,
        );
      showObjective();
      audio.powerHum(state.powered || state.generator);
      audio.click();
    }
  }
  function light() {
    if (state.mode === 'playing' && !player.hidden) {
      if (!state.canLight) {
        notify('Flashlight control lost.');
        return;
      }
      flash = !flash;
      render.flashlight.visible = flash;
      audio.click();
    }
  }
  el('enter').onclick = () => begin(true);
  el('manual').onclick = controls;
  el('settings').onclick = settings;
  el('pause').onclick = pause;
  el('close').onclick = closePanel;
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    closePanel();
  });
  el('audio').onclick = () => {
    audio.mute(!audio.muted);
    activateAudio();
    el('audio').innerHTML =
      icon(audio.muted ? 'mute' : 'audio') +
      '<span>AUDIO ' +
      (audio.muted ? 'OFF' : 'ON') +
      '</span>';
    el('audio').setAttribute(
      'aria-label',
      audio.muted ? 'Enable audio' : 'Mute audio',
    );
    el('audio').setAttribute('aria-pressed', String(!audio.muted));
    if (!audio.muted) audio.click();
  };
  document.addEventListener('keydown', (e) => {
    if (state.mode !== 'playing' || panel.open) return;
    if (
      [
        'ControlLeft',
        'ControlRight',
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyE',
        'KeyF',
        'KeyC',
        'ShiftLeft',
        'ShiftRight',
        'KeyP',
        'Escape',
      ].includes(e.code)
    )
      e.preventDefault();
    player.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyF') light();
    if (e.code === 'KeyE') use();
    if (e.code === 'KeyP' || e.code === 'Escape') pause();
  });
  document.addEventListener('keyup', (e) => player.keys.delete(e.code));
  canvas.onpointerdown = (e) => {
    if (
      state.mode !== 'playing' ||
      document.pointerLockElement ||
      lookPointer !== -1
    )
      return;
    lookPointer = e.pointerId;
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => {
    lookPointer = -1;
    dragging = false;
  };
  document.addEventListener('pointermove', (e) => {
    if (
      state.mode === 'playing' &&
      (document.pointerLockElement === canvas ||
        (dragging && e.pointerId === lookPointer))
    )
      player.look(e.movementX, e.movementY);
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && state.mode === 'dying')
      pausedDuringArrest = true;
    if (
      !document.pointerLockElement &&
      state.mode === 'playing' &&
      !lockRequested
    )
      pause();
  });
  document.addEventListener('visibilitychange', () => {
    state.setVisible(!document.hidden);
    if (document.hidden && state.mode === 'playing') pause();
    if (document.hidden && state.mode === 'dying') pausedDuringArrest = true;
  });
  window.addEventListener('blur', () => {
    if (state.mode === 'playing') pause();
    if (state.mode === 'dying') pausedDuringArrest = true;
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    '[data-key]',
  )) {
    button.onpointerdown = (e) => {
      if (state.mode !== 'playing') return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      player.keys.add(button.dataset.key!);
    };
    button.onlostpointercapture = () => player.keys.delete(button.dataset.key!);
  }
  el('use-touch').onclick = use;
  el('lamp-touch').onclick = light;
  let last = performance.now(),
    uiTime = 0;
  function frame(now: number) {
    const frameTime = Math.max(0, (now - last) / 1000);
    render.adapt(frameTime);
    const dt = Math.min(0.25, frameTime);
    last = now;
    elapsed += dt;
    if (state.mode === 'title') {
      render.camera.position.set(-0.84, 1.53, 4.82);
      render.camera.rotation.set(
        -0.024,
        -0.002 + (prefs.reducedMotion ? 0 : Math.sin(elapsed * 0.12) * 0.003),
        0,
        'YXZ',
      );
      render.camera.setViewOffset(
        canvas.clientWidth,
        canvas.clientHeight,
        -canvas.clientWidth * (canvas.clientWidth < 650 ? 0.05 : 0.172),
        0,
        canvas.clientWidth,
        canvas.clientHeight,
      );
    } else {
      if (render.camera.view?.enabled) render.camera.clearViewOffset();
      if (state.mode === 'playing') {
        let arrested = false;
        const steps = Math.max(1, Math.ceil(dt / 0.05));
        for (let i = 0; i < steps && !arrested; i++)
          arrested = survival.update(
            dt / steps,
            flash,
            prefs.analog && !prefs.reducedMotion && !prefs.steadyLights,
            elapsed,
          );
        if (arrested) {
          stopInput();
          document.body.classList.add('arrest');
          el('prompt').hidden = true;
        } else {
          const crossing = state.crossExit(render.camera.position.z);
          if (crossing === 'next') {
            survival.arrive();
            uiTime = 0;
            showObjective();
            notify(
              state.level === 3
                ? 'Supply lost. Surface car diverted to B4. Emergency strips active.'
                : 'Level ' + (state.level + 1) + ' · ' + state.floor.name,
              5,
            );
          } else if (crossing === 'transfer') {
            survival.boardLift();
            stopInput();
            el('prompt').hidden = true;
            el('notice').textContent = '';
            document.body.classList.add('boarding');
          }
        }
        if (survival.final.caption) {
          notify(survival.final.caption, 4);
          survival.final.caption = '';
        }
        if (survival.maintenance.message) {
          notify(survival.maintenance.message, 6);
          survival.maintenance.message = '';
        }
        uiTime -= dt;
        if (uiTime <= 0) {
          uiTime = 0.1;
          if (state.level >= 3) el('objective').textContent = state.objective;
          const target = player.hidden
            ? undefined
            : aimedTarget(render.camera, render.scene, world, state);
          if (state.level >= 3)
            map.update(state, render.camera, player.yaw, player.hidden, target);
          el('prompt').hidden = !target && !player.hidden;
          if (player.hidden)
            el('prompt').querySelector('span')!.textContent =
              state.level === 4
                ? 'Leave isolation cabinet'
                : state.level === 3
                  ? 'Leave service locker'
                  : 'Leave linen locker';
          if (target)
            el('prompt').querySelector('span')!.textContent = target.label;
          el('play-bpm').textContent = String(Math.round(survival.vitals.bpm));
          el('condition').textContent =
            'REV ' + String(state.deaths).padStart(2, '0');
          el('stamina').hidden = !state.canSprint || player.stamina > 0.99;
          el('stamina').firstElementChild!.setAttribute(
            'style',
            'transform:scaleX(' + player.stamina + ')',
          );
          el('stance').textContent = player.hidden
            ? 'SHELTER'
            : player.crouched
              ? 'CROUCH'
              : player.sprinting
                ? 'SPRINT'
                : 'WALK';
          el('light').textContent = !state.canLight
            ? 'LIGHT LOST'
            : flash
              ? 'LIGHT ON'
              : 'LIGHT OFF';
        }
        if (elapsed > noticeUntil) el('notice').textContent = '';
      } else if (
        (state.mode === 'choice' || state.mode === 'archive') &&
        !document.hidden
      ) {
        survival.final.terminalView(dt);
      } else if (state.mode === 'ending' && !document.hidden) {
        if (survival.final.ending(dt)) {
          el('last-frame').hidden = true;
          survival.world.outside.hands.visible = false;
          results();
        }
      } else if (
        state.mode === 'complete' &&
        panel.open &&
        panelType === 'credits' &&
        !document.hidden
      ) {
        creditTime += dt;
        const i = Math.min(
          creditFrames.length - 1,
          Math.floor(creditTime / 3.3),
        );
        if (i !== creditIndex) {
          creditIndex = i;
          el('credit-frame').innerHTML = creditFrames[i];
        }
      } else if (state.mode === 'transfer' && !document.hidden) {
        const finished = survival.transfer(dt);
        el('level-transfer').hidden = survival.transferTime < 1.95;
        if (finished) {
          el('level-transfer').hidden = true;
          document.body.classList.remove('boarding', 'surface-ending');
          state.finishTransfer();
          survival.arrive();
          uiTime = 0;
          showObjective();
          notify('Level 5 · The Final Pulse', 4);
        }
      } else if (state.mode === 'dying') {
        const result = survival.cinematic(dt);
        if (result === 'terminal') {
          release();
          document.body.classList.remove('arrest');
          openPanel(
            'gameover',
            '<h2>Final flatline</h2><small>SUBJECT 0017  /  SIGNAL LOST</small><p>' +
              (state.final.choice === 'freedom'
                ? 'The implant is silent. You severed the return circuit.'
                : 'Five arrests. The operating table stays silent.') +
              '</p><div class="actions"><button class="primary" id="restart">New run</button><button class="secondary" id="to-title">Title</button></div>',
          );
          el('restart').onclick = () => begin(true);
          el('to-title').onclick = title;
        } else if (result === 'awake') {
          flash = false;
          uiTime = 0;
          document.body.classList.remove('arrest');
          showObjective();
          notify('Heartbeat restored. ' + losses[state.deaths - 1], 5);
          if (pausedDuringArrest || document.hidden) {
            pausedDuringArrest = false;
            pause();
          }
        }
      }
    }
    const variation = !prefs.steadyLights
      ? Math.sin(elapsed * 4.2) * 0.019 + Math.sin(elapsed * 17.1) * 0.013
      : 0;
    const damage = state.mode === 'title' ? 0 : Math.min(4, state.deaths);
    const flicker = !prefs.steadyLights
      ? Math.pow(
          Math.max(0, Math.sin(elapsed * 2.2) * Math.sin(elapsed * 0.57)),
          7,
        ) *
        damage *
        0.105
      : 0;
    const mains = survival.wardPower;
    world.fill.intensity = 26 * (1 + variation - flicker) * mains;
    world.surgery.intensity = (39 - 2.4 * damage) * mains;
    world.warm.intensity =
      57 +
      (prefs.steadyLights ? 0 : 8 * Math.sin(elapsed * (1.12 + damage * 0.07)));
    if (state.level === 3 && state.mode !== 'title') {
      world.warm.intensity = (state.backupPower ? 22 : 13) * mains;
    }
    if (state.level === 4 && state.mode !== 'title') {
      const pulse = prefs.steadyLights ? 0 : survival.vitals.pulse;
      world.fill.intensity = 43 + 19 * pulse;
      world.warm.position.set(
        state.final.choice ? 0 : 10.5,
        3.12,
        state.floor.offset - (state.final.choice ? 16 : 21),
      );
      world.warm.intensity = state.final.choice
        ? 36 + (prefs.steadyLights ? 0 : 15 * Math.sin(elapsed * 2.4))
        : 27;
    }
    world.details.lampGlass.color.setScalar(0.72 + 0.27 * mains);

    world.fluorescents[1].color.setRGB(
      0.82 - flicker,
      0.91 - flicker,
      0.77 - flicker,
    );
    world.end.intensity =
      (state.level === 3 ? 25 : state.powered ? 68 : 43) *
      (1 + variation) *
      (0.3 + 0.7 * mains);
    (world.lockLight.material as MeshBasicMaterial).color.setHex(
      state.generator ? 0xa7c794 : 0xff4429,
    );
    dust.position.y = 0.06 * Math.sin(elapsed * 0.17);
    render.render(elapsed);
    animation = requestAnimationFrame(frame);
  }
  let animation = requestAnimationFrame(frame);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) {
      if (state.mode === 'playing') pause();
      return;
    }
    cancelAnimationFrame(animation);
    audio.dispose();
    render.dispose();
  });
}
try {
  start();
} catch (error) {
  console.error(error);
  el('failure').hidden = false;
  el<HTMLButtonElement>('enter').disabled = true;
}
