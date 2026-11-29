export type Quality = 'adaptive' | 'fidelity' | 'economy';
export interface Preferences {
  quality: Quality;
  sensitivity: number;
  volume: number;
  effectsVolume: number;
  analog: boolean;
  reducedMotion: boolean;
  steadyLights: boolean;
}
const key = 'heartbeat.preferences.v1';
export function readPreferences(): Preferences {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const defaults: Preferences = {
    quality: 'adaptive',
    sensitivity: 1,
    volume: 0.85,
    effectsVolume: 0.8,
    analog: true,
    reducedMotion: reduced,
    steadyLights: reduced,
  };
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}');
    for (const name of ['analog', 'reducedMotion', 'steadyLights'] as const)
      if (typeof value[name] === 'boolean') defaults[name] = value[name];
    for (const name of ['sensitivity', 'volume', 'effectsVolume'] as const)
      if (typeof value[name] === 'number' && Number.isFinite(value[name]))
        defaults[name] = Math.max(
          name === 'sensitivity' ? 0.4 : 0,
          Math.min(name === 'sensitivity' ? 2 : 1, value[name]),
        );
    if (['adaptive', 'fidelity', 'economy'].includes(value.quality))
      defaults.quality = value.quality;
  } catch {
    /* Storage can be disabled in embedded players. */
  }
  return defaults;
}
export function settingsPanel(
  container: HTMLElement,
  prefs: Preferences,
  apply: () => void,
) {
  const slider = (
    name: 'volume' | 'effectsVolume' | 'sensitivity',
    label: string,
    min: number,
    max: number,
  ) =>
    '<label>' +
    label +
    '<span class="setting-range"><output for="' +
    name +
    '"></output><input id="' +
    name +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" step=".05" value="' +
    prefs[name] +
    '"></span></label>';
  const toggle = (
    name: 'analog' | 'reducedMotion' | 'steadyLights',
    label: string,
  ) =>
    '<label>' +
    label +
    '<input type="checkbox" id="' +
    name +
    '" ' +
    (prefs[name] ? 'checked' : '') +
    '></label>';
  container.innerHTML =
    '<h2>Settings</h2><fieldset><legend>Presentation</legend><label>Graphics quality<select id="quality"><option value="adaptive">Adaptive</option><option value="fidelity">High fidelity</option><option value="economy">Low resolution</option></select></label>' +
    toggle('analog', 'Analog video effects') +
    toggle('reducedMotion', 'Reduce motion') +
    toggle('steadyLights', 'Steady lighting') +
    '</fieldset><fieldset><legend>Sound and controls</legend>' +
    slider('volume', 'Master volume', 0, 1) +
    slider('effectsVolume', 'Effects volume', 0, 1) +
    slider('sensitivity', 'Look sensitivity', 0.4, 2) +
    '</fieldset>';
  const quality = container.querySelector<HTMLSelectElement>('#quality')!;
  quality.value = prefs.quality;
  function persist() {
    apply();
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      /* Session settings still apply. */
    }
  }
  quality.onchange = () => {
    prefs.quality = quality.value as Quality;
    persist();
  };
  for (const name of ['analog', 'reducedMotion', 'steadyLights'] as const) {
    const input = container.querySelector<HTMLInputElement>('#' + name)!;
    input.onchange = () => {
      prefs[name] = input.checked;
      persist();
    };
  }
  for (const name of ['volume', 'effectsVolume', 'sensitivity'] as const) {
    const input = container.querySelector<HTMLInputElement>('#' + name)!,
      out = container.querySelector<HTMLOutputElement>(
        'output[for="' + name + '"]',
      )!;
    const show = () => {
      out.value =
        name === 'sensitivity'
          ? prefs[name].toFixed(2) + '×'
          : Math.round(prefs[name] * 100) + '%';
    };
    show();
    input.oninput = () => {
      prefs[name] = Number(input.value);
      show();
      persist();
    };
  }
}
