import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import gsap from 'gsap';

const DURATION = 91.0;
const WIDTH = 1080;
const HEIGHT = 1920;
const TAU = Math.PI * 2;

// Reusable math objects (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _e1 = new THREE.Euler();
const _m4 = new THREE.Matrix4();
const _obj = new THREE.Object3D();
const _col1 = new THREE.Color();
const _col2 = new THREE.Color();

// ---------- 1. Software WebGL Guard, Renderer & HDR Post-Processing ----------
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
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

if (!isSoftwareGl) {
  RectAreaLightUniformsLib.init();
}

const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1628);
scene.fog = new THREE.FogExp2(0x162944, 0.0058);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.08, 340);
camera.position.set(0, 6.5, 11.5);

// ---------- 2. Lighting Rig (Crisp Three-Point + Dynamic Tight Sunlight Shadows) ----------
const hemiLight = new THREE.HemisphereLight(0xb2dcff, 0x263829, 0.68);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffebd0, 1.85);
sunLight.position.set(16, 28, 18);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 95;
sunLight.shadow.camera.left = -20;
sunLight.shadow.camera.right = 20;
sunLight.shadow.camera.top = 20;
sunLight.shadow.camera.bottom = -20;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.02;
sunLight.shadow.radius = 2.0;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0x5ec2ff, 0.68);
rimLight.position.set(-18, 14, -20);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xffd7a3, 0.38);
fillLight.position.set(-14, 7, 16);
scene.add(fillLight);

const lobbyLight = new THREE.PointLight(0xd9f2ff, 0, 15, 1.45);
lobbyLight.position.set(0, 3.1, 2.1);
scene.add(lobbyLight);

const lobbySunSpot = new THREE.SpotLight(0xffe7c2, 0, 14, Math.PI / 4.5, 0.6, 1.3);
lobbySunSpot.position.set(1.2, 2.75, 4.8);
lobbySunSpot.target.position.set(-0.1, 0.45, -0.5);
scene.add(lobbySunSpot);
scene.add(lobbySunSpot.target);

const shockLight = new THREE.PointLight(0xffbe3b, 0, 28, 1.35);
shockLight.position.set(0, 2.8, 2.2);
scene.add(shockLight);

const phoneLight = new THREE.SpotLight(0xfff5e4, 0, 22, Math.PI / 3.8, 0.48, 1.15);
phoneLight.position.set(61.8, 23.6, 4.8);
phoneLight.target.position.set(60.0, 20.1, 0);
scene.add(phoneLight);
scene.add(phoneLight.target);

// ---------- 3. Procedural Canvas Textures ----------
function makeTex(w, h, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = MAX_ANISO;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TEX = {
  plaster: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#d9d7ce';
    c.fillRect(0, 0, w, h);
    let seed = 1337;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 650; i++) {
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 24;
      c.fillStyle = rnd() > 0.5 ? 'rgba(130, 125, 114, 0.14)' : 'rgba(245, 244, 238, 0.22)';
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    // Chipped paint patches
    for (let i = 0; i < 42; i++) {
      const x = rnd() * w, y = rnd() * h;
      c.fillStyle = 'rgba(98, 94, 86, 0.42)';
      c.fillRect(x, y, 8 + rnd() * 34, 4 + rnd() * 18);
    }
  }, 2, 2, true),

  tile: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#9aa0a6';
    c.fillRect(0, 0, w, h);
    const n = 8, sz = w / n;
    let seed = 404;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = 188 + Math.floor(rnd() * 30);
        c.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        c.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);
      }
    }
  }, 4, 4, true),

  marble: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#ece9e2';
    c.fillRect(0, 0, w, h);
    let seed = 909;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 24; i++) {
      c.strokeStyle = `rgba(110, 118, 130, ${0.12 + rnd() * 0.18})`;
      c.lineWidth = 1 + rnd() * 3.5;
      c.beginPath();
      let x = rnd() * w, y = 0;
      c.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += (rnd() - 0.5) * 90;
        y += h / 10;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  }, 2, 2, true),

  brick: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#4a3d38';
    c.fillRect(0, 0, w, h);
    const rows = 16, cols = 8, bh = h / rows, bw = w / cols;
    let seed = 712;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const ox = (r % 2) * (bw * 0.5);
        const x = (col * bw + ox) % w, y = r * bh;
        const base = 110 + rnd() * 44;
        c.fillStyle = `rgb(${base + 30 | 0},${base - 12 | 0},${base - 24 | 0})`;
        c.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }
  }, 3, 3, true),

  circuit: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#070b14';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fbbf24';
    c.lineWidth = 3;
    for (let i = 1; i < 16; i++) {
      const p = (i / 16) * w;
      c.beginPath();
      c.moveTo(p, 0);
      c.lineTo(p, h * 0.35);
      c.lineTo(p + 20, h * 0.55);
      c.lineTo(p + 20, h);
      c.stroke();
    }
  }, 4, 2, true),

  glow: makeTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 250, 220, 1)');
    g.addColorStop(0.3, 'rgba(251, 191, 36, 0.72)');
    g.addColorStop(0.7, 'rgba(245, 158, 11, 0.16)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 1, 1, true),

  asphalt: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#252a32';
    c.fillRect(0, 0, w, h);
    let seed = 303;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1800; i++) {
      const v = 30 + Math.floor(rnd() * 34);
      c.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 2, 2 + rnd() * 2);
    }
    c.fillStyle = '#eab308';
    for (let x = 18; x < w; x += 72) {
      c.fillRect(x, h * 0.5 - 5, 42, 10);
    }
  }, 3, 1, true),

  cardboard: makeTex(256, 256, (c, w, h) => {
    c.fillStyle = '#b48a5a';
    c.fillRect(0, 0, w, h);
    let seed = 88;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < h; y += 4) {
      c.fillStyle = y % 8 === 0 ? 'rgba(92, 62, 34, 0.14)' : 'rgba(220, 185, 138, 0.12)';
      c.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 140; i++) {
      c.fillStyle = 'rgba(84, 54, 28, 0.16)';
      c.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 14, 2);
    }
    c.fillStyle = '#d6be96';
    c.fillRect(0, h * 0.44, w, h * 0.12);
  }, 1, 1, true),

  contactShadow: makeTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 1, 1, false),
};

function makeContactShadow(rx, rz, y = 0.012) {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: TEX.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y;
  return m;
}

// ---------- 4. Atmospheric Sky Dome & Animated Ocean ----------
const skyUniforms = {
  uTop: { value: new THREE.Color('#0c2248') },
  uMid: { value: new THREE.Color('#285b94') },
  uBot: { value: new THREE.Color('#d98c5f') },
  uSunDir: { value: new THREE.Vector3(0.45, 0.36, -0.82).normalize() },
  uTime: { value: 0 },
};
const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(180, 32, 20),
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
      uniform vec3 uTop, uMid, uBot, uSunDir;
      uniform float uTime;
      varying vec3 vPos;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vPos);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.25, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        float sun = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.88, 0.65) * pow(sun, 24.0) * 0.24;
        col += vec3(1.0, 0.94, 0.82) * pow(sun, 180.0) * 0.35;
        if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.2) * 1.4 + vec2(uTime * 0.012, 0.0);
          float cld = smoothstep(0.45, 0.85, noise(uv) * 0.65 + noise(uv * 2.1) * 0.35);
          col = mix(col, mix(uMid * 1.15, vec3(0.95, 0.9, 0.82), 0.28), cld * smoothstep(0.02, 0.22, d.y) * 0.36);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(skyMesh);

const oceanUniforms = { uTime: { value: 0 } };
const oceanMat = new THREE.MeshPhysicalMaterial({
  color: 0x0b6488,
  roughness: 0.18,
  metalness: 0.14,
  clearcoat: 0.48,
  clearcoatRoughness: 0.22,
  envMapIntensity: 0.92,
});
oceanMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = oceanUniforms.uTime;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vOceanWorld;\nvarying float vWaveCrest;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave1 = sin(position.x * 0.28 + uTime * 1.55) * cos(position.z * 0.24 + uTime * 1.18) * 0.18;
       float wave2 = sin((position.x - position.z) * 0.56 - uTime * 2.1) * 0.08;
       float wave3 = cos((position.x * 0.9 + position.z * 0.7) + uTime * 2.6) * 0.035;
       float totalH = wave1 + wave2 + wave3;
       transformed.y += totalH;
       vWaveCrest = smoothstep(0.16, 0.28, totalH);
       vOceanWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vOceanWorld;\nvarying float vWaveCrest;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       float dIsland = length(vOceanWorld.xz);
       float dCoast = length(vOceanWorld.xz - vec2(-20.0, 0.0));
       float shallowIsl = 1.0 - smoothstep(5.4, 11.2, dIsland);
       float shallowMain = 1.0 - smoothstep(7.2, 13.0, dCoast);
       float shallow = max(shallowIsl, shallowMain);
       vec3 deepCol = vec3(0.018, 0.14, 0.30);
       vec3 reefCol = vec3(0.05, 0.48, 0.58);
       diffuseColor.rgb = mix(deepCol, reefCol, shallow);
       float surfWave = sin(dIsland * 3.1 - uTime * 2.4) * 0.5 + 0.5;
       float shoreFoam = (1.0 - smoothstep(5.8, 7.2, dIsland)) * smoothstep(0.60, 0.94, surfWave);
       float crestFoam = vWaveCrest * 0.22;
       float foamAmt = clamp(shoreFoam * 0.54 + crestFoam, 0.0, 1.0);
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.93, 0.98), foamAmt);`
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
       float dIslR = length(vOceanWorld.xz);
       float surfR = (1.0 - smoothstep(5.8, 7.2, dIslR)) * smoothstep(0.60, 0.94, sin(dIslR * 3.1 - uTime * 2.4) * 0.5 + 0.5);
       roughnessFactor = mix(roughnessFactor, 0.85, clamp(surfR + vWaveCrest * 0.25, 0.0, 1.0));`
    );
};
const oceanGeo = new THREE.PlaneGeometry(240, 240, 160, 160);
oceanGeo.rotateX(-Math.PI / 2);
const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
oceanMesh.position.y = -0.35;
oceanMesh.receiveShadow = true;
scene.add(oceanMesh);

// Distant drifting low-poly sunlit clouds
const cloudGroup = new THREE.Group();
const cloudMat = new THREE.MeshStandardMaterial({
  color: 0xf1f5f9,
  roughness: 0.94,
  metalness: 0.0,
});
const CLOUD_NODES = [];
let cldSeed = 612;
const cldRnd = () => ((cldSeed = (cldSeed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 16; i++) {
  const cluster = new THREE.Group();
  const puffs = 3 + (i % 3);
  for (let p = 0; p < puffs; p++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + cldRnd() * 1.2, 1), cloudMat);
    puff.position.set((p - puffs * 0.5) * 1.6, cldRnd() * 0.55, (cldRnd() - 0.5) * 1.1);
    puff.scale.set(1.4, 0.72, 1.0);
    cluster.add(puff);
  }
  const ang = (i / 16) * TAU;
  const dist = 42 + cldRnd() * 34;
  const y = 13 + cldRnd() * 11;
  cluster.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
  cluster.rotation.y = -ang;
  cluster.userData = { ang, dist, y, speed: 0.008 + cldRnd() * 0.01 };
  cloudGroup.add(cluster);
  CLOUD_NODES.push(cluster);
}
scene.add(cloudGroup);

// Shoreline animated seafoam rings
function createSeafoamRing(rx, rz, x, z) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const geo = new THREE.RingGeometry(0.92, 1.06, 48);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, -0.22, z);
  mesh.scale.set(rx, 1, rz);
  mesh.userData = { baseRx: rx, baseRz: rz };
  return mesh;
}

// ---------- 5. Strict Grounding & Normalization Helper + ValveBiped Rig Animator ----------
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

async function loadNormalizedGLB(url, targetHeight) {
  const gltf = await fetchGLTF(url);
  const modelScene = SkeletonUtils.clone(gltf.scene);

  modelScene.traverse((node) => {
    if (node.isSkinnedMesh) {
      node.frustumCulled = false;
    }
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          m.envMapIntensity = 0.68;
        });
      }
    }
  });

  let mixer = null;
  const actions = [];
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(modelScene);
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip);
      action.play();
      actions.push({ name: clip.name || '', duration: Math.max(clip.duration, 0.01), action });
    }
    if (actions.length > 1) {
      actions.forEach((a, i) => a.action.setEffectiveWeight(i === 0 ? 1 : 0));
    }
    mixer.setTime(0);
  }

  modelScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(modelScene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z);
  const safeMax = Number.isFinite(maxDim) && maxDim > 0.0001 ? maxDim : 1;
  const scale = targetHeight / safeMax;

  const wrapper = new THREE.Group();
  modelScene.scale.setScalar(scale);
  modelScene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(modelScene);
  wrapper.updateMatrixWorld(true);

  const worldBox = new THREE.Box3().setFromObject(wrapper);
  const worldSize = new THREE.Vector3();
  worldBox.getSize(worldSize);

  // Collect Skeleton Bones & Rest Quaternions
  const bones = [];
  const boneMap = {};
  modelScene.traverse((n) => {
    if (n.isBone) {
      n.userData.restQuat = n.quaternion.clone();
      n.userData.restPos = n.position.clone();
      bones.push(n);
      boneMap[n.name] = n;
    }
  });

  const findBone = (substr) => bones.find((b) => b.name.includes(substr)) || null;

  return {
    wrapper,
    root: wrapper,
    clone: modelScene,
    size: worldSize,
    scale,
    mixer,
    actions,
    bones,
    boneMap,
    findBone,
    setAnimTime(t, clipHint = null) {
      if (!mixer || actions.length === 0) return;
      let active = actions[0];
      if (clipHint && actions.length > 1) {
        const match = actions.find((a) => a.name.toLowerCase().includes(clipHint.toLowerCase()));
        if (match) active = match;
      }
      actions.forEach((a) => a.action.setEffectiveWeight(a === active ? 1 : 0));
      mixer.setTime(t % active.duration);
    },
  };
}

function getScientistBones(asset) {
  const head = asset.findBone('Bip01_Head1');
  if (head && !head.userData.restQuat) head.userData.restQuat = head.quaternion.clone();
  return {
    spine2: asset.findBone('Bip01_Spine2'),
    spine4: asset.findBone('Bip01_Spine4'),
    head,
  };
}

function animateScientistSecondary(bones, wrapper, t, phaseOffset = 0, recoilAmt = 0) {
  if (!bones || !wrapper) return;
  // Gentle chest breathing scale (arms remain in natural relaxed default posture)
  const b = Math.sin(t * 2.2 + phaseOffset) * 0.022;
  const s = 1 + b;
  const inv = 1 / s;
  if (bones.spine2) bones.spine2.scale.set(s, 1, s);
  if (bones.spine4) bones.spine4.scale.set(inv, 1, inv);

  // Subtle head nod (never touches arms/elbows/hands)
  if (bones.head && bones.head.userData.restQuat) {
    _e1.set(Math.sin(t * 1.3 + phaseOffset) * 0.055 + recoilAmt * -0.14, Math.sin(t * 0.7 + phaseOffset) * 0.04, 0, 'XYZ');
    _q1.setFromEuler(_e1);
    bones.head.quaternion.copy(bones.head.userData.restQuat).multiply(_q1);
  }

  // Natural weight-shift sway + physical impact recoil lean-back
  wrapper.rotation.z = Math.sin(t * 1.25 + phaseOffset) * 0.018;
  wrapper.rotation.x = -recoilAmt * 0.095;
}

function getReceptionistBones(asset) {
  const head = asset.findBone('DEF-head') || asset.findBone('ORG-head');
  const chest = asset.findBone('DEF-spine002') || asset.findBone('chest');
  if (head && !head.userData.restQuat) head.userData.restQuat = head.quaternion.clone();
  return { head, chest };
}

function animateReceptionistSecondary(bones, wrapper, t, startleAmt = 0, hasClip = false) {
  if (!wrapper) return;
  // Startled lean-back & subtle sway when camera pushes into lobby (zero vertical Y bobbing)
  const breath = 1 + Math.sin(t * 2.3) * 0.014;
  wrapper.scale.set(breath, 1 + Math.sin(t * 2.3) * 0.006, breath);
  wrapper.rotation.x = -startleAmt * 0.13;
  wrapper.rotation.z = Math.sin(t * 1.4) * 0.022 + startleAmt * 0.05;

  if (!hasClip && bones && bones.head && bones.head.userData.restQuat) {
    const chewNod = Math.sin(t * 5.2) * 0.045;
    const tiltRoll = Math.sin(t * 1.8) * 0.065;
    _e1.set(chewNod - startleAmt * 0.12, Math.sin(t * 0.9) * 0.05, tiltRoll, 'XYZ');
    _q1.setFromEuler(_e1);
    bones.head.quaternion.copy(bones.head.userData.restQuat).multiply(_q1);
  }
}

// ---------- 6. Procedural Composite 3D Props & Sets ----------
function createIslandFallback() {
  const g = new THREE.Group();

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xebd197, roughness: 0.86, metalness: 0.02 });
  const wetSandMat = new THREE.MeshStandardMaterial({ color: 0xc2a266, roughness: 0.36, metalness: 0.06 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.80, metalness: 0.02 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x525b66, roughness: 0.92, metalness: 0.06 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: TEX.tile, color: 0xcbd5e1, roughness: 0.72, metalness: 0.06 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.86 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2a8a40, roughness: 0.62, side: THREE.DoubleSide });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.72 });

  // Sculpted organic sandy cove & headland (flat central building plateau, sloped dunes around perimeter)
  const sandGeo = new THREE.CylinderGeometry(6.1, 7.6, 1.1, 64, 6);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i), y = sPos.getY(i), z = sPos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const lobe = 1.0 + 0.11 * Math.sin(ang * 3.0 + 0.5) + 0.06 * Math.cos(ang * 5.0 - 0.8);
    if (r > 0.2) {
      sPos.setX(i, x * lobe);
      sPos.setZ(i, z * lobe);
    }
    if (y > 0.4 && r > 3.6) {
      const slope = (r - 3.6) / 3.0;
      sPos.setY(i, y - slope * 0.32 + Math.sin(ang * 4.0) * 0.06);
    }
  }
  sandGeo.computeVertexNormals();
  const sandBase = new THREE.Mesh(sandGeo, sandMat);
  sandBase.position.y = -0.56;
  sandBase.receiveShadow = true;
  sandBase.castShadow = true;
  g.add(sandBase);

  // Wet shoreline collar right at water line
  const wetCollar = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.2, 0.26, 48), wetSandMat);
  wetCollar.position.y = -0.34;
  wetCollar.receiveShadow = true;
  g.add(wetCollar);

  // Sculpted lush grassy hillock with central pad flush at y = 0.0
  const turfGeo = new THREE.CylinderGeometry(4.45, 5.25, 0.42, 56, 4);
  const tPos = turfGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), y = tPos.getY(i), z = tPos.getZ(i);
    const ang = Math.atan2(z, x);
    const lobe = 1.0 + 0.09 * Math.cos(ang * 4.0 + 0.3) + 0.05 * Math.sin(ang * 3.0);
    tPos.setX(i, x * lobe);
    tPos.setZ(i, z * lobe);
    if (y > 0.1 && Math.hypot(x, z) > 2.6) {
      tPos.setY(i, y + Math.sin(ang * 3.0) * 0.06);
    }
  }
  turfGeo.computeVertexNormals();
  const turf = new THREE.Mesh(turfGeo, grassMat);
  turf.position.set(0, -0.21, 0);
  turf.receiveShadow = true;
  turf.castShadow = true;
  g.add(turf);

  // Paved concrete forecourt apron & curb directly beneath Company B (y = 0.01)
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 3.6), concreteMat);
  forecourt.position.set(0, -0.015, 0.15);
  forecourt.receiveShadow = true;
  g.add(forecourt);

  // Warm street lantern on the forecourt corner
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.35 });
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.55, 8), postMat);
  lampPost.position.set(2.0, 0.78, 1.75);
  lampPost.castShadow = true;
  g.add(lampPost);
  const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffeba8 }));
  lampHead.position.set(2.0, 1.58, 1.75);
  g.add(lampHead);

  // Coastal basalt rock outcrops along the northern ridge
  const rockSpots = [
    [-2.4, 0.45, -3.7, 1.5, 0.72, 1.0],
    [2.5, 0.38, -3.5, 1.3, 0.65, 1.0],
    [-4.3, -0.1, -1.5, 0.85, 0.55, 0.85],
    [4.4, -0.12, -1.2, 0.75, 0.48, 0.8],
    [0.2, 0.55, -4.1, 1.6, 0.82, 0.9],
  ];
  rockSpots.forEach(([rx, ry, rz, sx, sy, sz], idx) => {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), rockMat);
    r.scale.set(sx, sy, sz);
    r.position.set(rx, ry, rz);
    r.rotation.y = idx * 1.1;
    r.castShadow = true;
    r.receiveShadow = true;
    g.add(r);
  });

  // Wooden dock with pilings + moored wooden skiff at the front-right cove
  const dockGroup = new THREE.Group();
  dockGroup.position.set(3.4, 0, 4.4);
  const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 2.7), trunkMat);
  pier.position.set(0, -0.05, 0);
  pier.castShadow = true;
  pier.receiveShadow = true;
  dockGroup.add(pier);
  for (const px of [-0.46, 0.46]) {
    for (const pz of [-1.0, 0.0, 1.05]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.75, 8), trunkMat);
      piling.position.set(px, -0.18, pz);
      piling.castShadow = true;
      dockGroup.add(piling);
    }
  }
  // Small wooden skiff moored next to pier
  const boat = new THREE.Group();
  boat.position.set(1.05, -0.22, 0.7);
  boat.rotation.y = 0.28;
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 1.25, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.0, 1.0, 0.55);
  boat.add(hull);
  const gunwale = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 1.05), trunkMat);
  gunwale.position.y = 0.06;
  boat.add(gunwale);
  dockGroup.add(boat);
  g.add(dockGroup);

  // Tropical foliage shrubs around island perimeter
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x1e6f32, roughness: 0.78 });
  for (const [bx, bz, bs] of [[-3.1, 1.8, 0.45], [-2.8, -2.8, 0.52], [3.0, -2.7, 0.48], [2.9, 1.8, 0.4]]) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(bs, 1), bushMat);
    bush.position.set(bx, bs * 0.4, bz);
    bush.scale.set(1.25, 0.78, 1.1);
    bush.castShadow = true;
    g.add(bush);
  }

  // Sculpted Palm Trees with curved segmented trunks, coconuts & arched multi-blade fronds
  const palms = [];
  const palmSpots = [
    [-3.7, 0, 1.2, 0.96],
    [3.6, 0, 0.9, 0.92],
    [-3.2, 0, -2.3, 1.06],
    [3.3, 0, -2.1, 1.02],
    [0.0, 0, -3.7, 1.12],
  ];
  palmSpots.forEach(([px, py, pz, s], idx) => {
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    palm.scale.setScalar(s);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.sin(idx * 1.4) * 0.35, 1.25, 0.2),
      new THREE.Vector3(Math.sin(idx * 1.4) * 0.68, 2.42, 0.25)
    );
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.11, 8, false), trunkMat);
    trunk.castShadow = true;
    palm.add(trunk);

    const top = curve.getPoint(1);
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * TAU;
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), coconutMat);
      coco.position.set(top.x + Math.cos(ca) * 0.12, top.y - 0.08, top.z + Math.sin(ca) * 0.12);
      palm.add(coco);
    }

    // 8 gracefully drooping arched palm fronds per crown
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * TAU + idx * 0.4;
      const frondGroup = new THREE.Group();
      frondGroup.position.copy(top);
      frondGroup.rotation.y = a;

      const fCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.62, 0.34, 0),
        new THREE.Vector3(1.22, -0.32, 0)
      );
      const rib = new THREE.Mesh(new THREE.TubeGeometry(fCurve, 8, 0.025, 5, false), frondMat);
      frondGroup.add(rib);

      for (let seg = 1; seg <= 4; seg++) {
        const u = seg / 4.6;
        const pt = fCurve.getPoint(u);
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18 * (1.15 - u * 0.55), 0.52, 4), frondMat);
        leaf.position.copy(pt);
        leaf.rotation.z = -Math.PI * 0.45 - u * 0.45;
        leaf.scale.set(0.35, 1, 1.35);
        leaf.castShadow = true;
        frondGroup.add(leaf);
      }
      palm.add(frondGroup);
    }
    g.add(palm);
    palms.push(palm);
  });

  return { group: g, palms };
}

function createIndustrialFallback() {
  const g = new THREE.Group();
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const roadMat = new THREE.MeshStandardMaterial({ map: TEX.asphalt, roughness: 0.78, metalness: 0.06 });
  const brickMat = new THREE.MeshStandardMaterial({ map: TEX.brick, roughness: 0.82, metalness: 0.04 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x93d5ff, emissive: 0x1d4ed8, emissiveIntensity: 0.22, roughness: 0.16, metalness: 0.1, clearcoat: 0.6 });
  const warmStoreGlass = new THREE.MeshPhysicalMaterial({ color: 0xffedd5, emissive: 0xd97706, emissiveIntensity: 0.36, roughness: 0.16, clearcoat: 0.7 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.74 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.62 });

  // Mainland coastal headland + asphalt city block + concrete sidewalks: top surface flush at y = 0.0
  const land = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 10.2, 0.85, 48), new THREE.MeshStandardMaterial({ color: 0x284530, roughness: 0.92 }));
  land.position.y = -0.45;
  land.receiveShadow = true;
  g.add(land);

  const plaza = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.24, 5.8), plazaMat);
  plaza.position.set(0, -0.12, -0.4);
  plaza.receiveShadow = true;
  g.add(plaza);

  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.08, 1.45), sidewalkMat);
  sidewalk.position.set(0, 0.02, 2.38);
  sidewalk.receiveShadow = true;
  g.add(sidewalk);

  const asphaltRoad = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.12, 2.7), roadMat);
  asphaltRoad.position.set(0, -0.04, 4.25);
  asphaltRoad.receiveShadow = true;
  g.add(asphaltRoad);

  // City streetlights + warm streetlamp bulbs
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.32 });
  const bulbGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  for (const lx of [-4.2, -0.4, 3.6]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 2.45, 10), poleMat);
    pole.position.set(lx, 1.24, 2.86);
    pole.castShadow = true;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), poleMat);
    arm.position.set(lx, 2.42, 3.12);
    g.add(arm);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), bulbGlowMat);
    lamp.position.set(lx, 2.35, 3.34);
    g.add(lamp);
  }

  // Delivery trucks on the asphalt street (stored with wheel refs for rolling animation)
  const trucks = [];
  const makeTruck = (tx, tz, yaw, cargoColor, dir) => {
    const truck = new THREE.Group();
    truck.position.set(tx, 0.02, tz);
    truck.rotation.y = yaw;
    const wheels = [];
    truck.userData = { baseX: tx, tz, dir, wheels };
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.78, 0.68), new THREE.MeshStandardMaterial({ color: cargoColor, roughness: 0.45 }));
    cargo.position.set(-0.22, 0.55, 0);
    cargo.castShadow = true;
    truck.add(cargo);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.56, 0.64), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
    cab.position.set(0.78, 0.44, 0);
    cab.castShadow = true;
    truck.add(cab);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.56), glassMat);
    wind.position.set(1.04, 0.54, 0);
    truck.add(wind);
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.12), bulbGlowMat);
    headlight.position.set(1.06, 0.30, 0.22);
    truck.add(headlight);
    const headlight2 = headlight.clone();
    headlight2.position.z = -0.22;
    truck.add(headlight2);

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    for (const wx of [-0.65, 0.1, 0.78]) {
      for (const wz of [-0.34, 0.34]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.14, wz);
        truck.add(w);
        wheels.push(w);
      }
    }
    return truck;
  };
  const t1 = makeTruck(-2.6, 3.65, 0.0, 0xf8fafc, 1);
  const t2 = makeTruck(1.9, 4.65, Math.PI, 0xdbeafe, -1);
  g.add(t1);
  g.add(t2);
  trucks.push(t1, t2);

  // Main brick manufacturing factory hall (base at y = 0.0, top at 2.6)
  const factory = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.2), brickMat);
  factory.position.set(-1.1, 1.3, -0.6);
  factory.castShadow = true;
  factory.receiveShadow = true;
  g.add(factory);

  // Clerestory factory windows + sawtooth roofs + water tower
  for (let i = -1; i <= 1; i++) {
    const saw = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 3.1, 3), roofMat);
    saw.rotation.x = Math.PI / 2;
    saw.position.set(-1.1 + i * 1.35, 2.9, -0.6);
    saw.castShadow = true;
    g.add(saw);
    const fWin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.08), glassMat);
    fWin.position.set(-1.1 + i * 1.35, 1.85, 1.02);
    g.add(fWin);
  }

  // Rooftop steel water tower
  const wtLegMat = steelMat;
  for (const [lx, lz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.75, 6), wtLegMat);
    leg.position.set(-2.55 + lx, 2.95, 0.45 + lz);
    g.add(leg);
  }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.78, 16), new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 0.78 }));
  tank.position.set(-2.55, 3.65, 0.45);
  tank.castShadow = true;
  g.add(tank);

  // Twin smokestacks topping out cleanly at targetHeight = 4.2
  for (const sx of [-2.6, -1.5]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 14), brickMat);
    stack.position.set(sx, 3.1, -1.5);
    stack.castShadow = true;
    g.add(stack);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), steelMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(sx, 4.2, -1.5);
    g.add(rim);
  }

  // Lively multi-story retail flagship & adjacent boutique storefronts (Company A retail wing)
  const store = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 2.6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52 }));
  store.position.set(2.3, 1.15, 0.55);
  store.castShadow = true;
  store.receiveShadow = true;
  g.add(store);

  const shopWin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.15, 0.12), warmStoreGlass);
  shopWin.position.set(2.3, 0.9, 1.88);
  g.add(shopWin);

  const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.1), glassMat);
  upperWin.position.set(2.3, 1.88, 1.88);
  g.add(upperWin);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.78), awningMat);
  awning.position.set(2.3, 1.56, 2.18);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  g.add(awning);

  // Adjacent narrow corner townhouse store
  const sideStore = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.8, 2.4), brickMat);
  sideStore.position.set(4.3, 1.4, 0.45);
  sideStore.castShadow = true;
  sideStore.receiveShadow = true;
  g.add(sideStore);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.0, 0.1), warmStoreGlass);
  sideWin.position.set(4.3, 0.85, 1.66);
  g.add(sideWin);

  // Factory loading bay door (grounded at y = 0.0)
  const bay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.14), steelMat);
  bay.position.set(-1.1, 0.75, 1.02);
  g.add(bay);

  g.userData.trucks = trucks;
  return g;
}

function createLobbySet() {
  const g = new THREE.Group();
  const FLOOR_Y = 0.35;

  const wallMat = new THREE.MeshStandardMaterial({ map: TEX.plaster, roughness: 0.92, side: THREE.DoubleSide });
  // Solid opaque tiled floor with subtle clearcoat reflections (top at y = 0.35, zero green z-fighting)
  const floorMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    map: TEX.tile,
    roughness: 0.42,
    metalness: 0.06,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.24, roughness: 0.08, clearcoat: 1.0 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.28, 5.8), floorMat);
  floor.position.set(0, FLOOR_Y - 0.14, 0);
  floor.receiveShadow = true;
  g.add(floor);

  // Dark rubber baseboard molding around perimeter walls
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.12, 0.06), baseMat);
  backBase.position.set(0, FLOOR_Y + 0.06, -2.51);
  g.add(backBase);

  const ceil = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 5.6), wallMat);
  ceil.position.set(0, FLOOR_Y + 3.25, 0);
  g.add(ceil);

  // Back & side chipped plaster walls starting cleanly at FLOOR_Y = 0.35
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.3, 0.16), wallMat);
  backWall.position.set(0, FLOOR_Y + 1.65, -2.6);
  backWall.receiveShadow = true;
  g.add(backWall);

  for (const sx of [-2.75, 2.75]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.3, 5.6), wallMat);
    sideWall.position.set(sx, FLOOR_Y + 1.65, 0);
    sideWall.receiveShadow = true;
    g.add(sideWall);
  }

  // Peeling wall-paint decal patches & curled plaster
  const peelMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.96, side: THREE.DoubleSide });
  const curlMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.9, side: THREE.DoubleSide });
  const peelSpots = [
    [-1.45, FLOOR_Y + 2.1, -2.51, 0, 0.65, 0.42],
    [1.65, FLOOR_Y + 1.1, -2.51, 0, 0.52, 0.34],
    [0.45, FLOOR_Y + 2.55, -2.51, 0, 0.48, 0.28],
    [-2.66, FLOOR_Y + 1.4, -0.9, Math.PI / 2, 0.72, 0.38],
    [2.66, FLOOR_Y + 1.85, -1.2, -Math.PI / 2, 0.62, 0.44],
  ];
  peelSpots.forEach(([px, py, pz, ry, pw, ph]) => {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), peelMat);
    patch.position.set(px, py, pz);
    patch.rotation.y = ry;
    g.add(patch);
    const curl = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.45, ph * 0.3), curlMat);
    curl.position.set(px, py - ph * 0.35, pz + (ry === 0 ? 0.02 : 0));
    curl.rotation.y = ry;
    curl.rotation.x = 0.45;
    g.add(curl);
  });

  // Tilted framed corporate registration certificates on the back wall (zero text, graphic seals)
  const certGold = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
  const certPaper = new THREE.MeshStandardMaterial({ color: 0xfef9e7, roughness: 0.75 });
  for (const [cx, cy, tilt] of [[0.72, FLOOR_Y + 2.15, -0.09], [1.42, FLOOR_Y + 2.08, 0.07]]) {
    const frame = new THREE.Group();
    frame.position.set(cx, cy, -2.50);
    frame.rotation.z = tilt;
    frame.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.03), frameMat));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.48), certPaper);
    sheet.position.z = 0.018;
    frame.add(sheet);
    const seal = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), certGold);
    seal.position.set(0.08, -0.14, 0.022);
    frame.add(seal);
    g.add(frame);
  }

  // Crooked wall clock mounted on back wall with ticking second hand
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-0.95, FLOOR_Y + 2.35, -2.50);
  clockGroup.rotation.z = 0.16;
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), frameMat);
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.6 }));
  clockFace.position.z = 0.035;
  clockGroup.add(clockFace);
  const clockHand = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.015), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  clockHand.position.set(0, 0.06, 0.045);
  clockGroup.add(clockHand);
  g.add(clockGroup);

  // Front glass entry frame (with swinging doors at z = 2.6)
  for (const sx of [-1.85, 1.85]) {
    const frontSide = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.3, 0.16), wallMat);
    frontSide.position.set(sx, FLOOR_Y + 1.65, 2.6);
    g.add(frontSide);
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 0.16), wallMat);
  header.position.set(0, FLOOR_Y + 2.76, 2.6);
  g.add(header);

  const doorPivotL = new THREE.Group();
  doorPivotL.position.set(-0.92, FLOOR_Y, 2.6);
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.06), glassMat);
  doorL.position.set(0.45, 1.15, 0);
  doorPivotL.add(doorL);
  g.add(doorPivotL);

  const doorPivotR = new THREE.Group();
  doorPivotR.position.set(0.92, FLOOR_Y, 2.6);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.06), glassMat);
  doorR.position.set(-0.45, 1.15, 0);
  doorPivotR.add(doorR);
  g.add(doorPivotR);

  // Dual flickering overhead fluorescent light bars + rotating ceiling fan
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff });
  for (const lz of [-0.65, 1.15]) {
    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.3), frameMat);
    lampHousing.position.set(0, FLOOR_Y + 3.06, lz);
    g.add(lampHousing);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8), bulbMat);
    bulb.rotation.z = Math.PI / 2;
    bulb.position.set(0, FLOOR_Y + 2.99, lz);
    g.add(bulb);
  }

  const fanGroup = new THREE.Group();
  fanGroup.position.set(0, FLOOR_Y + 2.92, 0.25);
  fanGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.28, 12), frameMat));
  const fanRotor = new THREE.Group();
  fanRotor.position.y = -0.12;
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.02, 0.14), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 }));
    blade.position.set(Math.cos((b / 4) * TAU) * 0.32, 0, Math.sin((b / 4) * TAU) * 0.32);
    blade.rotation.y = -(b / 4) * TAU;
    blade.rotation.x = 0.18;
    fanRotor.add(blade);
  }
  fanGroup.add(fanRotor);
  g.add(fanGroup);

  // Diagonal dusty sunlight shaft streaming through doorway
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffebc2,
    transparent: true,
    opacity: 0.032,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sunShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.55, 4.6, 16, 1, true), beamMat);
  sunShaft.position.set(0.3, FLOOR_Y + 1.45, 0.9);
  sunShaft.rotation.x = 0.68;
  sunShaft.rotation.z = 0.22;
  g.add(sunShaft);

  const moteCount = 90;
  const moteMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.014, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.55 }),
    moteCount
  );
  moteMesh.frustumCulled = false;
  const moteSeeds = [];
  let mSeed = 777;
  const mrnd = () => ((mSeed = (mSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < moteCount; i++) {
    moteSeeds.push({
      x: (mrnd() - 0.5) * 3.6,
      y: FLOOR_Y + 0.35 + mrnd() * 2.4,
      z: (mrnd() - 0.5) * 3.6,
      spd: 0.4 + mrnd() * 0.8,
      ph: mrnd() * TAU,
    });
  }
  g.add(moteMesh);

  // Office swivel chair behind desk for chobby_bun.glb
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0, FLOOR_Y, -0.78);
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62 });
  const chairPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.36, 10), frameMat);
  chairPole.position.y = 0.18;
  chairGroup.add(chairPole);
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.48), chairMat);
  chairSeat.position.y = 0.38;
  chairGroup.add(chairSeat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.07), chairMat);
  chairBack.position.set(0, 0.68, -0.22);
  chairBack.rotation.x = -0.1;
  chairGroup.add(chairBack);
  g.add(chairGroup);

  // Cheap Plastic Reception Desk grounded cleanly on FLOOR_Y = 0.35 (0.65m tall -> top at y = 1.00)
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0xcbd5c8, roughness: 0.42, metalness: 0.04 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.65 });

  const desk = new THREE.Group();
  desk.position.set(0, FLOOR_Y, -0.32);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.85), plasticMat);
  top.position.y = 0.62;
  top.castShadow = true;
  top.receiveShadow = true;
  desk.add(top);

  const modesty = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.42, 0.045), plasticMat);
  modesty.position.set(0, 0.40, 0.36);
  modesty.castShadow = true;
  desk.add(modesty);

  for (const [lx, lz] of [[-0.84, -0.34], [0.84, -0.34], [-0.84, 0.34], [0.84, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 10), legMat);
    leg.position.set(lx, 0.31, lz);
    leg.castShadow = true;
    desk.add(leg);
  }

  // Retro desk phone & boxy CRT monitor on left side of desk + open Lunchbox/Sandwich on right
  const crtBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.30, 0.32), new THREE.MeshStandardMaterial({ color: 0xd6d3c9, roughness: 0.6 }));
  crtBody.position.set(-0.56, 0.80, -0.14);
  crtBody.rotation.y = 0.32;
  crtBody.castShadow = true;
  desk.add(crtBody);
  const crtScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.22), new THREE.MeshBasicMaterial({ color: 0x164e63 }));
  crtScreen.position.set(-0.51, 0.80, 0.025);
  crtScreen.rotation.y = 0.32;
  desk.add(crtScreen);

  const lunchBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.22), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 }));
  lunchBase.position.set(0.32, 0.69, 0.12);
  lunchBase.castShadow = true;
  desk.add(lunchBase);

  const lunchLid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.22), new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.35 }));
  lunchLid.position.set(0.32, 0.79, 0.0);
  lunchLid.rotation.x = -1.2;
  desk.add(lunchLid);

  const sandwich = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 3), new THREE.MeshStandardMaterial({ color: 0xe6b87d, roughness: 0.82 }));
  sandwich.position.set(0.32, 0.73, 0.12);
  desk.add(sandwich);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }));
  cup.position.set(0.56, 0.73, 0.06);
  cup.castShadow = true;
  desk.add(cup);

  g.add(desk);

  // Corner water cooler & potted wilting fern
  const cooler = new THREE.Group();
  cooler.position.set(-2.22, FLOOR_Y, -1.95);
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.92, 0.38), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }));
  cBase.position.y = 0.46;
  cBase.castShadow = true;
  cooler.add(cBase);
  const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 16), new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55, roughness: 0.1, clearcoat: 1.0 }));
  jug.position.y = 1.15;
  cooler.add(jug);
  g.add(cooler);

  const potGroup = new THREE.Group();
  potGroup.position.set(2.25, FLOOR_Y, -1.95);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.34, 14), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }));
  pot.position.y = 0.17;
  pot.castShadow = true;
  potGroup.add(pot);
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.72, side: THREE.DoubleSide });
  for (let l = 0; l < 6; l++) {
    const la = (l / 6) * TAU;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 4), fernMat);
    leaf.position.set(Math.cos(la) * 0.14, 0.42, Math.sin(la) * 0.14);
    leaf.rotation.set(Math.sin(la) * 0.65, la, -Math.cos(la) * 0.65);
    potGroup.add(leaf);
  }
  g.add(potGroup);

  // Towering Stacks of Paper Folders grounded on floor (y = 0.35) & desk corner (y = 1.00)
  const folderCols = [0xe8d5a7, 0xd9c28c, 0xf1e6cc, 0xc7d2fe, 0xfde68a];
  const folderMats = folderCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const stackPositions = [
    [-0.78, FLOOR_Y + 0.65, -0.18, 9],
    [-0.36, FLOOR_Y + 0.65, -0.42, 6],
    [-1.28, FLOOR_Y, -0.35, 24],
    [-1.78, FLOOR_Y, -1.15, 32],
    [1.35, FLOOR_Y, -0.35, 22],
    [1.82, FLOOR_Y, -1.25, 30],
    [-0.95, FLOOR_Y, -1.95, 34],
    [0.98, FLOOR_Y, -1.92, 28],
    [2.12, FLOOR_Y, 0.3, 20],
  ];
  let fSeed = 212;
  const frnd = () => ((fSeed = (fSeed * 16807) % 2147483647) / 2147483647);

  stackPositions.forEach(([sx, sy, sz, count]) => {
    const stack = new THREE.Group();
    stack.position.set(sx, sy, sz);
    for (let i = 0; i < count; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.28), folderMats[i % folderMats.length]);
      f.position.set((frnd() - 0.5) * 0.035, 0.02 + i * 0.042, (frnd() - 0.5) * 0.035);
      f.rotation.y = (frnd() - 0.5) * 0.36;
      f.castShadow = true;
      f.receiveShadow = true;
      stack.add(f);
    }
    g.add(stack);
  });

  // 3 loose folders on desk edge that tip & physically bounce onto the floor during Shot 2
  const fallingFolders = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.038, 0.26), folderMats[(i + 1) % folderMats.length]);
    f.castShadow = true;
    f.userData = {
      startPos: new THREE.Vector3(-0.74 + i * 0.03, FLOOR_Y + 1.06 + i * 0.04, -0.05),
      endPos: new THREE.Vector3(-0.98 + i * 0.16, FLOOR_Y + 0.022, 0.48 + i * 0.14),
    };
    f.position.copy(f.userData.startPos);
    g.add(f);
    fallingFolders.push(f);
  }

  // Overflowing corrugated cardboard archive boxes stacked on the lobby floor (y = 0.35)
  const boxMat = new THREE.MeshStandardMaterial({ map: TEX.cardboard, roughness: 0.88 });
  const archiveSpots = [
    [-1.95, FLOOR_Y, 0.55, 0.22],
    [-2.05, FLOOR_Y + 0.42, 0.58, -0.18],
    [1.85, FLOOR_Y, 0.65, -0.32],
    [1.92, FLOOR_Y, -0.35, 0.15],
  ];
  archiveSpots.forEach(([bx, by, bz, ry]) => {
    const abox = new THREE.Group();
    abox.position.set(bx, by, bz);
    abox.rotation.y = ry;
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.42), boxMat);
    crate.position.y = 0.21;
    crate.castShadow = true;
    crate.receiveShadow = true;
    abox.add(crate);
    for (let k = 0; k < 5; k++) {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.025), folderMats[k % folderMats.length]);
      sheet.position.set((k - 2) * 0.08, 0.44, (k % 2 === 0 ? 0.06 : -0.05));
      sheet.rotation.set((k - 2) * 0.12, (k - 2) * 0.15, (k - 2) * 0.18);
      abox.add(sheet);
    }
    g.add(abox);
  });

  return { group: g, doorPivotL, doorPivotR, bulbMat, clockHand, fallingFolders, fanRotor, moteMesh, moteSeeds };
}

function createCopperPenny(scale = 1) {
  const g = new THREE.Group();
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9733b,
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.6,
  });
  const coinDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.048, 36), copperMat);
  coinDisk.castShadow = true;
  coinDisk.receiveShadow = true;
  g.add(coinDisk);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.025, 10, 36), copperMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.022;
  g.add(rim);

  const rimBot = rim.clone();
  rimBot.position.y = -0.022;
  g.add(rimBot);

  const relief = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.015, 24), copperMat);
  relief.position.y = 0.026;
  g.add(relief);

  g.scale.setScalar(scale);
  return g;
}

function createGoldenCrestLogo(scale = 1, includeBackingRing = true) {
  const g = new THREE.Group();

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7c948,
    emissive: 0x78350f,
    emissiveIntensity: 0.12,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.15,
  });
  const darkCoreMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.65,
    roughness: 0.24,
    clearcoat: 0.9,
  });

  // Minimalist heraldic shield outline
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, -0.58);
  shieldShape.bezierCurveTo(0.32, -0.42, 0.44, -0.14, 0.44, 0.28);
  shieldShape.lineTo(0.24, 0.34);
  shieldShape.lineTo(0, 0.30);
  shieldShape.lineTo(-0.24, 0.34);
  shieldShape.lineTo(-0.44, 0.28);
  shieldShape.bezierCurveTo(-0.44, -0.14, -0.32, -0.42, 0, -0.58);

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 4,
  });
  shieldGeo.center();
  const shieldMesh = new THREE.Mesh(shieldGeo, goldMat);
  shieldMesh.position.y = -0.08;
  shieldMesh.castShadow = true;
  g.add(shieldMesh);

  // Recessed inner dark crest facet for sharp contrast
  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, -0.42);
  innerShape.bezierCurveTo(0.22, -0.30, 0.31, -0.10, 0.31, 0.20);
  innerShape.lineTo(0, 0.23);
  innerShape.lineTo(-0.31, 0.20);
  innerShape.bezierCurveTo(-0.31, -0.10, -0.22, -0.30, 0, -0.42);

  const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
    depth: 0.105,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  innerGeo.center();
  const innerMesh = new THREE.Mesh(innerGeo, darkCoreMat);
  innerMesh.position.y = -0.08;
  g.add(innerMesh);

  // Minimalist 3-peak metallic gold crown perched cleanly atop the shield
  const crownShape = new THREE.Shape();
  crownShape.moveTo(-0.30, 0);
  crownShape.lineTo(-0.36, 0.28);
  crownShape.lineTo(-0.15, 0.14);
  crownShape.lineTo(0, 0.36);
  crownShape.lineTo(0.15, 0.14);
  crownShape.lineTo(0.36, 0.28);
  crownShape.lineTo(0.30, 0);
  crownShape.closePath();

  const crownGeo = new THREE.ExtrudeGeometry(crownShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  crownGeo.center();
  const crownMesh = new THREE.Mesh(crownGeo, goldMat);
  crownMesh.position.y = 0.46;
  crownMesh.castShadow = true;
  g.add(crownMesh);

  // Subtle vertical gold monogram bar inside the shield
  const emblemBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.14), goldMat);
  emblemBar.position.y = -0.07;
  g.add(emblemBar);

  if (includeBackingRing) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 14, 48), goldMat);
    ring.position.y = 0.06;
    g.add(ring);
  }

  g.scale.setScalar(scale);
  return g;
}

function createMetallicScaleTray() {
  const g = new THREE.Group();
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.86,
    roughness: 0.24,
    envMapIntensity: 0.95,
  });
  const polishedChrome = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.55,
    envMapIntensity: 1.05,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    metalness: 0.92,
    roughness: 0.20,
    clearcoat: 0.5,
    envMapIntensity: 1.0,
  });
  const marblePlinthMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    map: TEX.marble,
    roughness: 0.25,
    metalness: 0.12,
    clearcoat: 0.7,
  });

  // Dark veined marble plinth grounded flush at y = 0.0
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.12, 40), marblePlinthMat);
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.08, 28), brassMat);
  brassCollar.position.y = 0.16;
  g.add(brassCollar);

  // Precision central chrome & brass column
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.065, 0.44, 20), polishedChrome);
  stem.position.y = 0.39;
  stem.castShadow = true;
  g.add(stem);

  // Pivoting precision balance head + tray dish
  const trayPivot = new THREE.Group();
  trayPivot.position.set(0, 0.56, 0);

  const beamBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.036, 0.055), brassMat);
  beamBar.position.set(-0.18, -0.05, 0);
  trayPivot.add(beamBar);

  const counterWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.11, 20), brushedSteel);
  counterWeight.position.set(-0.56, -0.02, 0);
  counterWeight.castShadow = true;
  trayPivot.add(counterWeight);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 24), polishedChrome);
  trayPivot.add(hub);

  const trayDish = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.055, 40), brushedSteel);
  trayDish.position.y = 0.035;
  trayDish.castShadow = true;
  trayDish.receiveShadow = true;
  trayPivot.add(trayDish);

  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.022, 12, 40), brassMat);
  trayRim.rotation.x = Math.PI / 2;
  trayRim.position.y = 0.062;
  trayPivot.add(trayRim);

  g.add(trayPivot);
  return { group: g, trayPivot };
}

function createDutchCheckpoint() {
  const g = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({ map: TEX.brick, roughness: 0.82, metalness: 0.04 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.12 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.05,
    metalness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.26,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dutchAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.22,
    roughness: 0.30,
    metalness: 0.55,
  });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffd584 });
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  // Brick-and-stone European canal bridge abutments + stepped Dutch gable accents & warm lanterns
  for (const px of [-2.15, 2.15]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.3, 3.2), brickMat);
    pier.position.set(px, 0.35, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    g.add(pier);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 3.36), stoneMat);
    coping.position.set(px, 1.54, 0);
    coping.castShadow = true;
    g.add(coping);

    // Stepped canal-house gable crest atop outer pier
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.68 - st * 0.18, 0.22, 0.36), brickMat);
      step.position.set(px * 1.15, 1.72 + st * 0.22, 0);
      step.castShadow = true;
      g.add(step);
    }

    // Brick gatehouse columns flanking the glass customs span + warm glowing canal lanterns
    for (const pz of [-1.25, 1.25]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.2, 0.46), brickMat);
      col.position.set(px * 0.9, 2.65, pz);
      col.castShadow = true;
      g.add(col);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternMat);
      lantern.position.set(px * 0.72, 1.88, pz);
      g.add(lantern);
    }
  }

  // Sleek curved glass arch span & brushed-aluminum ribs high above the open canal water
  for (const pz of [-1.22, 1.22]) {
    const archRib = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.11, 14, 48, Math.PI), aluminumMat);
    archRib.position.set(0, 1.6, pz);
    archRib.castShadow = true;
    g.add(archRib);
  }

  const archGlassGeo = new THREE.CylinderGeometry(2.03, 2.03, 2.44, 40, 1, true, 0, Math.PI);
  archGlassGeo.rotateZ(Math.PI / 2);
  archGlassGeo.rotateY(Math.PI / 2);
  const archGlass = new THREE.Mesh(archGlassGeo, glassMat);
  archGlass.position.set(0, 1.6, 0);
  g.add(archGlass);

  // Dutch orange crown spine trim atop the glass arch
  const crownSpine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 2.6), dutchAccentMat);
  crownSpine.position.set(0, 3.70, 0);
  g.add(crownSpine);

  // Physical sculpted cloth-like blindfold band wrapped cleanly around the upper brick/glass pillars (centered at y = 0, positioned at y = 2.90)
  const clothPts = [
    new THREE.Vector3(-2.16, 0.05, 1.50),
    new THREE.Vector3(-0.9, -0.04, 1.56),
    new THREE.Vector3(0.9, 0.04, 1.54),
    new THREE.Vector3(2.16, 0.00, 1.48),
    new THREE.Vector3(2.24, -0.02, 0.0),
    new THREE.Vector3(2.16, 0.02, -1.48),
    new THREE.Vector3(0.0, -0.02, -1.55),
    new THREE.Vector3(-2.16, 0.04, -1.48),
    new THREE.Vector3(-2.24, 0.00, 0.0),
    new THREE.Vector3(-2.16, 0.05, 1.50),
  ];
  const clothCurve = new THREE.CatmullRomCurve3(clothPts, true);
  const clothBandGeo = new THREE.TubeGeometry(clothCurve, 72, 0.16, 8, true);
  clothBandGeo.scale(1, 1.55, 1);
  const clothBand = new THREE.Mesh(clothBandGeo, clothMat);
  clothBand.position.y = 2.90;
  clothBand.castShadow = true;
  g.add(clothBand);

  // Sculpted knot & curved fluttering cloth tails on the right pillar
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), clothMat);
  knot.scale.set(1.2, 0.9, 1.1);
  knot.position.set(2.22, 2.92, 1.48);
  g.add(knot);

  const tailCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.22, 2.92, 1.48),
    new THREE.Vector3(2.45, 2.45, 1.65),
    new THREE.Vector3(2.68, 1.95, 1.72),
  ]);
  const tail1 = new THREE.Mesh(new THREE.TubeGeometry(tailCurve1, 16, 0.08, 6, false), clothMat);
  tail1.scale.set(1, 1, 1.4);
  g.add(tail1);

  const tailCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.22, 2.92, 1.48),
    new THREE.Vector3(2.38, 2.52, 1.24),
    new THREE.Vector3(2.55, 2.08, 1.10),
  ]);
  const tail2 = new THREE.Mesh(new THREE.TubeGeometry(tailCurve2, 16, 0.065, 6, false), clothMat);
  g.add(tail2);

  return { group: g, tail1, tail2 };
}

function createInvoiceTablet() {
  const g = new THREE.Group();
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 1.66, 0.08),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.88, clearcoat: 0.7 })
  );
  g.add(bezel);

  // Glowing holographic crimson trim
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 1.72, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.45 })
  );
  g.add(rim);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 1.46),
    new THREE.MeshBasicMaterial({ color: 0x1e0e1c })
  );
  screen.position.z = 0.045;
  g.add(screen);

  // Glowing invoice bar graphics (zero text)
  const redBarMat = new THREE.MeshBasicMaterial({ color: 0xff453a });
  const goldBarMat = new THREE.MeshBasicMaterial({ color: 0xfcd34d });
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(i === 0 ? 0.88 : 0.52 + (i % 3) * 0.12, 0.1),
      i === 0 ? redBarMat : goldBarMat
    );
    bar.position.set(-0.08, 0.52 - i * 0.19, 0.05);
    g.add(bar);
  }
  return g;
}

function createTaxChuteStage() {
  const g = new THREE.Group();
  const platMat = new THREE.MeshStandardMaterial({ map: TEX.marble, roughness: 0.38, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.84 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
  const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, metalness: 0.94, roughness: 0.16, clearcoat: 0.55 });
  const binGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.08, clearcoat: 1.0, depthWrite: false });

  // Grounded stone plaza extending down into sea with flat top surface at exact y = 0.0
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.9, 0.85, 36), platMat);
  ped.position.y = -0.425;
  ped.receiveShadow = true;
  ped.castShadow = true;
  g.add(ped);

  // Brushed-steel tax press platform & laser gantry arm
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.05, 28), steelMat);
  pad.position.set(0.42, 0.025, 0.1);
  pad.receiveShadow = true;
  g.add(pad);

  const gantryPost = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.82, 0.12), darkMetalMat);
  gantryPost.position.set(0.42, 0.41, -0.38);
  gantryPost.castShadow = true;
  g.add(gantryPost);
  const gantryArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.55), darkMetalMat);
  gantryArm.position.set(0.42, 0.78, -0.16);
  g.add(gantryArm);
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0xff2a3a }));
  emitter.position.set(0.42, 0.71, 0.06);
  g.add(emitter);

  // Worker's 10-coin stack: bottom 7 stay, top 3 (30%) get sliced & slide down steel chute!
  const coinBaseGroup = new THREE.Group();
  coinBaseGroup.position.set(0.42, 0.05, 0.1);
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.068, 28), goldMat);
    c.position.y = 0.034 + i * 0.072;
    c.castShadow = true;
    coinBaseGroup.add(c);
  }
  g.add(coinBaseGroup);

  const topCoinsGroup = new THREE.Group();
  topCoinsGroup.position.set(0.42, 0.05 + 7 * 0.072, 0.1);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.068, 28), goldMat);
    c.position.y = 0.034 + i * 0.072;
    c.castShadow = true;
    topCoinsGroup.add(c);
  }
  g.add(topCoinsGroup);

  // Glowing laser slicer plane
  const laserBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.022, 0.76),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.94 })
  );
  laserBlade.position.set(0.42, 0.05 + 7 * 0.072, 0.1);
  laserBlade.visible = false;
  g.add(laserBlade);

  // Angled brushed steel tax chute grounded at y = 0.0 beside the coin stack + transparent collector bin
  const chuteGroup = new THREE.Group();
  chuteGroup.position.set(1.24, 0.25, 0.1);
  chuteGroup.rotation.z = -0.45;
  const chuteBed = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.65), steelMat);
  chuteGroup.add(chuteBed);
  for (const sz of [-0.32, 0.32]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.18, 0.05), steelMat);
    rail.position.set(0, 0.08, sz);
    chuteGroup.add(rail);
  }
  g.add(chuteGroup);

  const collectorBin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.68), binGlassMat);
  collectorBin.position.set(2.05, 0.19, 0.1);
  g.add(collectorBin);

  return { group: g, topCoinsGroup, laserBlade };
}

// ---------- 7. World Assembly & Dynamic Elements ----------
const WORLD = {
  ready: false,
  island: null,
  islandPalms: [],
  seafoamRings: [],
  distantShips: [],
  companyB: null,
  companyA: null,
  companyATrucks: [],
  dancer: null,
  lobby: null,
  receptionist: null,
  receptionistBones: null,
  bird: null,
  emblemGroup: new THREE.Group(),
  iphoneGroup: new THREE.Group(),
  phoneSpinner: null,
  phoneMoneyBundles: [],
  phoneBundleTargets: [],
  phoneStayCoin: null,
  phoneArcCurve: null,
  phoneArcTube: null,
  politicians: [],
  worker: null,
  moneyTemplate: null,
  fireflies: null,
  fireflySeeds: [],
  impactBursts: null,
  impactSeeds: [],
  circuitLines: null,
  circuitPulses: [],
  circuitCurve: null,
  invoiceTablet: null,
  invoiceBeam: null,
  invoicePackets: [],
  penny: null,
  scaleTray: null,
  dutchCheckpoint: null,
  dutchTails: [],
  bridgeCurve: null,
  bridgeTube: null,
  bridgePackets: [],
  shockRing: null,
  bribePackets: [],
  bribeTargets: [],
  mountainMoney: null,
  endingPenny: null,
  taxChuteStage: null,
  smokePuffs: [],
};

// Coordinates: every standing/building base sits cleanly at y = 0.0 (lobby floor at y = 0.35)
const POS = {
  island: new THREE.Vector3(0, 0, 0),
  companyB: new THREE.Vector3(0, 0, 0),
  companyA: new THREE.Vector3(-20, 0, 0),
  scale: new THREE.Vector3(-17.8, 0, 2.2),
  dutch: new THREE.Vector3(-10, 0, 0),
  phoneBay: new THREE.Vector3(60, 20, 0),
  podium: new THREE.Vector3(14, 0, 6),
  ending: new THREE.Vector3(0, 0, 9.5),
};

async function initWorld() {
  const available = await fetchManifest();
  const tryLoadNormalized = async (filename, targetHeight) => {
    if (!available.has(filename)) return null;
    try {
      return await loadNormalizedGLB(`/models/${filename}`, targetHeight);
    } catch (err) {
      console.warn(`Failed loading/normalizing ${filename}:`, err);
      return null;
    }
  };

  // Load all models concurrently via loadNormalizedGLB with exact world-unit targetHeights
  const [
    islandAsset,
    buildingAsset,
    industrialAsset,
    chobbyAsset,
    moneyAsset,
    iphoneAsset,
    pol1Asset,
    pol2Asset,
    workerAsset,
    dancerAsset,
    birdAsset,
  ] = await Promise.all([
    tryLoadNormalized('tropical_island.glb', 14.0),
    tryLoadNormalized('building.glb', 4.5),
    tryLoadNormalized('old_industrial_building.glb', 4.2),
    tryLoadNormalized('chobby_bun.glb', 1.1),
    tryLoadNormalized('money_stack.glb', 0.35),
    tryLoadNormalized('iphone.glb', 0.6),
    tryLoadNormalized('scientist.glb', 1.75),
    tryLoadNormalized('scientist.glb', 1.75),
    tryLoadNormalized('scientist.glb', 1.75),
    tryLoadNormalized('female_dancer.glb', 1.7),
    tryLoadNormalized('bird.glb', 0.5),
  ]);

  // 1) Tropical Island (top surface aligned at y = 0.0) + animated shoreline seafoam rings
  if (islandAsset) {
    WORLD.island = islandAsset.wrapper;
    WORLD.island.updateMatrixWorld(true);
    const rc = new THREE.Raycaster(new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, -1, 0));
    const hits = rc.intersectObject(WORLD.island, true);
    const surfaceY = hits.length > 0 ? hits[0].point.y : islandAsset.size.y * 0.4;
    WORLD.island.position.set(POS.island.x, -surfaceY, POS.island.z);
  } else {
    const isl = createIslandFallback();
    WORLD.island = isl.group;
    WORLD.islandPalms = isl.palms;
    WORLD.island.position.copy(POS.island);
  }
  scene.add(WORLD.island);

  for (const [rx, rz, sx, sz] of [
    [6.7, 6.5, POS.island.x, POS.island.z],
    [7.6, 7.4, POS.island.x, POS.island.z],
    [9.4, 8.8, POS.companyA.x, POS.companyA.z],
  ]) {
    const foam = createSeafoamRing(rx, rz, sx, sz);
    scene.add(foam);
    WORLD.seafoamRings.push(foam);
  }

  // 2) Company B (building.glb, targetHeight = 4.5, grounded at y = 0.0) + warm interior window glow + contact shadow
  if (buildingAsset) {
    WORLD.companyB = buildingAsset.wrapper;
  } else {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 4.5, 3.0),
      new THREE.MeshStandardMaterial({ map: TEX.plaster, roughness: 0.85 })
    );
    box.position.y = 2.25;
    WORLD.companyB = new THREE.Group();
    WORLD.companyB.add(box);
  }
  WORLD.companyB.position.copy(POS.companyB);
  WORLD.companyB.add(makeContactShadow(2.2, 2.0, 0.015));
  scene.add(WORLD.companyB);

  // Distant ocean cargo ships & sailboats on horizon for scale and life
  const shipHullMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
  const shipSailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  for (const [sx, sz, sYaw, isCargo] of [[-12, -26, 0.25, true], [22, -24, -0.6, false], [26, 16, 2.2, false]]) {
    const ship = new THREE.Group();
    ship.position.set(sx, -0.22, sz);
    ship.rotation.y = sYaw;
    if (isCargo) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.95), shipHullMat);
      hull.position.y = 0.15;
      ship.add(hull);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.75, 0.78), shipSailMat);
      bridge.position.set(-1.1, 0.68, 0);
      ship.add(bridge);
      for (let c = 0; c < 4; c++) {
        const cont = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.34, 0.68),
          new THREE.MeshStandardMaterial({ color: c % 2 === 0 ? 0xd97706 : 0x0284c7, roughness: 0.6 })
        );
        cont.position.set(-0.2 + c * 0.5, 0.55, 0);
        ship.add(cont);
      }
    } else {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 1.35, 8), shipSailMat);
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1.2, 1, 0.45);
      ship.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.45, 6), shipHullMat);
      mast.position.y = 0.72;
      ship.add(mast);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 3), shipSailMat);
      sail.position.set(0, 0.78, 0.18);
      sail.scale.set(0.18, 1, 1);
      ship.add(sail);
    }
    ship.userData = { sx, sz, sYaw };
    scene.add(ship);
    WORLD.distantShips.push(ship);
  }

  // 3) Company A (old_industrial_building.glb / fallback, targetHeight = 4.2, grounded at y = 0.0)
  WORLD.companyA = industrialAsset ? industrialAsset.wrapper : createIndustrialFallback();
  WORLD.companyA.position.copy(POS.companyA);
  WORLD.companyATrucks = WORLD.companyA.userData.trucks || [];
  WORLD.companyA.add(makeContactShadow(3.6, 2.8, 0.015));
  scene.add(WORLD.companyA);

  if (dancerAsset) {
    dancerAsset.wrapper.position.set(POS.companyA.x + 2.2, 0, POS.companyA.z + 2.4);
    scene.add(dancerAsset.wrapper);
    WORLD.dancer = dancerAsset;
  }

  // Thick layered smoking puffs rising cleanly from Company A's 4.2-tall smokestacks
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.48, roughness: 0.96 });
  for (let i = 0; i < 12; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.08, 1), smokeMat);
    puff.userData = { idx: i, stackX: i % 2 === 0 ? -2.6 : -1.5 };
    WORLD.companyA.add(puff);
    WORLD.smokePuffs.push(puff);
  }

  // 4) Detailed Dusty Lobby Interior inside Company B doorway (floor top cleanly at y = 0.35)
  WORLD.lobby = createLobbySet();
  WORLD.lobby.group.position.set(POS.companyB.x, 0, POS.companyB.z);
  WORLD.lobby.group.visible = false;
  scene.add(WORLD.lobby.group);

  // Receptionist (chobby_bun.glb, targetHeight = 1.1) seated cleanly in chair behind desk above y = 0.35
  if (chobbyAsset) {
    chobbyAsset.wrapper.position.set(0, 0.35, -0.68);
    chobbyAsset.wrapper.rotation.y = 0;
    WORLD.lobby.group.add(chobbyAsset.wrapper);
    WORLD.receptionist = chobbyAsset;
    WORLD.receptionistBones = getReceptionistBones(chobbyAsset);
  }

  // 5) Flying Bird (bird.glb, targetHeight = 0.5)
  if (birdAsset) {
    scene.add(birdAsset.wrapper);
    WORLD.bird = birdAsset;
  }

  // 6) Sleek Minimalist 3D Golden Shield/Crown Rooftop Emblem above 4.5-tall Company B + Halo Ring
  WORLD.emblemGroup.position.set(POS.companyB.x, 5.45, POS.companyB.z);
  const rooftopCrest = createGoldenCrestLogo(1.15, true);
  WORLD.emblemGroup.add(rooftopCrest);
  const emblemGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffd166, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  emblemGlow.scale.set(1.9, 1.9, 1);
  WORLD.emblemGroup.add(emblemGlow);
  WORLD.emblemGroup.visible = false;
  scene.add(WORLD.emblemGroup);

  // 7) Money Stack Template (money_stack.glb, targetHeight = 0.35)
  if (moneyAsset) {
    WORLD.moneyTemplate = moneyAsset.wrapper;
  } else {
    const mBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.10, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 })
    );
    mBox.position.y = 0.05;
    WORLD.moneyTemplate = new THREE.Group();
    WORLD.moneyTemplate.add(mBox);
  }

  const cloneMoney = (s = 1) => {
    const m = WORLD.moneyTemplate.clone(true);
    m.scale.setScalar(s);
    return m;
  };

  // 8) Shot 4: Luxury Commercial iPhone Stage + RectAreaLight Softboxes + Sculpted Mini Island
  WORLD.iphoneGroup.position.copy(POS.phoneBay);
  const phoneStageBackdrop = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x050a14, side: THREE.BackSide, roughness: 0.92 })
  );
  WORLD.iphoneGroup.add(phoneStageBackdrop);

  // Curved vertical architectural studio louvers behind stage for glossy rim contrast
  const louverMat = new THREE.MeshPhysicalMaterial({ color: 0x162033, roughness: 0.34, metalness: 0.62, clearcoat: 0.35 });
  for (let i = -7; i <= 7; i++) {
    const ang = (i / 9) * 1.15;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.6, 0.12), louverMat);
    louver.position.set(Math.sin(ang) * 6.2, 1.4, -Math.cos(ang) * 5.6);
    louver.rotation.y = -ang;
    WORLD.iphoneGroup.add(louver);
  }

  const studioFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 0.2, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x091222, roughness: 0.28, metalness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.24 })
  );
  studioFloor.position.y = -0.45;
  studioFloor.receiveShadow = true;
  WORLD.iphoneGroup.add(studioFloor);

  // Studio RectAreaLight softbox panels on GPU for clean elongated highlights across glass & gold
  if (!isSoftwareGl) {
    const softKey = new THREE.RectAreaLight(0xfff5e4, 2.8, 2.2, 3.2);
    softKey.position.set(2.4, 2.1, 2.8);
    softKey.lookAt(0, 0.35, 0);
    WORLD.iphoneGroup.add(softKey);

    const softRim = new THREE.RectAreaLight(0x7dd3fc, 1.8, 2.0, 3.0);
    softRim.position.set(-2.5, 1.9, -1.8);
    softRim.lookAt(0, 0.35, 0);
    WORLD.iphoneGroup.add(softRim);
  }

  // Sleek dark-slate retail display turntable + brushed-brass inlay (top surface flush at local y = 0.0)
  const slateTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.08, 0.14, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.24, metalness: 0.38, clearcoat: 0.62, clearcoatRoughness: 0.2 })
  );
  slateTop.position.y = -0.07;
  slateTop.receiveShadow = true;
  slateTop.castShadow = true;
  WORLD.iphoneGroup.add(slateTop);

  const tableColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.88, 0.26, 40),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.58 })
  );
  tableColumn.position.y = -0.26;
  tableColumn.receiveShadow = true;
  WORLD.iphoneGroup.add(tableColumn);

  const pedBrassRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.02, 12, 48),
    new THREE.MeshStandardMaterial({ color: 0xf7c948, emissive: 0x92400e, emissiveIntensity: 0.22, metalness: 0.9, roughness: 0.2 })
  );
  pedBrassRim.rotation.x = Math.PI / 2;
  pedBrassRim.position.y = -0.004;
  WORLD.iphoneGroup.add(pedBrassRim);

  const innerLedRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.012, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
  );
  innerLedRing.rotation.x = Math.PI / 2;
  innerLedRing.position.y = 0.002;
  WORLD.iphoneGroup.add(innerLedRing);

  const overheadRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.025, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xfff5db })
  );
  overheadRing.rotation.x = Math.PI / 2;
  overheadRing.position.set(0, 1.85, 0);
  WORLD.iphoneGroup.add(overheadRing);

  const phoneSpinner = new THREE.Group();
  phoneSpinner.position.set(-0.18, 0.31, 0);
  WORLD.iphoneGroup.add(phoneSpinner);
  WORLD.phoneSpinner = phoneSpinner;

  if (iphoneAsset) {
    let backCoverZ = 0.0172 * iphoneAsset.scale;
    iphoneAsset.wrapper.traverse((n) => {
      if (n.isMesh) {
        if (n.name.toLowerCase().includes('apple_logo')) {
          n.visible = false;
        }
        if (n.name === 'Body_Body_0') {
          const bb = new THREE.Box3().setFromObject(n);
          backCoverZ = bb.max.z;
        }
      }
    });

    iphoneAsset.wrapper.position.set(0, -0.3, 0);
    phoneSpinner.add(iphoneAsset.wrapper);

    // Emboss small 3D Golden Shield/Crown Logo strictly onto the +Z BACK COVER (never front glass -Z)
    const backCrest = createGoldenCrestLogo(0.068, false);
    backCrest.position.set(0, -0.01, backCoverZ + 0.004);
    backCrest.rotation.y = 0;
    phoneSpinner.add(backCrest);
  }

  // Stacking money_stack.glb bundles beside the iPhone on the table (24 bundles -> 23 launch, 1 tiny coin stays)
  for (let i = 0; i < 24; i++) {
    const b = cloneMoney(0.54);
    const col = i % 2;
    const row = Math.floor(i / 2) % 2;
    const tier = Math.floor(i / 4);
    const tx = 0.24 + col * 0.19;
    const ty = tier * 0.068;
    const tz = -0.08 + row * 0.16;
    b.position.set(tx, ty, tz);
    b.rotation.y = ((i * 0.27) % 0.3) - 0.15;
    WORLD.iphoneGroup.add(b);
    WORLD.phoneMoneyBundles.push(b);
    WORLD.phoneBundleTargets.push(new THREE.Vector3(tx, ty, tz));
  }

  WORLD.phoneStayCoin = createCopperPenny(0.14);
  WORLD.phoneStayCoin.position.set(0.32, 0.014, 0.22);
  WORLD.iphoneGroup.add(WORLD.phoneStayCoin);

  // Detailed miniature island diorama for the 99% launch destination in Shot 4
  const miniIsland = new THREE.Group();
  miniIsland.position.set(4.2, -0.35, -3.2);
  const miniSea = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  miniSea.rotation.x = -Math.PI / 2;
  miniSea.position.y = 0.02;
  miniIsland.add(miniSea);
  const miniSand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.25, 0.24, 28),
    new THREE.MeshStandardMaterial({ color: 0xe5ca8b, roughness: 0.85 })
  );
  miniSand.position.y = 0.12;
  miniIsland.add(miniSand);
  const miniTurf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.85, 0.14, 24),
    new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.82 })
  );
  miniTurf.position.y = 0.26;
  miniIsland.add(miniTurf);
  const miniBldg = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.72, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xfbbf24, emissiveIntensity: 0.16, roughness: 0.55 })
  );
  miniBldg.position.y = 0.68;
  miniIsland.add(miniBldg);
  WORLD.iphoneGroup.add(miniIsland);

  WORLD.phoneArcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.26, 0.02),
    new THREE.Vector3(1.15, 1.38, -0.55),
    new THREE.Vector3(2.35, 2.48, -1.55),
    new THREE.Vector3(3.45, 1.65, -2.55),
    new THREE.Vector3(4.2, 0.45, -3.2),
  ]);
  WORLD.phoneArcTube = new THREE.Mesh(
    new THREE.TubeGeometry(WORLD.phoneArcCurve, 56, 0.028, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9 })
  );
  WORLD.phoneArcTube.visible = false;
  WORLD.iphoneGroup.add(WORLD.phoneArcTube);

  WORLD.iphoneGroup.visible = false;
  scene.add(WORLD.iphoneGroup);

  // Company A phone payment pile grounded on y = 0.0 outside storefront
  WORLD.companyAPile = new THREE.Group();
  WORLD.companyAPile.position.set(POS.companyA.x + 1.8, 0, POS.companyA.z + 2.6);
  for (let i = 0; i < 18; i++) {
    const b = cloneMoney(1.3);
    const layer = Math.floor(i / 6), idx = i % 6;
    b.position.set(((idx % 3) - 1) * 0.28, layer * 0.14, (Math.floor(idx / 3) - 0.5) * 0.45);
    b.rotation.y = (i * 0.37) % 0.6 - 0.3;
    WORLD.companyAPile.add(b);
  }
  WORLD.companyAPile.visible = false;
  scene.add(WORLD.companyAPile);

  // 9) 12,000 Corporate Firefly Particles entering Company B windows (InstancedMesh)
  const ffCount = 460;
  const ffGeo = new THREE.OctahedronGeometry(0.072, 0);
  const ffMat = new THREE.MeshBasicMaterial({ color: 0xffe082 });
  WORLD.fireflies = new THREE.InstancedMesh(ffGeo, ffMat, ffCount);
  WORLD.fireflies.frustumCulled = false;
  let ffSeed = 991;
  const ffRnd = () => ((ffSeed = (ffSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < ffCount; i++) {
    WORLD.fireflySeeds.push({
      ang: ffRnd() * TAU,
      rad: 1.8 + ffRnd() * 10,
      y0: 1.0 + ffRnd() * 7.5,
      phase: ffRnd(),
      speed: 0.7 + ffRnd() * 0.8,
      winY: 0.8 + Math.floor(ffRnd() * 5) * 0.72,
      winX: (ffRnd() - 0.5) * 2.1,
    });
  }
  scene.add(WORLD.fireflies);

  // 10) Glowing Golden Circuit Split Diorama Lines + Animated Traveling Energy Pulses
  WORLD.circuitLines = new THREE.Group();
  const circuitMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.78 });
  const cPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(POS.companyB.x, 0.12, POS.companyB.z),
    new THREE.Vector3(-6.5, 0.35, 0.6),
    new THREE.Vector3(-13.5, 0.35, 0.8),
    new THREE.Vector3(POS.companyA.x, 0.12, POS.companyA.z),
  ]);
  WORLD.circuitCurve = cPath;
  const cTube = new THREE.Mesh(new THREE.TubeGeometry(cPath, 52, 0.095, 8, false), circuitMat);
  WORLD.circuitLines.add(cTube);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const radial = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.06, 0.09), circuitMat);
    radial.position.set(POS.companyB.x + Math.cos(a) * 3.0, 0.06, POS.companyB.z + Math.sin(a) * 3.0);
    radial.rotation.y = -a;
    WORLD.circuitLines.add(radial);
  }
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });
  for (let i = 0; i < 8; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), pulseMat);
    WORLD.circuitLines.add(bead);
    WORLD.circuitPulses.push(bead);
  }
  WORLD.circuitLines.visible = false;
  scene.add(WORLD.circuitLines);

  // 11) Red-Hot Invoice Tablet & Siphon Beam (Company B -> Company A)
  WORLD.invoiceTablet = createInvoiceTablet();
  WORLD.invoiceTablet.position.set(POS.companyB.x, 5.1, POS.companyB.z + 1.0);
  WORLD.invoiceTablet.visible = false;
  scene.add(WORLD.invoiceTablet);

  const invoiceCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(POS.companyB.x, 4.4, POS.companyB.z),
    new THREE.Vector3(-10, 7.6, 1.4),
    new THREE.Vector3(POS.companyA.x + 1.8, 1.2, POS.companyA.z + 2.6)
  );
  WORLD.invoiceCurve = invoiceCurve;
  const beamGeo = new THREE.TubeGeometry(invoiceCurve, 48, 0.14, 10, false);
  WORLD.invoiceBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({ color: 0xff453a, transparent: true, opacity: 0.92 })
  );
  WORLD.invoiceBeam.visible = false;
  scene.add(WORLD.invoiceBeam);

  for (let i = 0; i < 14; i++) {
    const m = cloneMoney(1.2);
    m.visible = false;
    scene.add(m);
    WORLD.invoicePackets.push(m);
  }

  // 12) Shot 5: Precision Metallic Scale/Tray on the Left + Single Copper Penny
  WORLD.scaleTray = createMetallicScaleTray();
  WORLD.scaleTray.group.position.copy(POS.scale);
  WORLD.scaleTray.group.add(makeContactShadow(1.0, 1.0, 0.01));
  scene.add(WORLD.scaleTray.group);

  WORLD.penny = createCopperPenny(0.55);
  WORLD.penny.position.set(POS.scale.x, 2.6, POS.scale.z);
  WORLD.penny.visible = false;
  scene.add(WORLD.penny);

  // 13) 40ms Dutch Sandwich Curved Ocean Map Trajectory + Brick-and-Glass Canal Bridge Checkpoint
  const dutchGate = createDutchCheckpoint();
  WORLD.dutchCheckpoint = dutchGate.group;
  WORLD.dutchTails = [dutchGate.tail1, dutchGate.tail2];
  WORLD.dutchCheckpoint.position.copy(POS.dutch);
  scene.add(WORLD.dutchCheckpoint);

  WORLD.bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(POS.companyA.x + 2.0, 1.4, POS.companyA.z + 1.2),
    new THREE.Vector3(-15.5, 2.65, 1.1),
    new THREE.Vector3(POS.dutch.x, 2.05, POS.dutch.z),
    new THREE.Vector3(-4.8, 2.85, 0.75),
    new THREE.Vector3(POS.companyB.x, 2.0, POS.companyB.z),
  ]);
  WORLD.bridgeTube = new THREE.Mesh(
    new THREE.TubeGeometry(WORLD.bridgeCurve, 72, 0.1, 10, false),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 })
  );
  WORLD.bridgeTube.visible = false;
  scene.add(WORLD.bridgeTube);

  for (let i = 0; i < 30; i++) {
    const bundle = cloneMoney(1.35);
    bundle.visible = false;
    scene.add(bundle);
    WORLD.bridgePackets.push(bundle);
  }

  WORLD.shockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.95, 48),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, side: THREE.DoubleSide })
  );
  WORLD.shockRing.rotation.x = -Math.PI / 2;
  WORLD.shockRing.position.set(POS.companyB.x, 0.12, POS.companyB.z);
  scene.add(WORLD.shockRing);

  // 14) Shot 6: Neoclassical Marble Senate Terrace + Standing Scientists + Cash Mounds
  const podiumGroup = new THREE.Group();
  podiumGroup.position.copy(POS.podium);
  const marbleMat = new THREE.MeshPhysicalMaterial({ map: TEX.marble, roughness: 0.28, metalness: 0.08, clearcoat: 0.45 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.18 });

  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 0.5, 40), marbleMat);
  step1.position.y = -0.35;
  step1.receiveShadow = true;
  podiumGroup.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.3, 0.35, 40), marbleMat);
  step2.position.y = -0.175;
  step2.receiveShadow = true;
  podiumGroup.add(step2);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(3.02, 0.045, 10, 44), goldTrimMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.0;
  podiumGroup.add(trimRing);

  // Fluted neoclassical stone columns framing the back arc of the senate terrace
  for (let c = 0; c < 4; c++) {
    const ca = 0.25 + (c / 3) * 1.55;
    const cx = Math.cos(ca) * 2.45;
    const cz = Math.sin(ca) * 2.45;
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), marbleMat);
    colBase.position.set(cx, 0.09, cz);
    podiumGroup.add(colBase);
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 2.65, 14), marbleMat);
    colShaft.position.set(cx, 1.48, cz);
    colShaft.castShadow = true;
    colShaft.receiveShadow = true;
    podiumGroup.add(colShaft);
    const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.46), marbleMat);
    colCap.position.set(cx, 2.86, cz);
    podiumGroup.add(colCap);
  }
  podiumGroup.add(makeContactShadow(3.2, 3.2, 0.01));
  scene.add(podiumGroup);
  WORLD.podiumGroup = podiumGroup;

  const polAssets = [
    { asset: pol1Asset, x: -0.68, z: 0.25 },
    { asset: pol2Asset, x: 0.68, z: -0.25 },
  ];
  for (const sp of polAssets) {
    if (!sp.asset) continue;
    sp.asset.wrapper.position.set(POS.podium.x + sp.x, 0.0, POS.podium.z + sp.z);
    const faceIslandRotY = Math.atan2(POS.companyB.x - sp.asset.wrapper.position.x, POS.companyB.z - sp.asset.wrapper.position.z);
    sp.asset.wrapper.rotation.y = faceIslandRotY;
    scene.add(sp.asset.wrapper);
    WORLD.politicians.push({
      asset: sp.asset,
      bones: getScientistBones(sp.asset),
      baseRotY: faceIslandRotY,
    });
  }

  // Everyday worker in Act 7 (scientist.glb, targetHeight = 1.75, grounded at y = 0.0, natural standing pose)
  if (workerAsset) {
    workerAsset.wrapper.position.set(POS.ending.x - 0.45, 0.0, POS.ending.z);
    workerAsset.wrapper.rotation.y = 0.38;
    scene.add(workerAsset.wrapper);
    WORLD.worker = { asset: workerAsset, bones: getScientistBones(workerAsset) };
  }

  let pSeed = 515;
  const prnd = () => ((pSeed = (pSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 36; i++) {
    const b = cloneMoney(1.15);
    b.visible = false;
    scene.add(b);
    WORLD.bribePackets.push(b);

    const ang = (i / 36) * TAU * 2.4 + prnd() * 0.45;
    const rad = 1.05 + (i % 5) * 0.25 + prnd() * 0.14;
    const stackLayer = Math.floor(i / 12);
    WORLD.bribeTargets.push(
      new THREE.Vector3(
        POS.podium.x + Math.cos(ang) * rad,
        stackLayer * 0.125,
        POS.podium.z + Math.sin(ang) * rad
      )
    );
  }

  // 15) Act 7 Worker Tax Chute (grounded at y = 0.0) + Towering Golden Pyramid Empire on Company B
  WORLD.taxChuteStage = createTaxChuteStage();
  WORLD.taxChuteStage.group.position.copy(POS.ending);
  WORLD.taxChuteStage.group.add(makeContactShadow(2.8, 2.8, 0.01));
  scene.add(WORLD.taxChuteStage.group);

  WORLD.mountainMoney = new THREE.Group();
  WORLD.mountainMoney.position.set(POS.companyB.x, 0, POS.companyB.z);
  let mSeed = 808;
  const mrnd = () => ((mSeed = (mSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 110; i++) {
    const ang = mrnd() * TAU;
    const rad = 1.1 + mrnd() * 3.1;
    const h = (1 - (rad - 1.1) / 3.3) * 3.5 + mrnd() * 0.85;
    const b = cloneMoney(1.3 + mrnd() * 0.75);
    const ty = h * 0.54;
    b.position.set(Math.cos(ang) * rad, ty, Math.sin(ang) * rad);
    b.rotation.set((mrnd() - 0.5) * 0.48, mrnd() * TAU, (mrnd() - 0.5) * 0.48);
    b.userData = { targetY: ty, radialFrac: (rad - 1.1) / 3.1, baseScale: b.scale.x };
    WORLD.mountainMoney.add(b);
  }
  const bullionMat = new THREE.MeshPhysicalMaterial({ color: 0xf7c948, metalness: 0.96, roughness: 0.14, clearcoat: 0.8 });
  for (let gIdx = 0; gIdx < 16; gIdx++) {
    const ga = (gIdx / 16) * TAU;
    const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.22), bullionMat);
    ingot.position.set(Math.cos(ga) * (2.4 + (gIdx % 3) * 0.35), 0.12 + (gIdx % 2) * 0.18, Math.sin(ga) * (2.4 + (gIdx % 3) * 0.35));
    ingot.rotation.y = ga + 0.4;
    ingot.castShadow = true;
    WORLD.mountainMoney.add(ingot);
  }
  WORLD.mountainMoney.visible = false;
  scene.add(WORLD.mountainMoney);

  WORLD.endingPenny = createCopperPenny(0.45);
  WORLD.endingPenny.position.set(POS.companyB.x + 1.5, 0.8, POS.companyB.z + 2.2);
  WORLD.endingPenny.visible = false;
  scene.add(WORLD.endingPenny);

  // 16) Deterministic Impact Dust & Sparkle Particle Burst System (120 particles)
  const impCount = 120;
  WORLD.impactBursts = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.85 }),
    impCount
  );
  WORLD.impactBursts.frustumCulled = false;
  WORLD.impactBursts.visible = false;
  let impSeed = 4242;
  const irnd = () => ((impSeed = (impSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < impCount; i++) {
    const a = irnd() * TAU;
    const spd = 1.1 + irnd() * 2.2;
    WORLD.impactSeeds.push({
      vx: Math.cos(a) * spd,
      vy: 0.9 + irnd() * 2.2,
      vz: Math.sin(a) * spd,
      scale: 0.6 + irnd() * 0.9,
      spin: (irnd() - 0.5) * 12,
    });
  }
  scene.add(WORLD.impactBursts);

  WORLD.ready = true;
}

// ---------- 8. Deterministic GSAP 91.0-Second Master Timeline ----------
const STATE = {
  camX: 8.5,
  camY: 6.5,
  camZ: 11.5,
  lookX: 0,
  lookY: 2.0,
  lookZ: 0,
  fov: 42,
  shakeAmp: 0,

  // Story beat weights (0..1)
  fireflyIn: 0,
  doorOpen: 0,
  insideLobby: 0,
  chobbyStartle: 0,
  folderFall: 0,
  circuitGlow: 0,
  emblemScale: 0,
  phoneActive: 0,
  phoneDrop: 0,
  phoneSpin: 0,
  phoneStackProg: 0,
  phoneAnticipate: 0,
  phoneLaunch: 0,
  pileDrop: 0,
  invoiceFire: 0,
  invoiceAnticipate: 0,
  siphonOut: 0,
  scaleActive: 0,
  pennyDrop: 0,
  pennyImpact: 0,
  bridgeStream: 0,
  shockPulse: 0,
  polBribe: 0,
  polRecoil: 0,
  polTurn: 0,
  taxLaser: 0,
  taxSlice: 0,
  mountainRise: 0,
  endingPennyDrop: 0,
};

const IMPACT_EVENTS = [
  { t: 13.38, x: -0.92, y: 0.39, z: 0.52, spread: 0.55 },
  { t: 41.48, x: 59.82, y: 20.04, z: 0.0, spread: 0.35 },
  { t: 53.25, x: -18.2, y: 0.08, z: 2.6, spread: 1.0 },
  { t: 61.50, x: -17.8, y: 0.62, z: 2.2, spread: 0.45 },
  { t: 69.52, x: 0.0, y: 0.4, z: 0.0, spread: 1.8 },
  { t: 77.60, x: 14.0, y: 0.15, z: 6.0, spread: 1.25 },
  { t: 87.20, x: 1.5, y: 0.2, z: 2.2, spread: 0.7 },
];

function triggerShake(tl, atTime, peak = 0.06, dur = 0.36) {
  tl.set(STATE, { shakeAmp: peak }, atTime);
  tl.to(STATE, { shakeAmp: 0, duration: dur, ease: 'power2.out' }, atTime + 0.02);
}

function buildMasterTimeline() {
  const tl = gsap.timeline({ paused: true });

  // === ACT 1 (0.0s -> 8.0s): The Island & 12,000 Companies ===
  tl.set(STATE, {
    camX: 8.2, camY: 6.2, camZ: 11.0,
    lookX: 0, lookY: 2.0, lookZ: 0,
    fov: 42, shakeAmp: 0, insideLobby: 0, fireflyIn: 0, chobbyStartle: 0, folderFall: 0,
  }, 0);

  tl.to(STATE, {
    camX: -6.2, camY: 5.2, camZ: 10.6,
    lookX: 0, lookY: 2.0, lookZ: 0,
    duration: 4.5, ease: 'power1.inOut',
  }, 0);

  tl.to(STATE, {
    camX: 0.0, camY: 2.2, camZ: 7.4,
    lookX: 0, lookY: 2.0, lookZ: 0,
    fireflyIn: 1,
    duration: 3.5, ease: 'power3.inOut',
  }, 4.5);

  // === ACT 2 (8.0s -> 17.0s): Inside the Detailed Lobby (floor at y = 0.35) ===
  tl.set(STATE, { insideLobby: 1 }, 9.2);
  tl.to(STATE, { doorOpen: 1, duration: 1.4, ease: 'power2.out' }, 9.2);
  tl.to(STATE, {
    camX: 0.0, camY: 1.72, camZ: 4.5,
    lookX: 0, lookY: 1.22, lookZ: -0.45,
    duration: 2.8, ease: 'power3.inOut',
  }, 8.2);

  // Receptionist startled lean-back as camera pushes in + folders slide off desk & bounce on floor
  tl.to(STATE, { chobbyStartle: 1, duration: 0.45, ease: 'power2.out' }, 10.7);
  tl.to(STATE, { chobbyStartle: 0, duration: 1.1, ease: 'elastic.out(1, 0.5)' }, 11.2);
  tl.to(STATE, { folderFall: 1, duration: 0.65, ease: 'power2.in' }, 12.75);
  triggerShake(tl, 13.38, 0.045, 0.3);

  tl.to(STATE, {
    camX: 0.65, camY: 1.65, camZ: 3.25,
    lookX: 0.05, lookY: 1.18, lookZ: -0.45,
    duration: 3.2, ease: 'sine.inOut',
  }, 11.0);
  tl.to(STATE, {
    camX: -0.65, camY: 1.68, camZ: 3.3,
    lookX: 0.0, lookY: 1.18, lookZ: -0.45,
    duration: 2.8, ease: 'sine.inOut',
  }, 14.2);

  // === ACT 3 (17.0s -> 41.0s): The Split (Company A City Block vs Company B) ===
  tl.set(STATE, { insideLobby: 0, doorOpen: 0, fireflyIn: 0, folderFall: 0 }, 17.0);
  tl.to(STATE, {
    camX: -4.2, camY: 5.0, camZ: 10.8,
    lookX: -4.0, lookY: 1.8, lookZ: 0,
    circuitGlow: 1,
    duration: 3.8, ease: 'expo.out',
  }, 17.0);

  // Whip-pan across ocean to Company A city street & factories
  tl.to(STATE, {
    camX: -18.2, camY: 3.1, camZ: 8.6,
    lookX: -20.0, lookY: 1.8, lookZ: 0.4,
    duration: 5.5, ease: 'power3.inOut',
  }, 21.0);
  tl.to(STATE, {
    camX: -21.2, camY: 2.6, camZ: 7.8,
    lookX: -19.5, lookY: 1.9, lookZ: 0.6,
    duration: 4.5, ease: 'sine.inOut',
  }, 26.5);

  // Whip-pan back to Company B & Golden Shield/Crown Rooftop Crest
  tl.to(STATE, {
    camX: 1.8, camY: 4.2, camZ: 8.0,
    lookX: 0, lookY: 2.6, lookZ: 0,
    duration: 3.2, ease: 'power3.inOut',
  }, 31.0);
  tl.to(STATE, { emblemScale: 1, duration: 0.95, ease: 'elastic.out(1, 0.55)' }, 32.8);
  tl.to(STATE, {
    camX: -1.6, camY: 4.4, camZ: 7.6,
    lookX: 0, lookY: 2.8, lookZ: 0,
    duration: 6.8, ease: 'sine.inOut',
  }, 34.2);

  // === ACT 4 (41.0s -> 58.0s): Dark-Slate iPhone Table + Macro Crest + Anticipation & 99% Arc Launch ===
  tl.set(STATE, {
    phoneActive: 1, circuitGlow: 0, emblemScale: 0,
    phoneDrop: 0, phoneSpin: 0, phoneStackProg: 0, phoneAnticipate: 0, phoneLaunch: 0,
  }, 41.0);
  tl.set(STATE, {
    camX: 60.06, camY: 20.42, camZ: 1.72,
    lookX: 60.05, lookY: 20.28, lookZ: 0,
    fov: 38,
  }, 41.0);

  // Gravity drop & physical bounce of iPhone onto dark-slate table
  tl.to(STATE, { phoneDrop: 1, duration: 0.55, ease: 'bounce.out' }, 41.0);
  triggerShake(tl, 41.18, 0.055, 0.3);

  // Tight macro close-up (fov 35) orbiting to spotlight embossed Golden Crest on back cover while cash stacks up
  tl.to(STATE, {
    fov: 35,
    camZ: 1.48,
    phoneSpin: 1,
    phoneStackProg: 1,
    duration: 5.2, ease: 'power2.inOut',
  }, 41.6);

  // Pull back slightly & compress bundles for 0.22s anticipation before firing along curved parabolic arc
  tl.to(STATE, {
    fov: 42,
    camX: 61.15, camY: 21.15, camZ: 3.65,
    lookX: 61.2, lookY: 20.45, lookZ: -0.9,
    duration: 2.2, ease: 'power3.inOut',
  }, 46.8);
  tl.to(STATE, { phoneAnticipate: 1, duration: 0.22, ease: 'back.in(2)' }, 47.18);
  tl.set(STATE, { phoneAnticipate: 0 }, 47.4);
  tl.to(STATE, {
    phoneLaunch: 1,
    duration: 5.2, ease: 'power2.inOut',
  }, 47.4);

  // Wide ocean follow-through: Company A cash pile drops with bounce, then anticipates and blasts via invoice siphon
  tl.set(STATE, { phoneActive: 0, fov: 42, pileDrop: 0, invoiceAnticipate: 0 }, 52.8);
  tl.set(STATE, {
    camX: -10.5, camY: 6.2, camZ: 16.5,
    lookX: -10.0, lookY: 2.0, lookZ: 0.8,
  }, 52.8);
  tl.to(STATE, { pileDrop: 1, duration: 0.55, ease: 'bounce.out' }, 52.85);
  triggerShake(tl, 53.05, 0.05, 0.3);

  tl.to(STATE, {
    invoiceFire: 1,
    duration: 1.4, ease: 'power2.inOut',
  }, 52.9);
  tl.to(STATE, { invoiceAnticipate: 1, duration: 0.2, ease: 'back.in(2)' }, 54.2);
  tl.set(STATE, { invoiceAnticipate: 0 }, 54.4);
  tl.to(STATE, {
    siphonOut: 1,
    duration: 3.4, ease: 'power2.in',
  }, 54.4);

  // === ACT 5 (58.0s -> 71.0s): Macro Scale Coin Impact + 3D Ocean Stream Through Canal Arch ===
  tl.set(STATE, {
    scaleActive: 1, invoiceFire: 0, pileDrop: 0, siphonOut: 0, pennyDrop: 0, pennyImpact: 0,
  }, 58.0);
  tl.set(STATE, {
    camX: -17.3, camY: 1.18, camZ: 4.5,
    lookX: -17.75, lookY: 0.58, lookZ: 2.18,
    fov: 35,
  }, 58.0);

  // Copper coin accelerates downward with gravity (power2.in) & hits metallic scale with elastic impact + shake
  tl.to(STATE, {
    camX: -17.05, camY: 1.38, camZ: 5.1,
    lookX: -17.2, lookY: 0.62, lookZ: 2.0,
    duration: 3.6, ease: 'power2.inOut',
  }, 58.1);
  tl.to(STATE, { pennyDrop: 1, duration: 3.4, ease: 'power2.in' }, 58.1);
  tl.to(STATE, { pennyImpact: 1, duration: 0.9, ease: 'elastic.out(1, 0.5)' }, 61.5);
  triggerShake(tl, 61.5, 0.06, 0.35);

  // Whip-pan across ocean through sleek glass & brick canal gate into building.glb
  tl.to(STATE, {
    fov: 42,
    bridgeStream: 1,
    duration: 7.2, ease: 'power2.inOut',
  }, 62.4);
  tl.to(STATE, {
    camX: -8.6, camY: 3.5, camZ: 8.6,
    lookX: -10.0, lookY: 1.6, lookZ: 0,
    duration: 3.4, ease: 'power3.inOut',
  }, 62.4);
  tl.to(STATE, {
    camX: 2.2, camY: 3.4, camZ: 7.8,
    lookX: 0.0, lookY: 2.0, lookZ: 0,
    duration: 3.8, ease: 'power3.out',
  }, 65.8);
  tl.to(STATE, {
    shockPulse: 1,
    duration: 1.4, ease: 'power2.out',
  }, 69.5);
  triggerShake(tl, 69.52, 0.06, 0.42);

  // === ACT 6 (71.0s -> 81.5s): Standing Scientists Facing Island + Cash Piling & Recoil ===
  tl.set(STATE, { scaleActive: 0, bridgeStream: 0, shockPulse: 0, polBribe: 0, polRecoil: 0, polTurn: 0 }, 71.0);
  // Over-the-shoulder view of scientists facing tropical_island.glb across the water
  tl.set(STATE, {
    camX: 16.0, camY: 1.7, camZ: 10.6,
    lookX: 12.0, lookY: 1.0, lookZ: 4.8,
    fov: 42,
  }, 71.0);

  // Sweep to 3/4 front view as 36 money_stack.glb bundles fly from the island & pile around their feet
  tl.to(STATE, {
    camX: 10.6, camY: 1.55, camZ: 9.8,
    lookX: 13.8, lookY: 0.9, lookZ: 5.9,
    duration: 3.8, ease: 'power3.inOut',
  }, 71.2);
  tl.to(STATE, {
    polBribe: 1,
    duration: 4.5, ease: 'power2.inOut',
  }, 74.2);

  // Physical reaction recoil & macro push toward cash pile at their feet
  tl.to(STATE, { polRecoil: 1, duration: 0.35, ease: 'power2.out' }, 77.5);
  tl.to(STATE, { polRecoil: 0, duration: 0.85, ease: 'elastic.out(1, 0.5)' }, 77.85);
  triggerShake(tl, 77.6, 0.06, 0.38);

  tl.to(STATE, {
    polTurn: 1,
    fov: 35,
    camX: 11.4, camY: 1.25, camZ: 9.2,
    lookX: 13.9, lookY: 0.55, lookZ: 5.9,
    duration: 2.6, ease: 'power2.inOut',
  }, 78.8);

  // === ACT 7 (81.5s -> 91.0s): 30% Worker vs Trillion-Dollar Empire ===
  tl.set(STATE, {
    camX: 0.15, camY: 1.25, camZ: 14.8,
    lookX: 0.1, lookY: 1.0, lookZ: 9.5,
    fov: 42,
    mountainRise: 0.2,
  }, 81.5);

  tl.to(STATE, { mountainRise: 1, duration: 4.5, ease: 'elastic.out(1, 0.65)' }, 81.6);
  tl.to(STATE, { taxLaser: 1, duration: 0.8, ease: 'power2.out' }, 82.8);
  tl.to(STATE, { taxSlice: 1, duration: 2.8, ease: 'power2.inOut' }, 83.6);
  tl.to(STATE, { endingPennyDrop: 1, duration: 2.4, ease: 'bounce.out' }, 85.4);
  triggerShake(tl, 86.4, 0.055, 0.35);

  tl.to(STATE, {
    camX: 0.0, camY: 1.9, camZ: 6.2,
    lookX: 0.0, lookY: 2.0, lookZ: 0.0,
    duration: 4.8, ease: 'power3.inOut',
  }, 86.2);

  return tl;
}

// ---------- 9. Deterministic Frame Update ----------
function updateScene(t) {
  skyUniforms.uTime.value = t;
  oceanUniforms.uTime.value = t;

  if (t < 17) {
    _col1.setRGB(0.05, 0.16, 0.34);
    _col2.setRGB(0.92, 0.62, 0.38);
  } else if (t < 58) {
    _col1.setRGB(0.07, 0.24, 0.46);
    _col2.setRGB(0.65, 0.80, 0.92);
  } else if (t < 71) {
    _col1.setRGB(0.04, 0.10, 0.24);
    _col2.setRGB(0.28, 0.45, 0.62);
  } else {
    _col1.setRGB(0.05, 0.13, 0.28);
    _col2.setRGB(0.86, 0.48, 0.32);
  }
  skyUniforms.uTop.value.copy(_col1);
  skyUniforms.uBot.value.copy(_col2);

  // Drifting distant low-poly sunlit clouds
  for (let i = 0; i < CLOUD_NODES.length; i++) {
    const c = CLOUD_NODES[i];
    const ud = c.userData;
    const ang = ud.ang + t * ud.speed;
    c.position.set(Math.cos(ang) * ud.dist, ud.y + Math.sin(t * 0.25 + i) * 0.35, Math.sin(ang) * ud.dist);
    c.rotation.y = -ang;
  }

  // Handheld camera micro-drift + deterministic impact micro-shake
  if (Math.abs(camera.fov - STATE.fov) > 0.05) {
    camera.fov = STATE.fov;
    camera.updateProjectionMatrix();
  }
  const macroFactor = STATE.fov < 37 ? 0.35 : 1.0;
  const driftX = (Math.sin(t * 1.13) * 0.014 + Math.cos(t * 2.31) * 0.006) * macroFactor;
  const driftY = (Math.sin(t * 1.67 + 0.8) * 0.011 + Math.sin(t * 3.1) * 0.004) * macroFactor;
  const shakeX = STATE.shakeAmp * Math.sin(t * 68.0);
  const shakeY = STATE.shakeAmp * Math.cos(t * 79.0);

  camera.position.set(STATE.camX + driftX + shakeX, STATE.camY + driftY + shakeY, STATE.camZ);
  camera.lookAt(STATE.lookX + shakeX * 0.45, STATE.lookY + shakeY * 0.45, STATE.lookZ);

  const sunBaseY = STATE.phoneActive > 0.5 ? POS.phoneBay.y : 0;
  sunLight.target.position.set(STATE.lookX, sunBaseY, STATE.lookZ);
  sunLight.position.set(STATE.lookX + 16, sunBaseY + 28, STATE.lookZ + 18);
  // Dynamically tighten directional shadow frustum so macro & lobby shots have razor-sharp shadows
  const targetShadowHalf = STATE.phoneActive > 0.5 || STATE.scaleActive > 0.5 ? 5.5
    : STATE.insideLobby > 0.5 ? 6.5
    : STATE.fov < 37 ? 8.5
    : 18.0;
  if (Math.abs(sunLight.shadow.camera.right - targetShadowHalf) > 0.5) {
    sunLight.shadow.camera.left = -targetShadowHalf;
    sunLight.shadow.camera.right = targetShadowHalf;
    sunLight.shadow.camera.top = targetShadowHalf;
    sunLight.shadow.camera.bottom = -targetShadowHalf;
    sunLight.shadow.camera.updateProjectionMatrix();
  }

  if (!WORLD.ready) return;

  // Palm wind sway, shoreline seafoam pulse & distant ocean ship bobbing
  for (let i = 0; i < WORLD.islandPalms.length; i++) {
    const palm = WORLD.islandPalms[i];
    palm.visible = STATE.insideLobby < 0.5;
    palm.rotation.z = Math.sin(t * 1.35 + i * 1.1) * 0.042;
    palm.rotation.x = Math.cos(t * 1.05 + i * 0.7) * 0.028;
  }
  for (let i = 0; i < WORLD.seafoamRings.length; i++) {
    const foam = WORLD.seafoamRings[i];
    const pulse = 1 + Math.sin(t * 1.8 + i * 2.0) * 0.032;
    foam.scale.set(foam.userData.baseRx * pulse, 1, foam.userData.baseRz * pulse);
    foam.material.opacity = 0.28 + (Math.sin(t * 1.8 + i * 2.0) * 0.5 + 0.5) * 0.24;
  }
  for (let i = 0; i < WORLD.distantShips.length; i++) {
    const s = WORLD.distantShips[i];
    const ud = s.userData;
    s.position.y = -0.22 + Math.sin(t * 1.3 + i * 1.9) * 0.07;
    s.position.x = ud.sx + Math.cos(ud.sYaw) * (Math.sin(t * 0.04 + i) * 2.5);
    s.rotation.z = Math.sin(t * 1.1 + i) * 0.045;
  }

  // Dutch cloth blindfold tails flutter in coastal wind
  if (WORLD.dutchTails.length === 2) {
    WORLD.dutchTails[0].rotation.z = Math.sin(t * 3.4) * 0.08;
    WORLD.dutchTails[0].rotation.x = Math.cos(t * 2.6) * 0.06;
    WORLD.dutchTails[1].rotation.z = Math.sin(t * 3.8 + 0.9) * 0.09;
    WORLD.dutchTails[1].rotation.x = Math.cos(t * 2.9 + 0.5) * 0.05;
  }

  // Bird flight in Act 1 & Act 7 sky: banked curved orbit strictly bounded within y = 4.5..6.5
  if (WORLD.bird) {
    const showBird = t < 9.5 || t > 82.0;
    WORLD.bird.wrapper.visible = showBird;
    if (showBird) {
      const ang = t * 0.45;
      const wave = Math.sin(t * 1.45);
      const birdY = THREE.MathUtils.clamp(5.45 + wave * 0.72, 4.5, 6.5);
      WORLD.bird.wrapper.position.set(Math.sin(ang) * 5.8, birdY, Math.cos(ang) * 4.8);
      WORLD.bird.wrapper.rotation.order = 'YXZ';
      WORLD.bird.wrapper.rotation.y = ang + Math.PI * 0.5;
      WORLD.bird.wrapper.rotation.z = -0.26 + Math.sin(t * 1.9) * 0.08;
      WORLD.bird.wrapper.rotation.x = Math.cos(t * 1.45) * 0.14;
      WORLD.bird.setAnimTime(t * 1.35);
    }
  }

  if (WORLD.dancer) {
    WORLD.dancer.setAnimTime(t);
  }

  // 12,000 Corporate Fireflies swooping in helical golden ribbons into building.glb windows
  if (WORLD.fireflies) {
    const ff = STATE.fireflyIn;
    WORLD.fireflies.visible = ff > 0.01 && STATE.insideLobby < 0.5;
    if (WORLD.fireflies.visible) {
      for (let i = 0; i < WORLD.fireflySeeds.length; i++) {
        const s = WORLD.fireflySeeds[i];
        const prog = Math.min(1, Math.max(0, (ff * 1.48 - s.phase * 0.48)));
        const easeProg = prog * prog * (3 - 2 * prog);
        const curRad = THREE.MathUtils.lerp(s.rad, 0.18, easeProg);
        const curAng = s.ang + t * s.speed * (1.8 + prog * 1.1);
        const swoopArc = Math.sin(prog * Math.PI) * 0.85;
        const wx = POS.companyB.x + THREE.MathUtils.lerp(Math.cos(curAng) * curRad, s.winX, easeProg);
        const wy = THREE.MathUtils.lerp(s.y0, s.winY, easeProg) + swoopArc;
        const wz = POS.companyB.z + THREE.MathUtils.lerp(Math.sin(curAng) * curRad, 1.35, easeProg);
        _obj.position.set(wx, wy, wz);
        const sc = (Math.sin(prog * Math.PI) * 1.45 + (1 - prog) * 0.65) * (0.85 + Math.sin(t * 7 + i) * 0.25);
        _obj.scale.setScalar(Math.max(0.01, sc));
        _obj.rotation.set(t * 4 + i, t * 3, t * 2);
        _obj.updateMatrix();
        WORLD.fireflies.setMatrixAt(i, _obj.matrix);
      }
      WORLD.fireflies.instanceMatrix.needsUpdate = true;
    }
  }

  // Inside Lobby vs Exterior Company B & Island (zero green z-fighting)
  const inLobby = STATE.insideLobby > 0.5;
  if (WORLD.companyB) WORLD.companyB.visible = !inLobby;
  if (WORLD.island) WORLD.island.visible = !inLobby;
  if (WORLD.lobby && WORLD.lobby.group) {
    WORLD.lobby.group.visible = inLobby || STATE.doorOpen > 0.02;
    const flicker = Math.sin(t * 27.0) * Math.cos(t * 43.0) > 0.82 ? 0.62 : 1.0;
    lobbyLight.intensity = inLobby ? (2.0 + Math.sin(t * 17) * 0.12) * flicker : 0;
    lobbySunSpot.intensity = inLobby ? 1.6 : 0;
    if (WORLD.lobby.bulbMat) {
      WORLD.lobby.bulbMat.color.setHex(flicker < 0.8 ? 0x99d5ea : 0xdbeafe);
    }
    if (WORLD.lobby.clockHand) {
      WORLD.lobby.clockHand.rotation.z = -Math.floor(t) * (TAU / 60);
    }
    if (WORLD.lobby.fanRotor) {
      WORLD.lobby.fanRotor.rotation.y = t * 3.4;
    }
    if (WORLD.lobby.moteMesh && WORLD.lobby.group.visible) {
      for (let i = 0; i < WORLD.lobby.moteSeeds.length; i++) {
        const ms = WORLD.lobby.moteSeeds[i];
        _obj.position.set(
          ms.x + Math.sin(t * ms.spd + ms.ph) * 0.22,
          ms.y + Math.cos(t * ms.spd * 0.8 + ms.ph) * 0.16,
          ms.z + Math.sin(t * ms.spd * 0.6 + ms.ph) * 0.2
        );
        _obj.scale.setScalar(0.75 + Math.sin(t * 2.2 + ms.ph) * 0.35);
        _obj.updateMatrix();
        WORLD.lobby.moteMesh.setMatrixAt(i, _obj.matrix);
      }
      WORLD.lobby.moteMesh.instanceMatrix.needsUpdate = true;
    }
    WORLD.lobby.doorPivotL.rotation.y = -STATE.doorOpen * 1.45;
    WORLD.lobby.doorPivotR.rotation.y = STATE.doorOpen * 1.45;

    if (WORLD.receptionist) {
      const hasRecClip = !!(WORLD.receptionist.actions && WORLD.receptionist.actions.length > 0);
      if (hasRecClip) WORLD.receptionist.setAnimTime(t);
      animateReceptionistSecondary(WORLD.receptionistBones, WORLD.receptionist.wrapper, t, STATE.chobbyStartle, hasRecClip);
    }

    if (WORLD.lobby.fallingFolders) {
      WORLD.lobby.fallingFolders.forEach((f, idx) => {
        const p = THREE.MathUtils.clamp((STATE.folderFall - idx * 0.12) / 0.76, 0, 1);
        const grav = p * p;
        const bounce = p > 0.78 ? Math.abs(Math.sin(((p - 0.78) / 0.22) * Math.PI)) * 0.11 * (1 - p) * 4.5 : 0;
        f.position.lerpVectors(f.userData.startPos, f.userData.endPos, grav);
        f.position.y += bounce;
        f.rotation.set(grav * (0.35 + idx * 0.2), idx * 0.5 + grav * 0.65, grav * 1.45);
      });
    }
  } else {
    lobbyLight.intensity = 0;
    lobbySunSpot.intensity = 0;
  }

  // Company A Smokestacks + cruising city delivery trucks with spinning wheels & engine vibration
  for (const puff of WORLD.smokePuffs) {
    const u = ((t * 0.28 + puff.userData.idx * 0.083) % 1);
    puff.position.set(puff.userData.stackX + Math.sin(t * 1.4 + puff.userData.idx) * 0.28 + u * 0.6, 4.35 + u * 2.8, -1.5 - u * 0.75);
    puff.scale.setScalar(0.45 + u * 1.6);
    puff.rotation.set(t + puff.userData.idx, t * 0.7, 0);
  }
  for (const tr of WORLD.companyATrucks) {
    const ud = tr.userData;
    const travel = ((ud.baseX + t * 0.85 * ud.dir + 5.2) % 10.4 + 10.4) % 10.4 - 5.2;
    tr.position.x = travel;
    tr.position.y = 0.02 + Math.abs(Math.sin(t * 15.0 + ud.baseX)) * 0.009;
    if (ud.wheels) {
      for (let w = 0; w < ud.wheels.length; w++) {
        ud.wheels[w].rotation.y = -t * 6.0 * ud.dir;
      }
    }
  }

  // Split Circuit Lines + traveling golden pulses & Clean 3D Golden Shield/Crown Rooftop Crest
  if (WORLD.circuitLines) {
    WORLD.circuitLines.visible = STATE.circuitGlow > 0.02;
    if (WORLD.circuitLines.visible && WORLD.circuitCurve) {
      WORLD.circuitPulses.forEach((bead, idx) => {
        const u = ((t * 0.56 + idx / WORLD.circuitPulses.length) % 1);
        WORLD.circuitCurve.getPoint(u, _v1);
        bead.position.copy(_v1);
        bead.scale.setScalar(0.75 + Math.sin(t * 7 + idx) * 0.28);
      });
    }
  }
  if (WORLD.emblemGroup) {
    WORLD.emblemGroup.visible = STATE.emblemScale > 0.02;
    if (WORLD.emblemGroup.visible) {
      WORLD.emblemGroup.scale.setScalar(STATE.emblemScale);
      WORLD.emblemGroup.position.y = 5.45 + Math.sin(t * 2.2) * 0.08;
      WORLD.emblemGroup.rotation.y = t * 1.15;
    }
  }

  // Shot 4: iPhone Gravity Drop + Squash/Bounce + Turntable Spin + Parabolic Barrel-Roll Money Launch
  if (WORLD.iphoneGroup) {
    const active = STATE.phoneActive > 0.5;
    WORLD.iphoneGroup.visible = active;
    phoneLight.intensity = active ? 2.6 : 0;
    if (active) {
      if (WORLD.phoneSpinner) {
        WORLD.phoneSpinner.position.y = THREE.MathUtils.lerp(1.45, 0.31, STATE.phoneDrop);
        const impactSquash = t >= 41.15 && t <= 41.48 ? Math.sin(((t - 41.15) / 0.33) * Math.PI) * 0.08 : 0;
        WORLD.phoneSpinner.scale.set(1 + impactSquash, 1 - impactSquash * 1.2, 1 + impactSquash);
        // Rotate from Math.PI (-Z front screen toward camera) to TAU (+Z back cover with Golden Crest toward camera)
        WORLD.phoneSpinner.rotation.y = THREE.MathUtils.lerp(Math.PI, TAU, STATE.phoneSpin);
        WORLD.phoneSpinner.rotation.x = Math.sin(t * 1.4) * 0.045;
      }
      if (WORLD.phoneArcTube) {
        WORLD.phoneArcTube.visible = STATE.phoneLaunch > 0.02;
      }
      const nBundles = WORLD.phoneMoneyBundles.length;
      for (let i = 0; i < nBundles; i++) {
        const b = WORLD.phoneMoneyBundles[i];
        const target = WORLD.phoneBundleTargets[i];
        const stackWindow = THREE.MathUtils.clamp(STATE.phoneStackProg * 1.45 - (i / nBundles) * 0.45, 0, 1);
        if (stackWindow <= 0.01) {
          b.visible = false;
          continue;
        }
        if (STATE.phoneLaunch > 0.01) {
          const u = THREE.MathUtils.clamp(STATE.phoneLaunch * 1.45 - (i / nBundles) * 0.45, 0, 1);
          if (u >= 0.99) {
            b.visible = false;
          } else if (u > 0.001 && WORLD.phoneArcCurve) {
            b.visible = true;
            WORLD.phoneArcCurve.getPoint(u, _v1);
            WORLD.phoneArcCurve.getTangent(u, _v2);
            b.position.copy(_v1);
            _v3.copy(_v1).add(_v2);
            b.lookAt(_v3);
            b.rotateZ(u * TAU * 1.5 + (i % 2 === 0 ? 0.3 : -0.3));
            b.scale.setScalar(1.0 + Math.sin(u * Math.PI) * 0.15);
          } else {
            b.visible = true;
            b.position.set(
              target.x - STATE.phoneAnticipate * 0.08,
              target.y * (1 - STATE.phoneAnticipate * 0.25),
              target.z + STATE.phoneAnticipate * 0.06
            );
            b.rotation.set(0, ((i * 0.27) % 0.3) - 0.15, 0);
            b.scale.set(1 + STATE.phoneAnticipate * 0.16, 1 - STATE.phoneAnticipate * 0.24, 1 + STATE.phoneAnticipate * 0.16);
          }
        } else {
          b.visible = true;
          const dropU = stackWindow * stackWindow;
          const dropBounce = stackWindow > 0.78 ? Math.abs(Math.sin(((stackWindow - 0.78) / 0.22) * Math.PI)) * 0.055 : 0;
          b.position.set(
            target.x - STATE.phoneAnticipate * 0.08,
            THREE.MathUtils.lerp(1.4, target.y, dropU) + dropBounce,
            target.z + STATE.phoneAnticipate * 0.06
          );
          b.rotation.set(0, ((i * 0.27) % 0.3) - 0.15, 0);
          b.scale.set(1 + STATE.phoneAnticipate * 0.16, 1 - STATE.phoneAnticipate * 0.24, 1 + STATE.phoneAnticipate * 0.16);
        }
      }
    }
  }

  // $1,000 Money Pile + Anticipation + $999 Invoice Siphon Beam (Company A -> Company B)
  if (WORLD.companyAPile) {
    WORLD.companyAPile.visible = STATE.pileDrop > 0.01 && STATE.siphonOut < 0.98 && STATE.phoneActive < 0.5 && STATE.scaleActive < 0.5;
    if (WORLD.companyAPile.visible) {
      WORLD.companyAPile.position.y = THREE.MathUtils.lerp(4.2, 0.0, STATE.pileDrop);
      const baseSc = Math.max(0.08, 1 - STATE.siphonOut * 0.92);
      const ant = STATE.invoiceAnticipate;
      WORLD.companyAPile.scale.set(baseSc * (1 + ant * 0.18), baseSc * (1 - ant * 0.26), baseSc * (1 + ant * 0.18));
    }
  }

  if (WORLD.invoiceTablet) {
    WORLD.invoiceTablet.visible = STATE.invoiceFire > 0.05;
    if (WORLD.invoiceTablet.visible) {
      WORLD.invoiceTablet.scale.setScalar(Math.min(1, STATE.invoiceFire * 1.25));
      WORLD.invoiceTablet.rotation.y = -0.35 + Math.sin(t * 2.4) * 0.1;
    }
  }
  if (WORLD.invoiceBeam) {
    WORLD.invoiceBeam.visible = STATE.invoiceFire > 0.15;
    if (WORLD.invoiceBeam.visible) {
      const idxCount = WORLD.invoiceBeam.geometry.index
        ? WORLD.invoiceBeam.geometry.index.count
        : WORLD.invoiceBeam.geometry.attributes.position.count;
      const drawCount = Math.floor(idxCount * Math.min(1, STATE.invoiceFire * 1.3));
      WORLD.invoiceBeam.geometry.setDrawRange(0, drawCount);
    }
  }
  WORLD.invoicePackets.forEach((p, i) => {
    if (STATE.siphonOut > 0.01 && STATE.siphonOut < 0.99 && WORLD.invoiceCurve) {
      p.visible = true;
      const u = THREE.MathUtils.clamp((STATE.siphonOut * 1.35 - i * 0.045), 0, 1);
      WORLD.invoiceCurve.getPoint(1 - u, _v1);
      WORLD.invoiceCurve.getTangent(1 - u, _v2);
      p.position.copy(_v1);
      _v3.copy(_v1).sub(_v2);
      p.lookAt(_v3);
      p.rotateZ(u * TAU + i * 0.25);
    } else {
      p.visible = false;
    }
  });

  // Shot 5: Single Small Coin Gravity Drop + Spring Harmonic Metallic Scale Impact
  if (WORLD.scaleTray && WORLD.penny) {
    const showCoin = STATE.scaleActive > 0.5;
    WORLD.penny.visible = showCoin;
    if (showCoin) {
      const hitAge = Math.max(0, t - 61.5);
      const springOsc = t >= 61.5 ? Math.exp(-hitAge * 5.2) * Math.sin(hitAge * 24.0) * 0.08 : 0;
      const trayDip = STATE.pennyImpact * 0.055 + springOsc * 0.25;
      const dropY = THREE.MathUtils.lerp(2.75, 0.61, STATE.pennyDrop) - trayDip;
      WORLD.penny.position.set(POS.scale.x, dropY, POS.scale.z);
      WORLD.penny.rotation.y = t * 3.2;
      WORLD.penny.rotation.z = (1 - STATE.pennyDrop) * Math.sin(t * 5.5) * 0.35;
      WORLD.scaleTray.trayPivot.position.y = 0.56 - trayDip;
      WORLD.scaleTray.trayPivot.rotation.z = STATE.pennyImpact * 0.14 + springOsc;
    } else {
      WORLD.scaleTray.trayPivot.position.y = 0.56;
      WORLD.scaleTray.trayPivot.rotation.z = 0;
    }
  }

  // 40ms Dutch Sandwich Curved Stream Through Canal Gate (tangent-oriented + high-speed barrel bank) & Shockwave
  if (WORLD.bridgeTube) {
    WORLD.bridgeTube.visible = STATE.bridgeStream > 0.01 && STATE.bridgeStream < 0.99;
  }
  WORLD.bridgePackets.forEach((b, i) => {
    if (STATE.bridgeStream > 0.01 && STATE.bridgeStream < 0.99 && WORLD.bridgeCurve) {
      b.visible = true;
      const u = (STATE.bridgeStream * 1.65 - i * 0.028);
      if (u >= 0 && u <= 1) {
        WORLD.bridgeCurve.getPoint(u, _v1);
        WORLD.bridgeCurve.getTangent(u, _v2);
        b.position.copy(_v1);
        _v3.copy(_v1).add(_v2);
        b.lookAt(_v3);
        b.rotateZ(u * TAU * 1.25 + (i % 2 === 0 ? 0.2 : -0.2));
      } else {
        b.visible = false;
      }
    } else {
      b.visible = false;
    }
  });

  if (WORLD.shockRing) {
    if (STATE.shockPulse > 0.01 && STATE.shockPulse < 0.99) {
      WORLD.shockRing.visible = true;
      const sc = 0.5 + STATE.shockPulse * 8.5;
      WORLD.shockRing.scale.setScalar(sc);
      WORLD.shockRing.material.opacity = (1 - STATE.shockPulse) * 0.85;
      shockLight.intensity = (1 - STATE.shockPulse) * 4.5;
    } else {
      WORLD.shockRing.visible = false;
      shockLight.intensity = 0;
    }
  }

  // Shot 6: Standing Scientists (Natural Default Standing Pose + Staggered Turn, Weight Sway & Recoil)
  WORLD.politicians.forEach((p, idx) => {
    const turnLag = THREE.MathUtils.clamp((STATE.polTurn - idx * 0.16) / 0.84, 0, 1);
    p.asset.wrapper.rotation.y = THREE.MathUtils.lerp(
      p.baseRotY,
      p.baseRotY + (idx === 0 ? -0.38 : 0.38),
      turnLag
    );
    const localRecoil = THREE.MathUtils.clamp(STATE.polRecoil * (idx === 0 ? 1.0 : 0.85), 0, 1);
    animateScientistSecondary(p.bones, p.asset.wrapper, t, idx * 1.8, localRecoil);
  });

  // Dozens of money_stack.glb bundles flying from the island with bounce-landing around their feet
  WORLD.bribePackets.forEach((b, i) => {
    const dest = WORLD.bribeTargets[i];
    if (STATE.polBribe > 0.01 && dest) {
      const u = THREE.MathUtils.clamp(STATE.polBribe * 1.45 - (i / WORLD.bribePackets.length) * 0.45, 0, 1);
      if (u <= 0.001) {
        b.visible = false;
      } else {
        b.visible = true;
        const flight = Math.min(1, u / 0.88);
        const landBounce = u > 0.88 ? Math.abs(Math.sin(((u - 0.88) / 0.12) * Math.PI)) * 0.16 * (1 - u) * 8.0 : 0;
        const px = THREE.MathUtils.lerp(POS.companyB.x, dest.x, flight);
        const py = THREE.MathUtils.lerp(2.2, dest.y, flight) + Math.sin(flight * Math.PI) * 3.2 + landBounce;
        const pz = THREE.MathUtils.lerp(POS.companyB.z, dest.z, flight);
        b.position.set(px, py, pz);
        if (flight < 0.99) {
          b.rotation.set(Math.cos(flight * Math.PI) * 0.55, Math.atan2(dest.x - POS.companyB.x, dest.z - POS.companyB.z), flight * TAU);
        } else {
          b.rotation.set(0, (i * 0.73) % TAU, 0);
        }
      }
    } else {
      b.visible = false;
    }
  });

  // Act 7: Worker (1.75m natural default standing pose) + Laser Coin Slice & Tumble into Tax Bin
  if (WORLD.worker) {
    animateScientistSecondary(WORLD.worker.bones, WORLD.worker.asset.wrapper, t, 0.8, 0);
  }
  if (WORLD.taxChuteStage) {
    WORLD.taxChuteStage.laserBlade.visible = STATE.taxLaser > 0.05 && STATE.taxSlice < 0.88;
    WORLD.taxChuteStage.laserBlade.position.z = THREE.MathUtils.lerp(0.55, -0.25, STATE.taxLaser);
    const slide = STATE.taxSlice;
    const dropEnd = slide > 0.72 ? ((slide - 0.72) / 0.28) : 0;
    const chuteBounce = slide > 0.84 ? Math.abs(Math.sin(((slide - 0.84) / 0.16) * Math.PI)) * 0.06 : 0;
    WORLD.taxChuteStage.topCoinsGroup.position.set(
      0.42 + slide * 1.56,
      0.04 + 7 * 0.072 - slide * 0.50 - dropEnd * 0.08 + chuteBounce,
      0.1
    );
    WORLD.taxChuteStage.topCoinsGroup.rotation.z = -slide * 0.65 - dropEnd * 0.45;
  }

  if (WORLD.mountainMoney) {
    WORLD.mountainMoney.visible = STATE.mountainRise > 0.02;
    if (WORLD.mountainMoney.visible) {
      WORLD.mountainMoney.scale.setScalar(1);
      for (let i = 0; i < WORLD.mountainMoney.children.length; i++) {
        const ch = WORLD.mountainMoney.children[i];
        const ud = ch.userData;
        if (ud && ud.targetY !== undefined) {
          const localU = THREE.MathUtils.clamp((STATE.mountainRise * 1.45 - ud.radialFrac * 0.45), 0, 1);
          const pop = localU < 0.75 ? (localU / 0.75) * 1.08 : 1.08 - ((localU - 0.75) / 0.25) * 0.08;
          ch.position.y = ud.targetY * localU;
          ch.scale.setScalar(Math.max(0.001, ud.baseScale * pop));
        } else {
          ch.scale.setScalar(Math.max(0.001, STATE.mountainRise));
        }
      }
    }
  }
  if (WORLD.endingPenny) {
    WORLD.endingPenny.visible = STATE.endingPennyDrop > 0.02;
    if (WORLD.endingPenny.visible) {
      WORLD.endingPenny.position.y = THREE.MathUtils.lerp(2.4, 0.24, STATE.endingPennyDrop);
      WORLD.endingPenny.rotation.y = t * 4.2;
      WORLD.endingPenny.rotation.x = (1 - STATE.endingPennyDrop) * 0.5;
    }
  }

  // Deterministic Impact Dust & Sparkle Bursts
  if (WORLD.impactBursts) {
    let activeBurst = null;
    let activeAge = 0;
    for (let i = 0; i < IMPACT_EVENTS.length; i++) {
      const ev = IMPACT_EVENTS[i];
      const age = t - ev.t;
      if (age >= 0 && age <= 0.75) {
        activeBurst = ev;
        activeAge = age;
        break;
      }
    }
    if (activeBurst) {
      WORLD.impactBursts.visible = true;
      const fade = Math.max(0, 1 - activeAge / 0.75);
      WORLD.impactBursts.material.opacity = fade * 0.88;
      for (let i = 0; i < WORLD.impactSeeds.length; i++) {
        const s = WORLD.impactSeeds[i];
        _obj.position.set(
          activeBurst.x + s.vx * activeBurst.spread * activeAge,
          Math.max(0.02, activeBurst.y + s.vy * activeAge - 4.8 * activeAge * activeAge),
          activeBurst.z + s.vz * activeBurst.spread * activeAge
        );
        _obj.scale.setScalar(Math.max(0.001, s.scale * fade));
        _obj.rotation.set(activeAge * s.spin, activeAge * 5, 0);
        _obj.updateMatrix();
        WORLD.impactBursts.setMatrixAt(i, _obj.matrix);
      }
      WORLD.impactBursts.instanceMatrix.needsUpdate = true;
    } else {
      WORLD.impactBursts.visible = false;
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
    if (currentTime >= DURATION) {
      currentTime = 0; // loop preview seamlessly
    }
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
  const types = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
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
    link.download = 'double_irish_short.webm';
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
    btnExport.textContent = 'Render & Download 91s Video';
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

// Replace the requestAnimationFrame(tick) in tick with scheduleNextTick
function startLoop() {
  lastFrameMs = performance.now();
  scheduleNextTick();
}

// ---------- 11. Boot ----------
(async () => {
  try {
    // Render atmospheric sky + ocean immediately while GLBs download
    camera.position.set(8.2, 6.2, 11.0);
    camera.lookAt(0, 2.0, 0);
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