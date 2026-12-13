import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, 'dist');
const VOICE = path.resolve(HERE, '../../05_Audio/voice_polished.mp3');

const read = (relPath) => readFileSync(path.join(HERE, relPath), 'utf8');

function buildPage(shell, parts, libs, outFiles, includeVoice = false) {
  const body = read(shell);
  let scripts = '';

  if (includeVoice && existsSync(VOICE)) {
    const b64 = readFileSync(VOICE).toString('base64');
    scripts += `<script>window.VOICE_DATA_URL = "data:audio/mpeg;base64,${b64}";</script>\n`;
  }

  for (const lib of libs) {
    scripts += `<script>\n${read(lib)}\n</script>\n`;
  }

  const joinedParts = parts.map((p) => read(p)).join('\n');
  scripts += `<script>\n(function () {\n${joinedParts}\n})();\n</script>\n`;

  const html = `${body}\n${scripts}`;
  for (const out of outFiles) {
    const target = path.join(DIST, out);
    writeFileSync(target, html, 'utf8');
    console.log('wrote', path.relative(HERE, target));
  }
}

mkdirSync(DIST, { recursive: true });

buildPage(
  'player_shell.html',
  ['src/ref.js', 'src/story.js', 'src/sound_score.js', 'src/player.js'],
  ['lib/harness.js', 'lib/sound.js'],
  ['index.html', 'crow_shadow_play.html'],
  true
);

buildPage(
  'storyboard_shell.html',
  ['src/ref.js', 'src/story.js', 'src/storyboard_runner.js'],
  ['lib/harness.js'],
  ['storyboard.html'],
  false
);

buildPage(
  'vertical_shell.html',
  ['src/ref.js', 'src/story.js', 'src/sound_score.js', 'src/vertical.js', 'src/vertical_runner.js'],
  ['lib/harness.js', 'lib/sound.js'],
  ['crow_shadow_play_9x16.html'],
  false
);
