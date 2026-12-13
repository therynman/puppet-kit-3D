import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, 'dist');

const read = (relPath) => readFileSync(path.join(HERE, relPath), 'utf8');

function buildVerticalShort(shellPath, storyPath, outFiles) {
  const shell = read(shellPath);
  const story = read(storyPath);
  const html = `${shell}\n<script type="module">\n${story}\n</script>\n`;

  for (const out of outFiles) {
    const target = path.join(DIST, out);
    writeFileSync(target, html, 'utf8');
    console.log('wrote', path.relative(HERE, target));
  }
}

mkdirSync(DIST, { recursive: true });

buildVerticalShort('vertical_shell.html', 'src/story.js', [
  'index.html',
  'vertical_shell.html',
  'crow_shadow_play_9x16.html',
]);
