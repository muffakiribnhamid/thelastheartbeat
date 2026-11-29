import { diagnoses } from '../game/final-chapter';
import type { GameState } from '../game/state';

export function caseFile(state: GameState, source: 'cellLog' | 'archive') {
  const cell = source === 'cellLog';
  return (
    '<small class="file-id">' +
    (cell ? 'CONTAINMENT • ADMISSION 000' : 'RESTRICTED • PAIRED SUBJECTS') +
    '</small><h2>' +
    (cell ? 'Before he was Zero' : 'What the machine keeps') +
    '</h2><p class="transcript">' +
    (cell
      ? '“My sister works mornings. If I’m still asleep, leave the key under her cup.”'
      : '“We can restart a pulse. We cannot make it remember who it belonged to.”') +
    '</p><p>' +
    (cell
      ? 'He repaired the theatre lights. After his first successful restart he remembered her name. After his fourth, he recognized only the sound of the lift. The staff removed his name from the door.'
      : 'The trial measured how long a body could be reused. Saving the person was never its objective. Your implant draws from the same return circuit as Subject Zero. Each restart replaces another part of you with his recorded pattern.') +
    '</p><div class="diagnostic">0017 / ' +
    diagnoses[Math.min(4, state.deaths)] +
    '</div><button class="primary" id="file-back">Close file</button>'
  );
}
export function directive(state: GameState) {
  const returns = Math.max(0, 4 - state.deaths);
  const retained =
    returns === 0
      ? 'You have no restarts left. Your next death is final.'
      : 'You have ' +
        returns +
        (returns === 1 ? ' restart left.' : ' restarts left.');
  return (
    '<small class="file-id">CENTRAL RESURRECTION CONTROL</small><h2>Whose pulse is it?</h2><p>The surface lockdown has released. One instruction remains in the implant.</p><div class="diagnostic">' +
    diagnoses[Math.min(4, state.deaths)] +
    '</div><div class="directive-options"><button id="sever"><strong>Sever the link</strong><span>Disable resurrection permanently. Your next death is final.</span></button><button id="retain"><strong>Keep the implant</strong><span>Carry the return circuit outside. ' +
    retained +
    '</span></button></div>'
  );
}
export function runResults(s: GameState) {
  const free = s.final.choice === 'freedom',
    seconds = Math.floor(s.clock.seconds);
  const abilities = [
    'Walk and crouch',
    s.canSprint && 'sprint',
    s.canLight && 'flashlight',
    !s.distorted && 'clear vision',
    !s.impaired && 'full movement and hearing',
  ]
    .filter(Boolean)
    .join(', ');
  const rows = [
    ['Deaths', s.deaths],
    ['Resurrections', s.resurrections],
    [
      'Time in facility',
      Math.floor(seconds / 60) +
        'm ' +
        String(seconds % 60).padStart(2, '0') +
        's',
    ],
    ['Research documents found', s.documents.size],
    ['Remaining abilities', abilities],
    [
      'Final implant stability',
      free
        ? 'Disconnected'
        : s.deaths >= 3
          ? 'Critical · host pattern displaced'
          : 'Declining · transformation underway',
    ],
  ];
  return (
    '<small class="file-id">LEVEL 5 COMPLETE · ENDING ' +
    (free ? 'A' : 'B') +
    '</small><h2>' +
    (free ? 'Freedom' : 'The Cycle Continues') +
    '</h2><p class="discharge-note">' +
    (free
      ? 'The first bus opens its doors. You step aboard. Nobody asks for a ward number.'
      : 'In the shelter glass, your reflection stays behind a moment after you turn. Then it follows.') +
    '</p>' +
    (s.deaths === 0
      ? '<p class="achievement">UNBROKEN HEART <span>Escaped without dying.</span></p>'
      : '') +
    '<dl class="result-sheet">' +
    rows
      .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>')
      .join('') +
    '</dl><div class="actions"><button class="primary" id="again">Play Again</button><button class="secondary" id="return-title">Main Menu</button><button class="secondary" id="credits">Credits</button></div>'
  );
}
export const creditFrames = [
  '<small>END CREDITS</small><h2>The Last Heartbeat</h2><p>A browser horror game for the Bounce Back theme.</p>',
  '<small>DEVELOPMENT TEAM</small><h2>Design, code &amp; sound</h2><p>Development team credits pending.</p>',
  '<small>PRODUCTION</small><h2>Built in the browser</h2><p>Rendered with Three.js. Facility geometry, textures and Web Audio effects are procedural. Supported browsers supply the local PA voice.</p>',
  '<h2>THE LAST HEARTBEAT</h2><p>Every death takes a piece of you.</p>',
];
