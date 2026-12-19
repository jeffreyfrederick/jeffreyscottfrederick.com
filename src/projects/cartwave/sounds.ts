// The /cartwave/ page's game and effect sounds: the sound board's buttons, and
// the story's cues when the top bar's sound switch is on.
//
// Sounds play through Web Audio, so several can overlap. A file is fetched the
// first time it is wanted (a board button pointed at, focused or pressed; the
// story's cues after the switch is on and the page has had a click). The audio
// context is made and resumed only inside a click or tap: before the
// visitor's first one, nothing plays.

const DIR = '/cartwave/sounds';
const EXT = new Audio().canPlayType('audio/webm; codecs="opus"') ? 'webm' : 'mp3';
const STORE = 'cartwave.sound';
// The cues: what each one plays. "switch" is the sound switch turned on.
const CUES: Record<string, { name: string; gain?: number }[]> = {
  switch: [{ name: 'rising-power' }],
  words: [{ name: 'hop' }],
  'words-2': [{ name: 'jump' }],
  channel: [{ name: 'item-pickup' }],
  'studio-nes': [{ name: 'coin' }],
  export: [{ name: 'coin-chime' }],
  download: [{ name: 'extra-life' }],
};
// No two cues closer together than this (milliseconds).
const GAP = 600;
// At most this many board sounds at once; a fifth stops the oldest.
const MAX_BOARD = 4;

let ctx: AudioContext | null = null;
// Decoding needs no running context: an offline one decodes before the first click.
const decoder = new OfflineAudioContext(1, 1, 48000);
const buffers = new Map<string, Promise<AudioBuffer | null>>();

/** Fetches and decodes a sound once; later calls get the same promise. */
export function load(name: string): Promise<AudioBuffer | null> {
  let b = buffers.get(name);
  if (!b) {
    b = fetch(`${DIR}/${name}.${EXT}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
      .then((data) => decoder.decodeAudioData(data))
      .catch(() => null);
    buffers.set(name, b);
  }
  return b;
}

/** Inside a click or tap: make the audio context, or wake it. */
function unlock() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
const running = () => ctx !== null && ctx.state !== 'closed';

type Voice = { source: AudioBufferSourceNode; done: Promise<void> };
function play(buffer: AudioBuffer, gain = 1): Voice | null {
  if (!ctx || !running()) return null;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const level = ctx.createGain();
  level.gain.value = gain;
  source.connect(level).connect(ctx.destination);
  const done = new Promise<void>((resolve) => source.addEventListener('ended', () => resolve(), { once: true }));
  source.start();
  return { source, done };
}

export function startSounds() {
  // The first click or tap (a key that presses a button or link is a click too).
  let touched = false;
  const touch = () => {
    if (touched) return;
    touched = true;
    unlock();
    if (soundOn) preloadCues();
  };
  document.addEventListener('pointerdown', touch, { capture: true });
  document.addEventListener('click', touch, { capture: true });

  // ---- The sound switch ----
  const toggle = document.querySelector<HTMLButtonElement>('[data-sound-switch]');
  let soundOn = false;
  try {
    soundOn = localStorage.getItem(STORE) === 'on';
  } catch {}
  const preloadCues = () => {
    for (const list of Object.values(CUES)) for (const c of list) load(c.name);
  };
  const label = toggle?.querySelector<HTMLElement>('[data-sound-label]');
  const showSwitch = () => {
    if (!toggle || !label) return;
    toggle.setAttribute('aria-pressed', String(soundOn));
    label.textContent = soundOn ? 'Sound on' : 'Sound off';
  };
  if (toggle) {
    toggle.hidden = false;
    showSwitch();
    // Its sound is fetched as soon as the switch is pointed at or focused.
    toggle.addEventListener('pointerenter', () => load(CUES.switch[0].name));
    toggle.addEventListener('focus', () => load(CUES.switch[0].name));
    toggle.addEventListener('click', () => {
      soundOn = !soundOn;
      try {
        localStorage.setItem(STORE, soundOn ? 'on' : 'off');
      } catch {}
      showSwitch();
      // Turned on: Rising Power. Turned off: nothing.
      if (soundOn) {
        preloadCues();
        cue('switch');
      }
    });
  }

  // ---- The story's cues ----
  const nightDrive = [...document.querySelectorAll<HTMLAudioElement>('[data-listen] audio')];
  let last = -Infinity;
  const cue = async (key: string) => {
    if (!soundOn || !touched || !running()) return;
    if (nightDrive.some((a) => !a.paused)) return;
    const now = performance.now();
    if (now - last < GAP) return;
    last = now;
    const list = CUES[key] ?? [];
    const loaded = await Promise.all(list.map((c) => load(c.name)));
    // A story sound that took longer than a moment to arrive is late: skip it.
    // (The switch's own sound waits: it answers the click.)
    if (key !== 'switch' && performance.now() - now > 250) return;
    loaded.forEach((b, i) => b && play(b, list[i].gain));
    if (key === 'words') setTimeout(() => cue('words-2'), GAP);
  };
  // story.js says when a moment happens (only on the desktop story).
  document.addEventListener('cartwave:cue', (e) => cue((e as CustomEvent<string>).detail));
  // A download click, on any layout.
  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a');
    if (a && /^Download\b/.test(a.textContent?.trim() ?? '')) cue('download');
  });

  // ---- The sound board ----
  const board = document.querySelector<HTMLElement>('[data-board]');
  if (!board) return;
  board.hidden = false;
  const voices: { voice: Voice; button: HTMLButtonElement }[] = [];
  const lit = (button: HTMLButtonElement) => button.classList.toggle('on', voices.some((v) => v.button === button));
  for (const button of board.querySelectorAll<HTMLButtonElement>('button[data-sound]')) {
    const name = button.dataset.sound!;
    const want = () => load(name);
    button.addEventListener('pointerenter', want);
    button.addEventListener('focus', want);
    button.addEventListener('pointerdown', want);
    button.addEventListener('click', async () => {
      unlock();
      const buffer = await load(name);
      if (!buffer) return;
      if (voices.length >= MAX_BOARD) {
        const oldest = voices.shift()!;
        oldest.voice.source.stop();
        lit(oldest.button);
      }
      const voice = play(buffer);
      if (!voice) return;
      const entry = { voice, button };
      voices.push(entry);
      lit(button);
      voice.done.then(() => {
        const i = voices.indexOf(entry);
        if (i >= 0) voices.splice(i, 1);
        lit(button);
      });
    });
  }
}
