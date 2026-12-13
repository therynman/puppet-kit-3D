// ---------- Upgraded Cinematic 3D Documentary Engine (Three.js r128 PBR + GLB Loader) ----------
  const FF = '"Montserrat", "Helvetica Neue", Arial, sans-serif';
  const SF = '"IM Fell English", Georgia, serif';
  const NF = '"Libre Baskerville", Georgia, serif';
  const TAU = Math.PI * 2;
  const NZ = H.makeNoise(4242);
  const sm = H.smooth, cl = H.clamp, lerp = H.lerp, EO = H.ease.out, EIO = H.ease.inOut;
  const LAY = {};

  function lay(name, w, h) {
    let c = LAY[name];
    if (!c) c = LAY[name] = H.layer(w, h);
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    x.filter = 'none';
    x.clearRect(0, 0, c.width, c.height);
    return c;
  }

  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  const swing = (t, t0, amp, k, w) => (t > t0 ? amp * Math.exp(-(t - t0) * k) * Math.sin((t - t0) * w) : 0);
  const blinkAt = (t, list) => list.reduce((m, b) => Math.max(m, 1 - Math.abs((t - b) / 0.085)), 0);
  function dot(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

  // ---------- r128 Geometry Helpers ----------
  function makeCapsuleGeo(r, len, capSegs = 8, radSegs = 16) {
    const pts = [];
    const half = len * 0.5;
    for (let i = 0; i <= capSegs; i++) {
      const a = -Math.PI / 2 + (i / capSegs) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * r), -half + Math.sin(a) * r));
    }
    for (let i = 0; i <= capSegs; i++) {
      const a = (i / capSegs) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * r), half + Math.sin(a) * r));
    }
    return new THREE.LatheGeometry(pts, radSegs);
  }

  function makeTaperLimb(rBot, rTop, len, segs = 14) {
    const pts = [];
    const half = len * 0.5;
    for (let i = 0; i <= 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * rBot), -half + Math.sin(a) * rBot));
    }
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.0005, Math.cos(a) * rTop), half + Math.sin(a) * rTop));
    }
    return new THREE.LatheGeometry(pts, segs);
  }

  // ---------- High-Detail Procedural PBR Texture Factory ----------
  function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    drawFn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    if (isColor) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function buildTextures() {
    const r = H.rng(7711);

    const featherMap = makeCanvasTex(512, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#0b101d');
      g.addColorStop(0.35, '#13263d');
      g.addColorStop(0.65, '#1e1938');
      g.addColorStop(1, '#0d1524');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < 14; col++) {
          const x = (col + (row % 2) * 0.5) * (w / 14);
          const y = row * (h / 20);
          const pick = r();
          const sheen = pick > 0.66 ? 'rgba(42, 148, 184, 0.28)' : pick > 0.33 ? 'rgba(116, 76, 198, 0.26)' : 'rgba(28, 92, 140, 0.22)';
          c.fillStyle = sheen;
          c.beginPath(); c.ellipse(x, y, 20, 28, 0, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(220,240,255,0.12)';
          c.lineWidth = 1.4;
          c.beginPath(); c.moveTo(x, y - 22); c.lineTo(x, y + 22); c.stroke();
          c.strokeStyle = 'rgba(255,255,255,0.06)';
          c.lineWidth = 1;
          for (let b = -16; b <= 16; b += 4) {
            c.beginPath();
            c.moveTo(x, y + b); c.lineTo(x + 14, y + b + 7);
            c.moveTo(x, y + b); c.lineTo(x - 14, y + b + 7);
            c.stroke();
          }
        }
      }
    }, 3, 3, true);

    const featherBump = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#303030'; c.fillRect(0, 0, w, h);
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < 14; col++) {
          const x = (col + (row % 2) * 0.5) * (w / 14);
          const y = row * (h / 20);
          const g = c.createRadialGradient(x, y - 6, 2, x, y, 24);
          g.addColorStop(0, '#eaeaea'); g.addColorStop(1, '#181818');
          c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 18, 25, 0, 0, TAU); c.fill();
        }
      }
    }, 3, 3, false);

    const makeEyeTex = (innerCol, midCol, outerCol) => makeCanvasTex(256, 256, (c, w, h) => {
      const cx = w / 2, cy = h / 2;
      c.fillStyle = '#05070c'; c.fillRect(0, 0, w, h);
      const rg = c.createRadialGradient(cx, cy, 22, cx, cy, 120);
      rg.addColorStop(0, '#000000');
      rg.addColorStop(0.26, '#020204');
      rg.addColorStop(0.34, innerCol);
      rg.addColorStop(0.68, midCol);
      rg.addColorStop(0.92, outerCol);
      rg.addColorStop(1, '#080a0f');
      c.fillStyle = rg; dot(c, cx, cy, 120);
      const er = H.rng(333);
      for (let i = 0; i < 180; i++) {
        const a = (i / 180) * TAU + er() * 0.04;
        c.strokeStyle = er() > 0.45 ? 'rgba(255,255,245,0.28)' : 'rgba(20,8,4,0.32)';
        c.lineWidth = 1.1 + er() * 1.8;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36);
        c.lineTo(cx + Math.cos(a) * (98 + er() * 18), cy + Math.sin(a) * (98 + er() * 18));
        c.stroke();
      }
      c.fillStyle = '#020204'; dot(c, cx, cy, 36);
      c.fillStyle = 'rgba(255,255,255,0.92)'; dot(c, cx - 22, cy - 22, 12);
      c.fillStyle = 'rgba(255,255,255,0.45)'; dot(c, cx + 18, cy + 16, 5);
    }, 1, 1, true);
    const eyeAmber = makeEyeTex('#fff5b8', '#f5a623', '#6b3208');
    const eyeAngry = makeEyeTex('#ffe094', '#ff2e17', '#660505');

    const cobbleMap = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#24292e'; c.fillRect(0, 0, w, h);
      const cr = H.rng(505);
      const rows = 12, cols = 8, bh = h / rows, bw = w / cols;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const ox = (j % 2) * (bw * 0.5);
          const x = (i * bw + ox) % w, y = j * bh;
          const v = 98 + cr() * 48;
          const tint = cr();
          const rr = tint > 0.65 ? v + 22 : tint > 0.3 ? v + 8 : v - 6;
          const gg = tint > 0.65 ? v + 10 : tint > 0.3 ? v + 6 : v + 2;
          const bb = tint > 0.65 ? v - 4 : tint > 0.3 ? v + 4 : v + 14;
          c.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
          rrect(c, x + 3, y + 3, bw - 6, bh - 6, 8); c.fill();
          if (x + bw > w) { rrect(c, x - w + 3, y + 3, bw - 6, bh - 6, 8); c.fill(); }
          c.fillStyle = cr() > 0.72 ? 'rgba(58,108,52,0.22)' : 'rgba(255,250,240,0.08)';
          rrect(c, x + 6, y + 6, bw - 12, bh - 12, 5); c.fill();
        }
      }
    }, 6, 6, true);

    const cobbleBump = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#121212'; c.fillRect(0, 0, w, h);
      const rows = 12, cols = 8, bh = h / rows, bw = w / cols;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const ox = (j % 2) * (bw * 0.5);
          const x = (i * bw + ox) % w, y = j * bh;
          c.fillStyle = '#e4e4e4';
          rrect(c, x + 4, y + 4, bw - 8, bh - 8, 8); c.fill();
          if (x + bw > w) { rrect(c, x - w + 4, y + 4, bw - 8, bh - 8, 8); c.fill(); }
        }
      }
    }, 6, 6, false);

    const cobbleRough = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, w, h);
      const cr = H.rng(509);
      const rows = 12, cols = 8, bh = h / rows, bw = w / cols;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const ox = (j % 2) * (bw * 0.5);
          const x = (i * bw + ox) % w, y = j * bh;
          const rv = (65 + cr() * 95) | 0;
          c.fillStyle = `rgb(${rv},${rv},${rv})`;
          rrect(c, x + 4, y + 4, bw - 8, bh - 8, 8); c.fill();
        }
      }
    }, 6, 6, false);

    const grassMap = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#244d26'; c.fillRect(0, 0, w, h);
      const gr = H.rng(808);
      for (let i = 0; i < 8000; i++) {
        const x = gr() * w, y = gr() * h;
        const g = 78 + gr() * 68;
        c.fillStyle = `rgb(${(g * 0.52) | 0},${g | 0},${(g * 0.36) | 0})`;
        c.fillRect(x, y, 2 + gr() * 3, 4 + gr() * 7);
      }
    }, 10, 10, true);

    const stoneMap = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#786b5a'; c.fillRect(0, 0, w, h);
      const sr = H.rng(212);
      const rows = 16, cols = 8, bh = h / rows, bw = w / cols;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = ((i * bw) + (j % 2) * (bw * 0.5)) % w, y = j * bh;
          const v = 168 + sr() * 38;
          c.fillStyle = `rgb(${(v + 16) | 0},${(v + 2) | 0},${(v - 22) | 0})`;
          c.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        }
      }
      for (let i = 0; i < 70; i++) {
        c.fillStyle = i % 3 === 0 ? 'rgba(54,88,46,0.10)' : 'rgba(38,30,22,0.09)';
        c.fillRect(sr() * w, 0, 2 + sr() * 7, h);
      }
    }, 2, 2, true);

    const stoneBump = makeCanvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#1e1e1e'; c.fillRect(0, 0, w, h);
      const rows = 16, cols = 8, bh = h / rows, bw = w / cols;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = ((i * bw) + (j % 2) * (bw * 0.5)) % w, y = j * bh;
          c.fillStyle = '#dcdcdc';
          c.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        }
      }
    }, 2, 2, false);

    const slateMap = makeCanvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#1e2838'; c.fillRect(0, 0, w, h);
      const sr = H.rng(919);
      for (let j = 0; j < 16; j++) {
        for (let i = 0; i < 12; i++) {
          const x = (i + (j % 2) * 0.5) * (w / 12), y = j * (h / 16);
          const v = 44 + sr() * 28;
          c.fillStyle = `rgb(${v | 0},${(v + 12) | 0},${(v + 26) | 0})`;
          c.fillRect(x + 1, y + 1, w / 12 - 2, h / 16 - 2);
        }
      }
    }, 3, 3, true);

    const barkMap = makeCanvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#402c1f'; c.fillRect(0, 0, w, h);
      const br = H.rng(444);
      for (let i = 0; i < 220; i++) {
        c.fillStyle = br() > 0.5 ? '#26180f' : '#5e4430';
        c.fillRect(br() * w, br() * h, 2 + br() * 5, 25 + br() * 75);
      }
    }, 2, 4, true);

    const fabricMap = makeCanvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#f2efe8'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(0,0,0,0.045)'; c.lineWidth = 1;
      for (let i = 0; i < w; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); }
      for (let j = 0; j < h; j += 4) { c.beginPath(); c.moveTo(0, j); c.lineTo(w, j); c.stroke(); }
    }, 4, 4, true);

    const latexMap = makeCanvasTex(256, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#b56038'); g.addColorStop(0.5, '#d17f52'); g.addColorStop(1, '#8c4424');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const lr = H.rng(616);
      for (let i = 0; i < 1600; i++) {
        c.fillStyle = lr() > 0.5 ? 'rgba(42,14,4,0.14)' : 'rgba(255,215,180,0.10)';
        dot(c, lr() * w, lr() * h, 1 + lr() * 3.2);
      }
    }, 1, 1, true);

    const glowTex = makeCanvasTex(128, 128, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,248,218,1)');
      g.addColorStop(0.25, 'rgba(255,205,115,0.62)');
      g.addColorStop(0.6, 'rgba(255,155,60,0.16)');
      g.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }, 1, 1, true);

    return { featherMap, featherBump, eyeAmber, eyeAngry, cobbleMap, cobbleBump, cobbleRough, grassMap, stoneMap, stoneBump, slateMap, barkMap, fabricMap, latexMap, glowTex };
  }

  // ---------- Atmospheric Sky Dome Shader ----------
  function createSkyDome() {
    const uniforms = {
      uTop: { value: new THREE.Color('#0c1c42') },
      uMid: { value: new THREE.Color('#355c8c') },
      uBot: { value: new THREE.Color('#f28f4b') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.34, -0.82).normalize() },
      uSunCol: { value: new THREE.Color('#ffe4ad') },
      uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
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
        uniform vec3 uTop, uMid, uBot, uSunDir, uSunCol;
        uniform float uTime;
        varying vec3 vPos;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          for(int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.05; a *= 0.5; }
          return v;
        }
        void main() {
          vec3 d = normalize(vPos);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.22, 0.85, h));
          float sun = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunCol * pow(sun, 7.0) * 0.42;
          col += uSunCol * pow(sun, 130.0) * 1.25;
          if (d.y > 0.03) {
            vec2 uv = d.xz / (d.y + 0.16) * 1.15 + vec2(uTime * 0.018, uTime * 0.006);
            float cld = smoothstep(0.40, 0.78, fbm(uv));
            vec3 cldCol = mix(uMid * 1.2, uSunCol * 1.1, pow(sun, 2.2) * 0.75 + 0.25);
            col = mix(col, cldCol, cld * smoothstep(0.03, 0.24, d.y) * 0.58);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 20), mat);
    return { mesh, uniforms };
  }

  // ---------- Rich Studio + Sky IBL Environment Map ----------
  function buildEnvMap(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x283c59);
    const addPanel = (col, x, y, z, s) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 12), new THREE.MeshBasicMaterial({ color: col }));
      m.position.set(x, y, z); envScene.add(m);
    };
    addPanel(0xfff4d8, 8, 12, 6, 5.5);
    addPanel(0x6ecaff, -10, 8, -8, 6.5);
    addPanel(0xffa866, 0, 2.5, -12, 5.5);
    addPanel(0x2c4a34, 0, -10, 0, 12);
    const rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return rt.texture;
  }

  // ---------- 1. Procedural Crow Fallback ----------
  function createCrow3D(T) {
    const root = new THREE.Group();
    const featherMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c2840, map: T.featherMap, bumpMap: T.featherBump, bumpScale: 0.022,
      roughness: 0.36, metalness: 0.28, clearcoat: 0.68, clearcoatRoughness: 0.26, envMapIntensity: 1.55,
    });
    const wingFeatherMat = new THREE.MeshPhysicalMaterial({
      color: 0x162038, map: T.featherMap, bumpMap: T.featherBump, bumpScale: 0.018,
      roughness: 0.32, metalness: 0.34, clearcoat: 0.78, clearcoatRoughness: 0.22, envMapIntensity: 1.65,
    });
    const beakMat = new THREE.MeshPhysicalMaterial({ color: 0x181b22, roughness: 0.20, metalness: 0.16, clearcoat: 0.85, clearcoatRoughness: 0.14 });
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0x6b1a24, roughness: 0.45 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x282b34, roughness: 0.62, metalness: 0.18 });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x101116, roughness: 0.25, metalness: 0.35 });

    const torso = new THREE.Group();
    torso.position.set(0, 0.46, 0);
    root.add(torso);

    const bodyPts = [
      new THREE.Vector2(0.01, -0.45), new THREE.Vector2(0.085, -0.36), new THREE.Vector2(0.165, -0.22),
      new THREE.Vector2(0.225, -0.05), new THREE.Vector2(0.235, 0.12), new THREE.Vector2(0.195, 0.26),
      new THREE.Vector2(0.125, 0.36), new THREE.Vector2(0.01, 0.40),
    ];
    const bodyGeo = new THREE.LatheGeometry(bodyPts, 28);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, featherMat);
    bodyMesh.scale.set(0.92, 0.96, 1.0); bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
    torso.add(bodyMesh);

    const neck = new THREE.Mesh(makeTaperLimb(0.125, 0.098, 0.22, 16), featherMat);
    neck.position.set(0, 0.16, 0.23); neck.rotation.x = 0.28; neck.castShadow = true;
    torso.add(neck);

    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.04, -0.36);
    torso.add(tailGroup);
    const tailFeathers = [];
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0); fShape.quadraticCurveTo(0.044, -0.18, 0.03, -0.43);
    fShape.quadraticCurveTo(0, -0.47, -0.03, -0.43); fShape.quadraticCurveTo(-0.044, -0.18, 0, 0);
    const tailGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.012, bevelEnabled: false });
    tailGeo.rotateX(-Math.PI / 2);
    for (let i = -2; i <= 2; i++) {
      const tf = new THREE.Mesh(tailGeo, wingFeatherMat);
      tf.rotation.y = i * 0.14; tf.position.y = Math.abs(i) * -0.004; tf.castShadow = true;
      tailGroup.add(tf); tailFeathers.push(tf);
    }

    const wings = [];
    const wfShape = new THREE.Shape();
    wfShape.moveTo(0, 0); wfShape.quadraticCurveTo(0.052, 0.2, 0.034, 0.58);
    wfShape.quadraticCurveTo(0, 0.64, -0.028, 0.58); wfShape.quadraticCurveTo(-0.048, 0.2, 0, 0);
    const wfGeo = new THREE.ExtrudeGeometry(wfShape, { depth: 0.01, bevelEnabled: false });

    for (const sd of [1, -1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(sd * 0.18, 0.06, 0.06);
      torso.add(shoulder);

      const covert = new THREE.Mesh(makeTaperLimb(0.078, 0.115, 0.34, 14), featherMat);
      covert.rotation.z = sd * -Math.PI / 2; covert.position.set(sd * 0.14, 0.02, -0.03);
      covert.scale.set(0.65, 1, 1.38); covert.castShadow = true; shoulder.add(covert);

      const outer = new THREE.Group();
      outer.position.set(sd * 0.24, 0.02, -0.02);
      shoulder.add(outer);

      const feathers = [];
      for (let k = 0; k < 9; k++) {
        const fm = new THREE.Mesh(wfGeo, wingFeatherMat);
        fm.rotation.x = Math.PI / 2; fm.rotation.z = sd * (-Math.PI * 0.5 + k * 0.11);
        fm.position.set(sd * (0.02 + k * 0.01), -0.005 * k, -0.026 * k);
        fm.scale.set(1.0, 1.0 - k * 0.055, 1.0); fm.castShadow = true;
        outer.add(fm); feathers.push(fm);
      }
      wings.push({ sd, shoulder, outer, feathers });
    }

    const head = new THREE.Group();
    head.position.set(0, 0.27, 0.28);
    torso.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 20), featherMat);
    skull.scale.set(0.92, 0.94, 1.15); skull.castShadow = true; head.add(skull);

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), featherMat);
    crown.position.set(0, 0.045, -0.035); crown.scale.set(0.88, 0.74, 1.15); head.add(crown);

    const uBeakGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.003, 0.0), new THREE.Vector2(0.022, 0.06),
      new THREE.Vector2(0.042, 0.14), new THREE.Vector2(0.056, 0.24),
    ], 16);
    uBeakGeo.rotateX(-Math.PI / 2);
    const uBeak = new THREE.Mesh(uBeakGeo, beakMat);
    uBeak.position.set(0, 0.005, 0.35); uBeak.scale.set(0.88, 0.75, 1.0); uBeak.rotation.x = 0.08; uBeak.castShadow = true;
    head.add(uBeak);

    const cere = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 8), featherMat);
    cere.position.set(0, 0.024, 0.145); cere.scale.set(1.0, 0.6, 1.32); head.add(cere);

    const lowerJaw = new THREE.Group();
    lowerJaw.position.set(0, -0.025, 0.12);
    head.add(lowerJaw);
    const lBeakGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.003, 0.0), new THREE.Vector2(0.018, 0.05),
      new THREE.Vector2(0.036, 0.13), new THREE.Vector2(0.046, 0.21),
    ], 14);
    lBeakGeo.rotateX(-Math.PI / 2);
    const lBeak = new THREE.Mesh(lBeakGeo, beakMat);
    lBeak.position.set(0, -0.005, 0.21); lBeak.scale.set(0.8, 0.55, 1.0);
    lowerJaw.add(lBeak);

    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), mouthMat);
    tongue.position.set(0, 0.005, 0.08); tongue.scale.set(0.7, 0.35, 2.2);
    lowerJaw.add(tongue);

    const eyeMats = [], lids = [], brows = [];
    for (const sd of [1, -1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.009, 8, 18), legMat);
      rim.position.set(sd * 0.105, 0.032, 0.068); rim.rotation.y = sd * 1.05; head.add(rim);

      const eMat = new THREE.MeshPhysicalMaterial({
        map: T.eyeAmber, emissive: 0x442200, emissiveIntensity: 0.32,
        roughness: 0.03, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.2,
      });
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.039, 18, 16), eMat);
      eye.position.set(sd * 0.102, 0.032, 0.068); eye.rotation.y = sd * 1.05 - Math.PI / 2;
      head.add(eye); eyeMats.push(eMat);

      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10, 0, TAU, 0, Math.PI * 0.58), featherMat);
      lid.position.set(sd * 0.102, 0.032, 0.068); lid.rotation.y = sd * 1.05;
      head.add(lid); lids.push(lid);

      const brow = new THREE.Mesh(makeCapsuleGeo(0.014, 0.068, 5, 8), featherMat);
      brow.position.set(sd * 0.112, 0.072, 0.082); brow.rotation.set(0.35, sd * 0.85, sd * 0.35);
      head.add(brow); brows.push(brow);
    }

    const legsGroup = new THREE.Group();
    root.add(legsGroup);
    for (const sd of [1, -1]) {
      const legP = new THREE.Group();
      legP.position.set(sd * 0.095, 0.34, -0.02);
      legsGroup.add(legP);

      const thigh = new THREE.Mesh(makeTaperLimb(0.026, 0.052, 0.13, 10), featherMat);
      thigh.position.set(0, -0.05, -0.01); thigh.rotation.x = 0.25; legP.add(thigh);

      const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.25, 10), legMat);
      tarsus.position.set(0, -0.21, 0.01); tarsus.rotation.x = -0.12; tarsus.castShadow = true; legP.add(tarsus);

      const foot = new THREE.Group();
      foot.position.set(0, -0.33, 0.025);
      legP.add(foot);
      for (const ang of [-0.36, 0, 0.36]) {
        const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.12, 6), legMat);
        toe.rotation.x = Math.PI / 2; toe.rotation.z = -ang;
        toe.position.set(Math.sin(ang) * 0.055, 0.008, Math.cos(ang) * 0.055); foot.add(toe);
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.032, 6), clawMat);
        claw.rotation.x = Math.PI * 0.65;
        claw.position.set(Math.sin(ang) * 0.115, 0.005, Math.cos(ang) * 0.115); foot.add(claw);
      }
      const rear = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.08, 6), legMat);
      rear.rotation.x = Math.PI / 2; rear.position.set(0, 0.008, -0.04); foot.add(rear);
    }

    const bandMat = new THREE.MeshStandardMaterial({ color: 0xffd740, emissive: 0xbb7700, emissiveIntensity: 0.45, metalness: 0.95, roughness: 0.14 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.072, 18), bandMat);
    band.position.set(0.095, 0.14, -0.01); band.visible = false;
    legsGroup.add(band);

    return {
      root,
      pose(o) {
        root.visible = o.visible !== false;
        if (!root.visible) return;
        root.position.set(o.x || 0, o.y || 0, o.z || 0);
        root.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
        root.scale.setScalar(o.s || 1);

        const flying = !!o.flying;
        torso.rotation.x = flying ? (o.pitch || 0.15) : -0.32 + (o.pitch || 0);
        torso.position.y = flying ? 0.36 : 0.46;

        head.rotation.set((flying ? 0.05 : 0.28) + (o.headX || 0), o.headY || 0, o.headZ || 0);
        lowerJaw.rotation.x = (o.beakOpen || 0) * 0.58;

        const w = o.wing || 0;
        wings.forEach((wg) => {
          if (flying) {
            wg.shoulder.rotation.set(0.05, 0, wg.sd * (w * 0.88));
            wg.outer.rotation.set(0, 0, wg.sd * (w * 0.48));
            wg.feathers.forEach((f, idx) => { f.rotation.z = wg.sd * (-Math.PI * 0.5 + idx * 0.115); });
          } else {
            wg.shoulder.rotation.set(-0.22, wg.sd * -0.95, wg.sd * (-1.05 + w * 0.35));
            wg.outer.rotation.set(0, wg.sd * -0.35, wg.sd * -0.22);
            wg.feathers.forEach((f, idx) => { f.rotation.z = wg.sd * (-Math.PI * 0.5 + idx * 0.042); });
          }
        });

        tailFeathers.forEach((tf, i) => { tf.rotation.y = (i - 2) * (flying ? 0.19 : 0.07); });

        const bl = o.blink || 0;
        lids.forEach((l) => { l.rotation.x = lerp(-Math.PI * 0.58, 0.08, bl); });
        const angry = !!o.glare;
        brows.forEach((b, idx) => {
          const sd = idx === 0 ? 1 : -1;
          b.position.y = angry ? 0.056 : 0.074;
          b.rotation.z = angry ? sd * 0.58 : sd * 0.25;
        });
        const targetTex = angry ? T.eyeAngry : T.eyeAmber;
        eyeMats.forEach((m) => {
          if (m.map !== targetTex) { m.map = targetTex; m.needsUpdate = true; }
          m.emissive.setHex(angry ? 0xaa1800 : 0x442200);
          m.emissiveIntensity = angry ? 0.95 : 0.32;
        });

        legsGroup.visible = !flying && o.legs !== false;
        band.visible = (o.band || 0) > 0.05;
        if (band.visible) band.scale.setScalar(o.band);
      }
    };
  }

  // ---------- 2. Sculpted Caveman & Neutral Masks ----------
  function createMask3D(kind, T) {
    const g = new THREE.Group();
    if (kind === 'cave') {
      const geo = new THREE.SphereGeometry(0.155, 32, 28);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        y *= 1.18; z *= 0.82;
        if (z > 0) {
          const brow = Math.exp(-Math.pow((y - 0.05) / 0.028, 2)) * Math.exp(-Math.pow(x / 0.11, 2));
          z += brow * 0.046;
          const eyeL = Math.exp(-Math.pow((x - 0.052) / 0.028, 2) - Math.pow((y - 0.015) / 0.022, 2));
          const eyeR = Math.exp(-Math.pow((x + 0.052) / 0.028, 2) - Math.pow((y - 0.015) / 0.022, 2));
          z -= (eyeL + eyeR) * 0.038;
          const nose = Math.exp(-Math.pow(x / 0.028, 2) - Math.pow((y + 0.018) / 0.036, 2));
          z += nose * 0.052;
          const chkL = Math.exp(-Math.pow((x - 0.082) / 0.035, 2) - Math.pow((y + 0.02) / 0.03, 2));
          const chkR = Math.exp(-Math.pow((x + 0.082) / 0.035, 2) - Math.pow((y + 0.02) / 0.03, 2));
          z += (chkL + chkR) * 0.026;
          const mouth = Math.exp(-Math.pow(x / 0.052, 2) - Math.pow((y + 0.082) / 0.018, 2));
          z -= mouth * 0.036;
          const chin = Math.exp(-Math.pow(x / 0.05, 2) - Math.pow((y + 0.135) / 0.03, 2));
          z += chin * 0.030;
        }
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ map: T.latexMap, bumpMap: T.latexMap, bumpScale: 0.015, roughness: 0.56, metalness: 0.06 });
      const face = new THREE.Mesh(geo, mat);
      face.castShadow = true; face.receiveShadow = true; g.add(face);

      const holeMat = new THREE.MeshBasicMaterial({ color: 0x0e0604 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xff3b28 });
      for (const sd of [-1, 1]) {
        const hole = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), holeMat);
        hole.position.set(sd * 0.052, 0.015, 0.095); g.add(hole);
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), glowMat);
        glint.position.set(sd * 0.052, 0.015, 0.116); g.add(glint);
      }

      const toothMat = new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.35 });
      for (let t = -3; t <= 3; t++) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.023, 0.016), toothMat);
        tooth.position.set(t * 0.015, -0.082, 0.099 - Math.abs(t) * 0.005); g.add(tooth);
      }

      const hairMat = new THREE.MeshStandardMaterial({ color: 0x29160d, roughness: 0.90, bumpMap: T.barkMap, bumpScale: 0.012 });
      const hr = H.rng(901);
      for (let i = 0; i < 28; i++) {
        const a = -Math.PI * 0.15 + (i / 27) * Math.PI * 1.3;
        const lock = new THREE.Mesh(makeTaperLimb(0.008, 0.034, 0.15 + hr() * 0.07, 6), hairMat);
        lock.position.set(Math.cos(a) * 0.145, Math.sin(a) * 0.165 + 0.03, -0.02 + (hr() - 0.5) * 0.07);
        lock.rotation.set((hr() - 0.5) * 0.6, 0, a - Math.PI / 2 + (hr() - 0.5) * 0.3);
        lock.castShadow = true; g.add(lock);
      }
      for (let i = -3; i <= 3; i++) {
        const bd = new THREE.Mesh(makeTaperLimb(0.008, 0.032, 0.115 + (3 - Math.abs(i)) * 0.018, 6), hairMat);
        bd.position.set(i * 0.032, -0.155 + Math.abs(i) * 0.012, 0.055 - Math.abs(i) * 0.014);
        bd.rotation.set(0.25, 0, -i * 0.12); g.add(bd);
      }
    } else {
      const geo = new THREE.SphereGeometry(0.145, 28, 24);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        y *= 1.18; z *= 0.78;
        if (z > 0) {
          const nose = Math.exp(-Math.pow(x / 0.018, 2) - Math.pow((y + 0.01) / 0.038, 2));
          z += nose * 0.032;
          const eyeL = Math.exp(-Math.pow((x - 0.048) / 0.022, 2) - Math.pow((y - 0.018) / 0.016, 2));
          const eyeR = Math.exp(-Math.pow((x + 0.048) / 0.022, 2) - Math.pow((y - 0.018) / 0.016, 2));
          z -= (eyeL + eyeR) * 0.018;
          const chin = Math.exp(-Math.pow(x / 0.045, 2) - Math.pow((y + 0.13) / 0.03, 2));
          z += chin * 0.015;
        }
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshPhysicalMaterial({ color: 0xeeeae2, roughness: 0.38, metalness: 0.02, clearcoat: 0.35, clearcoatRoughness: 0.45 });
      const face = new THREE.Mesh(geo, mat);
      face.castShadow = true; face.receiveShadow = true; g.add(face);
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.45 });
      for (const sd of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeMat);
        e.position.set(sd * 0.048, 0.018, 0.104); e.scale.set(1.25, 0.75, 0.5); g.add(e);
      }
      const lip = new THREE.Mesh(makeCapsuleGeo(0.008, 0.042, 4, 8), new THREE.MeshStandardMaterial({ color: 0xd4cbc0, roughness: 0.5 }));
      lip.rotation.z = Math.PI / 2; lip.position.set(0, -0.072, 0.102); g.add(lip);
    }
    return g;
  }

  // ---------- 3. Procedural Human Researcher Fallback ----------
  function createPerson3D(T, coatHex = 0xf4f2eb, pantHex = 0x1b2b44) {
    const root = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, map: T.fabricMap, bumpMap: T.fabricMap, bumpScale: 0.008, roughness: 0.75 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x295285, roughness: 0.68 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const pantMat = new THREE.MeshStandardMaterial({ color: pantHex, map: T.fabricMap, roughness: 0.82 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x331d12, roughness: 0.38, metalness: 0.12 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0a680, roughness: 0.54 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x241914, roughness: 0.86 });
    const glassFrameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7, roughness: 0.25 });

    const hips = new THREE.Group();
    hips.position.y = 0.94;
    root.add(hips);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.175, 0.16, 16), pantMat);
    pelvis.scale.set(1.18, 1, 0.82); pelvis.castShadow = true; hips.add(pelvis);

    const legs = [];
    for (const sd of [1, -1]) {
      const thighP = new THREE.Group();
      thighP.position.set(sd * 0.115, -0.02, 0);
      hips.add(thighP);

      const thigh = new THREE.Mesh(makeTaperLimb(0.068, 0.088, 0.44, 14), pantMat);
      thigh.position.y = -0.22; thigh.castShadow = true; thighP.add(thigh);

      const kneeP = new THREE.Group();
      kneeP.position.y = -0.44;
      thighP.add(kneeP);

      const shin = new THREE.Mesh(makeTaperLimb(0.052, 0.066, 0.42, 14), pantMat);
      shin.position.y = -0.21; shin.castShadow = true; kneeP.add(shin);

      const boot = new THREE.Group();
      boot.position.set(0, -0.44, 0.03);
      const upperB = new THREE.Mesh(makeCapsuleGeo(0.058, 0.11, 6, 12), bootMat);
      upperB.rotation.x = Math.PI / 2; upperB.position.y = 0.035; upperB.castShadow = true; boot.add(upperB);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.032, 0.245), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.9 }));
      sole.position.set(0, 0.015, 0.01); boot.add(sole);
      kneeP.add(boot);

      legs.push({ thighP, kneeP });
    }

    const torso = new THREE.Group();
    torso.position.y = 0.06;
    hips.add(torso);

    const chest = new THREE.Mesh(makeTaperLimb(0.16, 0.215, 0.48, 18), coatMat);
    chest.position.y = 0.26; chest.scale.set(1.18, 1, 0.78); chest.castShadow = true; chest.receiveShadow = true;
    torso.add(chest);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.24, 0.46, 18, 1, true, -Math.PI * 0.85, Math.PI * 1.7), coatMat);
    skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.14; skirt.scale.set(1.15, 1, 0.84); skirt.castShadow = true;
    torso.add(skirt);

    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.34, 0.06), shirtMat);
    shirt.position.set(0, 0.34, 0.135); torso.add(shirt);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.015), tieMat);
    tie.position.set(0, 0.34, 0.168); torso.add(tie);

    for (const sd of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.25, 0.025), coatMat);
      lapel.position.set(sd * 0.072, 0.36, 0.155); lapel.rotation.z = sd * -0.18; torso.add(lapel);
    }
    const btnMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 8), btnMat);
      btn.rotation.x = Math.PI / 2; btn.position.set(0.03, 0.22 - b * 0.08, 0.165); torso.add(btn);
    }
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.085, 0.02), new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.8 }));
    pocket.position.set(0.115, 0.31, 0.156); torso.add(pocket);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }));
    pen.position.set(0.10, 0.365, 0.162); torso.add(pen);
    const idCard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.066, 0.01), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.25 }));
    idCard.position.set(-0.11, 0.34, 0.162); torso.add(idCard);

    const arms = [];
    for (const sd of [1, -1]) {
      const shP = new THREE.Group();
      shP.position.set(sd * 0.255, 0.46, 0);
      torso.add(shP);

      const uArm = new THREE.Mesh(makeTaperLimb(0.052, 0.066, 0.30, 12), coatMat);
      uArm.position.y = -0.15; uArm.castShadow = true; shP.add(uArm);

      const elbP = new THREE.Group();
      elbP.position.y = -0.30;
      shP.add(elbP);

      const fArm = new THREE.Mesh(makeTaperLimb(0.042, 0.052, 0.28, 12), coatMat);
      fArm.position.y = -0.14; fArm.castShadow = true; elbP.add(fArm);

      const hand = new THREE.Mesh(makeCapsuleGeo(0.036, 0.055, 6, 8), skinMat);
      hand.position.y = -0.31; hand.scale.set(0.75, 1, 1.15); hand.castShadow = true; elbP.add(hand);

      arms.push({ shP, elbP });
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.11, 12), skinMat);
    neck.position.y = 0.56; torso.add(neck);

    const headG = new THREE.Group();
    headG.position.y = 0.70;
    torso.add(headG);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, 22, 18), skinMat);
    cranium.scale.set(0.92, 1.12, 1.0); cranium.castShadow = true; headG.add(cranium);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.133, 18, 14, 0, TAU, 0, Math.PI * 0.62), hairMat);
    hair.position.set(0, 0.016, -0.012); hair.scale.set(0.96, 1.08, 1.05); headG.add(hair);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 8), skinMat);
    nose.rotation.x = Math.PI * 0.45; nose.position.set(0, -0.005, 0.125); headG.add(nose);
    for (const sd of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
      ear.scale.set(0.45, 1.1, 0.8); ear.position.set(sd * 0.115, 0.0, 0.0); headG.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 }));
      eye.position.set(sd * 0.042, 0.022, 0.108); headG.add(eye);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 16), glassFrameMat);
      rim.position.set(sd * 0.042, 0.022, 0.122); headG.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.004, 0.004), glassFrameMat);
    bridge.position.set(0, 0.024, 0.122); headG.add(bridge);

    const caveMask = createMask3D('cave', T);
    caveMask.position.set(0, 0.0, 0.045); caveMask.scale.setScalar(1.06); caveMask.visible = false;
    headG.add(caveMask);

    const plainMask = createMask3D('plain', T);
    plainMask.position.set(0, 0.0, 0.042); plainMask.scale.setScalar(1.02); plainMask.visible = false;
    headG.add(plainMask);

    return {
      root,
      pose(o) {
        root.visible = o.visible !== false;
        if (!root.visible) return;
        root.position.set(o.x || 0, o.y || 0, o.z || 0);
        root.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
        root.scale.setScalar(o.s || 1);

        const st = o.step || 0;
        const moving = !!o.moving;
        const amp = moving ? 1 : 0;
        const s0 = Math.sin(st), s1 = Math.sin(st + Math.PI);

        hips.position.y = 0.94 + Math.abs(Math.cos(st)) * 0.045 * amp + (moving ? 0 : Math.sin(st * 0.35) * 0.008);
        torso.rotation.y = s0 * 0.09 * amp;
        headG.rotation.y = (o.headY || 0) - torso.rotation.y * 0.5;
        headG.rotation.x = o.headX || 0;

        legs[0].thighP.rotation.x = -s0 * 0.52 * amp;
        legs[0].kneeP.rotation.x = Math.max(0, Math.sin(st + 0.9)) * 0.68 * amp;
        legs[1].thighP.rotation.x = -s1 * 0.52 * amp;
        legs[1].kneeP.rotation.x = Math.max(0, Math.sin(st + Math.PI + 0.9)) * 0.68 * amp;

        const shield = o.shield || 0;
        arms[0].shP.rotation.set(lerp(s0 * 0.42 * amp, -2.15, shield), 0, lerp(0.06, -0.35, shield));
        arms[0].elbP.rotation.x = lerp(-0.22 - Math.max(0, -s0) * 0.3 * amp, -1.2, shield);
        arms[1].shP.rotation.set(lerp(s1 * 0.42 * amp, -1.85, shield), 0, lerp(-0.06, 0.35, shield));
        arms[1].elbP.rotation.x = lerp(-0.22 - Math.max(0, -s1) * 0.3 * amp, -1.1, shield);

        caveMask.visible = o.mask === 'cave';
        plainMask.visible = o.mask === 'plain';
      }
    };
  }

  // ---------- 4. Vibrant Gothic Campus Library & Architectural Courtyard ----------
  function buildCampusEnvironment(scene, T) {
    const env = new THREE.Group();
    scene.add(env);

    const lawnMat = new THREE.MeshStandardMaterial({ map: T.grassMap, roughness: 0.90, metalness: 0.02 });
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 1, 48), lawnMat);
    lawn.position.y = -0.51; lawn.receiveShadow = true; env.add(lawn);

    const plazaMat = new THREE.MeshStandardMaterial({
      map: T.cobbleMap, bumpMap: T.cobbleBump, bumpScale: 0.045,
      roughnessMap: T.cobbleRough, roughness: 0.85, metalness: 0.12, envMapIntensity: 1.25,
    });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.1, 0.14, 48), plazaMat);
    plaza.position.set(0, -0.065, -0.5); plaza.receiveShadow = true; env.add(plaza);

    const stoneMat = new THREE.MeshStandardMaterial({ map: T.stoneMap, bumpMap: T.stoneBump, bumpScale: 0.035, roughness: 0.74, metalness: 0.05 });
    const curb = new THREE.Mesh(new THREE.TorusGeometry(8.85, 0.14, 10, 48), stoneMat);
    curb.rotation.x = Math.PI / 2; curb.position.set(0, 0.02, -0.5); curb.receiveShadow = true; env.add(curb);

    const perchPlinth = new THREE.Group();
    perchPlinth.position.set(-0.65, 0, 1.3);
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 0.55), stoneMat);
    pBase.position.y = 0.36; pBase.castShadow = true; pBase.receiveShadow = true; perchPlinth.add(pBase);
    const pCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.1, 0.66), stoneMat);
    pCap.position.y = 0.75; pCap.castShadow = true; pCap.receiveShadow = true; perchPlinth.add(pCap);
    env.add(perchPlinth);

    const hillMat = new THREE.MeshStandardMaterial({ color: 0x1b4230, roughness: 0.94 });
    for (const [x, z, r, h] of [[-18, -24, 14, 5.2], [17, -26, 16, 6.0], [0, -32, 22, 7.5]]) {
      const hm = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 14), hillMat);
      hm.scale.set(1.5, h / r, 0.7); hm.position.set(x, -0.8, z); env.add(hm);
    }

    const library = new THREE.Group();
    library.position.set(0, 0, -9.8);
    env.add(library);

    const slateMat = new THREE.MeshStandardMaterial({ map: T.slateMap, roughness: 0.54, metalness: 0.2 });
    const winGlowMat = new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffaa33, emissiveIntensity: 1.65, roughness: 0.12, metalness: 0.2 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.34, metalness: 0.85 });

    const mainWall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 4.8, 3.6), stoneMat);
    mainWall.position.y = 2.4; mainWall.castShadow = true; mainWall.receiveShadow = true; library.add(mainWall);

    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 2.75, 11.2, 4), slateMat);
    roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 4;
    roof.position.y = 5.75; roof.scale.set(1.1, 1, 1.0); roof.castShadow = true; library.add(roof);

    const gable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.6, 4.1), stoneMat);
    gable.position.y = 2.8; gable.castShadow = true; gable.receiveShadow = true; library.add(gable);
    const gablePeak = new THREE.Mesh(new THREE.ConeGeometry(2.45, 2.4, 4), stoneMat);
    gablePeak.rotation.y = Math.PI / 4; gablePeak.position.y = 6.75; gablePeak.scale.set(1, 1, 0.85); gablePeak.castShadow = true; library.add(gablePeak);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.1, 8), slateMat);
    spire.position.set(0, 8.2, 0); spire.castShadow = true; library.add(spire);

    const roseBg = new THREE.Mesh(new THREE.CircleGeometry(0.76, 24), winGlowMat);
    roseBg.position.set(0, 4.4, 2.07); library.add(roseBg);
    const roseRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.08, 10, 24), stoneMat);
    roseRing.position.set(0, 4.4, 2.09); library.add(roseRing);
    for (let k = 0; k < 4; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.04), ironMat);
      spoke.position.set(0, 4.4, 2.1); spoke.rotation.z = k * Math.PI / 4; library.add(spoke);
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.25), new THREE.MeshStandardMaterial({ color: 0x452816, roughness: 0.72 }));
    door.position.set(0, 1.35, 1.98); library.add(door);
    for (let s = 0; s < 3; s++) {
      const stp = new THREE.Mesh(new THREE.BoxGeometry(3.2 + s * 0.4, 0.16, 0.55 + s * 0.35), stoneMat);
      stp.position.set(0, 0.08 + (2 - s) * 0.14, 2.2 + s * 0.25); stp.receiveShadow = true; library.add(stp);
    }

    for (const bx of [-4.6, -2.5, 2.5, 4.6]) {
      const but = new THREE.Mesh(new THREE.BoxGeometry(0.68, 5.1, 0.72), stoneMat);
      but.position.set(bx, 2.55, 1.92); but.castShadow = true; but.receiveShadow = true; library.add(but);
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 4), stoneMat);
      pin.rotation.y = Math.PI / 4; pin.position.set(bx, 5.75, 1.92); pin.castShadow = true; library.add(pin);
    }
    for (const wx of [-3.55, 3.55]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.7, 0.12), winGlowMat);
      win.position.set(wx, 2.65, 1.8); library.add(win);
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.75, 0.16), ironMat);
      mullV.position.set(wx, 2.65, 1.82); library.add(mullV);
      for (const wy of [2.0, 2.8, 3.5]) {
        const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.05, 0.16), ironMat);
        mullH.position.set(wx, wy, 1.82); library.add(mullH);
      }
    }

    for (const sd of [-1, 1]) {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(2.1, 6.4, 2.3), stoneMat);
      tw.position.set(sd * 5.8, 3.2, -0.2); tw.castShadow = true; tw.receiveShadow = true; library.add(tw);
      const tsp = new THREE.Mesh(new THREE.ConeGeometry(1.48, 3.0, 4), slateMat);
      tsp.rotation.y = Math.PI / 4; tsp.position.set(sd * 5.8, 7.9, -0.2); tsp.castShadow = true; library.add(tsp);
      const twWin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 0.12), winGlowMat);
      twWin.position.set(sd * 5.8, 4.4, 0.96); library.add(twWin);
    }

    const lampGlows = [];
    const lampSpots = [[-4.8, -3.5], [4.8, -3.5], [-6.6, 1.6], [6.6, 1.6]];
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });
    lampSpots.forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0, lz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.75, 10), ironMat);
      base.position.y = 0.375; base.castShadow = true; lp.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.1, 10), ironMat);
      pole.position.y = 2.2; pole.castShadow = true; lp.add(pole);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.42, 6), glassMat);
      lantern.position.y = 3.92; lp.add(lantern);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 6), ironMat);
      cap.position.y = 4.24; lp.add(cap);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowTex, color: 0xffd478, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.position.y = 3.92; sp.scale.set(2.7, 2.7, 1); lp.add(sp);
      lampGlows.push(sp);
      env.add(lp);
    });

    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const [bx, bz] of [[-2.5, -2.5], [2.8, -1.8]]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.8, 12, 16, 1, true), beamMat);
      beam.position.set(bx, 5.2, bz); beam.rotation.set(0.18, 0, -0.28); env.add(beam);
    }

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4b2a, map: T.barkMap, roughness: 0.75 });
    for (const [bx, bz, bry] of [[-5.6, -1.0, 0.85], [5.6, -1.0, -0.85]]) {
      const bn = new THREE.Group();
      bn.position.set(bx, 0, bz); bn.rotation.y = bry;
      for (const sd of [-0.65, 0.65]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.52), ironMat);
        leg.position.set(sd, 0.23, 0); leg.castShadow = true; bn.add(leg);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.06, 0.48), woodMat);
      seat.position.set(0, 0.47, 0); seat.castShadow = true; seat.receiveShadow = true; bn.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 0.06), woodMat);
      back.position.set(0, 0.72, -0.22); back.rotation.x = -0.18; back.castShadow = true; bn.add(back);
      env.add(bn);
    }

    const barkMat = new THREE.MeshStandardMaterial({ map: T.barkMap, bumpMap: T.barkMap, bumpScale: 0.028, roughness: 0.90 });
    const leafCols = [0x266b34, 0x3b823c, 0xc97b28, 0xb8462a];
    const leafMats = leafCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));
    const trRng = H.rng(2026);
    const treeSpecs = [
      [-9.5, -5.5, 1.25], [9.5, -5.2, 1.3], [-12.5, -1.0, 1.1], [12.5, -0.8, 1.15],
      [-7.8, -11.5, 1.4], [8.2, -11.2, 1.35], [-14.0, -9.5, 1.45], [14.2, -9.0, 1.4],
    ];
    treeSpecs.forEach(([tx, tz, sc], ti) => {
      const tr = new THREE.Group();
      tr.position.set(tx, 0, tz); tr.scale.setScalar(sc);
      const trunk = new THREE.Mesh(makeTaperLimb(0.28, 0.14, 2.6, 10), barkMat);
      trunk.position.y = 1.3; trunk.castShadow = true; trunk.receiveShadow = true; tr.add(trunk);
      for (let b = 0; b < 3; b++) {
        const a = (b / 3) * TAU + ti * 0.7;
        const bough = new THREE.Mesh(makeTaperLimb(0.12, 0.06, 1.5, 8), barkMat);
        bough.position.set(Math.cos(a) * 0.45, 2.6, Math.sin(a) * 0.45);
        bough.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); bough.castShadow = true; tr.add(bough);
      }
      const lm = leafMats[ti % leafMats.length];
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU + trRng() * 0.5;
        const rad = k === 0 ? 0 : 0.65 + trRng() * 0.85;
        const fy = 3.1 + (k === 0 ? 0.9 : trRng() * 1.15);
        const cr = 0.68 + trRng() * 0.5;
        const clp = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), lm);
        clp.position.set(Math.cos(a) * rad, fy, Math.sin(a) * rad);
        clp.scale.set(1.15, 0.84, 1.15); clp.castShadow = true; clp.receiveShadow = true; tr.add(clp);
      }
      env.add(tr);
    });

    const grassGeo = new THREE.ConeGeometry(0.055, 0.36, 4);
    grassGeo.translate(0, 0.18, 0);
    const grassMatInst = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.85 });
    const grassInst = new THREE.InstancedMesh(grassGeo, grassMatInst, 300);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 300; i++) {
      const ang = trRng() * TAU;
      const dist = 9.1 + trRng() * 9.5;
      dummy.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist - 0.5);
      dummy.rotation.set((trRng() - 0.5) * 0.35, trRng() * TAU, (trRng() - 0.5) * 0.35);
      dummy.scale.setScalar(0.65 + trRng() * 0.95);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.receiveShadow = true; env.add(grassInst);

    const moteCount = 120;
    const motePos = new Float32Array(moteCount * 3);
    const moteBase = [];
    for (let i = 0; i < moteCount; i++) {
      const bx = (trRng() - 0.5) * 16, by = 0.4 + trRng() * 5.2, bz = (trRng() - 0.5) * 14;
      moteBase.push([bx, by, bz, trRng() * TAU]);
      motePos[i * 3] = bx; motePos[i * 3 + 1] = by; motePos[i * 3 + 2] = bz;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
      color: 0xffebb8, size: 0.095, map: T.glowTex, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    env.add(motes);

    return { env, perchPlinth, library, lampGlows, motes, moteBase, lawnMat };
  }

  // ---------- 5. Props ----------
  function createNet3D() {
    const g = new THREE.Group();
    const cordMat = new THREE.MeshStandardMaterial({ color: 0xe8d8bc, wireframe: true, roughness: 0.7 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 22, 14, 0, TAU, 0, Math.PI * 0.52), cordMat);
    g.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.045, 10, 32), new THREE.MeshStandardMaterial({ color: 0xa67846, roughness: 0.62 }));
    rim.rotation.x = Math.PI / 2; rim.castShadow = true; g.add(rim);
    const wMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, metalness: 0.78, roughness: 0.32 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), wMat);
      w.position.set(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18); g.add(w);
    }
    g.visible = false;
    return g;
  }

  function createMapPin3D() {
    const g = new THREE.Group();
    const redMat = new THREE.MeshPhysicalMaterial({ color: 0xef232a, emissive: 0x540406, emissiveIntensity: 0.42, roughness: 0.16, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.06 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), redMat);
    head.position.y = 0.78; head.castShadow = true; g.add(head);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 22), redMat);
    cone.rotation.x = Math.PI; cone.position.y = 0.36; cone.castShadow = true; g.add(cone);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.75, 18), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffeeee, emissiveIntensity: 0.45, roughness: 0.2 }));
    hole.rotation.x = Math.PI / 2; hole.position.set(0, 0.78, 0); g.add(hole);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 36), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    g.userData.ring = ring;
    g.visible = false;
    return g;
  }

  function createVinePool(scene, T, endpoints) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2218, emissiveIntensity: 1.5, roughness: 0.22, metalness: 0.1 });
    return endpoints.map(([x, y, z]) => {
      const p0 = new THREE.Vector3(0, 0.65, 0.65);
      const p1 = new THREE.Vector3(x, y + 0.55, z);
      const mid = new THREE.Vector3((p0.x + p1.x) * 0.5, Math.max(p0.y, p1.y) + 1.15, (p0.z + p1.z) * 0.5);
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
      const geo = new THREE.TubeGeometry(curve, 32, 0.034, 8, false);
      const totalIdx = geo.index ? geo.index.count : geo.attributes.position.count;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false; scene.add(mesh);

      const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowTex, color: 0xff7052, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false }));
      orb.scale.set(0.75, 0.75, 1); orb.visible = false; scene.add(orb);

      return { mesh, geo, totalIdx, curve, orb };
    });
  }

  // ---------- 3D Engine Singleton ----------
  const RING_3D = [
    [-3.6, 0, -0.4], [-2.0, 0, -1.65], [2.0, 0, -1.65], [3.6, 0, -0.4],
    [-4.8, 3.85, -3.5], [4.8, 3.85, -3.5],
  ];

  let _gl = null;
  function init3D() {
    if (_gl) return _gl;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(1280, 720, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1b263b, 0.020);
    scene.environment = buildEnvMap(renderer);

    const camera = new THREE.PerspectiveCamera(38, 1280 / 720, 0.1, 140);
    const T = buildTextures();

    const sky = createSkyDome();
    scene.add(sky.mesh);

    const hemi = new THREE.HemisphereLight(0xa8d4ff, 0x2a3d28, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe8be, 2.05);
    keyLight.position.set(8, 13, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -13;
    keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x5cc8ff, 1.15);
    rimLight.position.set(-9, 6, -8);
    scene.add(rimLight);

    const accentSpot = new THREE.PointLight(0xff4230, 0, 15);
    accentSpot.position.set(0, 3.8, 1.5);
    scene.add(accentSpot);

    const campus = buildCampusEnvironment(scene, T);

    const crows = Array.from({ length: 10 }, () => { const c = createCrow3D(T); scene.add(c.root); return c; });
    const people = [
      createPerson3D(T, 0xf5f3ec, 0x1a2c47),
      createPerson3D(T, 0xdce4ee, 0x263547),
      createPerson3D(T, 0x222b38, 0x161d26),
    ];
    people.forEach((p) => { p.root.visible = false; scene.add(p.root); });

    const heroMask = createMask3D('cave', T);
    heroMask.visible = false; scene.add(heroMask);

    const net = createNet3D(); scene.add(net);
    const mapPin = createMapPin3D(); scene.add(mapPin);
    const vines = createVinePool(scene, T, RING_3D);

    _gl = { renderer, scene, camera, sky, hemi, keyLight, rimLight, accentSpot, campus, crows, people, heroMask, net, mapPin, vines };
    return _gl;
  }

  // ---------- Vibrant Cinematic Color Grading ----------
  const MOODS = {
    hook:     { top: '#0a1c44', mid: '#354a78', bot: '#f28744', sun: '#ffdb99', fog: 0x292b45, fogD: 0.018, key: 0xffdca3, ki: 2.25, rim: 0x52b8ff, ri: 1.25, lamp: 0.90, exp: 1.18 },
    research: { top: '#0e4d8a', mid: '#4ca0d8', bot: '#dcf2fa', sun: '#fffbe8', fog: 0x7cb0cc, fogD: 0.012, key: 0xfffaf0, ki: 2.35, rim: 0x80d8ff, ri: 0.95, lamp: 0.25, exp: 1.15 },
    twist:    { top: '#14062e', mid: '#45144f', bot: '#b52840', sun: '#ff664d', fog: 0x290e30, fogD: 0.022, key: 0xffb88c, ki: 1.85, rim: 0xff3b30, ri: 1.55, lamp: 0.98, exp: 1.14 },
    dead:     { top: '#0a1628', mid: '#243c59', bot: '#607d99', sun: '#bdd8eb', fog: 0x283e54, fogD: 0.032, key: 0xc2dbf2, ki: 1.20, rim: 0x66a6d6, ri: 0.95, lamp: 0.78, exp: 1.06 },
    end:      { top: '#0e244d', mid: '#475c85', bot: '#f5984c', sun: '#ffe39e', fog: 0x2d3852, fogD: 0.017, key: 0xffe4ab, ki: 2.30, rim: 0x6ec2ff, ri: 1.25, lamp: 0.90, exp: 1.20 },
  };

  function applyMood(gl, t) {
    const m = t < 6.2 ? MOODS.hook : t < 30.25 ? MOODS.research : t < 41.17 ? MOODS.twist : t < 51.2 ? MOODS.dead : MOODS.end;
    gl.sky.uniforms.uTop.value.set(m.top);
    gl.sky.uniforms.uMid.value.set(m.mid);
    gl.sky.uniforms.uBot.value.set(m.bot);
    gl.sky.uniforms.uSunCol.value.set(m.sun);
    gl.sky.uniforms.uTime.value = t;
    gl.scene.fog.color.setHex(m.fog);
    gl.scene.fog.density = m.fogD;
    gl.keyLight.color.setHex(m.key);
    gl.keyLight.intensity = m.ki;
    gl.rimLight.color.setHex(m.rim);
    gl.rimLight.intensity = m.ri;
    gl.renderer.toneMappingExposure = m.exp;
    gl.campus.lampGlows.forEach((sp) => { sp.material.opacity = m.lamp; });
    return m;
  }

  // ---------- Sleek 2D Documentary HUD Overlays ----------
  function stamp(p, o) {
    p.save(); p.translate(o.x, o.y); p.rotate(o.rot || 0); p.scale(o.s, o.s);
    p.font = `900 ${o.size}px ${FF}`;
    const tw = p.measureText(o.text).width, w = tw + o.size * 0.9, h = o.size * 1.38;
    p.shadowColor = 'rgba(0,0,0,0.65)'; p.shadowBlur = 28; p.shadowOffsetY = 10;
    const g = p.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, '#ef4444'); g.addColorStop(1, '#991b1b');
    p.fillStyle = g; rrect(p, -w / 2, -h / 2, w, h, 10); p.fill();
    p.shadowBlur = 0; p.shadowOffsetY = 0;
    p.strokeStyle = 'rgba(255,255,255,0.9)'; p.lineWidth = 3.5; p.stroke();
    p.fillStyle = '#ffffff'; p.textAlign = 'center'; p.textBaseline = 'middle';
    p.fillText(o.text, 0, o.size * 0.04);
    p.restore();
  }

  function tag(p, o) {
    p.save(); p.translate(o.x, o.y); p.rotate(o.rot || 0); p.scale(o.flip == null ? 1 : o.flip, 1);
    const w = o.w, h = o.h;
    p.shadowColor = 'rgba(0,0,0,0.55)'; p.shadowBlur = 22; p.shadowOffsetY = 8;
    p.fillStyle = 'rgba(9, 14, 26, 0.86)'; rrect(p, -w / 2, -h / 2, w, h, 10); p.fill();
    p.shadowBlur = 0; p.shadowOffsetY = 0;
    p.fillStyle = o.accent || '#fbbf24'; rrect(p, -w / 2, -h / 2, 8, h, 4); p.fill();
    p.strokeStyle = 'rgba(255,255,255,0.18)'; p.lineWidth = 2; rrect(p, -w / 2, -h / 2, w, h, 10); p.stroke();
    p.fillStyle = '#f8fafc'; p.font = `800 ${o.size}px ${FF}`;
    p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(o.text, 4, 2);
    p.restore();
  }

  function badge(p, o) {
    p.save(); p.translate(o.x, o.y); p.scale(o.s, o.s);
    const col = o.ok ? '#10b981' : '#ef4444';
    p.shadowColor = o.ok ? 'rgba(16,185,129,0.55)' : 'rgba(239,68,68,0.55)'; p.shadowBlur = 24;
    p.fillStyle = 'rgba(9, 14, 26, 0.90)'; rrect(p, -108, -34, 216, 68, 34); p.fill();
    p.shadowBlur = 0;
    p.strokeStyle = col; p.lineWidth = 3.5; p.stroke();
    p.fillStyle = col; dot(p, -72, 0, 22);
    p.strokeStyle = '#ffffff'; p.lineWidth = 4.5; p.lineCap = 'round'; p.beginPath();
    if (o.ok) { p.moveTo(-81, 1); p.lineTo(-74, 8); p.lineTo(-63, -7); }
    else { p.moveTo(-80, -8); p.lineTo(-64, 8); p.moveTo(-64, -8); p.lineTo(-80, 8); }
    p.stroke();
    p.fillStyle = '#ffffff'; p.font = `900 22px ${FF}`; p.textAlign = 'left'; p.textBaseline = 'middle';
    p.fillText(o.ok ? 'IGNORED' : 'ATTACKED', -40, 1);
    p.restore();
  }

  function kaa(p, o) {
    if (o.s < 0.05) return;
    p.save(); p.translate(o.x, o.y); p.rotate(o.rot || 0); p.scale(o.s, o.s);
    p.shadowColor = 'rgba(239,68,68,0.65)'; p.shadowBlur = 20;
    p.fillStyle = '#dc2626'; rrect(p, -76, -34, 152, 68, 12); p.fill();
    p.shadowBlur = 0;
    p.strokeStyle = '#fef08a'; p.lineWidth = 3; p.stroke();
    p.fillStyle = '#ffffff'; p.font = `900 38px ${FF}`; p.textAlign = 'center'; p.textBaseline = 'middle';
    p.fillText('KAA!', 0, 2);
    p.restore();
  }

  function titleCard(p, o) {
    p.save(); p.translate(o.x, o.y); p.rotate(o.rot || 0); p.scale(o.s, o.s);
    const w = o.w, h = o.h;
    p.shadowColor = 'rgba(0,0,0,0.65)'; p.shadowBlur = 32; p.shadowOffsetY = 12;
    p.fillStyle = 'rgba(9, 14, 26, 0.88)'; rrect(p, -w / 2, -h / 2, w, h, 14); p.fill();
    p.shadowBlur = 0; p.shadowOffsetY = 0;
    p.strokeStyle = o.border || 'rgba(251, 191, 36, 0.82)'; p.lineWidth = 2.5; p.stroke();
    p.fillStyle = o.border || '#fbbf24'; rrect(p, -w / 2 + 24, -h / 2, w - 48, 4, 2); p.fill();
    o.lines.forEach((L) => {
      p.fillStyle = L.color || '#f8fafc';
      p.font = `${L.italic ? 'italic 700' : '900'} ${L.size}px ${FF}`;
      p.textAlign = 'center'; p.textBaseline = 'middle';
      p.fillText(L.text, 0, L.y);
    });
    p.restore();
  }

  function targetReticle(p, x, y, r, prog) {
    if (prog <= 0.02) return;
    p.save(); p.translate(x, y);
    p.strokeStyle = '#ff3b30'; p.lineWidth = 4;
    p.shadowColor = 'rgba(255,59,48,0.85)'; p.shadowBlur = 14;
    p.beginPath(); p.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + TAU * prog); p.stroke();
    if (prog > 0.6) {
      p.globalAlpha = sm(0.6, 1, prog);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        p.beginPath(); p.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
        p.lineTo(Math.cos(a) * (r + 12), Math.sin(a) * (r + 12)); p.stroke();
      }
      p.font = `800 16px ${FF}`; p.fillStyle = '#ff4d42'; p.textAlign = 'left';
      p.fillText('TARGET MASK', r + 18, -6);
    }
    p.restore();
  }

  function bubble(p, o) {
    p.save(); p.translate(o.x, o.y); p.rotate(o.rot || 0);
    const w = 620, h = 164;
    p.shadowColor = 'rgba(0,0,0,0.6)'; p.shadowBlur = 32; p.shadowOffsetY = 12;
    p.fillStyle = 'rgba(10, 16, 30, 0.92)'; rrect(p, -w / 2, -h / 2, w, h, 24); p.fill();
    p.shadowBlur = 0; p.shadowOffsetY = 0;
    p.strokeStyle = '#fbbf24'; p.lineWidth = 3.5; p.stroke();
    p.fillStyle = '#ffffff'; p.font = `800 34px ${FF}`; p.textAlign = 'center'; p.textBaseline = 'middle';
    p.fillText('Aapke shehar ka kauwa', 0, -24);
    p.fillStyle = '#fbbf24'; p.font = `900 38px ${FF}`;
    p.fillText('kitna smart hai?', -16, 26);
    p.fillStyle = '#ef4444';
    const ax = 178, ay = 20; p.fillRect(ax - 5, ay - 14, 10, 22);
    p.beginPath(); p.moveTo(ax - 15, ay + 6); p.lineTo(ax + 15, ay + 6); p.lineTo(ax, ay + 25); p.closePath(); p.fill();
    p.restore();
  }

  function namaste(p, o) {
    if (o.s < 0.05) return;
    p.save(); p.translate(o.x, o.y); p.rotate(o.rot || 0); p.scale(o.s, o.s);
    p.shadowColor = 'rgba(251,191,36,0.45)'; p.shadowBlur = 26;
    p.fillStyle = 'rgba(10, 16, 30, 0.88)'; dot(p, 0, 0, 68);
    p.shadowBlur = 0;
    p.strokeStyle = '#fbbf24'; p.lineWidth = 4; p.stroke();
    p.fillStyle = '#fde0a6';
    for (const sd of [-1, 1]) {
      p.save(); p.scale(sd, 1);
      p.beginPath(); p.moveTo(2, -38); p.bezierCurveTo(6, -46, 16, -44, 18, -32);
      p.lineTo(24, 16); p.quadraticCurveTo(24, 30, 10, 36); p.lineTo(2, 36); p.closePath(); p.fill();
      p.restore();
    }
    p.restore();
  }

  function cinemaGrade(ctx, W, Hh, t) {
    const vig = ctx.createRadialGradient(W * 0.5, Hh * 0.5, Hh * 0.36, W * 0.5, Hh * 0.5, W * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, t >= 41.17 && t < 51.2 ? 'rgba(5,10,18,0.62)' : 'rgba(4,7,14,0.40)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, Hh);
  }

  // ---------- Real .glb 3D Model Loader (Auto-Scale + AnimationMixer) ----------
  function prepGLBClone(gltf, targetHeight) {
    const clone = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
    clone.traverse((n) => {
      if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; }
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = targetHeight / Math.max(size.y, 0.001);
    clone.scale.setScalar(scale);
    box.setFromObject(clone);
    clone.position.y -= box.min.y;

    let mixer = null, actions = [];
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(clone);
      actions = gltf.animations.map((clip) => {
        const act = mixer.clipAction(clip);
        act.play();
        return { name: clip.name.toLowerCase(), act };
      });
    }
    return { clone, mixer, actions };
  }

  window.LOAD_MODELS = async function () {
    if (!THREE.GLTFLoader) return;
    const gl = init3D();
    const loader = new THREE.GLTFLoader();
    const loadOne = (url) => new Promise((res) => loader.load(url, res, undefined, () => res(null)));

    const [crowGLTF, sciGLTF] = await Promise.all([
      loadOne('models/crow.glb'),
      loadOne('models/scientist.glb'),
    ]);

    if (crowGLTF) {
      gl.crows.forEach((c, idx) => {
        c.root.children.forEach((ch) => { ch.visible = false; });
        const { clone, mixer, actions } = prepGLBClone(crowGLTF, 0.58);
        c.root.add(clone);

        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.07, 16),
          new THREE.MeshStandardMaterial({ color: 0xffd740, emissive: 0xbb7700, emissiveIntensity: 0.5, metalness: 0.95, roughness: 0.14 })
        );
        band.position.set(0.06, 0.12, 0);
        band.visible = false;
        c.root.add(band);

        c.pose = (o) => {
          c.root.visible = o.visible !== false;
          if (!c.root.visible) return;
          c.root.position.set(o.x || 0, o.y || 0, o.z || 0);
          c.root.rotation.set((o.rx || 0) + (o.pitch || 0), o.ry || 0, o.rz || 0);
          c.root.scale.setScalar(o.s || 1);
          band.visible = (o.band || 0) > 0.05;
          if (band.visible) band.scale.setScalar(o.band);

          if (mixer) {
            const t = gl.sky.uniforms.uTime.value || 0;
            if (actions.length > 1) {
              const wantFly = !!o.flying;
              actions.forEach((a, i) => {
                const isFly = a.name.includes('fly') || a.name.includes('flap') || a.name.includes('wing');
                a.act.setEffectiveWeight(wantFly ? (isFly || i === 0 ? 1 : 0) : (!isFly ? 1 : 0));
              });
            }
            mixer.setTime(t + idx * 0.37);
          }
        };
      });
      console.log('Loaded models/crow.glb with', crowGLTF.animations.length, 'animations');
    }

    if (sciGLTF) {
      const T = buildTextures();
      gl.people.forEach((p, idx) => {
        p.root.children.forEach((ch) => { ch.visible = false; });
        const { clone, mixer } = prepGLBClone(sciGLTF, 1.82);
        p.root.add(clone);

        const caveMask = createMask3D('cave', T);
        caveMask.position.set(0, 1.66, 0.09); caveMask.scale.setScalar(1.08); caveMask.visible = false;
        p.root.add(caveMask);

        const plainMask = createMask3D('plain', T);
        plainMask.position.set(0, 1.66, 0.09); plainMask.scale.setScalar(1.04); plainMask.visible = false;
        p.root.add(plainMask);

        p.pose = (o) => {
          p.root.visible = o.visible !== false;
          if (!p.root.visible) return;
          p.root.position.set(o.x || 0, o.y || 0, o.z || 0);
          p.root.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
          p.root.scale.setScalar(o.s || 1);
          caveMask.visible = o.mask === 'cave';
          plainMask.visible = o.mask === 'plain';
          if (mixer) {
            const t = gl.sky.uniforms.uTime.value || 0;
            mixer.setTime(o.moving ? t + idx * 0.5 : 0);
          }
        };
      });
      console.log('Loaded models/scientist.glb with', sciGLTF.animations.length, 'animations');
    }
  };