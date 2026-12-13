import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, 'dist');
const MODELS = path.join(HERE, 'models');
const PORT = Number(process.env.PORT) || 3000;

const app = express();

app.use(
  '/models',
  express.static(MODELS, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.glb')) {
        res.setHeader('Content-Type', 'model/gltf-binary');
      } else if (filePath.endsWith('.gltf')) {
        res.setHeader('Content-Type', 'model/gltf+json');
      }
    },
  })
);

app.use(express.static(DIST));

app.get('/', (_req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Kauwa 3D Cinema Theatre listening on http://0.0.0.0:${PORT}`);
});
