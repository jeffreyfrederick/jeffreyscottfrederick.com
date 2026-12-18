/**
 * The facts the /cartwave/ page uses beside its story: links, the release's
 * files, the sound clip and the not-affiliated notice. Facts come from
 * Cartwave's README.md and CHANGELOG.md.
 */
import { projects } from '../../data/projects';
import clipStudioWebm from './assets/audio/night-drive-studio.webm?url';
import clipStudioMp3 from './assets/audio/night-drive-studio.mp3?url';
import clipNesWebm from './assets/audio/night-drive-nes.webm?url';
import clipNesMp3 from './assets/audio/night-drive-nes.mp3?url';

const project = projects.find((p) => p.slug === 'cartwave');
if (!project?.repo) throw new Error('Cartwave needs its repo URL in src/data/projects.ts');
export const cartwave = project;

const repo = project.repo;
export const links = {
  repo,
  releases: `${repo}/releases`,
  /** The 1.0.0 release: its files and checksums. */
  release: `${repo}/releases/tag/v1.0.0`,
  changelog: `${repo}/blob/HEAD/CHANGELOG.md`,
  buildFromSource: `${repo}#build-from-source`,
  macosNote: `${repo}#macos-why-cartwave-isnt-notarized-by-apple-yet`,
};

/** The files of the 1.0.0 release on GitHub, named as the README names them. */
const download = (file: string) => ({
  file,
  href: `${repo}/releases/download/v1.0.0/${file}`,
  checksum: `${repo}/releases/download/v1.0.0/${file}.sha256`,
});
export const downloads = {
  linux: download('Cartwave-1.0.0-x86_64.AppImage'),
  macos: download('Cartwave-1.0.0-macos-arm64.zip'),
  windows: download('Cartwave-1.0.0-windows-x86_64.zip'),
};

/**
 * The sound clip: bars 9-16 of the example song "Night Drive", rendered by
 * Cartwave's own export on each side, both leveled to -16 LUFS (see
 * tools/cartwave/make-clip.sh). `peaks` is each clip's loudness in 90 steps,
 * on one shared scale (0-100), for the waveform.
 */
export const clip = {
  song: 'Night Drive',
  bars: '9–16',
  seconds: 15,
  sides: {
    studio: { label: 'Studio', webm: clipStudioWebm, mp3: clipStudioMp3, peaks: [69, 66, 64, 68, 60, 61, 63, 64, 67, 57, 69, 63, 60, 64, 69, 66, 57, 68, 56, 64, 65, 63, 66, 66, 68, 63, 61, 66, 66, 64, 63, 73, 65, 60, 65, 64, 62, 59, 66, 68, 61, 69, 64, 69, 73, 87, 63, 67, 63, 90, 84, 63, 66, 71, 81, 73, 70, 64, 68, 69, 74, 81, 73, 67, 94, 92, 84, 68, 61, 73, 62, 67, 97, 68, 64, 65, 85, 74, 72, 72, 73, 69, 62, 86, 73, 59, 68, 81, 45, 14] },
    nes: { label: 'NES', webm: clipNesWebm, mp3: clipNesMp3, peaks: [69, 67, 70, 74, 70, 68, 69, 70, 76, 70, 75, 72, 69, 75, 75, 70, 64, 79, 67, 74, 71, 67, 71, 66, 74, 72, 70, 73, 72, 70, 71, 76, 70, 71, 73, 71, 73, 66, 78, 68, 69, 76, 72, 74, 78, 88, 58, 60, 55, 86, 82, 58, 60, 68, 80, 64, 59, 57, 60, 61, 72, 81, 63, 65, 85, 100, 78, 57, 54, 62, 55, 59, 100, 61, 59, 59, 83, 61, 58, 57, 59, 57, 56, 80, 64, 59, 63, 74, 36, 12] },
  },
};

/** README, "Not affiliated", word for word. */
export const notAffiliated =
  'Cartwave is not affiliated with, endorsed or sponsored by Nintendo or any other console maker. Console names are used only to say what hardware a song plays on.';
