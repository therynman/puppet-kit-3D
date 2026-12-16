import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import gsap from 'gsap';

const DURATION = 67.0; // Exact 67-second (1:07) vertical 9:16 short
const WIDTH = 1080;
const HEIGHT = 1920;
const TAU = Math.PI * 2;

// Pre-allocated math helpers (zero heap allocations inside updateScene)
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _qD = new THREE.Quaternion();
const _obj = new THREE.Object3D();
const _col1 = new THREE.Color();
const _col2 = new THREE.Color();

// ---------- 1. Software WebGL Guard, Renderer & Studio Environment ----------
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
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

if (!isSoftwareGl) {
  RectAreaLightUniformsLib.init();
}

const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b14);
scene.fog = new THREE.FogExp2(0x090f1d, 0.0085);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 240);
camera.position.set(0, 1.85, 7.2);

// ---------- 2. High-Contrast Cinematic Lighting Rig ----------
const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x111827, 0.54);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.85);
keyLight.position.set(8, 16, 11);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 45;
keyLight.shadow.camera.left = -8.5;
keyLight.shadow.camera.right = 8.5;
keyLight.shadow.camera.top = 8.5;
keyLight.shadow.camera.bottom = -8.5;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.02;
keyLight.shadow.radius = 2.0;
scene.add(keyLight);
scene.add(keyLight.target);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
rimLight.position.set(-10, 9, -10);
scene.add(rimLight);
scene.add(rimLight.target);

const heroSpot = new THREE.SpotLight(0xffe4b5, 28, 26, Math.PI / 4.2, 0.56, 1.25);
heroSpot.position.set(0.8, 6.2, 3.6);
heroSpot.target.position.set(0, 0.9, 0);
scene.add(heroSpot);
scene.add(heroSpot.target);

const coldSpot = new THREE.SpotLight(0x38bdf8, 20, 24, Math.PI / 4.0, 0.58, 1.25);
coldSpot.position.set(-2.8, 5.4, 2.4);
coldSpot.target.position.set(-0.6, 0.9, 0);
scene.add(coldSpot);
scene.add(coldSpot.target);

const alertPoint = new THREE.PointLight(0xef4444, 0.0, 14, 1.4);
alertPoint.position.set(0, 2.8, 1.2);
scene.add(alertPoint);

// ---------- 3. Procedural Architectural & In-World Graphic Textures ----------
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
    c.fillStyle = '#0f141e';
    c.fillRect(0, 0, w, h);
    let seed = 104;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 38; i++) {
      c.strokeStyle = i % 3 === 0 ? `rgba(218, 178, 105, ${0.14 + rnd() * 0.14})` : `rgba(148, 163, 184, ${0.09 + rnd() * 0.14})`;
      c.lineWidth = 1 + rnd() * 2.4;
      c.beginPath();
      let x = rnd() * w, y = 0;
      c.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += (rnd() - 0.48) * 72;
        y += h / 10;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.strokeStyle = 'rgba(255,255,255,0.05)';
    c.lineWidth = 2;
    for (let g = 0; g <= 4; g++) {
      const p = (g / 4) * w;
      c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke();
      c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
    }
  }, 8, 8, true),

  labTile: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#182230';
    c.fillRect(0, 0, w, h);
    let seed = 412;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1600; i++) {
      const v = 24 + Math.floor(rnd() * 20);
      c.fillStyle = `rgba(${v},${v + 8},${v + 18},0.3)`;
      c.fillRect(rnd() * w, rnd() * h, 3, 3);
    }
    c.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    c.lineWidth = 3;
    for (let p = 0; p <= w; p += 128) {
      c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke();
      c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
    }
  }, 8, 8, true),

  concrete: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#2e3540';
    c.fillRect(0, 0, w, h);
    let seed = 882;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2200; i++) {
      const v = 38 + Math.floor(rnd() * 32);
      c.fillStyle = `rgba(${v},${v + 2},${v + 6},0.35)`;
      c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 4);
    }
  }, 6, 6, true),

  wood: makeTex(512, 512, (c, w, h) => {
    c.fillStyle = '#4e311c';
    c.fillRect(0, 0, w, h);
    let seed = 701;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < h; y += 3) {
      const shade = 64 + Math.floor(rnd() * 28);
      c.fillStyle = `rgb(${shade},${Math.floor(shade * 0.62)},${Math.floor(shade * 0.34)})`;
      c.fillRect(0, y, w, 3);
    }
  }, 1, 1, true),

  stripe: makeTex(256, 64, (c, w, h) => {
    c.fillStyle = '#facc15';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#111827';
    for (let x = -64; x < w + 64; x += 48) {
      c.beginPath();
      c.moveTo(x, 0); c.lineTo(x + 24, 0);
      c.lineTo(x + 48, h); c.lineTo(x + 24, h);
      c.closePath();
      c.fill();
    }
  }, 3, 1, true),

  plaque9B: makeTex(512, 224, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#065f46');
    g.addColorStop(1, '#022c22');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fbbf24';
    c.lineWidth = 10;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#fef08a';
    c.font = '900 112px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('$9B', w / 2, h / 2 - 14);
    c.fillStyle = '#a7f3d0';
    c.font = '800 28px system-ui, -apple-system, sans-serif';
    c.fillText('VALUATION', w / 2, h - 42);
  }, 1, 1, true),

  edisonLogo: makeTex(256, 96, (c, w, h) => {
    c.fillStyle = '#090d14';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#06b6d4';
    c.lineWidth = 4;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#67e8f9';
    c.font = '800 32px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MINILAB v1', w / 2, h / 2 + 2);
  }, 1, 1, true),

  demoWait: makeTex(512, 320, (c, w, h) => {
    c.fillStyle = '#090d16';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#475569';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#94a3b8';
    c.font = '800 36px monospace';
    c.textAlign = 'center';
    c.fillText('ANALYZING DROP...', w / 2, 118);
    c.fillStyle = '#ef4444';
    c.font = '900 44px monospace';
    c.fillText('NO SIGNAL', w / 2, 198);
  }, 1, 1, true),

  demoFakePass: makeTex(512, 320, (c, w, h) => {
    c.fillStyle = '#042318';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#22c55e';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = '#4ade80';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(46, 224); c.lineTo(132, 206); c.lineTo(205, 160);
    c.lineTo(285, 180); c.lineTo(368, 110); c.lineTo(462, 92);
    c.stroke();
    c.fillStyle = '#bbf7d0';
    c.font = '900 42px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('PASS · 100% VALID', w / 2, 68);
    c.fillStyle = '#4ade80';
    c.font = '700 22px monospace';
    c.fillText('REPLAYED FILE #01', w / 2, 272);
  }, 1, 1, true),

  hiddenServer: makeTex(512, 320, (c, w, h) => {
    c.fillStyle = '#071426';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#38bdf8';
    c.font = '800 28px monospace';
    c.fillText('> RECORDED_RUN_01.BIN', 34, 72);
    c.fillStyle = '#22c55e';
    c.fillRect(34, 116, 444, 96);
    c.fillStyle = '#052e16';
    c.font = '900 40px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('BEAM FAKE RESULT', w / 2, 178);
    c.fillStyle = '#94a3b8';
    c.font = '700 24px monospace';
    c.fillText('TARGET: INVESTOR SCREEN', w / 2, 268);
  }, 1, 1, true),

  pharmacySign: makeTex(512, 128, (c, w, h) => {
    c.fillStyle = '#1e0b14';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ef4444';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#ffffff';
    c.font = '900 46px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('PHARMACY CLINIC', w / 2, h / 2 + 2);
  }, 1, 1, true),

  germanLabel: makeTex(512, 160, (c, w, h) => {
    c.fillStyle = '#0f172a';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#e0f2fe';
    c.font = '900 40px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('GERMAN ANALYZER', w / 2, 66);
    c.fillStyle = '#f59e0b';
    c.font = '800 30px monospace';
    c.fillText('[ MODIFIED / HACKED ]', w / 2, 120);
  }, 1, 1, true),

  salineLabel: makeTex(256, 128, (c, w, h) => {
    c.fillStyle = '#082f49';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#e0f2fe';
    c.font = '900 42px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('SALINE', w / 2, 54);
    c.fillStyle = '#7dd3fc';
    c.font = '800 24px monospace';
    c.fillText('SALT + H2O', w / 2, 98);
  }, 1, 1, true),

  potassiumNormal: makeTex(512, 384, (c, w, h) => {
    c.fillStyle = '#08111e';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#7dd3fc';
    c.font = '800 30px monospace';
    c.fillText('POTASSIUM (K+)', 34, 62);
    c.fillStyle = '#facc15';
    c.font = '900 104px monospace';
    c.fillText('6.4', 34, 180);
    c.fillStyle = '#cbd5e1';
    c.font = '700 30px monospace';
    c.fillText('mmol/L · RISING', 240, 180);
    c.strokeStyle = '#22c55e';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(30, 300); c.lineTo(110, 300); c.lineTo(135, 240);
    c.lineTo(160, 340); c.lineTo(190, 295); c.lineTo(290, 295);
    c.lineTo(315, 240); c.lineTo(340, 340); c.lineTo(370, 295); c.lineTo(475, 295);
    c.stroke();
  }, 1, 1, true),

  potassiumLethal: makeTex(512, 384, (c, w, h) => {
    c.fillStyle = '#23070b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ef4444';
    c.lineWidth = 10;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#fecaca';
    c.font = '800 30px monospace';
    c.fillText('POTASSIUM (K+)', 34, 58);
    c.fillStyle = '#ef4444';
    c.font = '900 108px monospace';
    c.fillText('9.8!', 34, 168);
    c.fillStyle = '#ffffff';
    c.fillRect(30, 198, 452, 64);
    c.fillStyle = '#b91c1c';
    c.font = '900 40px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('FATAL · DECEASED', w / 2, 244);
    c.strokeStyle = '#ef4444';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(30, 322); c.lineTo(482, 322);
    c.stroke();
  }, 1, 1, true),

  restroomSign: makeTex(256, 128, (c, w, h) => {
    c.fillStyle = '#1e293b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#f8fafc';
    c.font = '900 32px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('RESTROOM', w / 2, 56);
    c.fillStyle = '#fbbf24';
    c.font = '800 24px system-ui, -apple-system, sans-serif';
    c.fillText('EXIT  ->', w / 2, 98);
  }, 1, 1, true),

  ndaDoc: makeTex(256, 320, (c, w, h) => {
    c.fillStyle = '#f8fafc';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#334155';
    c.lineWidth = 6;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#0f172a';
    c.font = '900 46px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText('NDA', w / 2, 74);
    c.fillStyle = '#cbd5e1';
    for (let y = 112; y <= 216; y += 22) c.fillRect(28, y, w - 56, 9);
    c.save();
    c.translate(w / 2, 260);
    c.rotate(-0.14);
    c.strokeStyle = '#dc2626';
    c.lineWidth = 6;
    c.strokeRect(-92, -26, 184, 52);
    c.fillStyle = '#dc2626';
    c.font = '900 30px system-ui, -apple-system, sans-serif';
    c.fillText('SILENCED', 0, 10);
    c.restore();
  }, 1, 1, true),

  emailTip: makeTex(384, 240, (c, w, h) => {
    c.fillStyle = '#082f49';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#bae6fd';
    c.font = '800 26px monospace';
    c.textAlign = 'center';
    c.fillText('FROM: ANON_24@...', w / 2, 62);
    c.fillStyle = '#fde047';
    c.font = '900 34px system-ui, -apple-system, sans-serif';
    c.fillText('TIP -> REGULATORS', w / 2, 134);
    c.fillStyle = '#38bdf8';
    c.font = '800 24px monospace';
    c.fillText('[ SEND EVIDENCE ]', w / 2, 194);
  }, 1, 1, true),

  regulatorBadge: makeTex(320, 144, (c, w, h) => {
    c.fillStyle = '#1e1b4b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 8;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#fef08a';
    c.font = '900 38px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('REGULATORS', w / 2, h / 2 + 2);
  }, 1, 1, true),

  coneAlpha: makeTex(128, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 1, 1, false),

  contactShadow: makeTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 1, 1, false),
};

function makeContactShadow(rx, rz, x = 0, z = 0, y = 0.012, opacity = 0.7) {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: TEX.contactShadow,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function makeLightCone(topR, botR, height, color, opacity = 0.055) {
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

function createBurstParticles(count, color, radius = 0.036) {
  const geo = new THREE.OctahedronGeometry(radius, 0);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const seeds = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + (i % 3) * 0.25;
    const sp = 0.75 + (i % 5) * 0.42;
    seeds.push({
      vx: Math.cos(a) * sp,
      vy: 1.35 + (i % 4) * 0.58,
      vz: Math.sin(a) * sp,
      sc: 0.65 + (i % 3) * 0.35,
    });
  }
  return { mesh, seeds };
}

function updateBurstParticles(burst, age, ox, oy, oz, life = 0.72) {
  if (age >= 0 && age <= life) {
    burst.mesh.visible = true;
    burst.mesh.material.opacity = (1 - age / life) * 0.92;
    for (let i = 0; i < burst.seeds.length; i++) {
      const s = burst.seeds[i];
      _obj.position.set(
        ox + s.vx * age,
        Math.max(0.03, oy + s.vy * age - 4.9 * age * age),
        oz + s.vz * age
      );
      _obj.rotation.set(age * 6, age * 4, 0);
      _obj.scale.setScalar(Math.max(0.01, s.sc * (1 - age / life)));
      _obj.updateMatrix();
      burst.mesh.setMatrixAt(i, _obj.matrix);
    }
    burst.mesh.instanceMatrix.needsUpdate = true;
  } else {
    burst.mesh.visible = false;
  }
}

// ---------- 4. Atmospheric Cyclorama Sky Dome ----------
const skyUniforms = {
  uTop: { value: new THREE.Color(0x040710) },
  uBot: { value: new THREE.Color(0x162236) },
  uGlow: { value: new THREE.Color(0x0ea5e9) },
  uGlowStrength: { value: 0.22 },
};
const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(190, 32, 20),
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
      uniform vec3 uTop, uBot, uGlow;
      uniform float uGlowStrength;
      varying vec3 vPos;
      void main() {
        vec3 d = normalize(vPos);
        float h = clamp(d.y * 1.4 + 0.08, 0.0, 1.0);
        vec3 col = mix(uBot, uTop, smoothstep(0.0, 0.85, h));
        float rim = exp(-abs(d.y) * 5.0);
        col += uGlow * rim * uGlowStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(skyMesh);

// ---------- 5. Strict Grounding Loader & Universal World-Space Humanoid Rig ----------
const gltfLoader = new GLTFLoader();
gltfLoader.register((parser) => ({
  name: 'KHR_materials_pbrSpecularGlossiness',
  getMaterialType: () => THREE.MeshStandardMaterial,
  extendMaterialParams: async (materialIndex, materialParams) => {
    const materialDef = parser.json.materials[materialIndex];
    const ext = materialDef.extensions && materialDef.extensions.KHR_materials_pbrSpecularGlossiness;
    if (!ext) return;
    if (Array.isArray(ext.diffuseFactor)) {
      materialParams.color = new THREE.Color().fromArray(ext.diffuseFactor);
    }
    if (ext.glossinessFactor !== undefined) {
      materialParams.roughness = 1 - ext.glossinessFactor * 0.55;
    }
    if (ext.diffuseTexture) {
      await parser.assignTexture(materialParams, 'map', ext.diffuseTexture, THREE.SRGBColorSpace);
    }
  },
}));
const gltfPromiseCache = new Map();

let activeFetches = 0;
const fetchQueue = [];
function runLimited(fn) {
  return new Promise((resolve, reject) => {
    const start = () => {
      activeFetches++;
      fn()
        .then(resolve, reject)
        .finally(() => {
          activeFetches--;
          if (fetchQueue.length > 0) fetchQueue.shift()();
        });
    };
    if (activeFetches < 2) start();
    else fetchQueue.push(start);
  });
}

async function loadArrayBufferWithRetry(url, retries = 3) {
  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, { cache: 'force-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
      return await res.arrayBuffer();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function fetchGLTF(url) {
  if (!gltfPromiseCache.has(url)) {
    const p = runLimited(async () => {
      const buf = await loadArrayBufferWithRetry(url, 3);
      return await new Promise((resolve, reject) => {
        gltfLoader.parse(buf, '', resolve, reject);
      });
    }).catch((err) => {
      gltfPromiseCache.delete(url);
      throw err;
    });
    gltfPromiseCache.set(url, p);
  }
  return gltfPromiseCache.get(url);
}

async function loadNormalizedGLB(url, targetHeight, opts = {}) {
  const {
    preRotEuler = null,
    scaleByHeight = true,
    hideMaterialNames = null,
    materialOverrides = null,
    playAllClips = false,
    clipNameMatch = null,
  } = opts;

  const gltf = await fetchGLTF(url);
  const modelScene = SkeletonUtils.clone(gltf.scene);

  modelScene.traverse((node) => {
    if (node.isSkinnedMesh) node.frustumCulled = false;
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.geometry && node.geometry.morphAttributes && Object.keys(node.geometry.morphAttributes).length > 0) {
        node.geometry = node.geometry.clone();
        node.geometry.morphAttributes = {};
        node.morphTargetInfluences = undefined;
        node.morphTargetDictionary = undefined;
      }
      if (node.material) {
        if (Array.isArray(node.material)) {
          node.material = node.material.map((m) => m.clone());
        } else {
          node.material = node.material.clone();
        }
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          m.envMapIntensity = 0.65;
          if (hideMaterialNames && hideMaterialNames.includes(m.name)) {
            node.visible = false;
          }
          if (materialOverrides && materialOverrides[m.name]) {
            const ov = materialOverrides[m.name];
            if (ov.color !== undefined) m.color.setHex(ov.color);
            if (ov.roughness !== undefined) m.roughness = ov.roughness;
            if (ov.metalness !== undefined) m.metalness = ov.metalness;
            if (ov.clearMap) m.map = null;
            m.needsUpdate = true;
          }
        });
      }
    }
  });

  const animations = gltf.animations || [];
  let mixer = null;
  let clipDuration = 0;
  if (animations.length > 0) {
    mixer = new THREE.AnimationMixer(modelScene);
    const clipsToPlay = playAllClips
      ? animations
      : [(clipNameMatch && animations.find((a) => a.name.includes(clipNameMatch))) || animations[0]];
    for (const rawClip of clipsToPlay) {
      if (!rawClip) continue;
      const filteredTracks = rawClip.tracks.filter((tr) => !tr.name.includes('morphTargetInfluences'));
      const cleanClip = new THREE.AnimationClip(rawClip.name, rawClip.duration, filteredTracks);
      clipDuration = Math.max(clipDuration, cleanClip.duration || 0);
      if (filteredTracks.length > 0 && cleanClip.duration > 0.05) {
        mixer.clipAction(cleanClip).play();
      }
    }
    if (clipDuration > 0.05) mixer.setTime(0);
  }

  const preGroup = new THREE.Group();
  preGroup.add(modelScene);
  if (preRotEuler) modelScene.rotation.copy(preRotEuler);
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

  // Capture exact rest quaternions and world rest frames for universal skeletal acting
  const boneList = [];
  modelScene.traverse((n) => {
    if (n.isBone) {
      n.userData.restQuat = n.quaternion.clone();
      n.userData.restPos = n.position.clone();
      n.userData.restWorldQuat = new THREE.Quaternion();
      n.getWorldQuaternion(n.userData.restWorldQuat);
      n.userData.invRestWorldQuat = n.userData.restWorldQuat.clone().invert();
      boneList.push(n);
    }
  });
  const findBone = (...subs) => {
    for (const sub of subs) {
      const b = boneList.find((n) => n.name.toLowerCase().includes(sub.toLowerCase()));
      if (b) return b;
    }
    return null;
  };

  return { wrapper, modelScene, mixer, clipDuration, scale, size, findBone };
}

function createHumanoidRig(asset, baseYaw = 0, opts = {}) {
  const rig = {
    asset,
    baseYaw,
    baseY: opts.baseY || 0,
    hips: asset.findBone('Hips', 'Pelvis', 'Master'),
    spine: asset.findBone('Spine_0', 'Spine_4', 'Stomach', 'Spine_011'),
    spine2: asset.findBone('Spine2', 'Chest_1', 'Spine_013'),
    neck: asset.findBone('Neck'),
    head: asset.findBone('Head_0', 'Head1', 'Head'),
    lArm: asset.findBone('LeftArm', 'L_UpperArm', 'Arm_L_'),
    lFore: asset.findBone('LeftForeArm', 'L_Forearm', 'Arm_L001'),
    lHand: asset.findBone('LeftHand', 'L_Hand', 'Hand_L'),
    rArm: asset.findBone('RightArm', 'R_UpperArm', 'Arm_R_'),
    rFore: asset.findBone('RightForeArm', 'R_Forearm', 'Arm_R001'),
    rHand: asset.findBone('RightHand', 'R_Hand', 'Hand_R'),
    lThigh: asset.findBone('LeftUpLeg', 'L_Thigh', 'Leg_L_'),
    lCalf: asset.findBone('LeftLeg', 'L_Calf', 'Leg_L001'),
    rThigh: asset.findBone('RightUpLeg', 'R_Thigh', 'Leg_R_'),
    rCalf: asset.findBone('RightLeg', 'R_Calf', 'Leg_R001'),
    lRestDrop: 0,
    rRestDrop: 0,
    lUpperDir: new THREE.Vector3(1, 0, 0),
    rUpperDir: new THREE.Vector3(-1, 0, 0),
    lElbAxis: new THREE.Vector3(0, -1, 0),
    rElbAxis: new THREE.Vector3(0, 1, 0),
  };

  // Auto-calibrate rest abduction angle AND exact anatomical elbow hinge axis from rest pose
  if (rig.lArm && rig.lFore) {
    rig.lArm.getWorldPosition(_vA);
    rig.lFore.getWorldPosition(_vB);
    rig.lUpperDir.copy(_vB).sub(_vA).normalize();
    rig.lRestDrop = Math.max(0, Math.atan2(Math.abs(rig.lUpperDir.x), -rig.lUpperDir.y) - 0.14);
    const lEnd = rig.lHand ? (rig.lHand.getWorldPosition(_vA), _vA.clone().sub(_vB).normalize()) : rig.lUpperDir.clone();
    rig.lElbAxis.crossVectors(lEnd, _axisZ);
    if (rig.lElbAxis.lengthSq() > 0.001) rig.lElbAxis.normalize();
    else rig.lElbAxis.set(0, -1, 0);
  }
  if (rig.rArm && rig.rFore) {
    rig.rArm.getWorldPosition(_vA);
    rig.rFore.getWorldPosition(_vB);
    rig.rUpperDir.copy(_vB).sub(_vA).normalize();
    rig.rRestDrop = Math.max(0, Math.atan2(Math.abs(rig.rUpperDir.x), -rig.rUpperDir.y) - 0.14);
    const rEnd = rig.rHand ? (rig.rHand.getWorldPosition(_vA), _vA.clone().sub(_vB).normalize()) : rig.rUpperDir.clone();
    rig.rElbAxis.crossVectors(rEnd, _axisZ);
    if (rig.rElbAxis.lengthSq() > 0.001) rig.rElbAxis.normalize();
    else rig.rElbAxis.set(0, 1, 0);
  }

  return rig;
}

function rotBoneWorld(bone, qWorld) {
  if (!bone || !bone.userData.restWorldQuat) return;
  _qD.copy(bone.userData.invRestWorldQuat).multiply(qWorld).multiply(bone.userData.restWorldQuat);
  bone.quaternion.copy(bone.userData.restQuat).multiply(_qD);
}

// Universal character-space skeletal pose engine:
// Character rest frame: +X = left, -X = right, +Y = up, +Z = forward
function poseHumanoid(rig, t, opts = {}) {
  if (!rig || !rig.asset) return;
  const phase = opts.phase || 0;
  const walkAmt = THREE.MathUtils.clamp(opts.walkAmt || 0, 0, 1);
  const walkSpeed = opts.walkSpeed || 6.4;
  const lookYaw = opts.lookYaw || 0;
  const headNod = opts.headNod || 0;
  const headTilt = opts.headTilt || 0;
  const torsoLean = opts.torsoLean || 0;
  const torsoTwist = opts.torsoTwist || 0;
  const seated = THREE.MathUtils.clamp(opts.seated || 0, 0, 1);
  const armsCrossed = THREE.MathUtils.clamp(opts.armsCrossed || 0, 0, 1);

  const rArmFwd = THREE.MathUtils.clamp(opts.rArmFwd || 0, -0.35, 1.35);
  const lArmFwd = THREE.MathUtils.clamp(opts.lArmFwd || 0, -0.35, 1.35);
  const rArmOut = THREE.MathUtils.clamp(opts.rArmOut || 0, -0.35, 0.55);
  const lArmOut = THREE.MathUtils.clamp(opts.lArmOut || 0, -0.35, 0.55);
  const rElbowBase = opts.rElbow !== undefined ? opts.rElbow : 0.22;
  const lElbowBase = opts.lElbow !== undefined ? opts.lElbow : 0.22;

  const breath = Math.sin(t * 2.2 + phase);
  const sway = Math.sin(t * 1.05 + phase);
  const wSin = Math.sin(t * walkSpeed + phase);
  const wCos = Math.cos(t * walkSpeed + phase);

  // Legs: walk stride OR seated bend
  const lThighFwd = (wSin * 0.45 * walkAmt) + seated * 1.48;
  const rThighFwd = (-wSin * 0.45 * walkAmt) + seated * 1.48;
  const lKneeBack = (Math.max(0, -wCos) * 0.62 * walkAmt) + seated * 1.48;
  const rKneeBack = (Math.max(0, wCos) * 0.62 * walkAmt) + seated * 1.48;

  _qA.setFromAxisAngle(_axisX, -lThighFwd);
  rotBoneWorld(rig.lThigh, _qA);
  _qA.setFromAxisAngle(_axisX, lKneeBack);
  rotBoneWorld(rig.lCalf, _qA);

  _qA.setFromAxisAngle(_axisX, -rThighFwd);
  rotBoneWorld(rig.rThigh, _qA);
  _qA.setFromAxisAngle(_axisX, rKneeBack);
  rotBoneWorld(rig.rCalf, _qA);

  // Spine & Chest: breathing, organic sway, forward lean, twist
  const idleSway = sway * 0.024 * (1 - walkAmt * 0.5) * (1 - seated * 0.6);
  const leanVal = torsoLean + breath * 0.015;
  _qA.setFromAxisAngle(_axisX, leanVal * 0.5);
  _qB.setFromAxisAngle(_axisY, torsoTwist * 0.45);
  _qC.setFromAxisAngle(_axisZ, idleSway);
  rotBoneWorld(rig.spine, _qA.multiply(_qB).multiply(_qC));

  _qA.setFromAxisAngle(_axisX, leanVal * 0.5);
  _qB.setFromAxisAngle(_axisY, torsoTwist * 0.55);
  _qC.setFromAxisAngle(_axisZ, -idleSway * 0.5);
  rotBoneWorld(rig.spine2, _qA.multiply(_qB).multiply(_qC));

  // Head: deliberate look tracking + nod + tilt
  const microLook = Math.sin(t * 0.85 + phase * 1.4) * 0.035;
  _qA.setFromAxisAngle(_axisY, lookYaw + microLook);
  _qB.setFromAxisAngle(_axisX, headNod + breath * 0.016);
  _qC.setFromAxisAngle(_axisZ, headTilt);
  rotBoneWorld(rig.head, _qA.multiply(_qB).multiply(_qC));

  // Arms: counter-swing + custom action + optional crossed-arm stance
  const armWalkR = wSin * 0.30 * walkAmt;
  const armWalkL = -wSin * 0.30 * walkAmt;
  const rFwd = rArmFwd + armWalkR + armsCrossed * 0.32 + breath * 0.014;
  const lFwd = lArmFwd + armWalkL + armsCrossed * 0.36 + breath * 0.014;
  const rDrop = rig.rRestDrop - rArmOut + armsCrossed * 0.06 - breath * 0.014;
  const lDrop = rig.lRestDrop - lArmOut + armsCrossed * 0.06 - breath * 0.014;

  // Right arm: drop around +Z, swing forward around -X, plus subtle inward rotation around +Y
  _qA.setFromAxisAngle(_axisX, -rFwd);
  _qB.setFromAxisAngle(_axisZ, rDrop);
  _qC.setFromAxisAngle(_axisY, armsCrossed * 0.22);
  rotBoneWorld(rig.rArm, _qA.multiply(_qC).multiply(_qB));

  // Left arm: drop around -Z, swing forward around -X, plus subtle inward rotation around -Y
  _qA.setFromAxisAngle(_axisX, -lFwd);
  _qB.setFromAxisAngle(_axisZ, -lDrop);
  _qC.setFromAxisAngle(_axisY, -armsCrossed * 0.24);
  rotBoneWorld(rig.lArm, _qA.multiply(_qC).multiply(_qB));

  // Forearms: bend cleanly forward around calibrated anatomical elbow axis, then curl inward across chest when crossed
  const rElb = THREE.MathUtils.clamp(
    rElbowBase + Math.max(0, rArmFwd) * 0.32 + armsCrossed * 1.05,
    0.16,
    1.55
  );
  const lElb = THREE.MathUtils.clamp(
    lElbowBase + Math.max(0, lArmFwd) * 0.32 + armsCrossed * 1.12,
    0.16,
    1.55
  );

  _qA.setFromAxisAngle(rig.rElbAxis, rElb);
  _qB.setFromAxisAngle(rig.rUpperDir, -armsCrossed * 1.05);
  rotBoneWorld(rig.rFore, _qB.multiply(_qA));

  _qA.setFromAxisAngle(rig.lElbAxis, lElb);
  _qB.setFromAxisAngle(rig.lUpperDir, armsCrossed * 1.10);
  rotBoneWorld(rig.lFore, _qB.multiply(_qA));

  rig.asset.wrapper.rotation.y = rig.baseYaw + (opts.bodyYaw || 0);
  const bob = Math.abs(wSin) * 0.028 * walkAmt;
  rig.asset.wrapper.position.y = (opts.yOverride !== undefined ? opts.yOverride : rig.baseY) + bob - seated * 0.34;
}

// ---------- 6. Pre-Baked Deterministic Rigid-Body & Fluid Physics Solvers ----------
function bakeStackRainPhysics(count, targetPositions, startDelayFn, dur = 5.5) {
  const fps = 60;
  const steps = Math.ceil(dur * fps) + 1;
  // Store [x, y, z, rx, ry, rz] per body per step
  const data = new Float32Array(count * steps * 6);
  const g = -15.5;
  const states = [];
  for (let i = 0; i < count; i++) {
    const tgt = targetPositions[i];
    const seed = (i * 9301 + 49297) % 233280;
    const rnd = (seed / 233280) - 0.5;
    states.push({
      delay: startDelayFn(i),
      x: tgt.x + rnd * 0.14,
      y: 3.8 + (i % 4) * 0.45,
      z: tgt.z + ((i % 3) - 1) * 0.08,
      vx: (tgt.x - (tgt.x + rnd * 0.14)) * 1.1,
      vy: -0.6 - (i % 3) * 0.4,
      vz: 0,
      rx: rnd * 0.65,
      ry: tgt.ry + rnd * 0.9,
      rz: ((i % 5) - 2) * 0.18,
      vrx: rnd * 3.8,
      vry: ((i % 3) - 1) * 2.6,
      vrz: -rnd * 3.4,
      tgtX: tgt.x,
      tgtY: tgt.y,
      tgtZ: tgt.z,
      tgtRy: tgt.ry,
      landed: false,
    });
  }
  const dt = 1 / fps;
  for (let s = 0; s < steps; s++) {
    const t = s * dt;
    for (let i = 0; i < count; i++) {
      const b = states[i];
      if (t >= b.delay) {
        if (!b.landed) {
          b.vy += g * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.rx += b.vrx * dt;
          b.ry += b.vry * dt;
          b.rz += b.vrz * dt;
          // Damp toward column alignment during fall
          b.x = THREE.MathUtils.lerp(b.x, b.tgtX, 0.08);
          b.z = THREE.MathUtils.lerp(b.z, b.tgtZ, 0.08);
          if (b.y <= b.tgtY) {
            b.y = b.tgtY;
            if (Math.abs(b.vy) > 1.35) {
              b.vy = -b.vy * 0.24;
              b.vrx *= 0.35;
              b.vrz *= 0.35;
            } else {
              b.vy = 0;
              b.vx = 0;
              b.vz = 0;
              b.x = b.tgtX;
              b.z = b.tgtZ;
              b.rx = 0;
              b.rz = 0;
              b.ry = b.tgtRy;
              b.landed = true;
            }
          }
        }
      }
      const idx = (s * count + i) * 6;
      data[idx] = b.x;
      data[idx + 1] = b.y;
      data[idx + 2] = b.z;
      data[idx + 3] = b.rx;
      data[idx + 4] = b.ry;
      data[idx + 5] = b.rz;
    }
  }
  return { data, count, steps, fps };
}

function bakeBlastPhysics(bodiesInit, blastOrigin, dur = 4.5) {
  const fps = 60;
  const steps = Math.ceil(dur * fps) + 1;
  const count = bodiesInit.length;
  const data = new Float32Array(count * steps * 6);
  const g = -13.2;

  const states = bodiesInit.map((init, i) => {
    const dx = init.x - blastOrigin.x;
    const dy = init.y - blastOrigin.y;
    const dz = init.z - blastOrigin.z;
    const dist = Math.max(0.25, Math.hypot(dx, dy, dz));
    const power = (init.power || 5.2) * (0.82 + ((i * 37) % 10) * 0.045);
    const dirX = dx / dist + (((i % 5) - 2) * 0.12);
    const dirZ = dz / dist + (((i % 7) - 3) * 0.12);
    return {
      x: init.x,
      y: init.y,
      z: init.z,
      vx: dirX * power,
      vy: 2.2 + Math.max(0, dy / dist) * power * 0.72 + (i % 4) * 0.65,
      vz: dirZ * power,
      rx: init.rx || 0,
      ry: init.ry || 0,
      rz: init.rz || 0,
      vrx: ((i % 7) - 3) * 2.4,
      vry: ((i % 5) - 2) * 2.8,
      vrz: ((i % 9) - 4) * 2.1,
      floorY: init.floorY || 0.06,
    };
  });

  const dt = 1 / fps;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < count; i++) {
      const b = states[i];
      if (s > 0) {
        b.vy += g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.rx += b.vrx * dt;
        b.ry += b.vry * dt;
        b.rz += b.vrz * dt;
        if (b.y < b.floorY) {
          b.y = b.floorY;
          if (Math.abs(b.vy) > 0.75) {
            b.vy = -b.vy * 0.36;
            b.vx *= 0.68;
            b.vz *= 0.68;
            b.vrx *= 0.55;
            b.vry *= 0.55;
            b.vrz *= 0.55;
          } else {
            b.vy = 0;
            b.vx *= 0.86;
            b.vz *= 0.86;
            b.vrx *= 0.7;
            b.vry *= 0.7;
            b.vrz *= 0.7;
          }
        }
      }
      const idx = (s * count + i) * 6;
      data[idx] = b.x;
      data[idx + 1] = b.y;
      data[idx + 2] = b.z;
      data[idx + 3] = b.rx;
      data[idx + 4] = b.ry;
      data[idx + 5] = b.rz;
    }
  }
  return { data, count, steps, fps };
}

function sampleBakedBody(sim, idxBody, age, outObj) {
  const f = THREE.MathUtils.clamp(age * sim.fps, 0, sim.steps - 1.001);
  const s0 = Math.floor(f);
  const s1 = Math.min(sim.steps - 1, s0 + 1);
  const alpha = f - s0;
  const o0 = (s0 * sim.count + idxBody) * 6;
  const o1 = (s1 * sim.count + idxBody) * 6;
  const d = sim.data;
  outObj.position.set(
    d[o0] + (d[o1] - d[o0]) * alpha,
    d[o0 + 1] + (d[o1 + 1] - d[o0 + 1]) * alpha,
    d[o0 + 2] + (d[o1 + 2] - d[o0 + 2]) * alpha
  );
  outObj.rotation.set(
    d[o0 + 3] + (d[o1 + 3] - d[o0 + 3]) * alpha,
    d[o0 + 4] + (d[o1 + 4] - d[o0 + 4]) * alpha,
    d[o0 + 5] + (d[o1 + 5] - d[o0 + 5]) * alpha
  );
}

// ---------- 7. Custom High-Craft 3D Props & Architectural Sets ----------
function createContinuousFloor(tex, w = 56, d = 56, roughness = 0.42, metalness = 0.16) {
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness, metalness });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  return floor;
}

function createFakeEdisonBox(scale = 1.0) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.6,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    metalness: 0.1,
    roughness: 0.12,
    transparent: true,
    opacity: 0.34,
  });

  // Hollow shell walls so cutaway / open lid shows empty interior!
  const bot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.56), bodyMat);
  bot.position.y = 0.025;
  bot.castShadow = true;
  g.add(bot);

  const backW = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.54, 0.05), bodyMat);
  backW.position.set(0, 0.29, -0.255);
  backW.castShadow = true;
  g.add(backW);

  for (const sx of [-0.305, 0.305]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.54, 0.56), bodyMat);
    side.position.set(sx, 0.29, 0);
    side.castShadow = true;
    g.add(side);
  }

  // Front fascia with glowing cartridge slot + brand plate
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.50, 0.045), bodyMat);
  frontPanel.position.set(0, 0.27, 0.255);
  frontPanel.material = frontPanel.material.clone();
  frontPanel.material.transparent = true;
  g.add(frontPanel);

  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.13), new THREE.MeshBasicMaterial({ map: TEX.edisonLogo }));
  logo.position.set(0, 0.42, 0.281);
  g.add(logo);

  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), trimMat);
  slot.position.set(0, 0.22, 0.258);
  g.add(slot);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), ledMat);
  led.position.set(0.18, 0.22, 0.282);
  g.add(led);

  // Empty interior wiring stub (only 1 cheap dummy wire & empty PCB showing it's fake!)
  const dummyBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.02, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.7 })
  );
  dummyBoard.position.set(0, 0.06, -0.02);
  g.add(dummyBoard);

  const hollowGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.44), glassMat);
  hollowGlass.position.set(0, 0.28, 0);
  hollowGlass.visible = false;
  g.add(hollowGlass);

  // Hinged top lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -0.25);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.58), trimMat);
  lid.position.set(0, 0.025, 0.25);
  lid.castShadow = true;
  lidPivot.add(lid);
  g.add(lidPivot);

  g.scale.setScalar(scale);
  return { group: g, lidPivot, frontPanel, hollowGlass, ledMat };
}

function createNanotainerProp() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.048, 0.24, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.1,
      metalness: 0.05,
      transparent: true,
      opacity: 0.45,
    })
  );
  glass.position.y = 0.12;
  g.add(glass);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.012, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.2 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  g.add(rim);

  const bloodPool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.042, 0.04, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x991b1b, roughness: 0.14, clearcoat: 0.9 })
  );
  bloodPool.position.y = 0.025;
  bloodPool.scale.y = 0.05;
  bloodPool.visible = false;
  g.add(bloodPool);

  return { group: g, bloodPool };
}

function createHackedGermanAnalyzer() {
  const g = new THREE.Group();
  const whiteChassis = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.14 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.78 });
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.65 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.18 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 1.06), darkMetal);
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  g.add(plinth);

  const coreBack = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.02, 0.42), whiteChassis);
  coreBack.position.set(0, 0.65, -0.26);
  coreBack.castShadow = true;
  g.add(coreBack);

  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.36), new THREE.MeshBasicMaterial({ map: TEX.germanLabel }));
  banner.position.set(0, 0.96, -0.046);
  g.add(banner);

  // Exposed internal circuit board & centrifuge rotor
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.05), pcbMat);
  pcb.position.set(-0.32, 0.56, 0.04);
  g.add(pcb);

  for (let w = 0; w < 4; w++) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), wireMat);
    wire.rotation.z = 0.45 - w * 0.24;
    wire.position.set(-0.04, 0.42 + w * 0.10, 0.12);
    g.add(wire);
  }

  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0.30, 0.46, 0.16);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 20), rotorMat);
  rotorGroup.add(disc);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 10), darkMetal);
    pod.position.set(Math.cos(a) * 0.16, 0.05, Math.sin(a) * 0.16);
    rotorGroup.add(pod);
  }
  g.add(rotorGroup);

  // Hinged side doors that swing wide open ("hacked them open")
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-0.66, 0.65, 0.42);
  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.98, 0.06), whiteChassis);
  leftDoor.position.set(0.32, 0, 0);
  leftDoor.castShadow = true;
  leftDoorPivot.add(leftDoor);
  g.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(0.66, 0.65, 0.42);
  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.98, 0.06), whiteChassis);
  rightDoor.position.set(-0.32, 0, 0);
  rightDoor.castShadow = true;
  rightDoorPivot.add(rightDoor);
  g.add(rightDoorPivot);

  return { group: g, leftDoorPivot, rightDoorPivot, rotorGroup };
}

function createSalineBeakerAndVial() {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    transparent: true,
    opacity: 0.42,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    transparent: true,
    opacity: 0.62,
  });

  // Saline bottle/beaker tilted on arm
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(-0.26, 0.56, 0);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 18), glassMat);
  bottleGroup.add(body);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.24, 16), waterMat);
  liq.position.y = -0.03;
  bottleGroup.add(liq);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.10), new THREE.MeshBasicMaterial({ map: TEX.salineLabel }));
  label.position.set(0, 0.02, 0.114);
  bottleGroup.add(label);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.14, 12), glassMat);
  spout.position.set(0.08, 0.20, 0);
  spout.rotation.z = -0.75;
  bottleGroup.add(spout);
  g.add(bottleGroup);

  // Target blood dilution vial on stand
  const vialGroup = new THREE.Group();
  vialGroup.position.set(0.16, 0, 0);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 }));
  stand.position.y = 0.03;
  vialGroup.add(stand);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.32, 16), glassMat);
  tube.position.y = 0.22;
  vialGroup.add(tube);
  const redDrop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.032, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.16 })
  );
  redDrop.position.y = 0.08;
  vialGroup.add(redDrop);
  const dilutedFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.22, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.14, transparent: true, opacity: 0.72 })
  );
  dilutedFill.position.y = 0.09;
  dilutedFill.scale.y = 0.02;
  dilutedFill.visible = false;
  vialGroup.add(dilutedFill);
  g.add(vialGroup);

  // Falling saline droplets
  const drops = [];
  for (let i = 0; i < 10; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), waterMat);
    d.visible = false;
    g.add(d);
    drops.push(d);
  }

  return { group: g, bottleGroup, dilutedFill, drops };
}

function createClinicalChair() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.06, 20), frameMat);
  base.position.y = 0.03;
  g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 14), frameMat);
  stem.position.y = 0.24;
  g.add(stem);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.52), padMat);
  seat.position.set(0, 0.48, 0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.09), padMat);
  back.position.set(0, 0.82, -0.22);
  back.rotation.x = -0.10;
  back.castShadow = true;
  g.add(back);
  for (const sx of [-0.30, 0.30]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.44), frameMat);
    arm.position.set(sx, 0.68, 0.04);
    g.add(arm);
  }
  return g;
}

function createGavelAssembly() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.35, metalness: 0.12 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.92, roughness: 0.2 });

  const block = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.10, 24), woodMat);
  block.position.y = 0.05;
  block.receiveShadow = true;
  g.add(block);

  const pivot = new THREE.Group();
  pivot.position.set(0.32, 0.14, 0);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.56, 12), woodMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.x = -0.24;
  pivot.add(handle);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 16), woodMat);
  head.rotation.x = Math.PI / 2;
  head.position.set(-0.50, 0, 0);
  head.castShadow = true;
  pivot.add(head);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.04, 16), brassMat);
  band.rotation.x = Math.PI / 2;
  band.position.set(-0.50, 0, 0);
  pivot.add(band);
  g.add(pivot);

  return { group: g, pivot };
}

function createGlassMonumentShell() {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.15,
    roughness: 0.1,
    transparent: true,
    opacity: 0.28,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.92, roughness: 0.2 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.8), new THREE.MeshStandardMaterial({ map: TEX.marbleDark, roughness: 0.3 }));
  plinth.position.y = 0.09;
  plinth.receiveShadow = true;
  g.add(plinth);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.3, 1.5), glassMat);
  frame.position.y = 1.33;
  g.add(frame);
  for (const sx of [-0.96, 0.96]) {
    for (const sz of [-0.76, 0.76]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 10), goldMat);
      col.position.set(sx, 1.35, sz);
      g.add(col);
    }
  }
  return g;
}

// ---------- 8. World & State Timeline Definition ----------
const WORLD = {
  ready: false,
  beats: [],
  camTarget: new THREE.Vector3(0, 1.1, 0),
  shake: 0,
};

const STATE = {
  // Beat 1 (0 - 10.5s)
  lancetStrike: 0,
  dropSwell: 0,
  dropFall: 0,
  boxXray: 0,
  investorWalk: 0,
  investorHand: 0,
  cashRainAge: -1,
  // Beat 2 (10.5 - 21.5s)
  investorNod: 0,
  engTyping: 0,
  engPushBtn: 0,
  beamPulse: 0,
  screenFlip: 0,
  // Beat 3 (21.5 - 33.5s)
  crateOpen: 0,
  machineHackOpen: 0,
  salinePour: 0,
  rotorSpin: 0,
  techPipette: 0,
  // Beat 4 (33.5 - 41.0s)
  potassiumSpike: 0,
  patientShock: 0,
  // Beat 5 (41.0 - 50.5s)
  whistleRaise: 0,
  escortWalk: 0,
  gavelSlam: 0,
  ndaRain: 0,
  // Beat 6 (50.5 - 59.5s)
  assistantTap: 0,
  emailLaunch: 0,
  blastAge: -1,
  // Beat 7 (59.5 - 67.0s)
  vaultSweep: 0,
  finaleVoice: 0,
  finaleBoxSmoke: 0,
};

// Apply black turtleneck collar onto Neck bone of rigged_female.glb
function attachTurtleneckCollar(rig) {
  if (!rig || !rig.neck) return;
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.88, metalness: 0.05 });
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.11, 20), collarMat);
  neckCollar.position.set(0, 0.03, 0);
  rig.neck.add(neckCollar);
}

async function initWorld() {
  const [
    fingerTemplate,
    investorTemplate,
    moneyTemplate,
    labTemplate,
    scientistTemplate,
    patientTemplate,
    founderTemplate,
    crateTemplate,
    buildingTemplate,
    iphoneTemplate,
  ] = await Promise.all([
    loadNormalizedGLB('/models/finger.glb', 1.95, { preRotEuler: new THREE.Euler(0, -Math.PI * 0.5, 0), scaleByHeight: false }),
    loadNormalizedGLB('/models/indian_man_in_suit.glb', 1.78),
    loadNormalizedGLB('/models/money_stack.glb', 0.34, { scaleByHeight: false }),
    loadNormalizedGLB('/models/sci_fi_science_lab.glb', 4.6, { playAllClips: true }),
    loadNormalizedGLB('/models/scientist.glb', 1.72),
    loadNormalizedGLB('/models/female2.glb', 1.66, {
      hideMaterialNames: ['Cigarettes'],
      materialOverrides: { Clothes: { color: 0xbae6fd, roughness: 0.72 } },
    }),
    loadNormalizedGLB('/models/rigged_female.glb', 1.68, {
      materialOverrides: { Cloth: { color: 0x0b0d12, roughness: 0.88, metalness: 0.06, clearMap: true } },
    }),
    loadNormalizedGLB('/models/shipping_crate.glb', 0.92, { scaleByHeight: false }),
    loadNormalizedGLB('/models/building.glb', 4.2),
    loadNormalizedGLB('/models/iphone.glb', 0.28),
  ]);

  const spawnMoney = (sc = 1.0) => {
    const m = moneyTemplate.wrapper.clone();
    m.scale.setScalar(sc);
    return m;
  };

  // ===========================================================================
  // BEAT 1 (0 - 10.5s): Macro Fingertip Drop -> Fake Box -> Billionaires & $9B
  // ===========================================================================
  const b1 = new THREE.Group();
  b1.add(createContinuousFloor(TEX.marbleDark, 56, 56, 0.32, 0.16));

  const b1Pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 0.58, 32),
    new THREE.MeshStandardMaterial({ map: TEX.marbleDark, roughness: 0.28, metalness: 0.22 })
  );
  b1Pedestal.position.set(0, 0.29, 0);
  b1Pedestal.receiveShadow = true;
  b1.add(b1Pedestal);

  const b1Cone = makeLightCone(0.32, 1.35, 4.4, 0x38bdf8, 0.06);
  b1Cone.position.set(0, 4.4, 0.15);
  b1.add(b1Cone);

  // Macro fingertip entering horizontally from left edge so fingertip pad aligns at x = -0.082, y = 1.522
  const b1Finger = fingerTemplate.wrapper;
  b1Finger.position.set(-0.86, 1.44, 0.22);
  b1.add(b1Finger);

  // Chrome lancet pricker below fingertip pad
  const b1Lancet = new THREE.Mesh(
    new THREE.ConeGeometry(0.034, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 })
  );
  b1Lancet.position.set(-0.08, 1.24, 0.22);
  b1.add(b1Lancet);

  // Viscous crimson blood droplet
  const bloodMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    emissive: 0x450a0a,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
  });
  const b1BloodDrop = new THREE.Mesh(new THREE.SphereGeometry(0.052, 20, 16), bloodMat);
  b1BloodDrop.position.set(-0.08, 1.50, 0.22);
  b1.add(b1BloodDrop);

  // Nanotainer catching the drop
  const b1Nano = createNanotainerProp();
  b1Nano.group.position.set(-0.08, 0.58, 0.22);
  b1.add(b1Nano.group);

  // Fake black Edison box (hollow inside when cutaway!)
  const b1Edison = createFakeEdisonBox(1.0);
  b1Edison.group.position.set(0.34, 0.58, -0.15);
  b1.add(b1Edison.group);

  // Founder in black turtleneck beside fake machine
  const b1FounderAsset = await loadNormalizedGLB('/models/rigged_female.glb', 1.68, {
    materialOverrides: { Cloth: { color: 0x0b0d12, roughness: 0.88, metalness: 0.06, clearMap: true } },
  });
  const b1Founder = createHumanoidRig(b1FounderAsset, 0.35);
  attachTurtleneckCollar(b1Founder);
  b1FounderAsset.wrapper.position.set(-0.78, 0, -0.38);
  b1.add(b1FounderAsset.wrapper);

  // Two billionaire investors (indian_man_in_suit.glb)
  const b1Inv1Asset = await loadNormalizedGLB('/models/indian_man_in_suit.glb', 1.78);
  const b1Inv1 = createHumanoidRig(b1Inv1Asset, -0.52);
  b1Inv1Asset.wrapper.position.set(1.65, 0, 0.35);
  b1.add(b1Inv1Asset.wrapper);

  const b1Inv2Asset = await loadNormalizedGLB('/models/indian_man_in_suit.glb', 1.76);
  const b1Inv2 = createHumanoidRig(b1Inv2Asset, -0.78);
  b1Inv2Asset.wrapper.position.set(2.05, 0, -0.45);
  b1.add(b1Inv2Asset.wrapper);

  // Physical $9B brass/emerald valuation plaque
  const b1Plaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.52, 0.08),
    new THREE.MeshBasicMaterial({ map: TEX.plaque9B })
  );
  b1Plaque.position.set(0.18, 1.56, -0.45);
  b1Plaque.scale.setScalar(0.01);
  b1Plaque.visible = false;
  b1.add(b1Plaque);

  // 36 physical money_stack.glb bundles with pre-baked gravity & stacking physics
  const b1CashTargets = [];
  const b1CashMeshes = [];
  for (let i = 0; i < 36; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const angle = (col / 6) * TAU * 0.65 - 1.1;
    const rad = col % 2 === 0 ? 0.96 : 1.18;
    b1CashTargets.push({
      x: Math.cos(angle) * rad * 0.85 + 0.12,
      y: row * 0.135,
      z: Math.sin(angle) * rad * 0.72 + 0.25,
      ry: angle + (row % 2) * 0.18,
    });
    const m = spawnMoney(1.12);
    m.visible = false;
    b1.add(m);
    b1CashMeshes.push(m);
  }
  const b1CashSim = bakeStackRainPhysics(36, b1CashTargets, (i) => i * 0.085, 5.2);
  const b1SplashSparks = createBurstParticles(16, 0xef4444, 0.016);
  b1.add(b1SplashSparks.mesh);
  scene.add(b1);

  // ===========================================================================
  // BEAT 2 (10.5 - 21.5s): Palo Alto Lab Fake Live Demo Behind Closed Door
  // ===========================================================================
  const b2 = new THREE.Group();
  b2.add(createContinuousFloor(TEX.labTile, 56, 56, 0.34, 0.14));

  // Real sci_fi_science_lab.glb chamber positioned cleanly behind the demo stage with active bubbling vats
  const b2Lab = labTemplate;
  b2Lab.wrapper.position.set(0, -0.008, -3.25);
  b2.add(b2Lab.wrapper);

  // Closed frosted-glass & steel lab partition wall with central closed door separating front vs hidden engineers
  const partitionMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.28 });
  const frostedMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    roughness: 0.42,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
  });
  const doorFrame = new THREE.Group();
  doorFrame.position.set(0.18, 0, 0.15);
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.35, 1.35), frostedMat);
  doorSlab.position.set(0, 1.175, 0);
  doorFrame.add(doorSlab);
  const doorBorder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.42, 0.12), partitionMat);
  doorBorder.position.set(0, 1.21, 0.68);
  doorFrame.add(doorBorder);
  const doorBorder2 = doorBorder.clone();
  doorBorder2.position.z = -0.68;
  doorFrame.add(doorBorder2);
  b2.add(doorFrame);

  // Left side (Front Demo Room): Investor + Demo Edison Box + Monitor
  const b2InvAsset = await loadNormalizedGLB('/models/indian_man_in_suit.glb', 1.76);
  const b2Inv = createHumanoidRig(b2InvAsset, 0.38);
  b2InvAsset.wrapper.position.set(-0.98, 0, 0.85);
  b2.add(b2InvAsset.wrapper);

  const b2DeskFront = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.84, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.55 })
  );
  b2DeskFront.position.set(-0.56, 0.42, 0.15);
  b2DeskFront.castShadow = true;
  b2.add(b2DeskFront);

  const b2Edison = createFakeEdisonBox(0.72);
  b2Edison.group.position.set(-0.62, 0.84, 0.22);
  b2.add(b2Edison.group);

  const b2FrontScreenMat = new THREE.MeshBasicMaterial({ map: TEX.demoWait });
  const b2FrontScreen = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.54, 0.06), b2FrontScreenMat);
  b2FrontScreen.position.set(-0.56, 1.56, -0.05);
  b2.add(b2FrontScreen);

  // Right side (Hidden Behind Closed Door): 2 Scientist Engineers + Hidden Server Console
  const b2Eng1Asset = await loadNormalizedGLB('/models/scientist.glb', 1.72);
  const b2Eng1 = createHumanoidRig(b2Eng1Asset, -0.45);
  b2Eng1Asset.wrapper.position.set(0.92, 0, 0.45);
  b2.add(b2Eng1Asset.wrapper);

  const b2Eng2Asset = await loadNormalizedGLB('/models/scientist.glb', 1.70);
  const b2Eng2 = createHumanoidRig(b2Eng2Asset, -0.75);
  b2Eng2Asset.wrapper.position.set(1.18, 0, -0.32);
  b2.add(b2Eng2Asset.wrapper);

  const b2HiddenDesk = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.84, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 })
  );
  b2HiddenDesk.position.set(0.76, 0.42, -0.08);
  b2HiddenDesk.castShadow = true;
  b2.add(b2HiddenDesk);

  const b2HiddenScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.52, 0.06),
    new THREE.MeshBasicMaterial({ map: TEX.hiddenServer })
  );
  b2HiddenScreen.position.set(0.74, 1.32, -0.18);
  b2HiddenScreen.rotation.y = -0.38;
  b2.add(b2HiddenScreen);

  const b2SendBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.09, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.7 })
  );
  b2SendBtn.position.set(0.76, 0.87, 0.05);
  b2.add(b2SendBtn);

  // Glowing data signal packets beaming from behind the door to the front monitor
  const b2Packets = [];
  const packetGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const packetMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  for (let i = 0; i < 8; i++) {
    const pk = new THREE.Mesh(packetGeo, packetMat);
    pk.visible = false;
    b2.add(pk);
    b2Packets.push(pk);
  }
  const b2SignalSparks = createBurstParticles(18, 0x4ade80);
  b2.add(b2SignalSparks.mesh);
  scene.add(b2);

  // ===========================================================================
  // BEAT 3 (21.5 - 33.5s): Walgreens Pharmacy -> Hacked German Machine & Saltwater
  // ===========================================================================
  const b3 = new THREE.Group();
  b3.add(createContinuousFloor(TEX.labTile, 56, 56, 0.36, 0.14));

  const b3Sign = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.42, 0.08), new THREE.MeshBasicMaterial({ map: TEX.pharmacySign }));
  b3Sign.position.set(-0.45, 2.72, -1.25);
  b3.add(b3Sign);

  const b3Crate1 = crateTemplate.wrapper.clone();
  b3Crate1.position.set(1.06, 0, -1.05);
  b3Crate1.rotation.y = -0.38;
  b3.add(b3Crate1);

  const b3Crate2 = crateTemplate.wrapper.clone();
  b3Crate2.position.set(-1.08, 0, -1.05);
  b3Crate2.rotation.y = 0.42;
  b3.add(b3Crate2);

  const b3Bench = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.82, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.45 })
  );
  b3Bench.position.set(0, 0.41, -0.05);
  b3Bench.castShadow = true;
  b3Bench.receiveShadow = true;
  b3.add(b3Bench);

  const b3German = createHackedGermanAnalyzer();
  b3German.group.position.set(0.32, 0.82, -0.14);
  b3German.group.scale.setScalar(0.86);
  b3.add(b3German.group);

  const b3Saline = createSalineBeakerAndVial();
  b3Saline.group.position.set(-0.62, 0.82, 0.14);
  b3.add(b3Saline.group);

  const b3TechAsset = await loadNormalizedGLB('/models/scientist.glb', 1.72);
  const b3Tech = createHumanoidRig(b3TechAsset, -0.32);
  b3TechAsset.wrapper.position.set(-0.88, 0, -0.92);
  b3.add(b3TechAsset.wrapper);

  const b3HackSparks = createBurstParticles(18, 0xfbbf24);
  b3.add(b3HackSparks.mesh);
  scene.add(b3);

  // ===========================================================================
  // BEAT 4 (33.5 - 41.0s): Lethal Potassium Readout (Patient female2.glb)
  // ===========================================================================
  const b4 = new THREE.Group();
  b4.add(createContinuousFloor(TEX.marbleDark, 56, 56, 0.34, 0.14));

  const b4Cone = makeLightCone(0.36, 1.45, 4.4, 0xef4444, 0.055);
  b4Cone.position.set(0, 4.4, 0);
  b4.add(b4Cone);

  const b4Chair = createClinicalChair();
  b4Chair.position.set(-0.44, 0, 0.25);
  b4Chair.rotation.y = 0.28;
  b4.add(b4Chair);

  const b4PatientAsset = patientTemplate;
  const b4Patient = createHumanoidRig(b4PatientAsset, 0.28);
  b4PatientAsset.wrapper.position.set(-0.40, 0, 0.32);
  b4.add(b4PatientAsset.wrapper);

  // Tall diagnostic monitor beside patient
  const b4Stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 1.56, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.28 })
  );
  b4Stand.position.set(0.48, 0.78, -0.15);
  b4.add(b4Stand);
  const b4Base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 })
  );
  b4Base.position.set(0.48, 0.03, -0.15);
  b4.add(b4Base);

  const b4MonitorMat = new THREE.MeshBasicMaterial({ map: TEX.potassiumNormal });
  const b4Monitor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.74, 0.08), b4MonitorMat);
  b4Monitor.position.set(0.48, 1.72, -0.10);
  b4Monitor.rotation.y = -0.22;
  b4.add(b4Monitor);

  const b4Beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  b4Beacon.position.set(0.48, 2.20, -0.10);
  b4Beacon.visible = false;
  b4.add(b4Beacon);

  scene.add(b4);

  // ===========================================================================
  // BEAT 5 (41.0 - 50.5s): Escorted to Bathroom, Celebrity Lawyers, NDAs
  // ===========================================================================
  const b5 = new THREE.Group();
  b5.add(createContinuousFloor(TEX.marbleDark, 56, 56, 0.30, 0.16));

  const b5Plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.32, 1.15),
    new THREE.MeshStandardMaterial({ map: TEX.marbleDark, roughness: 0.25, metalness: 0.25 })
  );
  b5Plinth.position.set(0, 0.16, -0.58);
  b5Plinth.receiveShadow = true;
  b5.add(b5Plinth);

  const b5FounderAsset = await loadNormalizedGLB('/models/rigged_female.glb', 1.68, {
    materialOverrides: { Cloth: { color: 0x0b0d12, roughness: 0.88, metalness: 0.06, clearMap: true } },
  });
  const b5Founder = createHumanoidRig(b5FounderAsset, 0, { baseY: 0.32 });
  attachTurtleneckCollar(b5Founder);
  b5FounderAsset.wrapper.position.set(0, 0.32, -0.58);
  b5.add(b5FounderAsset.wrapper);

  // Restroom door & exit sign on right side
  const b5RestroomDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.25, 1.02),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 })
  );
  b5RestroomDoor.position.set(1.28, 1.125, -0.15);
  b5.add(b5RestroomDoor);
  const b5RestroomSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.30),
    new THREE.MeshBasicMaterial({ map: TEX.restroomSign })
  );
  b5RestroomSign.position.set(1.18, 2.38, -0.15);
  b5RestroomSign.rotation.y = -Math.PI / 2;
  b5.add(b5RestroomSign);

  // Questioning engineer + celebrity lawyer escorting him toward Restroom
  const b5WhistleAsset = await loadNormalizedGLB('/models/scientist.glb', 1.72);
  const b5Whistle = createHumanoidRig(b5WhistleAsset, 0.25);
  b5WhistleAsset.wrapper.position.set(-0.58, 0, 0.52);
  b5.add(b5WhistleAsset.wrapper);

  const b5Lawyer1Asset = await loadNormalizedGLB('/models/indian_man_in_suit.glb', 1.78);
  const b5Lawyer1 = createHumanoidRig(b5Lawyer1Asset, 0.65);
  b5Lawyer1Asset.wrapper.position.set(-1.12, 0, 0.35);
  b5.add(b5Lawyer1Asset.wrapper);

  const b5Lawyer2Asset = await loadNormalizedGLB('/models/indian_man_in_suit.glb', 1.76);
  const b5Lawyer2 = createHumanoidRig(b5Lawyer2Asset, -0.45);
  b5Lawyer2Asset.wrapper.position.set(0.76, 0, 0.42);
  b5.add(b5Lawyer2Asset.wrapper);

  // Foreground legal table + gavel + flying/slamming NDA sheets
  const b5Desk = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.62, 0.68),
    new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.42 })
  );
  b5Desk.position.set(-0.18, 0.31, 1.18);
  b5Desk.castShadow = true;
  b5.add(b5Desk);

  const b5Gavel = createGavelAssembly();
  b5Gavel.group.position.set(0.18, 0.62, 1.18);
  b5.add(b5Gavel.group);

  const b5NdaSheets = [];
  const ndaTargets = [];
  const ndaGeo = new THREE.BoxGeometry(0.32, 0.014, 0.40);
  const ndaMat = new THREE.MeshStandardMaterial({ map: TEX.ndaDoc, roughness: 0.6 });
  for (let i = 0; i < 16; i++) {
    const sh = new THREE.Mesh(ndaGeo, ndaMat);
    sh.castShadow = true;
    sh.visible = false;
    b5.add(sh);
    b5NdaSheets.push(sh);
    ndaTargets.push({
      x: -0.35 + ((i % 4) - 1.5) * 0.14,
      y: 0.63 + i * 0.015,
      z: 1.16 + ((i % 3) - 1) * 0.09,
      ry: ((i % 5) - 2) * 0.22,
    });
  }
  const b5NdaSim = bakeStackRainPhysics(16, ndaTargets, (i) => i * 0.08, 3.8);
  const b5GavelSparks = createBurstParticles(18, 0xef4444);
  b5.add(b5GavelSparks.mesh);
  scene.add(b5);

  // ===========================================================================
  // BEAT 6 (50.5 - 59.5s): 24yo Lab Assistant Tip-Off -> $9B Illusion Explodes
  // ===========================================================================
  const b6 = new THREE.Group();
  b6.add(createContinuousFloor(TEX.labTile, 56, 56, 0.36, 0.16));

  // Sub-Scene 6A (x = -4.5, midnight corner): Lab assistant with iPhone sending secret email
  const b6GroupA = new THREE.Group();
  const b6DeskA = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.78, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.45 })
  );
  b6DeskA.position.set(0, 0.39, 0);
  b6DeskA.castShadow = true;
  b6GroupA.add(b6DeskA);

  const b6AssistantAsset = await loadNormalizedGLB('/models/scientist.glb', 1.72);
  const b6Assistant = createHumanoidRig(b6AssistantAsset, 0.12);
  b6AssistantAsset.wrapper.position.set(-0.22, 0, -0.58);
  b6GroupA.add(b6AssistantAsset.wrapper);

  const b6Phone = iphoneTemplate.wrapper.clone();
  b6Phone.position.set(0.06, 0.92, 0.12);
  b6Phone.rotation.set(-0.42, 0.15, 0);
  b6GroupA.add(b6Phone);

  const b6EmailCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.36, 0.035),
    new THREE.MeshBasicMaterial({ map: TEX.emailTip })
  );
  b6EmailCard.position.set(0.06, 1.05, 0.14);
  b6EmailCard.visible = false;
  b6GroupA.add(b6EmailCard);

  const b6RegSeal = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.40, 0.08),
    new THREE.MeshBasicMaterial({ map: TEX.regulatorBadge })
  );
  b6RegSeal.position.set(0.06, 2.38, -0.15);
  b6GroupA.add(b6RegSeal);
  b6.add(b6GroupA);

  // Sub-Scene 6B (same origin, switched cleanly at t = 55.2s): Towering $9B Illusion Explodes
  const b6GroupB = new THREE.Group();
  b6GroupB.visible = false;

  const b6MonumentShell = createGlassMonumentShell();
  b6GroupB.add(b6MonumentShell);

  const b6EdisonB = createFakeEdisonBox(1.1);
  b6EdisonB.group.position.set(0, 0.18, 0);
  b6GroupB.add(b6EdisonB.group);

  const b6BlastBodies = [];
  const b6BlastMeshes = [];

  // 28 money_stack.glb stacks + 18 glass shards + $9B plaque that explode outward under real rigid-body blast physics!
  for (let i = 0; i < 28; i++) {
    const layer = Math.floor(i / 7);
    const angle = ((i % 7) / 7) * TAU;
    const rad = layer < 2 ? 0.62 : 0.38;
    const bx = Math.cos(angle) * rad;
    const by = 0.22 + layer * 0.22;
    const bz = Math.sin(angle) * rad;
    const m = spawnMoney(1.08);
    m.position.set(bx, by, bz);
    m.rotation.y = angle;
    b6GroupB.add(m);
    b6BlastMeshes.push(m);
    b6BlastBodies.push({ x: bx, y: by, z: bz, ry: angle, floorY: 0.04, power: 5.8 });
  }

  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72,
  });
  const shardGeo = new THREE.TetrahedronGeometry(0.18, 0);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const sx = Math.cos(a) * 0.88;
    const sy = 0.55 + (i % 4) * 0.45;
    const sz = Math.sin(a) * 0.72;
    const sh = new THREE.Mesh(shardGeo, shardMat);
    sh.position.set(sx, sy, sz);
    b6GroupB.add(sh);
    b6BlastMeshes.push(sh);
    b6BlastBodies.push({ x: sx, y: sy, z: sz, ry: a, floorY: 0.08, power: 7.4 });
  }

  const b6Plaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.52, 0.08),
    new THREE.MeshBasicMaterial({ map: TEX.plaque9B })
  );
  b6Plaque.position.set(0, 2.25, 0.12);
  b6GroupB.add(b6Plaque);
  b6BlastMeshes.push(b6Plaque);
  b6BlastBodies.push({ x: 0, y: 2.25, z: 0.12, ry: 0, floorY: 0.22, power: 4.5 });

  const b6BlastSim = bakeBlastPhysics(b6BlastBodies, { x: 0, y: 0.55, z: 0 }, 4.6);
  const b6ExplosionSparks = createBurstParticles(32, 0xf59e0b, 0.055);
  b6GroupB.add(b6ExplosionSparks.mesh);
  b6.add(b6GroupB);
  scene.add(b6);

  // ===========================================================================
  // BEAT 7 (59.5 - 67.0s): "Robbed Wall Street with a Black Turtleneck, Deep Voice & Broken Box"
  // ===========================================================================
  const b7 = new THREE.Group();
  b7.add(createContinuousFloor(TEX.marbleDark, 56, 56, 0.28, 0.18));

  // Wall Street glass skyscraper backdrop cleanly behind the cash towers
  const b7Tower = buildingTemplate.wrapper.clone();
  b7Tower.position.set(0, 0, -4.15);
  b7Tower.scale.setScalar(1.15);
  b7.add(b7Tower);

  // Sweeping metallic vault door + crossed-out silhouette emblem on left that sweeps out ("didn't rob a bank with a gun")
  const b7BankProp = new THREE.Group();
  const bankDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.16, 28),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.25 })
  );
  bankDisc.rotation.x = Math.PI / 2;
  bankDisc.position.set(0, 1.35, 0);
  b7BankProp.add(bankDisc);
  const redCrossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const slash = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.11, 0.20), redCrossMat);
  slash.position.set(0, 1.35, 0.04);
  slash.rotation.z = 0.78;
  b7BankProp.add(slash);
  b7BankProp.position.set(-0.62, 0, 0.45);
  b7.add(b7BankProp);

  // Hero Portrait: Founder in Black Turtleneck standing over broken sparking fake Edison box + $9B stacks
  const b7FounderAsset = founderTemplate;
  const b7Founder = createHumanoidRig(b7FounderAsset, 0.05);
  attachTurtleneckCollar(b7Founder);
  b7FounderAsset.wrapper.position.set(0, 0, 0.12);
  b7.add(b7FounderAsset.wrapper);

  const b7BrokenBox = createFakeEdisonBox(0.84);
  b7BrokenBox.group.position.set(0.48, 0, 0.58);
  b7BrokenBox.group.rotation.y = -0.38;
  b7BrokenBox.lidPivot.rotation.x = -0.82;
  b7BrokenBox.lidPivot.rotation.z = 0.18;
  b7BrokenBox.ledMat.color.setHex(0xef4444);
  b7.add(b7BrokenBox.group);

  // Deep fake voice 3D audio equalizer bars hovering beside her
  const b7VoiceBars = [];
  const barMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  for (let i = 0; i < 9; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.34, 0.048), barMat);
    bar.position.set(-0.64 + i * 0.056, 1.38, 0.45);
    b7.add(bar);
    b7VoiceBars.push(bar);
  }

  // Towering stolen $9B stacks behind her
  for (let i = 0; i < 18; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const m = spawnMoney(1.22);
    m.position.set(-0.85 + col * 0.42, row * 0.145, -0.55 - (col === 1 ? 0.12 : 0));
    m.rotation.y = (col - 1) * 0.16;
    b7.add(m);
  }

  const b7SmokeSparks = createBurstParticles(16, 0xef4444, 0.028);
  b7.add(b7SmokeSparks.mesh);
  scene.add(b7);

  WORLD.beats = [b1, b2, b3, b4, b5, b6, b7];
  WORLD.b1 = {
    finger: b1Finger,
    lancet: b1Lancet,
    bloodDrop: b1BloodDrop,
    nano: b1Nano,
    edison: b1Edison,
    founder: b1Founder,
    inv1: b1Inv1,
    inv2: b1Inv2,
    plaque: b1Plaque,
    cashMeshes: b1CashMeshes,
    cashSim: b1CashSim,
    splashSparks: b1SplashSparks,
  };
  WORLD.b2 = {
    lab: b2Lab,
    inv: b2Inv,
    eng1: b2Eng1,
    eng2: b2Eng2,
    frontScreenMat: b2FrontScreenMat,
    sendBtn: b2SendBtn,
    packets: b2Packets,
    sparks: b2SignalSparks,
  };
  WORLD.b3 = {
    crates: [b3Crate1, b3Crate2],
    german: b3German,
    saline: b3Saline,
    tech: b3Tech,
    sparks: b3HackSparks,
  };
  WORLD.b4 = {
    patient: b4Patient,
    monitorMat: b4MonitorMat,
    beacon: b4Beacon,
  };
  WORLD.b5 = {
    founder: b5Founder,
    whistle: b5Whistle,
    lawyer1: b5Lawyer1,
    lawyer2: b5Lawyer2,
    gavel: b5Gavel,
    ndaSheets: b5NdaSheets,
    ndaSim: b5NdaSim,
    sparks: b5GavelSparks,
  };
  WORLD.b6 = {
    groupA: b6GroupA,
    groupB: b6GroupB,
    monumentShell: b6MonumentShell,
    edisonB: b6EdisonB,
    assistant: b6Assistant,
    emailCard: b6EmailCard,
    regSeal: b6RegSeal,
    blastMeshes: b6BlastMeshes,
    blastSim: b6BlastSim,
    sparks: b6ExplosionSparks,
  };
  WORLD.b7 = {
    bankProp: b7BankProp,
    founder: b7Founder,
    brokenBox: b7BrokenBox,
    voiceBars: b7VoiceBars,
    sparks: b7SmokeSparks,
  };

  WORLD.ready = true;
}

// ---------- 9. Master 67-Second Deterministic GSAP Timeline ----------
function buildMasterTimeline() {
  const tl = gsap.timeline({ paused: true });

  // BEAT 1 (0.0 - 10.5s): Macro finger drop -> Hollow fake box -> Billionaires & $9B rain
  tl.set(camera.position, { x: -0.08, y: 1.38, z: 2.75 }, 0);
  tl.set(WORLD.camTarget, { x: -0.08, y: 1.12, z: 0.22 }, 0);
  tl.to(STATE, { lancetStrike: 1, duration: 0.25, ease: 'power3.in' }, 0.45);
  tl.to(STATE, { lancetStrike: 0, duration: 0.35, ease: 'power2.out' }, 0.72);
  tl.to(STATE, { dropSwell: 1, duration: 0.95, ease: 'power1.inOut' }, 0.75);
  tl.to(STATE, { dropFall: 1, duration: 0.46, ease: 'power2.in' }, 1.72);
  tl.to(camera.position, { x: 0.16, y: 1.35, z: 3.45, duration: 1.65, ease: 'power2.inOut' }, 1.95);
  tl.to(WORLD.camTarget, { x: 0.16, y: 0.85, z: 0.0, duration: 1.65, ease: 'power2.inOut' }, 1.95);
  tl.to(STATE, { boxXray: 1, duration: 0.65, ease: 'power2.out' }, 2.75);
  tl.to(STATE, { boxXray: 0, duration: 0.55, ease: 'power2.inOut' }, 4.05);
  tl.to(camera.position, { x: 0.10, y: 1.88, z: 7.55, duration: 1.85, ease: 'power2.inOut' }, 4.15);
  tl.to(WORLD.camTarget, { x: 0.08, y: 1.05, z: 0.0, duration: 1.85, ease: 'power2.inOut' }, 4.15);
  tl.to(STATE, { investorWalk: 1, duration: 1.85, ease: 'power1.inOut' }, 4.35);
  tl.to(STATE, { investorHand: 1, duration: 0.65, ease: 'power2.out' }, 5.75);
  tl.to(STATE, { cashRainAge: 5.2, duration: 5.2, ease: 'none' }, 5.15);
  tl.to(STATE, { investorHand: 0, duration: 0.75, ease: 'power2.inOut' }, 7.6);
  tl.to(camera.position, { x: 0.08, y: 2.02, z: 7.85, duration: 3.8, ease: 'sine.inOut' }, 6.3);

  // BEAT 2 (10.5 - 21.5s): Palo Alto Lab Investor Demo -> Behind Closed Door Engineers Beaming Fake Result
  tl.set(camera.position, { x: -0.68, y: 1.62, z: 5.45 }, 10.5);
  tl.set(WORLD.camTarget, { x: -0.62, y: 1.15, z: 0.20 }, 10.5);
  tl.to(camera.position, { x: 0.05, y: 1.85, z: 8.45, duration: 2.8, ease: 'power2.inOut' }, 13.4);
  tl.to(WORLD.camTarget, { x: 0.05, y: 1.12, z: 0.05, duration: 2.8, ease: 'power2.inOut' }, 13.4);
  tl.to(STATE, { engTyping: 1, duration: 2.8, ease: 'none' }, 14.2);
  tl.to(STATE, { engPushBtn: 1, duration: 0.35, ease: 'power2.in' }, 16.5);
  tl.to(STATE, { engPushBtn: 0, duration: 0.45, ease: 'power2.out' }, 16.95);
  tl.to(STATE, { beamPulse: 1, duration: 2.4, ease: 'power1.inOut' }, 16.8);
  tl.to(STATE, { screenFlip: 1, duration: 0.25, ease: 'power1.out' }, 18.2);
  tl.to(camera.position, { x: -0.42, y: 1.64, z: 5.95, duration: 2.2, ease: 'power2.inOut' }, 18.6);
  tl.to(WORLD.camTarget, { x: -0.54, y: 1.22, z: 0.15, duration: 2.2, ease: 'power2.inOut' }, 18.6);
  tl.to(STATE, { investorNod: 1, duration: 1.6, ease: 'sine.inOut' }, 19.3);

  // BEAT 3 (21.5 - 33.5s): Walgreens Pharmacy -> Hacked German Analyzer -> Saltwater Dilution
  tl.set(camera.position, { x: 0.0, y: 1.88, z: 7.45 }, 21.5);
  tl.set(WORLD.camTarget, { x: 0.0, y: 1.12, z: -0.1 }, 21.5);
  tl.to(STATE, { crateOpen: 1, duration: 1.4, ease: 'power2.out' }, 22.0);
  tl.to(STATE, { machineHackOpen: 1, duration: 1.65, ease: 'back.out(1.2)' }, 23.8);
  tl.to(WORLD, { shake: 0.04, duration: 0.06, ease: 'none' }, 24.4);
  tl.to(WORLD, { shake: 0.0, duration: 0.30, ease: 'power2.out' }, 24.5);
  tl.to(camera.position, { x: -0.18, y: 1.56, z: 5.65, duration: 2.0, ease: 'power2.inOut' }, 26.2);
  tl.to(WORLD.camTarget, { x: -0.12, y: 1.12, z: 0.0, duration: 2.0, ease: 'power2.inOut' }, 26.2);
  tl.to(STATE, { techPipette: 1, duration: 1.1, ease: 'power2.inOut' }, 26.8);
  tl.to(STATE, { salinePour: 1, duration: 3.2, ease: 'power1.inOut' }, 27.5);
  tl.to(STATE, { rotorSpin: 1, duration: 3.4, ease: 'power2.in' }, 29.8);
  tl.to(camera.position, { x: 0.05, y: 1.65, z: 5.95, duration: 2.4, ease: 'sine.inOut' }, 30.6);

  // BEAT 4 (33.5 - 41.0s): Deadly Potassium Readout (female2.glb patient)
  tl.set(camera.position, { x: 0.04, y: 1.56, z: 6.25 }, 33.5);
  tl.set(WORLD.camTarget, { x: 0.04, y: 1.12, z: 0.1 }, 33.5);
  tl.to(camera.position, { x: 0.06, y: 1.52, z: 5.65, duration: 3.2, ease: 'power2.inOut' }, 34.2);
  tl.to(STATE, { potassiumSpike: 1, duration: 0.25, ease: 'power1.out' }, 36.8);
  tl.to(WORLD, { shake: 0.06, duration: 0.06, ease: 'none' }, 36.82);
  tl.to(WORLD, { shake: 0.0, duration: 0.35, ease: 'power2.out' }, 36.9);
  tl.to(STATE, { patientShock: 1, duration: 1.15, ease: 'power2.out' }, 37.1);

  // BEAT 5 (41.0 - 50.5s): Escorted to Restroom, Celebrity Lawyers, NDAs & Gavel Slam
  tl.set(camera.position, { x: 0.0, y: 1.88, z: 8.45 }, 41.0);
  tl.set(WORLD.camTarget, { x: 0.0, y: 1.05, z: 0.15 }, 41.0);
  tl.to(STATE, { whistleRaise: 1, duration: 0.7, ease: 'power2.out' }, 41.3);
  tl.to(STATE, { escortWalk: 1, duration: 3.1, ease: 'power1.inOut' }, 42.3);
  tl.to(camera.position, { x: -0.08, y: 1.54, z: 5.85, duration: 1.8, ease: 'power2.inOut' }, 45.2);
  tl.to(WORLD.camTarget, { x: -0.08, y: 0.92, z: 0.65, duration: 1.8, ease: 'power2.inOut' }, 45.2);
  tl.to(STATE, { ndaRain: 3.8, duration: 3.8, ease: 'none' }, 45.6);
  tl.to(STATE, { gavelSlam: 1, duration: 0.32, ease: 'power3.in' }, 47.4);
  tl.to(WORLD, { shake: 0.08, duration: 0.06, ease: 'none' }, 47.72);
  tl.to(WORLD, { shake: 0.0, duration: 0.36, ease: 'power2.out' }, 47.8);

  // BEAT 6 (50.5 - 59.5s): 24yo Lab Assistant Tip-Off -> $9B Illusion Explodes Overnight
  tl.set(camera.position, { x: 0.0, y: 1.54, z: 4.95 }, 50.5);
  tl.set(WORLD.camTarget, { x: 0.0, y: 1.12, z: -0.05 }, 50.5);
  tl.to(STATE, { assistantTap: 1, duration: 0.9, ease: 'power2.out' }, 51.6);
  tl.to(STATE, { emailLaunch: 1, duration: 2.1, ease: 'power2.in' }, 52.7);
  tl.set(camera.position, { x: 0.0, y: 1.98, z: 7.45 }, 55.2);
  tl.set(WORLD.camTarget, { x: 0.0, y: 1.15, z: 0.0 }, 55.2);
  tl.to(STATE, { blastAge: 4.3, duration: 4.3, ease: 'none' }, 55.4);
  tl.to(WORLD, { shake: 0.14, duration: 0.08, ease: 'none' }, 55.4);
  tl.to(WORLD, { shake: 0.0, duration: 0.65, ease: 'power2.out' }, 55.5);
  tl.to(camera.position, { x: 0.14, y: 2.18, z: 8.25, duration: 3.8, ease: 'sine.inOut' }, 55.6);

  // BEAT 7 (59.5 - 67.0s): "Black Turtleneck, Deep Fake Voice & Box That Never Worked"
  tl.set(camera.position, { x: -0.10, y: 1.56, z: 6.15 }, 59.5);
  tl.set(WORLD.camTarget, { x: -0.04, y: 1.18, z: 0.0 }, 59.5);
  tl.to(STATE, { vaultSweep: 1, duration: 1.35, ease: 'power2.inOut' }, 60.4);
  tl.to(camera.position, { x: 0.04, y: 1.44, z: 5.45, duration: 4.8, ease: 'power2.inOut' }, 61.2);
  tl.to(WORLD.camTarget, { x: 0.04, y: 1.15, z: 0.10, duration: 4.8, ease: 'power2.inOut' }, 61.2);
  tl.to(STATE, { finaleVoice: 1, duration: 4.6, ease: 'none' }, 61.8);
  tl.to(STATE, { finaleBoxSmoke: 1, duration: 4.2, ease: 'none' }, 62.5);

  return tl;
}

// ---------- 10. Deterministic Per-Frame Update ----------
function updateScene(t) {
  if (!WORLD.ready) return;

  let activeBeat = 0;
  if (t >= 59.5) activeBeat = 6;
  else if (t >= 50.5) activeBeat = 5;
  else if (t >= 41.0) activeBeat = 4;
  else if (t >= 33.5) activeBeat = 3;
  else if (t >= 21.5) activeBeat = 2;
  else if (t >= 10.5) activeBeat = 1;

  for (let i = 0; i < WORLD.beats.length; i++) {
    WORLD.beats[i].visible = i === activeBeat;
  }

  // Dynamic lighting mood per beat
  heroSpot.intensity = activeBeat === 6 ? 34 : 26;
  coldSpot.intensity = activeBeat === 1 || activeBeat === 5 ? 26 : 16;
  const redPulse =
    (activeBeat === 3 && STATE.potassiumSpike > 0.5) ||
    (activeBeat === 5 && t >= 55.2);
  alertPoint.intensity = redPulse ? 5.5 + Math.sin(t * 9.0) * 3.5 : 0;
  skyUniforms.uGlow.value.setHex(redPulse ? 0xef4444 : activeBeat === 6 ? 0x38bdf8 : 0x0284c7);

  const sx = WORLD.shake > 0.001 ? Math.sin(t * 78) * WORLD.shake : 0;
  const sy = WORLD.shake > 0.001 ? Math.cos(t * 93) * WORLD.shake : 0;
  camera.lookAt(WORLD.camTarget.x + sx, WORLD.camTarget.y + sy, WORLD.camTarget.z);

  // BEAT 1 Update
  if (activeBeat === 0) {
    const b = WORLD.b1;
    // Finger breathing micro-tremor & lancet prick right at the fingertip pad
    b.finger.position.y = 1.44 + Math.sin(t * 3.1) * 0.010 - STATE.lancetStrike * 0.015;
    b.lancet.position.y = 1.24 + STATE.lancetStrike * 0.24;
    b.lancet.visible = t < 2.2;
    b.finger.visible = t < 3.6;

    // Viscous blood droplet necking & real gravity fall into nanotainer
    const sw = STATE.dropSwell;
    const fl = STATE.dropFall;
    if (sw > 0.02 && t < 2.25) {
      b.bloodDrop.visible = true;
      if (fl < 0.02) {
        // Swelling & surface-tension neck elongation under fingertip pad
        const rXZ = 0.25 + sw * 0.78;
        const rY = 0.25 + sw * 0.95 + Math.pow(sw, 3) * 0.65;
        b.bloodDrop.scale.set(rXZ, rY, rXZ);
        b.bloodDrop.position.set(-0.08, 1.50 - sw * 0.055, 0.22);
      } else {
        // Free-fall under gravity into nanotainer
        b.bloodDrop.scale.set(0.86, 1.38, 0.86);
        b.bloodDrop.position.set(-0.08, THREE.MathUtils.lerp(1.44, 0.63, fl * fl), 0.22);
      }
    } else {
      b.bloodDrop.visible = false;
    }

    const hitAge = t - 2.18;
    b.nano.bloodPool.visible = hitAge >= 0;
    if (b.nano.bloodPool.visible) {
      const fillAmt = THREE.MathUtils.clamp(hitAge * 2.4, 0.05, 1.0);
      b.nano.bloodPool.scale.y = fillAmt;
    }
    updateBurstParticles(b.splashSparks, hitAge, -0.08, 0.65, 0.22, 0.45);

    // Fake box X-ray hollow interior reveal
    b.edison.frontPanel.material.opacity = 1.0 - STATE.boxXray * 0.85;
    b.edison.hollowGlass.visible = STATE.boxXray > 0.1;
    b.edison.lidPivot.rotation.x = -STATE.boxXray * 0.35;

    // Founder in black turtleneck calmly poised beside machine
    poseHumanoid(b.founder, t, {
      phase: 0.4,
      lookYaw: 0.18,
      armsCrossed: t > 4.2 ? 0.65 : 0.0,
      rArmFwd: t <= 4.2 ? 0.25 : 0,
      rElbow: 0.55,
    });

    // Investors walk in, hand over money, and nod
    const iw = STATE.investorWalk;
    const walking = iw > 0.02 && iw < 0.98 ? 1 : 0;
    b.inv1.asset.wrapper.position.set(
      THREE.MathUtils.lerp(1.55, 0.88, iw),
      0,
      THREE.MathUtils.lerp(0.35, 0.32, iw)
    );
    b.inv2.asset.wrapper.position.set(
      THREE.MathUtils.lerp(1.88, 1.06, iw),
      0,
      THREE.MathUtils.lerp(-0.45, -0.32, iw)
    );
    const ih = STATE.investorHand;
    poseHumanoid(b.inv1, t, {
      phase: 1.2,
      walkAmt: walking,
      lookYaw: -0.14,
      headNod: Math.sin(ih * Math.PI) * 0.18,
      rArmFwd: ih * 0.58,
      lArmFwd: ih * 0.48,
      rElbow: 0.25 + ih * 0.55,
      lElbow: 0.25 + ih * 0.55,
    });
    poseHumanoid(b.inv2, t, {
      phase: 2.1,
      walkAmt: walking,
      lookYaw: -0.18,
      headNod: Math.sin(t * 2.2) * 0.06,
      lArmFwd: ih * 0.44,
    });

    // $9B Plaque & Physics Money Stack Rain
    const age = STATE.cashRainAge;
    b.plaque.visible = age > 0.6;
    if (b.plaque.visible) {
      const pSc = THREE.MathUtils.clamp((age - 0.6) * 2.2, 0.01, 1);
      b.plaque.scale.setScalar(pSc);
      b.plaque.position.y = 1.62 + Math.sin(t * 2.4) * 0.025;
    }
    for (let i = 0; i < b.cashMeshes.length; i++) {
      const m = b.cashMeshes[i];
      const delay = i * 0.085;
      if (age < delay) {
        m.visible = false;
      } else {
        m.visible = true;
        sampleBakedBody(b.cashSim, i, age, m);
      }
    }
  }

  // BEAT 2 Update
  if (activeBeat === 1) {
    const b = WORLD.b2;
    if (b.lab.mixer && b.lab.clipDuration > 0.05) {
      b.lab.mixer.setTime(t % b.lab.clipDuration);
    }

    // Investor up front watching screen & nodding in awe
    poseHumanoid(b.inv, t, {
      phase: 0.3,
      lookYaw: 0.08,
      headNod: Math.sin(STATE.investorNod * Math.PI * 2) * 0.22,
      rArmFwd: STATE.investorNod * 0.35,
      rElbow: 0.4 + STATE.investorNod * 0.55,
    });

    // Hidden engineers behind closed door typing and slamming Send Fake Result
    const typ = STATE.engTyping > 0.02 && STATE.engTyping < 0.98 ? Math.sin(t * 16.0) : 0;
    const pb = STATE.engPushBtn;
    poseHumanoid(b.eng1, t, {
      phase: 1.5,
      torsoLean: 0.14 + pb * 0.12,
      rArmFwd: 0.48 + typ * 0.08 + pb * 0.16,
      lArmFwd: 0.48 - typ * 0.08,
      rElbow: 0.78 - pb * 0.16,
      lElbow: 0.78,
    });
    poseHumanoid(b.eng2, t, {
      phase: 2.7,
      lookYaw: -0.25,
      torsoLean: 0.08,
      lArmFwd: 0.32,
      lElbow: 0.72,
    });
    b.sendBtn.position.y = 0.87 - pb * 0.035;

    // Beamed pre-recorded green signal arc jumping across the door onto front monitor
    const bp = STATE.beamPulse;
    for (let i = 0; i < b.packets.length; i++) {
      const pk = b.packets[i];
      const u = THREE.MathUtils.clamp((bp * 1.4 - i * 0.075), 0, 1);
      pk.visible = u > 0.01 && u < 0.99;
      if (pk.visible) {
        pk.position.set(
          THREE.MathUtils.lerp(0.74, -0.56, u),
          THREE.MathUtils.lerp(1.32, 1.56, u) + Math.sin(u * Math.PI) * 0.36,
          THREE.MathUtils.lerp(-0.18, -0.05, u)
        );
      }
    }
    b.frontScreenMat.map = STATE.screenFlip > 0.5 ? TEX.demoFakePass : TEX.demoWait;
    b.frontScreenMat.needsUpdate = true;
    updateBurstParticles(b.sparks, t - 18.2, -0.56, 1.56, -0.05, 0.75);
  }

  // BEAT 3 Update
  if (activeBeat === 2) {
    const b = WORLD.b3;
    const co = STATE.crateOpen;
    b.crates[0].position.y = Math.sin(co * Math.PI) * 0.08;
    b.crates[1].position.y = Math.sin(co * Math.PI) * 0.08;

    // Hacked German analyzer doors swinging open + spinning internal centrifuge
    const ho = STATE.machineHackOpen;
    b.german.leftDoorPivot.rotation.y = -ho * 1.85;
    b.german.rightDoorPivot.rotation.y = ho * 1.85;
    b.german.rotorGroup.rotation.y = t * (0.6 + STATE.rotorSpin * 14.0);
    updateBurstParticles(b.sparks, t - 24.4, 0.32, 1.25, 0.05, 0.72);

    // Lab tech leaning in and pipetting / pouring saline saltwater into patient drop
    const tp = STATE.techPipette;
    const sp = STATE.salinePour;
    poseHumanoid(b.tech, t, {
      phase: 0.7,
      torsoLean: 0.14 * tp,
      rArmFwd: tp * 0.54,
      lArmFwd: tp * 0.44,
      rElbow: 0.42 + tp * 0.48,
      lElbow: 0.35 + tp * 0.45,
      lookYaw: 0.15,
    });

    b.saline.bottleGroup.rotation.z = -sp * 1.05;
    b.saline.bottleGroup.position.x = THREE.MathUtils.lerp(-0.26, -0.04, sp);
    b.saline.dilutedFill.visible = sp > 0.15;
    b.saline.dilutedFill.scale.y = THREE.MathUtils.clamp((sp - 0.15) * 1.25, 0.02, 1);

    for (let i = 0; i < b.saline.drops.length; i++) {
      const dr = b.saline.drops[i];
      if (sp > 0.22 && sp < 0.92) {
        const cyc = ((t * 2.4 + i * 0.18) % 1);
        dr.visible = true;
        dr.position.set(0.16, THREE.MathUtils.lerp(0.54, 0.12, cyc * cyc), 0);
      } else {
        dr.visible = false;
      }
    }
  }

  // BEAT 4 Update
  if (activeBeat === 3) {
    const b = WORLD.b4;
    const spike = STATE.potassiumSpike > 0.5;
    b.monitorMat.map = spike ? TEX.potassiumLethal : TEX.potassiumNormal;
    b.monitorMat.needsUpdate = true;
    b.beacon.visible = spike;
    if (spike) b.beacon.scale.setScalar(0.85 + 0.35 * Math.sin(t * 10));

    // Patient (female2.glb) seated calmly in clinical chair, reacting to lethal potassium screen
    const sh = STATE.patientShock;
    poseHumanoid(b.patient, t, {
      phase: 1.1,
      seated: 1.0,
      lookYaw: -0.35 * (0.4 + sh * 0.6),
      headTilt: sh * 0.16,
      torsoLean: -0.06 - sh * 0.10,
      rArmFwd: 0.35 + sh * 0.18,
      lArmFwd: 0.32,
      rElbow: 0.65 + sh * 0.35,
      lElbow: 0.65,
    });
  }

  // BEAT 5 Update
  if (activeBeat === 4) {
    const b = WORLD.b5;
    // Founder on elevated pedestal with authoritative crossed-arm stance
    poseHumanoid(b.founder, t, {
      phase: 0.2,
      armsCrossed: 0.92,
      lookYaw: Math.sin(t * 0.9) * 0.12,
    });

    // Questioning scientist raises hand -> celebrity lawyers physically escort him toward Restroom
    const ew = STATE.escortWalk;
    const ewWalking = ew > 0.02 && ew < 0.98 ? 1 : 0;
    b.whistle.asset.wrapper.position.x = THREE.MathUtils.lerp(-0.58, 0.96, ew);
    b.lawyer1.asset.wrapper.position.x = THREE.MathUtils.lerp(-1.12, 0.48, ew);

    poseHumanoid(b.whistle, t, {
      phase: 0.8,
      walkAmt: ewWalking,
      bodyYaw: ewWalking ? 1.15 : 0,
      rArmFwd: STATE.whistleRaise * (1 - ew) * 0.95,
      rElbow: 0.35,
      headNod: ew * 0.24,
    });
    poseHumanoid(b.lawyer1, t, {
      phase: 1.4,
      walkAmt: ewWalking,
      bodyYaw: ewWalking ? 0.65 : 0,
      rArmFwd: 0.45 * (ewWalking ? 1 : 0.2),
      rElbow: 0.55,
    });
    poseHumanoid(b.lawyer2, t, {
      phase: 2.2,
      armsCrossed: 0.72,
      lookYaw: -0.25,
    });

    // Heavy gavel slam & flying NDA physics sheets
    const gs = STATE.gavelSlam;
    b.gavel.pivot.rotation.z = THREE.MathUtils.lerp(-0.85, 0.04, gs);
    updateBurstParticles(b.sparks, t - 47.72, -0.18, 0.68, 1.18, 0.68);

    const nAge = STATE.ndaRain;
    for (let i = 0; i < b.ndaSheets.length; i++) {
      const sh = b.ndaSheets[i];
      if (nAge < i * 0.08) {
        sh.visible = false;
      } else {
        sh.visible = true;
        sampleBakedBody(b.ndaSim, i, nAge, sh);
      }
    }
  }

  // BEAT 6 Update
  if (activeBeat === 5) {
    const b = WORLD.b6;
    const isExplosion = t >= 55.2;
    b.groupA.visible = !isExplosion;
    b.groupB.visible = isExplosion;

    if (!isExplosion) {
      const tap = STATE.assistantTap;
      const em = STATE.emailLaunch;
      poseHumanoid(b.assistant, t, {
        phase: 0.5,
        torsoLean: 0.16,
        lookYaw: Math.sin(t * 3.4) * 0.32,
        rArmFwd: 0.42 + tap * 0.22,
        lArmFwd: 0.38,
        rElbow: 0.72,
        lElbow: 0.72,
      });
      b.emailCard.visible = em > 0.02;
      if (b.emailCard.visible) {
        b.emailCard.position.set(
          0.06,
          THREE.MathUtils.lerp(1.05, 2.38, em),
          THREE.MathUtils.lerp(0.14, -0.15, em)
        );
        b.emailCard.scale.setScalar(THREE.MathUtils.lerp(0.65, 1.15, Math.sin(em * Math.PI)));
      }
      b.regSeal.rotation.y = Math.sin(t * 2.2) * 0.16;
    } else {
      const bAge = STATE.blastAge;
      b.monumentShell.visible = bAge < 0.03;
      const boxKnock = THREE.MathUtils.clamp(bAge * 3.2, 0, 1);
      b.edisonB.group.rotation.z = -boxKnock * 0.48;
      b.edisonB.lidPivot.rotation.x = -boxKnock * 1.35;
      b.edisonB.ledMat.color.setHex(bAge > 0.03 ? 0xef4444 : 0x22d3ee);
      for (let i = 0; i < b.blastMeshes.length; i++) {
        sampleBakedBody(b.blastSim, i, Math.max(0, bAge), b.blastMeshes[i]);
      }
      updateBurstParticles(b.sparks, bAge, 0, 0.85, 0, 1.15);
    }
  }

  // BEAT 7 Update
  if (activeBeat === 6) {
    const b = WORLD.b7;
    const sw = STATE.vaultSweep;
    b.bankProp.position.x = THREE.MathUtils.lerp(-0.42, -3.6, sw);
    b.bankProp.rotation.y = sw * 1.4;
    b.bankProp.visible = sw < 0.96;

    // Iconic portrait: Black turtleneck founder standing strong, calm head turn toward camera
    poseHumanoid(b.founder, t, {
      phase: 0.6,
      armsCrossed: 0.95,
      lookYaw: Math.sin(t * 0.7) * 0.06,
      headNod: -0.04,
    });

    // Deep fake voice equalizer bars pulsing smoothly
    const fv = STATE.finaleVoice;
    for (let i = 0; i < b.voiceBars.length; i++) {
      const bar = b.voiceBars[i];
      const h = 0.28 + Math.abs(Math.sin(t * 7.2 + i * 0.85)) * (0.95 + fv * 0.9);
      bar.scale.y = h;
    }

    // Broken fake Edison box sparking repeatedly at her feet
    const smokeCycle = (t - 62.5) % 1.1;
    updateBurstParticles(b.sparks, STATE.finaleBoxSmoke > 0.05 ? smokeCycle : -1, 0.48, 0.45, 0.58, 0.85);
  }
}

// ---------- 11. Playback Loop & Built-in 9:16 60FPS WebM Exporter ----------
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
    link.download = 'nine_billion_blood_drop_short.webm';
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
    btnExport.textContent = 'Render & Download 67s Video';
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

// ---------- 12. Boot ----------
(async () => {
  try {
    camera.position.set(-0.08, 1.38, 2.75);
    camera.lookAt(-0.08, 1.12, 0.22);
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