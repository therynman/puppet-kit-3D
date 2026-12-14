import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import gsap from 'gsap';

const DURATION = 108.0; // 1 minute 48 seconds
const WIDTH = 1080;
const HEIGHT = 1920;
const TAU = Math.PI * 2;

// Pre-allocated math helpers (zero GC inside per-frame loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _e1 = new THREE.Euler();
const _obj = new THREE.Object3D();
const _col1 = new THREE.Color();
const _col2 = new THREE.Color();

// ---------- 1. Software WebGL Guard, Renderer & Environment ----------
const isSoftwareGl = (() => {
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param) || '');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

const canvas = document.getElementById('cv');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isSoftwareGl,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

if (!isSoftwareGl) {
  RectAreaLightUniformsLib.init();
}

const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09101d);
scene.fog = new THREE.FogExp2(0x0c1424, 0.0085);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.08, 320);
camera.position.set(0, 1.85, 8.2);

// ---------- 2. High-Contrast Zack D. Films Lighting Rig ----------
const hemiLight = new THREE.HemisphereLight(0x7fb4eb, 0x161b24, 0.42);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.65);
keyLight.position.set(12, 20, 14);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 80;
keyLight.shadow.camera.left = -12;
keyLight.shadow.camera.right = 12;
keyLight.shadow.camera.top = 12;
keyLight.shadow.camera.bottom = -12;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.02;
keyLight.shadow.radius = 2.0;
scene.add(keyLight);
scene.add(keyLight.target);

const rimLight = new THREE.DirectionalLight(0x4f9cf9, 0.72);
rimLight.position.set(-14, 10, -14);
scene.add(rimLight);

const heroSpot = new THREE.SpotLight(0xffdca0, 0, 22, Math.PI / 4.8, 0.55, 1.4);
heroSpot.castShadow = false;
scene.add(heroSpot);
scene.add(heroSpot.target);

const coldSpot = new THREE.SpotLight(0x60a5fa, 0, 26, Math.PI / 4.0, 0.6, 1.35);
coldSpot.castShadow = false;
scene.add(coldSpot);
scene.add(coldSpot.target);

const accentPoint = new THREE.PointLight(0xffb74d, 0, 14, 1.5);
scene.add(accentPoint);

// ---------- 3. Procedural Canvas Textures (Color Space + Max Anisotropy) ----------
function makeTex(w, h, drawFn, rx = 1, ry = 1, isColor = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = MAX_ANISO;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TEX = {
  marbleDark: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#141923';
    c.fillRect(0, 0, w, h);
    let seed = 104;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 36; i++) {
      c.strokeStyle = i % 3 === 0 ? `rgba(218, 178, 105, ${0.14 + rnd() * 0.14})` : `rgba(148, 163, 184, ${0.09 + rnd() * 0.14})`;
      c.lineWidth = 1 + rnd() * 2.5;
      c.beginPath();
      let x = rnd() * w, y = 0;
      c.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += (rnd() - 0.48) * 76;
        y += h / 10;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.strokeStyle = 'rgba(255,255,255,0.06)';
    c.lineWidth = 2;
    for (let g = 0; g <= 4; g++) {
      const p = (g / 4) * w;
      c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke();
      c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
    }
  }, 4, 4, true),

  marbleLight: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#d8d3c8';
    c.fillRect(0, 0, w, h);
    let seed = 319;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 28; i++) {
      c.strokeStyle = `rgba(92, 98, 110, ${0.12 + rnd() * 0.16})`;
      c.lineWidth = 1 + rnd() * 3.0;
      c.beginPath();
      let x = rnd() * w, y = 0;
      c.moveTo(x, y);
      for (let s = 0; s < 9; s++) {
        x += (rnd() - 0.5) * 84;
        y += h / 9;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  }, 3, 3, true),

  concrete: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#474e58';
    c.fillRect(0, 0, w, h);
    let seed = 882;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2400; i++) {
      const v = 54 + Math.floor(rnd() * 36);
      c.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 4);
    }
    // Brutalist formwork seams & tie-rod holes
    c.strokeStyle = 'rgba(20, 24, 30, 0.42)';
    c.lineWidth = 3;
    for (let y = 128; y < h; y += 128) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }
    for (let x = 128; x < w; x += 128) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
    }
    c.fillStyle = 'rgba(15, 20, 26, 0.65)';
    for (let y = 64; y < h; y += 128) {
      for (let x = 64; x < w; x += 128) {
        c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.fill();
      }
    }
  }, 2, 2, true),

  asphalt: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#181c24';
    c.fillRect(0, 0, w, h);
    let seed = 555;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 3200; i++) {
      const v = 18 + Math.floor(rnd() * 32);
      c.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      c.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, 6, 6, true),

  runway: makeTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#161a22';
    c.fillRect(0, 0, w, h);
    let seed = 411;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2400; i++) {
      const v = 22 + Math.floor(rnd() * 24);
      c.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
      c.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    // Edge taxi stripes & center dashes
    c.fillStyle = '#e2e8f0';
    c.fillRect(0, 14, w, 6);
    c.fillRect(0, h - 20, w, 6);
    for (let x = 24; x < w; x += 110) {
      c.fillRect(x, h * 0.5 - 5, 64, 10);
    }
    c.fillStyle = 'rgba(10, 12, 16, 0.45)';
    c.fillRect(140, h * 0.36, 260, 18);
    c.fillRect(140, h * 0.56, 260, 18);
  }, 2, 1, true),

  wood: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#b48752';
    c.fillRect(0, 0, w, h);
    let seed = 701;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < h; y += 3) {
      const shade = 148 + Math.floor(rnd() * 44);
      c.fillStyle = `rgb(${shade},${Math.floor(shade * 0.72)},${Math.floor(shade * 0.42)})`;
      c.fillRect(0, y, w, 3);
    }
    c.strokeStyle = 'rgba(65, 38, 16, 0.36)';
    c.lineWidth = 2;
    for (let p = 64; p < h; p += 64) {
      c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
    }
  }, 1, 1, true),

  stripe: makeTex(256, 64, (c, w, h) => {
    c.fillStyle = '#facc15';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#111827';
    for (let x = -64; x < w + 64; x += 48) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 24, 0);
      c.lineTo(x + 48, h);
      c.lineTo(x + 24, h);
      c.closePath();
      c.fill();
    }
  }, 2, 1, true),

  ledgerPage: makeTex(512, 640, (c, w, h) => {
    c.fillStyle = '#f7f1e1';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1e293b';
    c.fillRect(36, 42, w - 72, 14);
    c.fillStyle = '#64748b';
    c.fillRect(36, 72, 180, 7);
    c.strokeStyle = 'rgba(71, 85, 105, 0.28)';
    c.lineWidth = 2;
    for (let y = 120; y < h - 70; y += 32) {
      c.beginPath(); c.moveTo(36, y); c.lineTo(w - 36, y); c.stroke();
    }
    c.fillStyle = '#334155';
    for (let y = 128; y < h - 100; y += 32) {
      c.fillRect(42, y, 160 + ((y * 37) % 140), 7);
      c.fillRect(w - 130, y, 78, 7);
    }
    c.fillStyle = '#b91c1c';
    c.fillRect(36, h - 78, w - 72, 10);
  }, 1, 1, true),

  plaque10K: makeTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#451a03');
    g.addColorStop(1, '#1c0f06');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d97706';
    c.lineWidth = 10;
    c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = '#fcd34d';
    c.font = 'bold 118px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('$10K', w / 2, h / 2 + 4);
  }, 1, 1, true),

  plaque10M: makeTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#92400e');
    g.addColorStop(0.5, '#d97706');
    g.addColorStop(1, '#78350f');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fef3c7';
    c.lineWidth = 10;
    c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = '#ffffff';
    c.font = 'bold 118px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('$10M', w / 2, h / 2 + 4);
  }, 1, 1, true),

  coneAlpha: makeTex(128, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 1, 1, false),

  contactShadow: makeTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 1, 1, false),
};

function makeContactShadow(rx, rz, y = 0.012, opacity = 0.72) {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: TEX.contactShadow,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y;
  return m;
}

function makeLightCone(topR, botR, height, color, opacity = 0.05) {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 24, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color,
    alphaMap: TEX.coneAlpha,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = -height * 0.5;
  return m;
}

// ---------- 4. Atmospheric Twilight/Night Sky Dome ----------
const skyUniforms = {
  uTop: { value: new THREE.Color(0x060b16) },
  uBot: { value: new THREE.Color(0x1f2d45) },
  uSunDir: { value: new THREE.Vector3(-0.5, 0.16, -0.85).normalize() },
};
const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(220, 32, 20),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop, uBot, uSunDir;
      varying vec3 vPos;
      void main() {
        vec3 d = normalize(vPos);
        float h = clamp(d.y * 1.35 + 0.05, 0.0, 1.0);
        vec3 col = mix(uBot, uTop, smoothstep(0.0, 0.85, h));
        float horizonGlow = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(0.42, 0.24, 0.12) * pow(horizonGlow, 10.0) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(skyMesh);

// ---------- 5. Strict Grounding & Normalization Helper + Character Secondary Motion ----------
const gltfLoader = new GLTFLoader();
const gltfPromiseCache = new Map();

async function fetchManifest() {
  try {
    const res = await fetch('/models/manifest.json');
    if (!res.ok) return new Set();
    const data = await res.json();
    return new Set(data.files || []);
  } catch {
    return new Set();
  }
}

function fetchGLTF(url) {
  if (!gltfPromiseCache.has(url)) {
    gltfPromiseCache.set(
      url,
      new Promise((resolve, reject) => {
        gltfLoader.load(url, resolve, undefined, reject);
      })
    );
  }
  return gltfPromiseCache.get(url);
}

async function loadNormalizedGLB(url, targetHeight, preRotEuler = null, scaleByHeight = false) {
  const gltf = await fetchGLTF(url);
  const modelScene = SkeletonUtils.clone(gltf.scene);

  modelScene.traverse((node) => {
    if (node.isSkinnedMesh) node.frustumCulled = false;
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          m.envMapIntensity = 0.72;
        });
      }
    }
  });

  const animations = gltf.animations || [];
  let mixer = null;
  let clipDuration = 0;
  if (animations.length > 0) {
    mixer = new THREE.AnimationMixer(modelScene);
    const clip = animations[0];
    clipDuration = clip.duration || 0;
    mixer.clipAction(clip).play();
    mixer.setTime(0);
  }

  const preGroup = new THREE.Group();
  preGroup.add(modelScene);
  if (preRotEuler) {
    modelScene.rotation.copy(preRotEuler);
  }
  preGroup.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(preGroup);
  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);

  const refDim = scaleByHeight ? size.y : Math.max(size.x, size.y, size.z);
  const safeDim = Number.isFinite(refDim) && refDim > 0.0001 ? refDim : 1;
  const scale = targetHeight / safeDim;

  const wrapper = new THREE.Group();
  preGroup.scale.setScalar(scale);
  preGroup.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(preGroup);
  wrapper.updateMatrixWorld(true);

  const worldBox = new THREE.Box3().setFromObject(wrapper);
  const worldSize = new THREE.Vector3();
  worldBox.getSize(worldSize);

  const bones = [];
  modelScene.traverse((n) => {
    if (n.isBone) {
      n.userData.restQuat = n.quaternion.clone();
      bones.push(n);
    }
  });
  const findBone = (substr) => bones.find((b) => b.name.includes(substr)) || null;

  return {
    wrapper,
    modelScene,
    mixer,
    clipDuration,
    size: worldSize,
    scale,
    findBone,
  };
}

function createCharacterRig(asset, baseYaw = 0) {
  return {
    asset,
    mixer: asset.mixer,
    clipDuration: asset.clipDuration,
    baseYaw,
    headBone: asset.findBone('ORG-head') || asset.findBone('Bip01_Head1'),
  };
}

function animateCharacter(rig, t, phase = 0, lookYaw = 0, swayAmp = 0.014) {
  if (!rig || !rig.asset) return;
  if (rig.mixer && rig.clipDuration > 0.01) {
    const localT = (((t + phase) % rig.clipDuration) + rig.clipDuration) % rig.clipDuration;
    rig.mixer.setTime(localT);
  } else {
    const b = Math.sin(t * 2.1 + phase) * 0.018;
    rig.asset.modelScene.scale.set(1 + b, 1 - b * 0.5, 1 + b);
  }
  rig.asset.wrapper.rotation.y = rig.baseYaw + lookYaw + Math.sin(t * 0.85 + phase) * 0.045;
  rig.asset.wrapper.rotation.z = Math.sin(t * 1.15 + phase) * swayAmp;
}

// ---------- 6. Composite Procedural Props & Fallbacks (3–12 Part Groups) ----------
function createOpenArtCrate(paintingClone, width = 1.45, height = 1.65, depth = 0.56) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.84, metalness: 0.04 });
  const trimWoodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xd6b07c, roughness: 0.78 });
  const foamMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.94 });
  const steelBracketMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });

  // Grounded timber pallet skids (base flush at y = 0.0)
  for (const sx of [-width * 0.36, 0, width * 0.36]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, depth), trimWoodMat);
    skid.position.set(sx, 0.04, 0);
    skid.castShadow = true;
    skid.receiveShadow = true;
    g.add(skid);
  }

  // Crate box body starting cleanly at y = 0.08
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, depth), woodMat);
  basePlate.position.y = 0.105;
  basePlate.receiveShadow = true;
  g.add(basePlate);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height - 0.12, 0.05), woodMat);
  backWall.position.set(0, 0.12 + (height - 0.12) * 0.5, -depth * 0.5 + 0.025);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);

  const topLid = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, depth), woodMat);
  topLid.position.set(0, height - 0.025, 0);
  topLid.castShadow = true;
  g.add(topLid);

  for (const sx of [-width * 0.5 + 0.03, width * 0.5 - 0.03]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, height - 0.12, depth), woodMat);
    sideWall.position.set(sx, 0.12 + (height - 0.12) * 0.5, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    g.add(sideWall);

    // Steel corner brackets
    for (const by of [0.16, height - 0.08]) {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.14), steelBracketMat);
      brk.position.set(sx, by, depth * 0.5 - 0.05);
      g.add(brk);
    }
  }

  // Charcoal foam lining & timber cradle inside
  const foamPad = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.06, depth - 0.12), foamMat);
  foamPad.position.set(0, 0.16, -0.02);
  g.add(foamPad);

  if (paintingClone) {
    paintingClone.position.set(0, 0.22, -0.04);
    g.add(paintingClone);
  }

  // Animated hinged front timber gate panel (pivots open from left edge)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-width * 0.5 + 0.03, 0.12, depth * 0.5 - 0.025);

  const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, height - 0.17, 0.045), trimWoodMat);
  frontDoor.position.set((width - 0.06) * 0.5, (height - 0.17) * 0.5, 0);
  frontDoor.castShadow = true;
  frontDoor.receiveShadow = true;
  doorPivot.add(frontDoor);

  for (const ry of [0.22, height * 0.5 - 0.12, height - 0.34]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.11, 0.07), woodMat);
    slat.position.set((width - 0.06) * 0.5, ry, 0.02);
    doorPivot.add(slat);
  }
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.06), steelBracketMat);
  latch.position.set(width - 0.12, (height - 0.17) * 0.5, 0.03);
  doorPivot.add(latch);

  g.add(doorPivot);
  return { group: g, doorPivot };
}

function createFreeportBunkerFallback(targetHeight = 4.2) {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9, metalness: 0.05 });
  const darkConcreteMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0x333a44, roughness: 0.94 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.34 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });

  const W = 7.4, H = targetHeight, D = 5.4;

  // Heavy concrete plinth foundation (base at y = 0)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.24, D + 0.5), darkConcreteMat);
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Dark concrete floor interior (so X-ray reveal shows a finished vault interior!)
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.06, D - 0.3), darkConcreteMat);
  interiorFloor.position.y = 0.27;
  interiorFloor.receiveShadow = true;
  g.add(interiorFloor);

  // Rear, left, right, and roof poured-concrete slabs (always opaque)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.24, 0.32), concreteMat);
  backWall.position.set(0, 0.24 + (H - 0.24) * 0.5, -D * 0.5 + 0.16);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);

  for (const sx of [-W * 0.5 + 0.16, W * 0.5 - 0.16]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, H - 0.24, D), concreteMat);
    sideWall.position.set(sx, 0.24 + (H - 0.24) * 0.5, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    g.add(sideWall);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.28, D + 0.24), darkConcreteMat);
  roof.position.set(0, H - 0.14, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Rooftop industrial HVAC chillers & steel parapet vents
  for (const hx of [-2.0, 0.4, 2.2]) {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.2), steelMat);
    hvac.position.set(hx, H + 0.27, -0.6);
    hvac.castShadow = true;
    g.add(hvac);
  }

  // Front windowless armored concrete wall + shutter bay (separate X-ray cutaway material!)
  const frontMat = new THREE.MeshStandardMaterial({
    map: TEX.concrete,
    roughness: 0.88,
    metalness: 0.06,
    transparent: false,
    opacity: 1.0,
  });
  const frontBayMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.38,
    transparent: false,
    opacity: 1.0,
  });

  const frontGroup = new THREE.Group();
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W - 0.32, H - 0.34, 0.3), frontMat);
  frontWall.position.set(0, 0.24 + (H - 0.34) * 0.5, D * 0.5 - 0.15);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  frontGroup.add(frontWall);

  // Buttress pilasters + sealed armored cargo door on front facade
  for (const bx of [-2.8, -1.0, 1.0, 2.8]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.32, H - 0.26, 0.22), frontMat);
    pilaster.position.set(bx, 0.24 + (H - 0.26) * 0.5, D * 0.5 + 0.05);
    pilaster.castShadow = true;
    frontGroup.add(pilaster);
  }
  const armoredBay = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.55, 0.14), frontBayMat);
  armoredBay.position.set(0, 1.52, D * 0.5 + 0.04);
  frontGroup.add(armoredBay);

  for (const lx of [-2.1, 2.1]) {
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.18), steelMat);
    sconce.position.set(lx, 3.25, D * 0.5 + 0.08);
    frontGroup.add(sconce);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.08), beaconMat);
    bulb.position.set(lx, 3.18, D * 0.5 + 0.11);
    frontGroup.add(bulb);
  }

  g.add(frontGroup);
  return { group: g, frontWallMats: [frontMat, frontBayMat], frontGroup };
}

function createAtmMachineFallback(targetHeight = 2.0) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.32 });
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.18, clearcoat: 0.4 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const cashSlotMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.8 });
  const accentMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  // Plinth base (y = 0)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.85), bodyMat);
  base.position.y = 0.07;
  base.castShadow = true;
  g.add(base);

  // Lower armored safe vault cabinet
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.96, 0.76), bodyMat);
  lower.position.y = 0.62;
  lower.castShadow = true;
  g.add(lower);

  // Slanted brushed-steel console face & glowing terminal display
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.66), steelMat);
  upper.position.set(0, 1.46, -0.04);
  upper.castShadow = true;
  g.add(upper);

  const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.06), bodyMat);
  screenBezel.position.set(0, 1.48, 0.30);
  g.add(screenBezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.32), screenMat);
  screen.position.set(0, 1.48, 0.335);
  g.add(screen);

  // Illuminated top hood & status bar
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.78), bodyMat);
  hood.position.set(0, 1.92, 0.02);
  g.add(hood);
  const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.045, 0.04), accentMat);
  statusLed.position.set(0, 1.88, 0.41);
  g.add(statusLed);

  // Cash dispenser chute & keypad shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.24), steelMat);
  shelf.position.set(0, 1.12, 0.38);
  g.add(shelf);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.08), cashSlotMat);
  slot.position.set(0, 0.95, 0.38);
  g.add(slot);

  g.scale.setScalar(targetHeight / 2.0);
  return g;
}

function createLaserScannerArch() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
  const brassTrimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.22 });
  const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const greenBeaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  for (const sx of [-0.66, 0.66]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.25, 0.22), steelMat);
    col.position.set(sx, 1.125, 0);
    col.castShadow = true;
    g.add(col);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.32), brassTrimMat);
    foot.position.set(sx, 0.04, 0);
    g.add(foot);
  }
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.26), steelMat);
  crossbar.position.set(0, 2.25, 0);
  g.add(crossbar);

  const statusBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.06), redBeaconMat);
  statusBar.position.set(0, 2.25, 0.14);
  g.add(statusBar);

  const laserSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 0.045),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  laserSheet.position.set(0, 2.02, 0.08);
  laserSheet.visible = false;
  g.add(laserSheet);

  return { group: g, statusBar, redBeaconMat, greenBeaconMat, laserSheet };
}

function createVaultDoorAssembly() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.86, roughness: 0.32 });
  const steelDoorMat = new THREE.MeshPhysicalMaterial({ color: 0x64748b, metalness: 0.92, roughness: 0.24, clearcoat: 0.3 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.22 });

  // Outer armored wall portal (left, right, top lintel leaving central 2.8m opening)
  for (const sx of [-2.15, 2.15]) {
    const wallSide = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.8, 0.5), frameMat);
    wallSide.position.set(sx, 1.9, 0);
    wallSide.castShadow = true;
    wallSide.receiveShadow = true;
    g.add(wallSide);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.9, 0.5), frameMat);
  lintel.position.set(0, 3.35, 0);
  g.add(lintel);

  // Heavy steel hinge pivot on left side (x = -1.4)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.4, 0, 0.26);

  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 0.26), steelDoorMat);
  doorSlab.position.set(1.4, 1.45, -0.13);
  doorSlab.castShadow = true;
  doorSlab.receiveShadow = true;
  doorPivot.add(doorSlab);

  for (const hy of [0.55, 2.35]) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12), brassMat);
    hinge.position.set(0.04, hy, 0.02);
    doorPivot.add(hinge);
  }

  // Multi-spoke locking wheel mounted on door front
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(1.4, 1.45, 0.05);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 10, 28), brassMat);
  wheelGroup.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 16), brassMat);
  hub.rotation.x = Math.PI / 2;
  wheelGroup.add(hub);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8), brassMat);
    spoke.rotation.z = (s / 3) * Math.PI;
    wheelGroup.add(spoke);
  }
  doorPivot.add(wheelGroup);
  g.add(doorPivot);

  return { group: g, doorPivot, wheelGroup };
}

function createMagnifyingGlass() {
  const g = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.92, roughness: 0.2 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.65 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.38,
    roughness: 0.06,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 12, 32), brassMat);
  g.add(ring);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.015, 24), lensMat);
  lens.rotation.x = Math.PI / 2;
  g.add(lens);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.34, 12), handleMat);
  handle.position.set(0, -0.34, 0);
  g.add(handle);
  return g;
}

function createTaxLedger(includeStamp = true) {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 });
  const pageMat = new THREE.MeshStandardMaterial({ map: TEX.ledgerPage, roughness: 0.85 });

  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.58), coverMat);
  cover.position.y = 0.015;
  cover.castShadow = true;
  g.add(cover);

  for (const px of [-0.21, 0.21]) {
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.028, 0.52), pageMat);
    page.position.set(px, 0.044, 0);
    page.castShadow = true;
    g.add(page);
  }

  // Red circular seal stamp mark on right page
  const stampMark = new THREE.Mesh(
    new THREE.RingGeometry(0.065, 0.11, 24),
    new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide })
  );
  stampMark.rotation.x = -Math.PI / 2;
  stampMark.position.set(0.24, 0.061, 0.1);
  stampMark.scale.setScalar(0.001);
  stampMark.visible = false;
  g.add(stampMark);

  let stamper = null;
  if (includeStamp) {
    stamper = new THREE.Group();
    stamper.position.set(0.24, 0.36, 0.1);
    const stampBrass = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.92, roughness: 0.2 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.16, 16), coverMat);
    grip.position.y = 0.12;
    stamper.add(grip);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 20), stampBrass);
    pad.position.y = 0.022;
    pad.castShadow = true;
    stamper.add(pad);
    g.add(stamper);
  }
  return { group: g, stampMark, stamper };
}

function createMechanicalFlipPlaque() {
  const g = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.92, roughness: 0.2 });
  const standMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });

  // Heavy weighted desk stand (base flush at y = 0)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.42), standMat);
  base.position.y = 0.03;
  base.castShadow = true;
  g.add(base);

  for (const sx of [-0.38, 0.38]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.44, 12), brassMat);
    post.position.set(sx, 0.26, 0);
    g.add(post);
  }

  // Flipping mechanical card axle at y = 0.32
  const flipAxle = new THREE.Group();
  flipAxle.position.set(0, 0.32, 0);

  const cardBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.04), brassMat);
  cardBody.castShadow = true;
  flipAxle.add(cardBody);

  const face10K = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.30),
    new THREE.MeshBasicMaterial({ map: TEX.plaque10K })
  );
  face10K.position.z = 0.022;
  flipAxle.add(face10K);

  const face10M = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.30),
    new THREE.MeshBasicMaterial({ map: TEX.plaque10M })
  );
  face10M.position.z = -0.022;
  face10M.rotation.y = Math.PI;
  flipAxle.add(face10M);

  g.add(flipAxle);
  return { group: g, flipAxle };
}

function createTaxBarrierGate(chevronCount = 1) {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });
  const redLaserMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.82 });
  const shieldGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.24,
    roughness: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Heavy wheeled base + armored crimson gate arch
  const skid = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.9), steelMat);
  skid.position.y = 0.06;
  skid.castShadow = true;
  g.add(skid);

  for (const sz of [-0.82, 0.82]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, 0.16), steelMat);
    post.position.set(0, 1.12, sz);
    post.castShadow = true;
    g.add(post);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 1.9), steelMat);
  topBeam.position.set(0, 2.24, 0);
  g.add(topBeam);

  const glassWall = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 2.02), shieldGlassMat);
  glassWall.rotation.y = Math.PI / 2;
  glassWall.position.set(0, 1.15, 0);
  g.add(glassWall);

  for (let c = 0; c < chevronCount; c++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.48), redLaserMat);
    bar.position.set(-0.04, 0.68 + c * 0.48, 0);
    g.add(bar);
  }
  return g;
}

function createCustomsBarrierGate() {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 });
  const armMat = new THREE.MeshStandardMaterial({ map: TEX.stripe, roughness: 0.45 });
  const redLamp = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.05, 0.44), boxMat);
  motor.position.y = 0.525;
  motor.castShadow = true;
  g.add(motor);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 12), redLamp);
  beacon.position.y = 1.1;
  g.add(beacon);

  const armPivot = new THREE.Group();
  armPivot.position.set(0, 0.88, 0.24);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.11, 0.08), armMat);
  arm.position.x = 1.9;
  arm.castShadow = true;
  armPivot.add(arm);
  g.add(armPivot);

  return { group: g, armPivot };
}

// ---------- 7. World Construction (7 Distinct Grounded Sets) ----------
const POS = {
  lobby: new THREE.Vector3(0, 0, 0),
  airport: new THREE.Vector3(80, 0, 0),
  vault: new THREE.Vector3(180, 0, 0),
  transit: new THREE.Vector3(260, 0, 0),
  appraisal: new THREE.Vector3(340, 0, 0),
  museum: new THREE.Vector3(420, 0, 0),
};

const WORLD = {
  ready: false,
  lobbyGroup: new THREE.Group(),
  lobbyBillionaire: null,
  lobbyPaintingGroup: null,
  taxLaserArch: null,
  lobbyTaxPile: null,
  lobbyTaxStacks: [],
  lobbyTaxSeal: null,
  lobbyDustMotes: null,
  lobbyDustSeeds: [],
  taxDissolveParticles: null,
  taxDissolveSeeds: [],

  airportGroup: new THREE.Group(),
  airplane: null,
  bunker: null,
  atmMachine: null,
  atmStreamBundles: [],
  guards: [],
  billionaireEnd: null,

  vaultGroup: new THREE.Group(),
  vaultDoor: null,
  vaultOpenCrates: [],
  vaultMotes: null,
  vaultMoteSeeds: [],

  transitGroup: new THREE.Group(),
  transitShield: null,
  transitBarriers: [],
  transitSparks: null,
  transitSparkSeeds: [],

  appraisalGroup: new THREE.Group(),
  appraisalCrate: null,
  appraiser: null,
  magGlass: null,
  appraisalLedger: null,
  flipPlaque: null,

  museumGroup: new THREE.Group(),
  museumCrate: null,
  museumLedger: null,
  govTaxStacks: [],
  govTaxGroup: null,
  billionaireVaultStacks: [],
  museumDust: null,
  museumDustSeeds: [],
};

async function initWorld() {
  const available = await fetchManifest();
  const tryLoad = async (filename, targetHeight, preRot = null, scaleByHeight = false) => {
    if (!available.has(filename)) return null;
    try {
      return await loadNormalizedGLB(`/models/${filename}`, targetHeight, preRot, scaleByHeight);
    } catch (err) {
      console.warn(`Failed loading ${filename}:`, err);
      return null;
    }
  };

  const [
    buildingLobbyAsset,
    buildingMuseumAsset,
    buildingCityAsset,
    bunkerAsset,
    airplaneAsset,
    airplaneTransitAsset,
    paintingAsset,
    crateAsset,
    moneyAsset,
    atmAsset,
    lobbyBillionaireAsset,
    appraiserAsset,
    guard1Asset,
    guard2Asset,
    billionaireAsset,
  ] = await Promise.all([
    tryLoad('building.glb', 5.0),
    tryLoad('building.glb', 5.0),
    tryLoad('building.glb', 5.0),
    tryLoad('old_industrial_building.glb', 4.2),
    tryLoad('airplane.glb', 1.4, new THREE.Euler(-Math.PI / 2, 0, 0), true),
    tryLoad('airplane.glb', 0.85, new THREE.Euler(-Math.PI / 2, 0, 0), true),
    tryLoad('painting_frame.glb', 1.6, new THREE.Euler(Math.PI / 2, 0, 0)),
    tryLoad('shipping_crate.glb', 1.8),
    tryLoad('money_stack.glb', 0.35),
    tryLoad('atm_machine.glb', 2.0),
    tryLoad('chobby_bun.glb', 1.75),
    tryLoad('chobby_bun.glb', 1.75),
    tryLoad('chobby_bun.glb', 1.75),
    tryLoad('chobby_bun.glb', 1.75),
    tryLoad('chobby_bun.glb', 1.75),
  ]);

  const moneyTemplate = moneyAsset
    ? moneyAsset.wrapper
    : (() => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.1, 0.35),
          new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 })
        );
        m.position.y = 0.05;
        const g = new THREE.Group();
        g.add(m);
        return g;
      })();

  const cloneMoney = (s = 1) => {
    const m = moneyTemplate.clone(true);
    m.scale.setScalar(s);
    return m;
  };

  const clonePainting = (s = 1) => {
    if (!paintingAsset) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 0.08), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
      f.position.y = 0.75;
      const g = new THREE.Group();
      g.add(f);
      return g;
    }
    const p = paintingAsset.wrapper.clone(true);
    p.scale.setScalar(s);
    return p;
  };

  const cloneCrate = (s = 1) => {
    if (!crateAsset) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 1.4), new THREE.MeshStandardMaterial({ map: TEX.wood }));
      c.position.y = 0.9;
      const g = new THREE.Group();
      g.add(c);
      return g;
    }
    const c = crateAsset.wrapper.clone(true);
    c.scale.setScalar(s);
    return c;
  };

  // =========================================================================
  // SHOT 1: LUXURY CORPORATE MARBLE LOBBY & $5B PAINTING HOOK (POS.lobby)
  // =========================================================================
  WORLD.lobbyGroup.position.copy(POS.lobby);
  const darkMarbleMat = new THREE.MeshPhysicalMaterial({ map: TEX.marbleDark, roughness: 0.22, metalness: 0.12, clearcoat: 0.58 });
  const lightMarbleMat = new THREE.MeshStandardMaterial({ map: TEX.marbleLight, roughness: 0.35, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 });

  const lobbyFloor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.2, 20), darkMarbleMat);
  lobbyFloor.position.set(0, -0.1, 2.0);
  lobbyFloor.receiveShadow = true;
  WORLD.lobbyGroup.add(lobbyFloor);

  // Central marble gallery pier flanked by floor-to-ceiling tinted glass atrium bays
  const lobbyCenterPier = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.2, 0.3), lightMarbleMat);
  lobbyCenterPier.position.set(0, 2.6, -4.6);
  lobbyCenterPier.receiveShadow = true;
  WORLD.lobbyGroup.add(lobbyCenterPier);

  const atriumGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    depthWrite: false,
  });
  for (const sx of [-3.1, 3.1]) {
    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.9), atriumGlassMat);
    glassPane.position.set(sx, 2.55, -4.6);
    WORLD.lobbyGroup.add(glassPane);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.1, 0.22), brassMat);
    mullion.position.set(sx, 2.55, -4.6);
    WORLD.lobbyGroup.add(mullion);
  }
  const lobbyHeaderBeam = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 0.35), darkMarbleMat);
  lobbyHeaderBeam.position.set(0, 4.95, -4.6);
  WORLD.lobbyGroup.add(lobbyHeaderBeam);

  for (const sx of [-4.4, 4.4]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 18), darkMarbleMat);
    sideWall.position.set(sx, 2.6, 2.0);
    sideWall.receiveShadow = true;
    WORLD.lobbyGroup.add(sideWall);
    // Fluted marble pilasters + warm brass wall sconces along corridor
    for (let pz = -3.0; pz <= 7.0; pz += 2.5) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 5.0, 14), lightMarbleMat);
      col.position.set(sx * 0.92, 2.5, pz);
      col.castShadow = true;
      WORLD.lobbyGroup.add(col);

      const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.14), brassMat);
      sconce.position.set(sx * 0.88, 2.8, pz);
      WORLD.lobbyGroup.add(sconce);
      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.22, 0.10),
        new THREE.MeshBasicMaterial({ color: 0xffdf9a })
      );
      glow.position.set(sx * 0.86, 2.8, pz);
      WORLD.lobbyGroup.add(glow);
    }
  }

  // Open coffered ceiling ribs (castShadow=false so overhead keyLight illuminates the marble corridor)
  const coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe2a6 });
  for (let cz = -3.5; cz <= 6.5; cz += 2.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.26, 0.36), darkMarbleMat);
    beam.position.set(0, 5.05, cz);
    beam.castShadow = false;
    WORLD.lobbyGroup.add(beam);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, 0.12), coveGlowMat);
    strip.position.set(0, 4.90, cz);
    WORLD.lobbyGroup.add(strip);
  }

  if (buildingLobbyAsset) {
    buildingLobbyAsset.wrapper.position.set(2.8, 0, -7.8);
    WORLD.lobbyGroup.add(buildingLobbyAsset.wrapper);
  }

  // Towering stacks of $5B profit on illuminated marble-and-brass display pedestals
  for (let side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const px = side * 1.48;
      const pz = 5.2 - row * 2.4;
      const plinthH = 0.44 + row * 0.08;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.84, plinthH, 0.84), darkMarbleMat);
      plinth.position.set(px, plinthH * 0.5, pz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      WORLD.lobbyGroup.add(plinth);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.045, 0.88), brassMat);
      trim.position.set(px, plinthH + 0.022, pz);
      WORLD.lobbyGroup.add(trim);

      const bundleCount = 12 + row * 4;
      for (let st = 0; st < bundleCount; st++) {
        const b = cloneMoney(1.26);
        b.position.set(
          px + (st % 2 - 0.5) * 0.22,
          plinthH + 0.045 + Math.floor(st / 2) * 0.105,
          pz + ((Math.floor(st / 2) % 2) - 0.5) * 0.12
        );
        b.rotation.y = (st * 0.31) % 0.65 - 0.3;
        WORLD.lobbyGroup.add(b);
      }
    }
  }

  // Centerpiece Luxury Stage Credenza (y = 0.72 top, generous depth for Z-glide into arch)
  const credenza = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 1.75), darkMarbleMat);
  credenza.position.set(0, 0.36, -3.55);
  credenza.castShadow = true;
  credenza.receiveShadow = true;
  WORLD.lobbyGroup.add(credenza);
  const credenzaTrim = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.04, 1.79), brassMat);
  credenzaTrim.position.set(0, 0.72, -3.55);
  WORLD.lobbyGroup.add(credenzaTrim);

  // Tax Scanner Arch on Left-Center of stage (x = -0.52, y = 0.74, z = -3.85)
  WORLD.taxLaserArch = createLaserScannerArch();
  WORLD.taxLaserArch.group.position.set(-0.52, 0.74, -3.85);
  WORLD.lobbyGroup.add(WORLD.taxLaserArch.group);

  // Masterpiece Painting on Brass Gallery Easel that slides straight back into the Scanner Arch
  WORLD.lobbyPaintingGroup = new THREE.Group();
  WORLD.lobbyPaintingGroup.position.set(-0.52, 0.74, -2.92);
  const easelBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.34), brassMat);
  easelBase.position.y = 0.06;
  easelBase.castShadow = true;
  WORLD.lobbyPaintingGroup.add(easelBase);
  const heroPainting = clonePainting(0.76);
  heroPainting.position.set(0, 0.12, 0);
  WORLD.lobbyPaintingGroup.add(heroPainting);
  WORLD.lobbyGroup.add(WORLD.lobbyPaintingGroup);

  const galleryCone = makeLightCone(0.14, 1.45, 3.8, 0xffe4a0, 0.06);
  galleryCone.position.set(-0.52, 4.95, -3.45);
  galleryCone.rotation.x = -0.16;
  WORLD.lobbyGroup.add(galleryCone);

  // Towering Tax Bill Stack + Crimson Wax-Sealed Tax Notice on Right-Center of stage (x = 0.68)
  WORLD.lobbyTaxPile = new THREE.Group();
  WORLD.lobbyTaxPile.position.set(0.68, 0.74, -3.65);
  for (let i = 0; i < 24; i++) {
    const b = cloneMoney(1.18);
    const ty = Math.floor(i / 4) * 0.102;
    const col = i % 2;
    const row = Math.floor(i / 2) % 2;
    b.position.set((col - 0.5) * 0.22, ty, (row - 0.5) * 0.22);
    b.rotation.y = (i * 0.22) % 0.36 - 0.18;
    b.userData = { targetY: ty, baseScale: b.scale.x };
    WORLD.lobbyTaxPile.add(b);
    WORLD.lobbyTaxStacks.push(b);
  }
  const sealSlab = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.06, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42, metalness: 0.18 })
  );
  sealSlab.position.set(0, 0.66, 0);
  sealSlab.castShadow = true;
  const waxDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.12, 0.04, 18),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.2 })
  );
  waxDisc.position.set(0, 0.70, 0.04);
  WORLD.lobbyTaxSeal = new THREE.Group();
  WORLD.lobbyTaxSeal.add(sealSlab, waxDisc);
  WORLD.lobbyTaxSeal.userData = { targetY: 0 };
  WORLD.lobbyTaxPile.add(WORLD.lobbyTaxSeal);
  WORLD.lobbyGroup.add(WORLD.lobbyTaxPile);

  // Wealthy Billionaire (chobby_bun.glb) standing beside the stage watching the tax wipeout
  if (lobbyBillionaireAsset) {
    lobbyBillionaireAsset.wrapper.position.set(0.95, 0, -2.05);
    lobbyBillionaireAsset.wrapper.add(makeContactShadow(0.48, 0.48, 0.015, 0.55));
    WORLD.lobbyGroup.add(lobbyBillionaireAsset.wrapper);
    WORLD.lobbyBillionaire = createCharacterRig(lobbyBillionaireAsset, -0.45);
  }

  if (!isSoftwareGl) {
    const lobbyStageLight = new THREE.RectAreaLight(0xffe5b8, 3.6, 3.6, 2.2);
    lobbyStageLight.position.set(0.1, 3.5, -1.6);
    lobbyStageLight.lookAt(0.1, 1.4, -3.85);
    WORLD.lobbyGroup.add(lobbyStageLight);
  }

  // Floating gold dust motes in gallery light shafts
  const ldCount = 70;
  WORLD.lobbyDustMotes = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.016, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.55 }),
    ldCount
  );
  WORLD.lobbyDustMotes.frustumCulled = false;
  let ldSeed = 204;
  const ldrnd = () => ((ldSeed = (ldSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < ldCount; i++) {
    WORLD.lobbyDustSeeds.push({
      x: (ldrnd() - 0.5) * 4.2,
      y: 0.5 + ldrnd() * 3.6,
      z: -4.2 + ldrnd() * 9.5,
      spd: 0.45 + ldrnd() * 0.7,
      ph: ldrnd() * TAU,
    });
  }
  WORLD.lobbyGroup.add(WORLD.lobbyDustMotes);

  // Dissolving particles for Lobby Tax Pile
  const taxPCount = 90;
  WORLD.taxDissolveParticles = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.04, 0),
    new THREE.MeshBasicMaterial({ color: 0xfcd34d, transparent: true, opacity: 0.85 }),
    taxPCount
  );
  WORLD.taxDissolveParticles.frustumCulled = false;
  WORLD.taxDissolveParticles.visible = false;
  let tdSeed = 112;
  const tdrnd = () => ((tdSeed = (tdSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < taxPCount; i++) {
    WORLD.taxDissolveSeeds.push({
      x: (tdrnd() - 0.5) * 0.75,
      y: tdrnd() * 1.1,
      z: (tdrnd() - 0.5) * 0.55,
      vy: 0.6 + tdrnd() * 1.4,
      vx: (tdrnd() - 0.5) * 0.5,
      vz: (tdrnd() - 0.5) * 0.5,
      sc: 0.5 + tdrnd() * 0.9,
    });
  }
  WORLD.lobbyGroup.add(WORLD.taxDissolveParticles);
  scene.add(WORLD.lobbyGroup);

  // =========================================================================
  // SHOTS 2 & 7: TWILIGHT/NIGHT AIRPORT RUNWAY & UNMARKED BUNKER (POS.airport)
  // =========================================================================
  WORLD.airportGroup.position.copy(POS.airport);
  const tarmacMat = new THREE.MeshStandardMaterial({ map: TEX.asphalt, roughness: 0.84, metalness: 0.06 });
  const runwayMat = new THREE.MeshStandardMaterial({ map: TEX.runway, roughness: 0.76, metalness: 0.08 });

  const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(75, 55), tarmacMat);
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.y = 0;
  tarmac.receiveShadow = true;
  WORLD.airportGroup.add(tarmac);

  const runwayStrip = new THREE.Mesh(new THREE.PlaneGeometry(54, 7.6), runwayMat);
  runwayStrip.rotation.x = -Math.PI / 2;
  runwayStrip.position.set(0, 0.014, -6.5);
  runwayStrip.receiveShadow = true;
  WORLD.airportGroup.add(runwayStrip);

  // Illuminated runway edge lights
  const edgeBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const edgeAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  for (let rx = -22; rx <= 22; rx += 3.5) {
    for (const rz of [-10.1, -2.9]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), rx > 8 ? edgeAmberMat : edgeBlueMat);
      bulb.position.set(rx, 0.09, rz);
      WORLD.airportGroup.add(bulb);
    }
  }

  // Commercial Jet taking off on runway
  if (airplaneAsset) {
    WORLD.airplane = airplaneAsset.wrapper;
    WORLD.airplane.rotation.order = 'YXZ';
    WORLD.airplane.rotation.y = Math.PI * 0.5;
    WORLD.airplane.position.set(-16, 0, -6.5);
    WORLD.airportGroup.add(WORLD.airplane);
  }

  // Unmarked Windowless Freeport Concrete Bunker sitting meters from tarmac (x = 9.5, z = 0)
  if (bunkerAsset) {
    WORLD.bunker = { group: bunkerAsset.wrapper, frontWallMats: [] };
    WORLD.bunker.group.traverse((n) => {
      if (n.isMesh && n.material) {
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        mats.forEach((m) => WORLD.bunker.frontWallMats.push(m));
      }
    });
  } else {
    WORLD.bunker = createFreeportBunkerFallback(4.2);
  }
  WORLD.bunker.group.position.set(9.5, 0, 0);
  WORLD.bunker.group.add(makeContactShadow(4.2, 3.2, 0.018));
  WORLD.airportGroup.add(WORLD.bunker.group);

  // Interior ATM / Vault Dispenser inside the bunker (revealed during Shot 7 X-ray cutaway!)
  WORLD.atmMachine = atmAsset ? atmAsset.wrapper : createAtmMachineFallback(2.0);
  WORLD.atmMachine.position.set(9.5, 0.30, 0.3);
  WORLD.atmMachine.rotation.y = 0;
  WORLD.airportGroup.add(WORLD.atmMachine);

  // Endless ATM money stream bundles for Shot 7
  for (let i = 0; i < 24; i++) {
    const b = cloneMoney(1.25);
    b.visible = false;
    WORLD.airportGroup.add(b);
    WORLD.atmStreamBundles.push(b);
  }

  // Perimeter security bollards + striped customs barrier gate in front of bunker
  const gate = createCustomsBarrierGate();
  gate.group.position.set(7.1, 0, 4.8);
  WORLD.airportGroup.add(gate.group);

  // Two Customs Guards standing watch outside gate (chobby_bun.glb)
  const guardSpots = [
    { asset: guard1Asset, x: 6.4, z: 5.05, yaw: 0.18 },
    { asset: guard2Asset, x: 11.4, z: 5.05, yaw: -0.22 },
  ];
  for (const gs of guardSpots) {
    if (!gs.asset) continue;
    gs.asset.wrapper.position.set(gs.x, 0, gs.z);
    gs.asset.wrapper.add(makeContactShadow(0.45, 0.45, 0.015, 0.55));
    WORLD.airportGroup.add(gs.asset.wrapper);
    WORLD.guards.push(createCharacterRig(gs.asset, gs.yaw));
  }

  // Billionaire waiting outside the bunker beside a marble vault receiving pad (Shot 7)
  const billPad = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.14, 28), darkMarbleMat);
  billPad.position.set(13.6, 0.07, 5.8);
  billPad.receiveShadow = true;
  WORLD.airportGroup.add(billPad);

  if (billionaireAsset) {
    billionaireAsset.wrapper.position.set(14.55, 0, 6.2);
    billionaireAsset.wrapper.add(makeContactShadow(0.48, 0.48, 0.015, 0.55));
    WORLD.airportGroup.add(billionaireAsset.wrapper);
    WORLD.billionaireEnd = createCharacterRig(billionaireAsset, -0.82);
  }

  // Airport perimeter streetlamps
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.32 });
  const warmLampMat = new THREE.MeshBasicMaterial({ color: 0xffd584 });
  for (const [lx, lz] of [[4.5, 5.4], [14.5, 5.4]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.8, 10), lampPoleMat);
    pole.position.set(lx, 1.9, lz);
    pole.castShadow = true;
    WORLD.airportGroup.add(pole);
    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.22), warmLampMat);
    lampHead.position.set(lx, 3.8, lz - 0.15);
    WORLD.airportGroup.add(lampHead);
  }
  scene.add(WORLD.airportGroup);

  // =========================================================================
  // SHOT 3: CLIMATE-CONTROLLED CONCRETE VAULT CORRIDOR (POS.vault)
  // =========================================================================
  WORLD.vaultGroup.position.copy(POS.vault);
  const concreteWallMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.88, metalness: 0.06 });
  const epoxyFloorMat = new THREE.MeshPhysicalMaterial({ color: 0x262f3b, roughness: 0.26, metalness: 0.14, clearcoat: 0.5 });

  const vFloor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.2, 24), epoxyFloorMat);
  vFloor.position.set(0, -0.1, 0);
  vFloor.receiveShadow = true;
  WORLD.vaultGroup.add(vFloor);

  const vCeil = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.25, 24), concreteWallMat);
  vCeil.position.set(0, 3.9, 0);
  WORLD.vaultGroup.add(vCeil);

  const vBack = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.0, 0.3), concreteWallMat);
  vBack.position.set(0, 2.0, -11.8);
  WORLD.vaultGroup.add(vBack);

  for (const sx of [-2.95, 2.95]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 24), concreteWallMat);
    wall.position.set(sx, 2.0, 0);
    wall.receiveShadow = true;
    WORLD.vaultGroup.add(wall);
  }

  // Cold blue overhead LED strips + ceiling humidity light cones
  const coldStripMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  for (let vz = 4.5; vz >= -9.0; vz -= 3.4) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.14), coldStripMat);
    strip.position.set(0, 3.74, vz);
    WORLD.vaultGroup.add(strip);
    const cone = makeLightCone(0.18, 1.5, 3.3, 0x60a5fa, 0.045);
    cone.position.set(0, 3.72, vz);
    WORLD.vaultGroup.add(cone);
  }

  // Heavy Steel Vault Door Assembly at entrance (z = 6.2)
  WORLD.vaultDoor = createVaultDoorAssembly();
  WORLD.vaultDoor.group.position.set(0, 0, 6.2);
  WORLD.vaultGroup.add(WORLD.vaultDoor.group);

  // Rows of closed shipping_crate.glb & open slatted crates containing untouched painting_frame.glb
  for (let row = 0; row < 4; row++) {
    const cz = 3.6 - row * 3.1;
    for (const side of [-1, 1]) {
      const openCrate = createOpenArtCrate(clonePainting(0.76), 1.35, 1.62, 0.56);
      openCrate.group.position.set(side * 1.95, 0, cz);
      openCrate.group.rotation.y = -side * 1.25;
      openCrate.group.add(makeContactShadow(0.85, 0.55, 0.015));
      WORLD.vaultGroup.add(openCrate.group);
      WORLD.vaultOpenCrates.push({ doorPivot: openCrate.doorPivot, side, row });

      // Stacked closed shipping_crate.glb behind/next to open crates
      const closed = cloneCrate(0.68);
      closed.position.set(side * 2.05, 0, cz - 1.45);
      closed.rotation.y = side * 0.25;
      WORLD.vaultGroup.add(closed);
    }
  }

  // Cold vault humidity condensation motes
  const vmCount = 80;
  WORLD.vaultMotes = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.016, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42 }),
    vmCount
  );
  WORLD.vaultMotes.frustumCulled = false;
  let vmSeed = 612;
  const vmrnd = () => ((vmSeed = (vmSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < vmCount; i++) {
    WORLD.vaultMoteSeeds.push({
      x: (vmrnd() - 0.5) * 4.4,
      y: 0.3 + vmrnd() * 3.0,
      z: -9.5 + vmrnd() * 14.5,
      spd: 0.4 + vmrnd() * 0.7,
      ph: vmrnd() * TAU,
    });
  }
  WORLD.vaultGroup.add(WORLD.vaultMotes);
  scene.add(WORLD.vaultGroup);

  // =========================================================================
  // SHOT 4: "IN TRANSIT" CUSTOMS LOOPHOLE DIORAMA (POS.transit)
  // =========================================================================
  WORLD.transitGroup.position.copy(POS.transit);

  // Left half: Airport Runway "In Transit Zone" (x < 0); Right half: City Border (x > 0)
  const transitRunway = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.24, 14.0), runwayMat);
  transitRunway.position.set(-5.0, -0.12, 0);
  transitRunway.receiveShadow = true;
  WORLD.transitGroup.add(transitRunway);

  const citySide = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.24, 14.0), tarmacMat);
  citySide.position.set(5.0, -0.12, 0);
  citySide.receiveShadow = true;
  WORLD.transitGroup.add(citySide);

  if (airplaneTransitAsset) {
    airplaneTransitAsset.wrapper.position.set(-5.2, 0, -4.4);
    airplaneTransitAsset.wrapper.rotation.y = 0.38;
    WORLD.transitGroup.add(airplaneTransitAsset.wrapper);
  }
  if (buildingCityAsset) {
    buildingCityAsset.wrapper.position.set(5.6, 0, -4.2);
    buildingCityAsset.wrapper.rotation.y = -0.3;
    WORLD.transitGroup.add(buildingCityAsset.wrapper);
  }

  // Glowing animated dotted customs border line along x = 0
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  for (let dz = -5.6; dz <= 5.6; dz += 0.65) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.36), dotMat);
    dash.position.set(0, 0.025, dz);
    WORLD.transitGroup.add(dash);
  }

  // shipping_crate.glb on the Transit side protected by invisible/translucent force-field shield
  const transitCrate = cloneCrate(1.0);
  transitCrate.position.set(-2.3, 0, 0.2);
  transitCrate.add(makeContactShadow(1.1, 1.1, 0.015));
  WORLD.transitGroup.add(transitCrate);

  WORLD.transitShield = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 28, 18, 0, TAU, 0, Math.PI * 0.55),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      roughness: 0.12,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  WORLD.transitShield.position.set(-2.3, 0.02, 0.2);
  WORLD.transitGroup.add(WORLD.transitShield);

  // 3 Glowing Red Tax Barrier Gates (Sales Tax, Import Duty, Capital Gains)
  for (let bIdx = 0; bIdx < 3; bIdx++) {
    const gateB = createTaxBarrierGate(bIdx + 1);
    const zOff = (bIdx - 1) * 1.45;
    gateB.position.set(3.2, 0, 0.2 + zOff * 0.55);
    WORLD.transitGroup.add(gateB);
    WORLD.transitBarriers.push({ mesh: gateB, startX: 3.4, hitX: -0.62, z: 0.2 + zOff * 0.55 });
  }

  // Shield deflection sparks
  const spCount = 50;
  WORLD.transitSparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.045, 0),
    new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.9 }),
    spCount
  );
  WORLD.transitSparks.frustumCulled = false;
  WORLD.transitSparks.visible = false;
  let spSeed = 313;
  const sprnd = () => ((spSeed = (spSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < spCount; i++) {
    WORLD.transitSparkSeeds.push({
      vx: 0.6 + sprnd() * 2.2,
      vy: 0.8 + sprnd() * 2.0,
      vz: (sprnd() - 0.5) * 2.4,
      sc: 0.6 + sprnd() * 0.9,
    });
  }
  WORLD.transitGroup.add(WORLD.transitSparks);
  scene.add(WORLD.transitGroup);

  // =========================================================================
  // SHOT 5: THE $10K TO $10M APPRAISAL STUDIO (POS.appraisal)
  // =========================================================================
  WORLD.appraisalGroup.position.copy(POS.appraisal);
  const studioWallMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 });
  const studioFloorMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.22, clearcoat: 0.45 });

  const appFloor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.2, 11), studioFloorMat);
  appFloor.position.y = -0.1;
  appFloor.receiveShadow = true;
  WORLD.appraisalGroup.add(appFloor);

  const appBack = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 0.25), studioWallMat);
  appBack.position.set(0, 2.6, -3.5);
  appBack.receiveShadow = true;
  WORLD.appraisalGroup.add(appBack);

  for (const sx of [-4.2, 4.2]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 11), studioWallMat);
    sw.position.set(sx, 2.6, 0);
    WORLD.appraisalGroup.add(sw);
  }

  // Steel & dark walnut inspection table (top surface flush at y = 0.88)
  const tableMat = new THREE.MeshPhysicalMaterial({ color: 0x1e2530, roughness: 0.34, metalness: 0.45, clearcoat: 0.35 });
  const appTableTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.10, 1.55), tableMat);
  appTableTop.position.set(0.15, 0.83, 0);
  appTableTop.castShadow = true;
  appTableTop.receiveShadow = true;
  WORLD.appraisalGroup.add(appTableTop);
  for (const [lx, lz] of [[-1.3, -0.62], [1.6, -0.62], [-1.3, 0.62], [1.6, 0.62]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 10), brassMat);
    leg.position.set(lx, 0.41, lz);
    leg.castShadow = true;
    WORLD.appraisalGroup.add(leg);
  }

  // Open art crate holding plain canvas on left side of inspection table (y = 0.88)
  WORLD.appraisalCrate = createOpenArtCrate(clonePainting(0.56), 0.96, 1.22, 0.44);
  WORLD.appraisalCrate.group.position.set(-0.62, 0.88, -0.15);
  WORLD.appraisalCrate.group.rotation.y = 0.22;
  WORLD.appraisalGroup.add(WORLD.appraisalCrate.group);

  // Small single $10,000 stack of money_stack.glb next to crate
  const smallCash = cloneMoney(0.85);
  smallCash.position.set(0.08, 0.88, 0.24);
  WORLD.appraisalGroup.add(smallCash);

  // Appraiser (chobby_bun.glb, 1.75m tall, grounded on floor at y = 0 behind desk)
  if (appraiserAsset) {
    appraiserAsset.wrapper.position.set(0.15, 0, -1.05);
    WORLD.appraisalGroup.add(appraiserAsset.wrapper);
    WORLD.appraiser = createCharacterRig(appraiserAsset, 0);
  }

  // Magnifying glass prop inspecting canvas
  WORLD.magGlass = createMagnifyingGlass();
  WORLD.magGlass.position.set(-0.55, 1.52, 0.25);
  WORLD.magGlass.rotation.set(0.3, 0, -0.25);
  WORLD.appraisalGroup.add(WORLD.magGlass);

  // Stamped two-page report ledger + heavy brass stamp
  WORLD.appraisalLedger = createTaxLedger(true);
  WORLD.appraisalLedger.group.position.set(0.62, 0.88, 0.22);
  WORLD.appraisalLedger.group.rotation.y = -0.14;
  WORLD.appraisalGroup.add(WORLD.appraisalLedger.group);

  // Mechanical 3D brass flip plaque ($10K -> $10M)
  WORLD.flipPlaque = createMechanicalFlipPlaque();
  WORLD.flipPlaque.group.position.set(0.68, 0.88, -0.30);
  WORLD.flipPlaque.group.rotation.y = -0.18;
  WORLD.appraisalGroup.add(WORLD.flipPlaque.group);

  const plaqueCone = makeLightCone(0.12, 1.1, 2.8, 0xffd584, 0.055);
  plaqueCone.position.set(0.68, 3.6, -0.25);
  WORLD.appraisalGroup.add(plaqueCone);

  if (!isSoftwareGl) {
    const appSoft = new THREE.RectAreaLight(0xffe4b5, 3.2, 2.6, 1.8);
    appSoft.position.set(0.2, 2.4, 2.0);
    appSoft.lookAt(0.1, 1.1, 0);
    WORLD.appraisalGroup.add(appSoft);
  }
  scene.add(WORLD.appraisalGroup);

  // =========================================================================
  // SHOT 6: PRIVATE MUSEUM & TAX DEDUCTION WIPEOUT (POS.museum)
  // =========================================================================
  WORLD.museumGroup.position.copy(POS.museum);
  const musFloor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 16), lightMarbleMat);
  musFloor.position.y = -0.1;
  musFloor.receiveShadow = true;
  WORLD.museumGroup.add(musFloor);

  // Marble gallery piers flanking an expansive glass window revealing private museum skyline
  for (const px of [-4.1, 4.1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 0.28), darkMarbleMat);
    pier.position.set(px, 2.7, -5.2);
    pier.receiveShadow = true;
    WORLD.museumGroup.add(pier);
  }
  const musWindow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.9), atriumGlassMat);
  musWindow.position.set(0, 2.55, -5.2);
  WORLD.museumGroup.add(musWindow);
  const musHeader = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 0.34), darkMarbleMat);
  musHeader.position.set(0, 5.15, -5.2);
  WORLD.museumGroup.add(musHeader);

  for (const sx of [-5.2, 5.2]) {
    const mw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 16), lightMarbleMat);
    mw.position.set(sx, 2.7, 0);
    WORLD.museumGroup.add(mw);
  }

  if (buildingMuseumAsset) {
    buildingMuseumAsset.wrapper.position.set(1.8, 0, -8.8);
    WORLD.museumGroup.add(buildingMuseumAsset.wrapper);
  }

  // Brushed-steel roller track carrying sealed shipping_crate.glb directly into private museum
  const trackBed = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.12, 1.85),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.35 })
  );
  trackBed.position.set(-0.5, 0.06, -2.5);
  WORLD.museumGroup.add(trackBed);

  WORLD.museumCrate = cloneCrate(0.88);
  WORLD.museumCrate.position.set(-3.2, 0.12, -2.5);
  WORLD.museumGroup.add(WORLD.museumCrate);

  // Split Executive Tax Desk in foreground (y = 0.84)
  const execDesk = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.12, 1.55),
    new THREE.MeshPhysicalMaterial({ color: 0x1c1411, roughness: 0.26, metalness: 0.15, clearcoat: 0.55 })
  );
  execDesk.position.set(0, 0.78, 1.6);
  execDesk.castShadow = true;
  execDesk.receiveShadow = true;
  WORLD.museumGroup.add(execDesk);
  const deskBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 1.25), darkMarbleMat);
  deskBase.position.set(0, 0.36, 1.6);
  WORLD.museumGroup.add(deskBase);

  // Stamped $10M report ledger slamming onto desk center
  WORLD.museumLedger = createTaxLedger(false);
  WORLD.museumLedger.stampMark.visible = true;
  WORLD.museumLedger.stampMark.scale.setScalar(1.0);
  WORLD.museumLedger.group.position.set(0, 2.8, 1.6);
  WORLD.museumLedger.group.visible = false;
  WORLD.museumGroup.add(WORLD.museumLedger.group);

  // Left: Massive Government Tax Liability Pile (36 bundles)
  WORLD.govTaxGroup = new THREE.Group();
  WORLD.govTaxGroup.position.set(-1.12, 0.84, 1.6);
  for (let i = 0; i < 36; i++) {
    const b = cloneMoney(1.05);
    const col = i % 3;
    const row = Math.floor(i / 3) % 2;
    const tier = Math.floor(i / 6);
    const ty = tier * 0.105;
    b.position.set((col - 1) * 0.26, ty, (row - 0.5) * 0.42);
    b.rotation.y = (i * 0.21) % 0.4 - 0.2;
    b.userData = { targetY: ty, baseScale: b.scale.x };
    WORLD.govTaxGroup.add(b);
    WORLD.govTaxStacks.push(b);
  }
  WORLD.museumGroup.add(WORLD.govTaxGroup);

  // Right: Billionaire's Vault Stack (12 base + 18 doubling bundles)
  for (let i = 0; i < 30; i++) {
    const b = cloneMoney(1.05);
    const col = i % 3;
    const row = Math.floor(i / 3) % 2;
    const tier = Math.floor(i / 6);
    const ty = tier * 0.105;
    b.position.set(1.12 + (col - 1) * 0.26, 0.84 + ty, 1.6 + (row - 0.5) * 0.42);
    b.rotation.y = (i * 0.29) % 0.4 - 0.2;
    b.userData = { targetY: 0.84 + ty, isBonus: i >= 12, baseScale: b.scale.x };
    if (i >= 12) b.visible = false;
    WORLD.museumGroup.add(b);
    WORLD.billionaireVaultStacks.push(b);
  }

  // Impact & evaporation embers in museum
  const mdCount = 80;
  WORLD.museumDust = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.04, 0),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.85 }),
    mdCount
  );
  WORLD.museumDust.frustumCulled = false;
  WORLD.museumDust.visible = false;
  let mdSeed = 909;
  const mdrnd = () => ((mdSeed = (mdSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < mdCount; i++) {
    const a = mdrnd() * TAU;
    const spd = 0.8 + mdrnd() * 2.0;
    WORLD.museumDustSeeds.push({ vx: Math.cos(a) * spd, vy: 0.8 + mdrnd() * 1.8, vz: Math.sin(a) * spd, sc: 0.6 + mdrnd() * 0.8 });
  }
  WORLD.museumGroup.add(WORLD.museumDust);
  scene.add(WORLD.museumGroup);

  WORLD.ready = true;
}

// ---------- 8. Deterministic 108-Second GSAP Master Timeline ----------
const STATE = {
  camX: 0, camY: 1.85, camZ: 8.2,
  lookX: 0, lookY: 1.45, lookZ: -2.0,
  fov: 38,
  shakeAmp: 0,

  // Shot 1 (0 -> 14.5s)
  lobbyTaxDrop: 0,
  lobbyPaintingSlide: 0,
  lobbyLaser: 0,
  lobbyCleared: 0,
  lobbyTaxDissolve: 0,

  // Shot 2 (14.5 -> 28.5s)
  planeProg: 0,

  // Shot 3 (28.5 -> 43.0s)
  vaultWheelSpin: 0,
  vaultDoorOpen: 0,
  vaultCratesOpen: 0,

  // Shot 4 (43.0 -> 57.5s)
  barrier1: 0,
  barrier2: 0,
  barrier3: 0,
  shieldRipple: 0,

  // Shot 5 (57.5 -> 74.5s)
  appCrateOpen: 0,
  magSweep: 0,
  stampDrop: 0,
  stampImpact: 0,
  plaqueFlip: 0,

  // Shot 6 (74.5 -> 91.5s)
  museumCrateSlide: 0,
  ledgerDrop: 0,
  govTaxWipe: 0,
  vaultDouble: 0,

  // Shot 7 (91.5 -> 108.0s)
  nightMix: 0,
  bunkerXray: 0,
  atmStream: 0,
};

function triggerShake(tl, atTime, peak = 0.055, dur = 0.34) {
  tl.set(STATE, { shakeAmp: peak }, atTime);
  tl.to(STATE, { shakeAmp: 0, duration: dur, ease: 'power2.out' }, atTime + 0.02);
}

function buildMasterTimeline() {
  const tl = gsap.timeline({ paused: true });

  // === SHOT 1 (0.0s -> 14.5s): Luxury Marble Lobby, $5B Profit, Tax Burden Slam & Laser Wipeout ===
  tl.set(STATE, {
    camX: 0.0, camY: 2.25, camZ: 10.2,
    lookX: 0.05, lookY: 1.35, lookZ: -2.0,
    fov: 38, shakeAmp: 0,
    lobbyTaxDrop: 0, lobbyPaintingSlide: 0, lobbyLaser: 0, lobbyCleared: 0, lobbyTaxDissolve: 0,
    nightMix: 0, bunkerXray: 0, atmStream: 0,
  }, 0);

  // Sweep smoothly down $5B corridor toward Billionaire & central marble stage
  tl.to(STATE, {
    camX: 0.08, camY: 1.85, camZ: 3.45,
    lookX: 0.08, lookY: 1.38, lookZ: -3.55,
    duration: 4.2, ease: 'power2.inOut',
  }, 0.0);

  // Towering crimson-sealed Tax Bill Stack slams onto the stage pedestal
  tl.to(STATE, { lobbyTaxDrop: 1, duration: 0.65, ease: 'power3.in' }, 3.85);
  triggerShake(tl, 4.50, 0.06, 0.35);

  // Hero painting glides straight back into the scanner arch as the Art Loophole answer
  tl.to(STATE, { lobbyPaintingSlide: 1, duration: 1.45, ease: 'power2.out' }, 4.9);

  // Laser scan sweeps painting + status flips red->green + tax pile dissolves into gold dust
  tl.to(STATE, { lobbyLaser: 1, duration: 2.8, ease: 'sine.inOut' }, 6.3);
  tl.set(STATE, { lobbyCleared: 1 }, 9.05);
  triggerShake(tl, 9.08, 0.035, 0.26);

  tl.to(STATE, {
    camX: 0.12, camY: 1.65, camZ: 1.65,
    lookX: 0.08, lookY: 1.42, lookZ: -3.75,
    fov: 38,
    duration: 4.8, ease: 'power2.inOut',
  }, 8.8);
  tl.to(STATE, { lobbyTaxDissolve: 1, duration: 3.9, ease: 'power2.in' }, 9.25);

  // === SHOT 2 (14.5s -> 28.5s): Twilight Airport Runway & Unmarked Concrete Bunker ===
  tl.set(STATE, {
    camX: 74.0, camY: 1.7, camZ: 2.2,
    lookX: 76.0, lookY: 1.0, lookZ: -6.5,
    fov: 38,
    planeProg: 0,
  }, 14.5);

  // Airplane roars past on runway -> whip-pan right to unmarked windowless bunker
  tl.to(STATE, { planeProg: 1, duration: 7.2, ease: 'power2.in' }, 14.7);
  tl.to(STATE, {
    lookX: 83.0, lookY: 1.6, lookZ: -6.5,
    duration: 4.5, ease: 'power1.inOut',
  }, 15.2);
  tl.to(STATE, {
    camX: 84.5, camY: 2.35, camZ: 11.4,
    lookX: 89.5, lookY: 2.05, lookZ: 0.0,
    duration: 3.6, ease: 'power3.inOut',
  }, 19.8);
  tl.to(STATE, {
    camX: 90.2, camY: 2.15, camZ: 9.8,
    lookX: 89.5, lookY: 2.05, lookZ: 0.0,
    duration: 4.8, ease: 'sine.inOut',
  }, 23.4);

  // === SHOT 3 (28.5s -> 43.0s): Inside Climate-Controlled Concrete Vault ===
  tl.set(STATE, {
    camX: 180.0, camY: 1.65, camZ: 10.6,
    lookX: 180.0, lookY: 1.55, lookZ: 4.5,
    fov: 38,
    vaultWheelSpin: 0, vaultDoorOpen: 0, vaultCratesOpen: 0,
  }, 28.5);

  tl.to(STATE, { vaultWheelSpin: 1, duration: 1.8, ease: 'power2.inOut' }, 28.8);
  tl.to(STATE, { vaultDoorOpen: 1, duration: 2.6, ease: 'power3.inOut' }, 30.4);
  triggerShake(tl, 32.85, 0.04, 0.35);

  // Push smoothly down dimly lit cold blue corridor as slatted crate fronts swing open
  tl.to(STATE, {
    camX: 180.0, camY: 1.52, camZ: -3.8,
    lookX: 180.0, lookY: 1.35, lookZ: -9.5,
    duration: 9.8, ease: 'power1.inOut',
  }, 32.8);
  tl.to(STATE, { vaultCratesOpen: 1, duration: 7.8, ease: 'power2.inOut' }, 33.6);

  // === SHOT 4 (43.0s -> 57.5s): "In Transit" Customs Loophole Overhead Diorama ===
  tl.set(STATE, {
    camX: 259.8, camY: 9.2, camZ: 9.4,
    lookX: 259.6, lookY: 0.8, lookZ: 0.0,
    fov: 38,
    barrier1: 0, barrier2: 0, barrier3: 0, shieldRipple: 0,
  }, 43.0);

  tl.to(STATE, {
    camX: 259.2, camY: 6.2, camZ: 8.6,
    lookX: 259.2, lookY: 0.95, lookZ: 0.2,
    duration: 4.0, ease: 'power2.inOut',
  }, 43.2);

  // 3 Red Tax Barriers charge & bounce harmlessly off invisible transit shield
  tl.to(STATE, { barrier1: 1, duration: 1.1, ease: 'power3.in' }, 46.8);
  tl.to(STATE, { barrier1: 0.15, duration: 1.1, ease: 'bounce.out' }, 47.9);
  triggerShake(tl, 47.9, 0.045, 0.28);

  tl.to(STATE, { barrier2: 1, duration: 1.0, ease: 'power3.in' }, 49.4);
  tl.to(STATE, { barrier2: 0.15, duration: 1.1, ease: 'bounce.out' }, 50.4);
  triggerShake(tl, 50.4, 0.05, 0.28);

  tl.to(STATE, { barrier3: 1, duration: 1.0, ease: 'power3.in' }, 52.0);
  tl.to(STATE, { barrier3: 0.15, duration: 1.1, ease: 'bounce.out' }, 53.0);
  triggerShake(tl, 53.0, 0.055, 0.32);

  tl.to(STATE, { shieldRipple: 1, duration: 6.5, ease: 'none' }, 47.8);

  // === SHOT 5 (57.5s -> 74.5s): $10K to $10M Appraisal Studio & Flip Plaque ===
  tl.set(STATE, {
    camX: 339.6, camY: 1.95, camZ: 2.9,
    lookX: 339.9, lookY: 1.28, lookZ: -0.1,
    fov: 38,
    appCrateOpen: 0, magSweep: 0, stampDrop: 0, stampImpact: 0, plaqueFlip: 0,
  }, 57.5);

  tl.to(STATE, { appCrateOpen: 1, duration: 1.6, ease: 'power2.out' }, 57.8);
  tl.to(STATE, {
    camX: 339.65, camY: 1.68, camZ: 2.25,
    lookX: 339.75, lookY: 1.24, lookZ: -0.12,
    duration: 3.5, ease: 'power2.inOut',
  }, 58.2);
  tl.to(STATE, { magSweep: 1, duration: 4.0, ease: 'sine.inOut' }, 59.5);

  // Pan to ledger & stamp impact + dramatic push onto flipping $10K -> $10M plaque
  tl.to(STATE, {
    camX: 340.65, camY: 1.56, camZ: 1.75,
    lookX: 340.64, lookY: 1.06, lookZ: -0.05,
    fov: 34,
    duration: 2.2, ease: 'power3.inOut',
  }, 63.2);
  tl.to(STATE, { stampDrop: 1, duration: 0.45, ease: 'power3.in' }, 65.2);
  tl.set(STATE, { stampImpact: 1 }, 65.65);
  triggerShake(tl, 65.65, 0.05, 0.3);
  tl.to(STATE, { stampDrop: 0.3, duration: 0.6, ease: 'power2.out' }, 65.75);

  tl.to(STATE, {
    camX: 340.68, camY: 1.38, camZ: 1.05,
    lookX: 340.68, lookY: 1.18, lookZ: -0.30,
    fov: 32,
    duration: 2.0, ease: 'power2.inOut',
  }, 66.8);
  tl.to(STATE, { plaqueFlip: 1, duration: 1.35, ease: 'back.out(2.2)' }, 68.8);
  triggerShake(tl, 69.45, 0.04, 0.25);

  // === SHOT 6 (74.5s -> 91.5s): Private Museum & Tax Deduction Wipeout ===
  tl.set(STATE, {
    camX: 419.4, camY: 2.35, camZ: 4.6,
    lookX: 419.5, lookY: 0.95, lookZ: -2.4,
    fov: 38,
    museumCrateSlide: 0, ledgerDrop: 0, govTaxWipe: 0, vaultDouble: 0,
  }, 74.5);

  // Unopened crate slides straight into private gallery
  tl.to(STATE, { museumCrateSlide: 1, duration: 4.6, ease: 'power2.inOut' }, 74.8);
  tl.to(STATE, {
    camX: 420.0, camY: 2.25, camZ: 5.4,
    lookX: 420.0, lookY: 1.25, lookZ: 1.6,
    duration: 2.4, ease: 'power3.inOut',
  }, 79.4);

  // $10M Stamped report slams onto desk -> Gov Tax Pile evaporates & Vault doubles
  tl.to(STATE, { ledgerDrop: 1, duration: 0.55, ease: 'power3.in' }, 82.4);
  triggerShake(tl, 82.95, 0.075, 0.42);
  tl.to(STATE, { govTaxWipe: 1, duration: 4.5, ease: 'power2.in' }, 83.1);
  tl.to(STATE, { vaultDouble: 1, duration: 4.8, ease: 'bounce.out' }, 83.6);
  tl.to(STATE, {
    camX: 420.6, camY: 2.05, camZ: 4.75,
    lookX: 420.1, lookY: 1.28, lookZ: 1.6,
    duration: 5.0, ease: 'sine.inOut',
  }, 85.0);

  // === SHOT 7 (91.5s -> 108.0s): Guarded by Customs — The Invisible ATM Ending ===
  tl.set(STATE, {
    camX: 88.2, camY: 1.95, camZ: 10.6,
    lookX: 89.2, lookY: 1.55, lookZ: 3.5,
    fov: 38,
    nightMix: 1, bunkerXray: 0, atmStream: 0,
  }, 91.5);

  // Slow reveal past Customs Guards & striped gate -> orbit bunker + X-ray front wall cutaway -> endless ATM stream
  tl.to(STATE, {
    camX: 93.8, camY: 2.55, camZ: 11.4,
    lookX: 90.8, lookY: 1.65, lookZ: 2.2,
    duration: 5.5, ease: 'power2.inOut',
  }, 92.2);
  tl.to(STATE, { bunkerXray: 1, duration: 2.6, ease: 'power2.inOut' }, 95.8);
  tl.to(STATE, { atmStream: 1, duration: 10.5, ease: 'none' }, 97.2);

  // Slow dramatic ending push-in
  tl.to(STATE, {
    camX: 92.6, camY: 2.15, camZ: 8.6,
    lookX: 91.2, lookY: 1.35, lookZ: 2.4,
    fov: 35,
    duration: 10.0, ease: 'power1.inOut',
  }, 98.0);

  return tl;
}

// ---------- 9. Deterministic Per-Frame Update ----------
function updateScene(t) {
  // Mood-matched sky & fog per shot (warm gallery vs cold steel bunker vs moody night)
  if (t < 14.5) {
    _col1.setRGB(0.05, 0.06, 0.09);
    _col2.setRGB(0.14, 0.11, 0.08);
    scene.fog.color.setRGB(0.06, 0.06, 0.08);
    scene.fog.density = 0.012;
  } else if (t < 28.5) {
    _col1.setRGB(0.03, 0.06, 0.13);
    _col2.setRGB(0.22, 0.19, 0.24);
    scene.fog.color.setRGB(0.08, 0.10, 0.16);
    scene.fog.density = 0.008;
  } else if (t < 43.0) {
    _col1.setRGB(0.02, 0.05, 0.10);
    _col2.setRGB(0.05, 0.11, 0.18);
    scene.fog.color.setRGB(0.03, 0.07, 0.12);
    scene.fog.density = 0.018;
  } else if (t < 57.5) {
    _col1.setRGB(0.04, 0.07, 0.14);
    _col2.setRGB(0.11, 0.16, 0.24);
    scene.fog.color.setRGB(0.06, 0.09, 0.15);
    scene.fog.density = 0.007;
  } else if (t < 91.5) {
    _col1.setRGB(0.04, 0.04, 0.06);
    _col2.setRGB(0.12, 0.10, 0.08);
    scene.fog.color.setRGB(0.05, 0.05, 0.07);
    scene.fog.density = 0.011;
  } else {
    _col1.setRGB(0.015, 0.025, 0.06);
    _col2.setRGB(0.05, 0.08, 0.15);
    scene.fog.color.setRGB(0.025, 0.04, 0.08);
    scene.fog.density = 0.010;
  }
  skyUniforms.uTop.value.copy(_col1);
  skyUniforms.uBot.value.copy(_col2);

  // Subtle handheld camera breathing + weighted impact micro-shake
  if (Math.abs(camera.fov - STATE.fov) > 0.04) {
    camera.fov = STATE.fov;
    camera.updateProjectionMatrix();
  }
  const macroScale = STATE.fov < 36 ? 0.35 : 1.0;
  const driftX = (Math.sin(t * 1.1) * 0.012 + Math.cos(t * 2.2) * 0.005) * macroScale;
  const driftY = (Math.sin(t * 1.6 + 0.7) * 0.010 + Math.sin(t * 3.0) * 0.004) * macroScale;
  const shakeX = STATE.shakeAmp * Math.sin(t * 72.0);
  const shakeY = STATE.shakeAmp * Math.cos(t * 84.0);

  camera.position.set(STATE.camX + driftX + shakeX, STATE.camY + driftY + shakeY, STATE.camZ);
  camera.lookAt(STATE.lookX + shakeX * 0.45, STATE.lookY + shakeY * 0.45, STATE.lookZ);

  keyLight.target.position.set(STATE.lookX, 0, STATE.lookZ);
  keyLight.position.set(STATE.lookX + 10, 18, STATE.lookZ + 12);

  // Warm vs Cold Directional/Spot contrast per act
  if (t < 14.5) {
    keyLight.color.setHex(0xffe2b3);
    keyLight.intensity = 1.55;
    rimLight.color.setHex(0x6495ed);
    heroSpot.position.set(-0.62, 4.9, -2.2);
    heroSpot.target.position.set(-0.62, 1.45, -3.9);
    heroSpot.intensity = 4.8;
    coldSpot.intensity = 0;
    accentPoint.color.setHex(0xffd27d);
    accentPoint.position.set(1.25, 2.2, -1.8);
    accentPoint.intensity = 1.8;
  } else if (t < 28.5) {
    keyLight.color.setHex(0x9fc2ea);
    keyLight.intensity = 1.15;
    rimLight.color.setHex(0x38bdf8);
    heroSpot.intensity = 0;
    coldSpot.position.set(89.5, 6.2, 6.5);
    coldSpot.target.position.set(89.5, 2.0, 0);
    coldSpot.intensity = 4.8;
    accentPoint.intensity = 0;
  } else if (t < 43.0) {
    keyLight.color.setHex(0x6ea8e5);
    keyLight.intensity = 0.75;
    heroSpot.intensity = 0;
    coldSpot.position.set(STATE.camX, 3.6, STATE.camZ - 1.5);
    coldSpot.target.position.set(STATE.lookX, 1.3, STATE.lookZ);
    coldSpot.intensity = 4.2;
    accentPoint.intensity = 0;
  } else if (t < 57.5) {
    keyLight.color.setHex(0xdbeafe);
    keyLight.intensity = 1.45;
    heroSpot.intensity = 0;
    coldSpot.position.set(257.7, 5.2, 1.5);
    coldSpot.target.position.set(257.7, 0.8, 0.2);
    coldSpot.intensity = 3.2;
    accentPoint.intensity = 0;
  } else if (t < 74.5) {
    keyLight.color.setHex(0xffdfad);
    keyLight.intensity = 1.25;
    heroSpot.position.set(340.2, 3.8, 1.6);
    heroSpot.target.position.set(340.2, 1.0, -0.1);
    heroSpot.intensity = 4.6;
    coldSpot.intensity = 0;
    accentPoint.intensity = 0;
  } else if (t < 91.5) {
    keyLight.color.setHex(0xffe6bd);
    keyLight.intensity = 1.55;
    heroSpot.position.set(420.0, 4.4, 2.8);
    heroSpot.target.position.set(420.0, 1.0, 1.6);
    heroSpot.intensity = 3.8;
    coldSpot.intensity = 0;
    accentPoint.intensity = 0;
  } else {
    keyLight.color.setHex(0x6488b8);
    keyLight.intensity = 0.75;
    heroSpot.intensity = 0;
    coldSpot.position.set(89.5, 5.5, 4.5);
    coldSpot.target.position.set(89.5, 1.2, 0.3);
    coldSpot.intensity = 4.4;
    accentPoint.color.setHex(0x38bdf8);
    accentPoint.position.set(89.5, 1.6, 0.5);
    accentPoint.intensity = STATE.bunkerXray * 3.4;
  }

  if (!WORLD.ready) return;

  // Toggle distant zone visibility cleanly
  WORLD.lobbyGroup.visible = t < 15.0;
  WORLD.airportGroup.visible = (t >= 14.0 && t < 29.0) || t >= 91.0;
  WORLD.vaultGroup.visible = t >= 28.0 && t < 43.5;
  WORLD.transitGroup.visible = t >= 42.5 && t < 58.0;
  WORLD.appraisalGroup.visible = t >= 57.0 && t < 75.0;
  WORLD.museumGroup.visible = t >= 74.0 && t < 92.0;

  // SHOT 1: Billionaire chobby_bun, Tax Stack Slam, Painting Slide, Laser Scan & Golden Evaporation
  if (WORLD.lobbyGroup.visible) {
    if (WORLD.lobbyBillionaire) {
      const lookTarget = STATE.lobbyCleared > 0.5 ? 0.14 : -0.18 * STATE.lobbyPaintingSlide;
      animateCharacter(WORLD.lobbyBillionaire, t, 0.4, lookTarget, 0.012);
    }
    if (WORLD.lobbyPaintingGroup) {
      const slide = STATE.lobbyPaintingSlide;
      WORLD.lobbyPaintingGroup.position.set(
        -0.52,
        0.74,
        THREE.MathUtils.lerp(-2.92, -3.90, slide)
      );
      WORLD.lobbyPaintingGroup.rotation.y = (1 - slide) * 0.22;
    }
    if (WORLD.taxLaserArch) {
      WORLD.taxLaserArch.laserSheet.visible = STATE.lobbyLaser > 0.02 && STATE.lobbyLaser < 0.98;
      WORLD.taxLaserArch.laserSheet.position.y = THREE.MathUtils.lerp(2.04, 0.86, STATE.lobbyLaser);
      WORLD.taxLaserArch.statusBar.material = STATE.lobbyCleared > 0.5
        ? WORLD.taxLaserArch.greenBeaconMat
        : WORLD.taxLaserArch.redBeaconMat;
    }
    if (WORLD.lobbyTaxPile) {
      const dropY = THREE.MathUtils.lerp(4.4, 0.74, STATE.lobbyTaxDrop);
      WORLD.lobbyTaxPile.position.y = dropY;
      WORLD.lobbyTaxPile.visible = STATE.lobbyTaxDrop > 0.01;
    }

    const dissolve = STATE.lobbyTaxDissolve;
    for (let i = 0; i < WORLD.lobbyTaxStacks.length; i++) {
      const b = WORLD.lobbyTaxStacks[i];
      const u = THREE.MathUtils.clamp(1 - (dissolve * 1.4 - (1 - i / WORLD.lobbyTaxStacks.length) * 0.4), 0, 1);
      b.visible = u > 0.02;
      b.scale.setScalar(Math.max(0.001, b.userData.baseScale * u));
      b.position.y = b.userData.targetY * u;
    }
    if (WORLD.lobbyTaxSeal) {
      const su = THREE.MathUtils.clamp(1 - dissolve * 1.6, 0, 1);
      WORLD.lobbyTaxSeal.visible = su > 0.02;
      WORLD.lobbyTaxSeal.scale.setScalar(Math.max(0.001, su));
    }
    if (WORLD.lobbyDustMotes) {
      for (let i = 0; i < WORLD.lobbyDustSeeds.length; i++) {
        const ds = WORLD.lobbyDustSeeds[i];
        _obj.position.set(
          ds.x + Math.sin(t * ds.spd + ds.ph) * 0.16,
          ds.y + Math.cos(t * ds.spd * 0.8 + ds.ph) * 0.12,
          ds.z
        );
        _obj.scale.setScalar(0.65 + Math.sin(t * 2.2 + ds.ph) * 0.35);
        _obj.updateMatrix();
        WORLD.lobbyDustMotes.setMatrixAt(i, _obj.matrix);
      }
      WORLD.lobbyDustMotes.instanceMatrix.needsUpdate = true;
    }
    if (WORLD.taxDissolveParticles) {
      WORLD.taxDissolveParticles.visible = dissolve > 0.02 && dissolve < 0.98;
      if (WORLD.taxDissolveParticles.visible) {
        WORLD.taxDissolveParticles.material.opacity = (1 - dissolve) * 0.88;
        for (let i = 0; i < WORLD.taxDissolveSeeds.length; i++) {
          const s = WORLD.taxDissolveSeeds[i];
          _obj.position.set(0.68 + s.x + s.vx * dissolve, 0.76 + s.y + s.vy * dissolve * 1.8, -3.65 + s.z + s.vz * dissolve);
          _obj.scale.setScalar(Math.max(0.01, s.sc * (1 - dissolve)));
          _obj.rotation.set(t * 3 + i, t * 2, 0);
          _obj.updateMatrix();
          WORLD.taxDissolveParticles.setMatrixAt(i, _obj.matrix);
        }
        WORLD.taxDissolveParticles.instanceMatrix.needsUpdate = true;
      }
    }
  }

  // SHOT 2 & SHOT 7: Airplane takeoff + Guards + Bunker X-Ray + Endless ATM Stream
  if (WORLD.airportGroup.visible) {
    if (WORLD.airplane) {
      const p = STATE.planeProg;
      WORLD.airplane.visible = t < 29.0;
      const lift = p > 0.42 ? Math.pow((p - 0.42) / 0.58, 1.7) * 5.8 : 0;
      const pitch = p > 0.42 ? Math.min(0.24, ((p - 0.42) / 0.58) * 0.34) : 0;
      WORLD.airplane.position.set(THREE.MathUtils.lerp(-18, 28, p), lift, -6.5);
      WORLD.airplane.rotation.set(-pitch, Math.PI * 0.5, 0);
    }

    if (WORLD.bunker && WORLD.bunker.frontWallMats.length > 0) {
      const xRay = STATE.bunkerXray;
      for (const m of WORLD.bunker.frontWallMats) {
        const trans = xRay > 0.02;
        if (m.transparent !== trans) {
          m.transparent = trans;
          m.depthWrite = !trans;
          m.needsUpdate = true;
        }
        m.opacity = THREE.MathUtils.lerp(1.0, 0.16, xRay);
      }
    }

    // Customs guards & Billionaire chobby_bun animated idle + scanning
    WORLD.guards.forEach((gd, idx) => {
      animateCharacter(gd, t, idx * 2.1, Math.sin(t * 0.7 + idx * 2.1) * 0.16, 0.014);
    });
    if (WORLD.billionaireEnd) {
      animateCharacter(WORLD.billionaireEnd, t, 1.1, -0.14, 0.012);
    }

    // Endless parabolic stream of money_stack.glb from ATM inside bunker out to Billionaire's pad
    if (WORLD.atmStreamBundles.length > 0) {
      const active = STATE.atmStream > 0.01;
      for (let i = 0; i < WORLD.atmStreamBundles.length; i++) {
        const b = WORLD.atmStreamBundles[i];
        if (!active) {
          b.visible = false;
          continue;
        }
        b.visible = true;
        const u = ((t * 0.75 + i / WORLD.atmStreamBundles.length) % 1);
        const sx = 9.5, sy = 1.0, sz = 0.7;
        const ex = 13.6, ey = 0.25 + (i % 4) * 0.09, ez = 5.8;
        b.position.set(
          THREE.MathUtils.lerp(sx, ex, u),
          THREE.MathUtils.lerp(sy, ey, u) + Math.sin(u * Math.PI) * 2.1,
          THREE.MathUtils.lerp(sz, ez, u)
        );
        b.rotation.set(u * 4.5, u * TAU, Math.sin(u * Math.PI) * 0.5);
      }
    }
  }

  // SHOT 3: Vault door wheel spin, heavy hinge swing & sequential open art crates
  if (WORLD.vaultGroup.visible) {
    if (WORLD.vaultDoor) {
      WORLD.vaultDoor.wheelGroup.rotation.z = STATE.vaultWheelSpin * TAU * 1.25;
      WORLD.vaultDoor.doorPivot.rotation.y = -STATE.vaultDoorOpen * 1.72;
    }
    WORLD.vaultOpenCrates.forEach((c) => {
      const localU = THREE.MathUtils.clamp((STATE.vaultCratesOpen * 1.5 - c.row * 0.16), 0, 1);
      c.doorPivot.rotation.y = -localU * 1.85;
    });
    if (WORLD.vaultMotes) {
      for (let i = 0; i < WORLD.vaultMoteSeeds.length; i++) {
        const ms = WORLD.vaultMoteSeeds[i];
        _obj.position.set(
          ms.x + Math.sin(t * ms.spd + ms.ph) * 0.18,
          ms.y + Math.cos(t * ms.spd * 0.8 + ms.ph) * 0.12,
          ms.z
        );
        _obj.scale.setScalar(0.7 + Math.sin(t * 2 + ms.ph) * 0.3);
        _obj.updateMatrix();
        WORLD.vaultMotes.setMatrixAt(i, _obj.matrix);
      }
      WORLD.vaultMotes.instanceMatrix.needsUpdate = true;
    }
  }

  // SHOT 4: In-Transit Shield & 3 Bouncing Red Tax Barriers
  if (WORLD.transitGroup.visible) {
    const bVals = [STATE.barrier1, STATE.barrier2, STATE.barrier3];
    WORLD.transitBarriers.forEach((tb, idx) => {
      const p = bVals[idx];
      tb.mesh.position.set(THREE.MathUtils.lerp(tb.startX, tb.hitX, p), 0, tb.z);
    });
    if (WORLD.transitShield) {
      const pulse = 1 + Math.sin(t * 7.5) * 0.025 * (STATE.shieldRipple > 0 ? 1 : 0);
      WORLD.transitShield.scale.setScalar(pulse);
      WORLD.transitShield.material.opacity = 0.13 + (Math.max(...bVals) > 0.85 ? 0.18 : 0);
    }
    if (WORLD.transitSparks) {
      let sparkAge = -1;
      for (const ht of [47.9, 50.4, 53.0]) {
        const a = t - ht;
        if (a >= 0 && a <= 0.65) {
          sparkAge = a;
          break;
        }
      }
      if (sparkAge >= 0) {
        WORLD.transitSparks.visible = true;
        WORLD.transitSparks.material.opacity = (1 - sparkAge / 0.65) * 0.9;
        for (let i = 0; i < WORLD.transitSparkSeeds.length; i++) {
          const s = WORLD.transitSparkSeeds[i];
          _obj.position.set(-0.65 + s.vx * sparkAge, Math.max(0.05, 1.1 + s.vy * sparkAge - 4.5 * sparkAge * sparkAge), 0.2 + s.vz * sparkAge);
          _obj.scale.setScalar(Math.max(0.01, s.sc * (1 - sparkAge / 0.65)));
          _obj.updateMatrix();
          WORLD.transitSparks.setMatrixAt(i, _obj.matrix);
        }
        WORLD.transitSparks.instanceMatrix.needsUpdate = true;
      } else {
        WORLD.transitSparks.visible = false;
      }
    }
  }

  // SHOT 5: Appraisal Crate, Magnifying Glass Sweep, Stamp Slam & $10K->$10M Mechanical Plaque Flip
  if (WORLD.appraisalGroup.visible) {
    if (WORLD.appraisalCrate) {
      WORLD.appraisalCrate.doorPivot.rotation.y = -STATE.appCrateOpen * 1.95;
    }
    if (WORLD.appraiser) {
      animateCharacter(WORLD.appraiser, t, 0.6, -0.16 + STATE.plaqueFlip * 0.36, 0.012);
    }
    if (WORLD.magGlass) {
      const m = STATE.magSweep;
      WORLD.magGlass.position.set(-0.68 + Math.sin(m * Math.PI * 2) * 0.22, 1.48 + Math.cos(m * Math.PI * 3) * 0.12, 0.26);
      WORLD.magGlass.rotation.set(0.28, Math.sin(m * Math.PI) * 0.22, -0.2 + Math.cos(m * Math.PI) * 0.15);
    }
    if (WORLD.appraisalLedger) {
      if (WORLD.appraisalLedger.stamper) {
        WORLD.appraisalLedger.stamper.position.y = THREE.MathUtils.lerp(0.36, 0.058, STATE.stampDrop);
      }
      if (STATE.stampImpact > 0.5) {
        WORLD.appraisalLedger.stampMark.visible = true;
        WORLD.appraisalLedger.stampMark.scale.setScalar(1.0);
      } else {
        WORLD.appraisalLedger.stampMark.visible = false;
      }
    }
    if (WORLD.flipPlaque) {
      WORLD.flipPlaque.flipAxle.rotation.y = STATE.plaqueFlip * Math.PI;
    }
  }

  // SHOT 6: Unopened Crate Enters Museum, Ledger Slams Desk, Gov Tax Pile Wipeout & Vault Doubles
  if (WORLD.museumGroup.visible) {
    if (WORLD.museumCrate) {
      WORLD.museumCrate.position.x = THREE.MathUtils.lerp(-3.4, 1.6, STATE.museumCrateSlide);
    }
    if (WORLD.museumLedger) {
      WORLD.museumLedger.group.visible = STATE.ledgerDrop > 0.02;
      WORLD.museumLedger.group.position.y = THREE.MathUtils.lerp(3.2, 0.84, STATE.ledgerDrop);
    }
    for (let i = 0; i < WORLD.govTaxStacks.length; i++) {
      const b = WORLD.govTaxStacks[i];
      const u = THREE.MathUtils.clamp(1 - (STATE.govTaxWipe * 1.45 - (1 - i / WORLD.govTaxStacks.length) * 0.45), 0, 1);
      b.visible = u > 0.02;
      b.scale.setScalar(Math.max(0.001, b.userData.baseScale * u));
      b.position.y = b.userData.targetY * u;
    }
    for (let i = 0; i < WORLD.billionaireVaultStacks.length; i++) {
      const b = WORLD.billionaireVaultStacks[i];
      if (!b.userData.isBonus) continue;
      const idx = i - 12;
      const u = THREE.MathUtils.clamp((STATE.vaultDouble * 1.45 - (idx / 18) * 0.45), 0, 1);
      b.visible = u > 0.02;
      if (b.visible) {
        b.position.y = THREE.MathUtils.lerp(2.4, b.userData.targetY, u);
      }
    }
    if (WORLD.museumDust) {
      const age = t - 82.95;
      if (age >= 0 && age <= 0.85) {
        WORLD.museumDust.visible = true;
        WORLD.museumDust.material.opacity = (1 - age / 0.85) * 0.85;
        for (let i = 0; i < WORLD.museumDustSeeds.length; i++) {
          const s = WORLD.museumDustSeeds[i];
          _obj.position.set(s.vx * age, Math.max(0.85, 0.88 + s.vy * age - 4.2 * age * age), 1.6 + s.vz * age);
          _obj.scale.setScalar(Math.max(0.01, s.sc * (1 - age / 0.85)));
          _obj.updateMatrix();
          WORLD.museumDust.setMatrixAt(i, _obj.matrix);
        }
        WORLD.museumDust.instanceMatrix.needsUpdate = true;
      } else {
        WORLD.museumDust.visible = false;
      }
    }
  }
}

// ---------- 10. Playback Loop & Built-in 9:16 60FPS WebM Exporter ----------
const controlsDock = document.getElementById('controls-dock');
const btnPlay = document.getElementById('btn-play');
const btnRestart = document.getElementById('btn-restart');
const btnExport = document.getElementById('btn-export');
const scrub = document.getElementById('scrub');

let timeline = null;
let currentTime = 0;
let playing = true;
let exporting = false;
let lastFrameMs = performance.now();

function renderAt(t) {
  if (!WORLD.ready) return;
  currentTime = THREE.MathUtils.clamp(t, 0, DURATION);
  if (timeline) timeline.seek(currentTime, false);
  updateScene(currentTime);
  renderer.render(scene, camera);
  scrub.value = currentTime.toFixed(2);
}

function tick(nowMs) {
  const dt = Math.min(0.1, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  if (WORLD.ready && !exporting && playing) {
    currentTime += dt;
    if (currentTime >= DURATION) currentTime = 0;
    renderAt(currentTime);
  }
  if (!exporting) scheduleNextTick();
}

btnPlay.addEventListener('click', () => {
  if (exporting || !WORLD.ready) return;
  playing = !playing;
  btnPlay.textContent = playing ? 'Pause' : 'Play';
  lastFrameMs = performance.now();
});

btnRestart.addEventListener('click', () => {
  if (exporting || !WORLD.ready) return;
  currentTime = 0;
  playing = true;
  btnPlay.textContent = 'Pause';
  lastFrameMs = performance.now();
  renderAt(0);
});

scrub.addEventListener('input', (e) => {
  if (exporting || !WORLD.ready) return;
  playing = false;
  btnPlay.textContent = 'Play';
  renderAt(parseFloat(e.target.value));
});

function pickSupportedMime() {
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return types.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';
}

btnExport.addEventListener('click', async () => {
  if (exporting || !WORLD.ready) return;
  const mimeType = pickSupportedMime();
  if (!mimeType || typeof canvas.captureStream !== 'function') {
    btnExport.textContent = 'Recording Unsupported in Browser';
    return;
  }

  exporting = true;
  playing = false;
  btnPlay.disabled = true;
  btnRestart.disabled = true;
  scrub.disabled = true;
  btnExport.disabled = true;
  if (controlsDock) controlsDock.style.display = 'none';

  try {
    renderAt(0);
    const stream = canvas.captureStream(60);
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 10_000_000,
    });
    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    recorder.start(250);
    const startMs = performance.now();

    await new Promise((resolve) => {
      function stepExport() {
        const elapsed = (performance.now() - startMs) / 1000;
        if (elapsed >= DURATION) {
          renderAt(DURATION);
          resolve();
          return;
        }
        renderAt(elapsed);
        requestAnimationFrame(stepExport);
      }
      requestAnimationFrame(stepExport);
    });

    recorder.stop();
    await stopped;
    stream.getTracks().forEach((tr) => tr.stop());

    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'freeport_art_laundering_short.webm';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } finally {
    exporting = false;
    if (controlsDock) controlsDock.style.display = 'flex';
    btnPlay.disabled = false;
    btnRestart.disabled = false;
    scrub.disabled = false;
    btnExport.disabled = false;
    btnExport.textContent = 'Render & Download Video';
    playing = true;
    btnPlay.textContent = 'Pause';
    currentTime = 0;
    renderAt(0);
    startLoop();
  }
});

function afterDraw(cb) {
  const gl = renderer.getContext();
  if (!gl || typeof gl.fenceSync !== 'function') {
    setTimeout(cb, 80);
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      setTimeout(cb, 80);
    }
  };
  setTimeout(poll, 5);
}

function scheduleNextTick() {
  if (isSoftwareGl) {
    afterDraw(() => tick(performance.now()));
  } else {
    requestAnimationFrame(tick);
  }
}

function startLoop() {
  lastFrameMs = performance.now();
  scheduleNextTick();
}

// ---------- 11. Boot ----------
(async () => {
  try {
    camera.position.set(0, 1.85, 8.2);
    camera.lookAt(0, 1.45, -2.0);
    renderer.render(scene, camera);

    await initWorld();
    timeline = buildMasterTimeline();
    if (!isSoftwareGl) renderer.compile(scene, camera);

    btnPlay.disabled = false;
    btnRestart.disabled = false;
    scrub.disabled = false;
    btnExport.disabled = false;

    renderAt(0);
    startLoop();
  } catch (err) {
    console.error('Failed to initialize 3D short:', err);
  }
})();