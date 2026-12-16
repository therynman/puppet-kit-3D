import express from 'express';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, 'dist');
const MODELS = path.join(HERE, 'models');
const THREE_DIR = path.join(HERE, 'node_modules', 'three');
const GSAP_DIR = path.join(HERE, 'node_modules', 'gsap');
const PORT = Number(process.env.PORT) || 3000;

const app = express();

app.get('/models/manifest.json', (_req, res) => {
  try {
    const files = readdirSync(MODELS).filter((f) => f.endsWith('.glb') || f.endsWith('.gltf'));
    res.json({ files });
  } catch {
    res.json({ files: [] });
  }
});

app.use(
  '/models',
  express.static(MODELS, {
    maxAge: '1h',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.glb')) {
        res.setHeader('Content-Type', 'model/gltf-binary');
      } else if (filePath.endsWith('.gltf')) {
        res.setHeader('Content-Type', 'model/gltf+json');
      }
    },
  })
);

app.use('/vendor/three', express.static(THREE_DIR, { maxAge: '1h' }));
app.use('/vendor/gsap', express.static(GSAP_DIR, { maxAge: '1h' }));
app.use(express.static(DIST));

app.get('/', (_req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`3D Short server listening on http://0.0.0.0:${PORT}`);
});
