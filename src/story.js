// ---------- Kauwa kabhi nahi bhoolta: Cinematic 3D Documentary Choreography (v2) ----------
  const WT = {
    pareshan: 0.97, saalon: 2.85, aur1: 4.20, doston: 4.69, bhi: 5.25,
    kahani: 6.20, uw: 7.72, sach: 10.40,
    y2006: 11.66, scientist: 12.53, mask: 14.17, kuch: 15.12, pakde: 15.43, chot: 16.99, tag: 18.90, chhod: 19.56,
    uske: 20.42, mask2: 21.68, cheekh: 24.33, jhund: 25.11,
    dusra: 26.89, dmask: 27.43, dhyan: 29.30,
    twist: 30.32, kabhi: 33.64, sikha: 36.59, dushman: 37.65,
    aur2: 38.47, nafrat: 38.91, fifteen: 39.64, zyada: 40.29,
    research2: 41.14, mar: 43.63, jama: 46.04, khatra: 49.70, kaun: 50.52,
    agli: 51.28, izzat: 52.91, wo: 54.39, shehar: 56.00, last: 59.29,
  };
  const DURATION = 60.3;
  const LEAD = 0.1;
  const at = (k) => WT[k] - LEAD;
  const SC = { research: 6.2, twist: 30.25, dead: 41.17, end: 51.2 };
  const BEATS = [
    { n: 1, name: 'Hook', t0: 0, t1: 6.1, vo: 'Aapne kabhi kauwe ko pareshan kiya hai? Woh aapka chehra saalon yaad rakhega… aur apne doston ko bhi bata dega.', screen: 'SAALON' },
    { n: 2, name: 'The research', t0: 6.1, t1: 11.5, vo: 'Ye kahani nahi hai. America ki University of Washington mein scientists ne ise sach mein test kiya.', screen: 'University of Washington, USA · REAL RESEARCH' },
    { n: 3, name: 'The mask experiment', t0: 11.5, t1: 20.4, vo: '2006 mein ek scientist ne ek ajeeb sa mask pehna, aur campus ke kuch kauwe pakde. Unhe chot nahi pahunchayi. Bas pakda, tag kiya aur chhod diya.', screen: '2006' },
    { n: 4, name: 'The crows attack', t0: 20.4, t1: 26.8, vo: 'Uske baad jo bhi wo mask pehen kar campus mein chalta, kauwe uske upar cheekhne lagte. Jhund bana kar peeche padte.', screen: 'KAA! ×4' },
    { n: 5, name: 'Dangerous vs neutral mask', t0: 26.8, t1: 30.2, vo: 'Ek dusra mask bhi pehna gaya, aur us par kisi ne dhyan nahi diya.', screen: 'ATTACKED · IGNORED' },
    { n: 6, name: 'The twist', t0: 30.2, t1: 38.4, vo: 'Ab twist suniye. Kuch saal baad wo kauwe bhi cheekh rahe the jo kabhi pakde hi nahi gaye the. Matlab kauwon ne ek dusre ko sikha diya ki dushman kaun hai.', screen: 'TWIST · SIKHA DIYA' },
    { n: 7, name: '15+ years', t0: 38.4, t1: 41.1, vo: 'Aur ye nafrat 15 saal se zyada chali.', screen: '2006 → 2021+ · 15+ SAAL' },
    { n: 8, name: 'The dead-crow gathering', t0: 41.1, t1: 51.2, vo: 'Ek aur research mein dekha gaya ki jab koi kauwa mar jaata hai, to baaki kauwe uske aas-paas jama ho jaate hain. Scientists ka maanna hai ki aise wo seekhte hain ki khatra kahan hai, aur kaun hai.', screen: '2015 · map pin · ?' },
    { n: 9, name: 'Ending + CTA', t0: 51.2, t1: DURATION, vo: 'To agli baar kauwa dikhe, to izzat se pesh aaiye, kyunki wo aapko dekh raha hai. Aur aapke shehar ka kauwa kitna smart hai? Comment mein bataiye.', screen: 'WOH DEKH RAHA HAI · Aapke shehar ka kauwa kitna smart hai?' },
  ];

  // Kept for sound_score.js exact synchronization
  const RING = [[150, 690, -1, 0], [345, 640, -1, 0], [935, 640, 1, 0], [1130, 690, 1, 0], [170, 500, -1, 1], [1110, 500, 1, 1]];
  const vineT = (i) => at('kabhi') + i * 0.22;
  const GATHER = [[300, 692, -1, 0.58], [445, 662, -1, 0.5], [980, 662, 1, 0.5], [1125, 692, 1, 0.58], [175, 648, -1, 0.4]];

  // ---------- Advanced Animation Helpers ----------
  const pop = (t, t0, d) => H.ease.back(cl((t - t0) / (d || 0.22)));
  // Realistic bird wingbeat (faster downstroke than upstroke)
  const flapW = (t, k) => {
    const p = (t * 16.5 + k * 1.9) % TAU;
    return Math.sin(p) * 0.85 + Math.sin(p * 2) * 0.22;
  };
  // Corvid snap-turn: quick twitch + brief hold
  const birdSnap = (t, freq, amp, seed = 0) => {
    const step = Math.floor(t * freq + seed);
    const frac = (t * freq + seed) - step;
    const prev = Math.sin(step * 12.9898) * amp;
    const next = Math.sin((step + 1) * 12.9898) * amp;
    return lerp(prev, next, EO(cl(frac / 0.18)));
  };
  // Subtle documentary handheld camera drift
  const camDrift = (t, amp = 0.03) => [
    (Math.sin(t * 0.85) * 0.6 + Math.sin(t * 1.9) * 0.4) * amp,
    (Math.cos(t * 0.72) * 0.6 + Math.sin(t * 1.55) * 0.4) * amp * 0.7,
  ];
  function setFov(gl, fov) {
    if (Math.abs(gl.camera.fov - fov) > 0.05) {
      gl.camera.fov = fov;
      gl.camera.updateProjectionMatrix();
    }
  }
  function toScreen(gl, x, y, z, W, Hh) {
    const v = new THREE.Vector3(x, y, z).project(gl.camera);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * Hh];
  }

  function resetActors(gl) {
    gl.crows.forEach((c) => { c.root.visible = false; });
    gl.people.forEach((p) => { p.root.visible = false; });
    gl.heroMask.visible = false;
    gl.net.visible = false;
    gl.mapPin.visible = false;
    gl.accentSpot.intensity = 0;
    gl.campus.perchPlinth.visible = false;
    gl.vines.forEach((v) => { v.mesh.visible = false; v.orb.visible = false; });
  }

  // ---------- Scene 1: Dramatic Hook (0.0 -> 6.2s) ----------
  function sceneHook3D(gl, ctx, t) {
    gl.campus.perchPlinth.visible = true;
    const pull = EIO(sm(at('aur1'), at('bhi') + 0.25, t));
    const tension = EO(sm(0, at('saalon'), t));
    const [dx, dy] = camDrift(t, 0.035);

    // Subtle telephoto push-in then widen as accomplices arrive
    setFov(gl, lerp(lerp(36, 31, tension), 40, pull));
    gl.camera.position.set(
      lerp(-0.22, 0.16, pull) + dx,
      lerp(1.56, 1.72, pull) + dy,
      lerp(3.25, 4.45, pull) - tension * 0.42
    );
    gl.camera.lookAt(lerp(-0.55, -0.15, pull), 1.48, 1.15);

    // Sharp snap-turn with slight overshoot when "pareshan" hits
    const turn = H.ease.back(cl((t - at('pareshan')) / 0.24));
    const glare = t > at('saalon');
    const caw = t > at('pareshan') && t < at('pareshan') + 0.3 ? Math.sin(((t - at('pareshan')) / 0.3) * Math.PI) : 0;

    gl.crows[0].pose({
      x: -0.65, y: 0.80, z: 1.30, s: 1.38,
      ry: lerp(Math.PI * 0.48, 0.14, turn),
      headY: birdSnap(t, 0.9, 0.08, 1) * (1 - turn),
      headX: Math.sin(t * 2.4) * 0.03 + caw * -0.15,
      headZ: glare ? -0.12 : 0.08 * Math.sin(t * 1.4),
      pitch: Math.sin(t * 2.0) * 0.025 + caw * 0.08,
      wing: caw * 0.25, // slight threat wing-mantle
      glare,
      beakOpen: caw * 0.65,
      blink: blinkAt(t, [2.15, 3.85]),
    });

    // 3 Accomplice Crows swoop in with landing wing-flare & settle bounce
    if (t > at('aur1')) {
      const sIn = EO(sm(at('aur1'), at('aur1') + 0.72, t));
      const fTurn = H.ease.back(cl((t - at('bhi')) / 0.22));
      const settle = swing(t, at('aur1') + 0.72, 0.09, 7, 18);
      const friends = [
        [0.52, 0.80, 1.25, 4.8, 3.0, 0.4, 1],
        [-1.82, 0.80, 1.22, -5.0, 2.8, 0.7, 2],
        [1.45, 2.15, -0.45, 5.2, 4.4, -1.8, 3],
      ];
      friends.forEach(([tx, ty, tz, sx, sy, sz, idx]) => {
        const airborne = sIn < 0.96 || idx === 3;
        const flare = sm(0.75, 0.96, sIn) * (idx === 3 ? 0 : 1); // braking pitch-up
        const px = lerp(sx, tx, sIn);
        const py = lerp(sy, ty, sIn) + (idx === 3 ? Math.sin(t * 3.2) * 0.14 : Math.sin(sIn * Math.PI) * 0.52);
        const pz = lerp(sz, tz, sIn);
        const cawAmt = t > at('bhi') + 0.08 && t < at('bhi') + 0.44 ? Math.sin(((t - at('bhi') - 0.08) / 0.36) * Math.PI) : 0;
        gl.crows[idx].pose({
          x: px, y: py, z: pz, s: idx === 3 ? 1.0 : 1.15,
          ry: lerp(tx > 0 ? -Math.PI * 0.42 : Math.PI * 0.42, 0.04, fTurn),
          pitch: flare * -0.45 + settle,
          flying: airborne,
          wing: airborne ? flapW(t, idx) : 0.04 + Math.abs(settle) * 2.5,
          glare: fTurn > 0.45,
          beakOpen: cawAmt * 0.85,
        });
      });
    }

    if (t > at('saalon')) {
      const u = cl((t - at('saalon')) / 0.14);
      stamp(ctx, { x: 925, y: 175, rot: -0.05, s: lerp(1.58, 1, EO(u)) + swing(t, at('saalon') + 0.14, 0.06, 6, 30), text: 'SAALON', size: 84 });
    }
  }

  // ---------- Scene 2, 3, 4, 5: Campus Research, Mask Test, Swarm Attack & Control Split (6.2 -> 30.25s) ----------
  function sceneResearch3D(gl, ctx, t) {
    const trans = EIO(sm(11.15, 11.75, t));
    const [dx, dy] = camDrift(t, 0.04);

    if (trans < 1) {
      setFov(gl, 40);
      const u = sm(6.2, 11.2, t);
      gl.camera.position.set(lerp(-3.4, 2.4, u) + dx, lerp(5.5, 3.6, u) - trans * 1.4 + dy, lerp(8.6, 4.1, u) + trans * 4.5);
      gl.camera.lookAt(0, lerp(3.4, 2.6, u) - trans * 1.2, -9.2);

      gl.crows[0].pose({
        x: 0, y: 9.25, z: -9.8, s: 1.15, ry: 0.25 + birdSnap(t, 0.7, 0.35, 3),
        headY: birdSnap(t, 1.3, 0.38, 7),
      });
      for (let i = 1; i <= 2; i++) {
        const gu = (t - 6.2) * 0.19 + i * 0.35;
        gl.crows[i].pose({
          x: lerp(-8.5, 8.5, gu % 1), y: 5.5 + i * 0.9 + Math.sin(t * 2.2 + i) * 0.28, z: -4.5 - i * 1.5,
          s: 0.85, ry: Math.PI * 0.5, rz: Math.sin(t * 1.5 + i) * 0.18, flying: true, wing: flapW(t, i) * 0.75,
        });
      }

      if (t > at('sach')) {
        const su = cl((t - at('sach')) / 0.13);
        stamp(ctx, { x: 965, y: 145, rot: -0.14, s: lerp(1.48, 1, EO(su)), text: 'REAL RESEARCH', size: 38 });
      }
      if (t > at('uw')) {
        const full = 'University of Washington, USA';
        const n = Math.round(full.length * cl((t - at('uw')) / 0.78));
        titleCard(ctx, { x: 640, y: 632, w: 690, h: 66, s: 1, lines: [{ text: full.slice(0, n), size: 30, italic: true, y: 2, color: '#fbbf24' }] });
      }
      return;
    }

    const inU = EO(sm(at('scientist'), at('scientist') + 1.05, t));
    const walk = EIO(sm(WT.uske, 23.4, t));
    const splitU = EIO(sm(at('dusra'), at('dusra') + 0.55, t));
    const sx = lerp(lerp(lerp(6.8, 2.0, inU), 0.0, walk), -2.45, splitU);
    const stepping = (t > at('scientist') && t < at('scientist') + 1.05) || (t > WT.uske && t < 23.4) || (t > at('dusra') && t < at('dusra') + 0.55);

    const tagPush = sm(at('tag') - 0.35, at('tag') + 0.25, t) * (1 - sm(WT.chhod, WT.chhod + 0.5, t));
    const attackOrbit = sm(at('cheekh'), at('dusra') - 0.2, t) * (1 - splitU);
    setFov(gl, lerp(38, 32, tagPush) + attackOrbit * 4);

    gl.camera.position.set(
      lerp(0, -1.6, tagPush) + Math.sin(attackOrbit * 2.4) * 1.25 + dx,
      lerp(2.05, 1.12, tagPush) + attackOrbit * 0.38 + dy,
      lerp(7.6, 4.0, tagPush) - attackOrbit * 0.9 + splitU * 0.9
    );
    gl.camera.lookAt(lerp(0, -1.75, tagPush), lerp(1.22, 0.45, tagPush), 0.15);

    if (t > at('scientist')) {
      const mobbed = sm(at('cheekh'), at('cheekh') + 0.4, t) * (1 - splitU * 0.35);
      const facing = splitU > 0.1 ? 0.22 : (walk > 0.05 && walk < 0.98 ? -Math.PI * 0.42 : -0.35);
      gl.people[0].pose({
        x: sx, y: 0, z: 0.1, s: 1.08, ry: facing,
        step: t * 7.8, moving: stepping,
        mask: 'cave',
        shield: mobbed * 0.92,
        headY: Math.sin(t * 5.2) * 0.28 * mobbed,
        headX: -0.22 * mobbed,
      });

      if (t > at('mask') && t < at('pakde')) {
        const mp = toScreen(gl, sx, 1.82, 0.15, 1280, 720);
        const rp = EO(sm(at('mask'), at('mask') + 0.4, t));
        targetReticle(ctx, mp[0], mp[1], 66, rp);
      }
    }

    // Beat 3: Captured Crows with takeoff crouch anticipation
    const crowsIn = EO(sm(at('kuch') - 0.55, at('kuch'), t));
    const crouch = sm(WT.chhod - 0.22, WT.chhod, t) * (1 - sm(WT.chhod, WT.chhod + 0.12, t));
    const flyU = sm(WT.chhod, WT.chhod + 0.95, t);
    if (t > at('kuch') - 0.55 && flyU < 1) {
      [[-2.25, 0], [-1.35, 1]].forEach(([x0, i]) => {
        const band = EO(cl((t - at('tag') - i * 0.12) / 0.16)) * (t > at('tag') + i * 0.12 ? 1 : 0);
        const air = flyU > 0.02;
        gl.crows[i].pose({
          x: lerp(-5.8, x0, crowsIn) + flyU * (i ? 2.0 : -1.6),
          y: air ? lerp(0.05, 5.4, EIO(flyU)) : Math.abs(Math.sin(crowsIn * Math.PI * 3)) * 0.16 * (1 - crowsIn) - crouch * 0.08,
          z: 0.45 + i * 0.18, s: 0.98,
          ry: air ? (i ? 0.65 : -0.65) : Math.PI * 0.35 + birdSnap(t, 1.5, 0.2, i),
          pitch: crouch * 0.35,
          flying: air,
          wing: air ? flapW(t, i) : 0.03 + crouch * 0.3,
          band,
          beakOpen: t > at('pakde') + 0.25 && t < at('chot') ? 0.6 : 0,
        });
      });
    }

    const netDrop = EO(sm(at('pakde'), at('pakde') + 0.25, t));
    const netLift = EIO(sm(at('chhod'), at('chhod') + 0.45, t));
    if (t > at('pakde') && netLift < 1) {
      gl.net.visible = true;
      const bounce = swing(t, at('pakde') + 0.25, 0.14, 8, 22);
      gl.net.position.set(-1.8, Math.max(0.02, lerp(6.2, 0.02, netDrop) + bounce + netLift * 6.4), 0.52);
    }

    // Beat 4: Aggressive Dive-Bombing Swarm
    if (t > at('cheekh')) {
      const nC = t < at('jhund') ? 5 : 8;
      const rad = lerp(2.15, 1.32, EO(sm(at('jhund'), at('jhund') + 0.65, t)));
      for (let k = 0; k < 8; k++) {
        const t0 = k < 5 ? at('cheekh') + k * 0.1 : at('jhund') + (k - 5) * 0.12;
        const u = EO(sm(t0, t0 + 0.55, t));
        if (u <= 0) continue;
        const gone = k >= 5 ? sm(at('dusra'), at('dusra') + 0.4, t) : 0;
        if (gone >= 1) continue;
        const ang = (k / nC) * TAU + t * 2.65;
        const dive = Math.sin(ang * 2 + k) * 0.5;
        const tx = sx + Math.cos(ang) * rad;
        const ty = 2.15 + dive;
        const tz = 0.1 + Math.sin(ang) * rad * 0.78;
        const px = lerp(k % 2 ? 7.8 : -7.8, tx, u);
        const py = lerp(5.4, ty, u) + gone * 5.2;
        const heading = Math.atan2(-Math.sin(ang), Math.cos(ang));
        gl.crows[k + 2].pose({
          x: px, y: py, z: tz, s: 0.76,
          ry: heading, rz: 0.45, pitch: -dive * 0.35,
          flying: true, wing: flapW(t, k),
          glare: true,
          beakOpen: Math.max(0, Math.sin(t * 12 + k * 2)) * 0.92,
        });
      }
      const KA = [[330, 175], [955, 185], [295, 385], [975, 405]];
      KA.forEach(([kx, ky], i) => {
        const t0 = at('cheekh') + i * 0.34, out = sm(at('dusra') - 0.2, at('dusra') + 0.05, t);
        kaa(ctx, { x: kx, y: ky, s: (t > t0 ? pop(t, t0) : 0) * 0.92 * (1 - out), rot: i % 2 ? 0.09 : -0.09 });
      });
    }

    // Beat 5: Split-Screen Comparison
    if (t > at('dusra')) {
      const inR = EO(sm(at('dmask') - 0.25, at('dmask') + 0.45, t));
      gl.people[1].pose({
        x: lerp(6.8, 2.35, inR), y: 0, z: 0.1, s: 1.08, ry: -0.22,
        step: t * 7.2, moving: inR < 0.99,
        mask: 'plain',
      });

      const peck = Math.max(Math.sin(Math.PI * sm(28.3, 28.6, t)), Math.sin(Math.PI * sm(at('dhyan'), at('dhyan') + 0.3, t)));
      gl.crows[0].pose({ x: lerp(5.8, 1.05, EO(sm(27.55, 28.05, t))), y: 0, z: 1.35, s: 0.95, ry: 0.65, headX: 0.78 * peck, pitch: 0.22 * peck });
      gl.crows[1].pose({ x: lerp(6.4, 3.65, EO(sm(27.7, 28.2, t))), y: 0, z: 1.05, s: 0.9, ry: -0.9, headY: birdSnap(t, 1.1, 0.25, 4) });

      ctx.save();
      const divH = 720 * EO(sm(at('dusra'), at('dusra') + 0.32, t));
      const dg = ctx.createLinearGradient(640, 0, 640, divH);
      dg.addColorStop(0, 'rgba(255,255,255,0.1)'); dg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); dg.addColorStop(1, 'rgba(255,255,255,0.1)');
      ctx.fillStyle = dg; ctx.fillRect(638, 0, 4, divH);
      ctx.restore();

      const sx1 = pop(t, 27.5, 0.25), sx2 = pop(t, 28.0, 0.25);
      if (sx1 > 0.05) badge(ctx, { x: 320, y: 112, s: sx1, ok: false });
      if (sx2 > 0.05) badge(ctx, { x: 960, y: 112, s: sx2, ok: true });
    }

    if (t > at('y2006')) {
      const fu = sm(at('y2006'), at('y2006') + 0.28, t);
      tag(ctx, { x: 130, y: 74, flip: Math.max(0.05, fu), w: 174, h: 72, text: '2006', size: 46 });
    }
  }

  // ---------- Scene 6 & 7: The Twist + 15+ Years Counter (30.25 -> 41.17s) ----------
  function sceneTwist3D(gl, ctx, t) {
    const fly = EIO(sm(WT.aur2, WT.aur2 + 0.65, t));
    const glare = EIO(sm(at('dushman') + 0.05, at('dushman') + 0.22, t));
    const [dx, dy] = camDrift(t, 0.04);
    gl.accentSpot.intensity = 2.8 + Math.sin(t * 4) * 0.35;

    setFov(gl, lerp(40, 35, fly));
    gl.camera.position.set(Math.sin((t - 30.25) * 0.3) * 1.2 + dx, lerp(2.15, 2.55, fly) + dy, lerp(8.6, 6.7, fly));
    gl.camera.lookAt(0, lerp(1.35, 2.3, fly), -0.4);

    gl.crows[0].pose({
      x: 0, y: fly * 6.5, z: 0.65, s: 1.28, ry: glare > 0.5 ? Math.PI : 0,
      band: 1, glare: true, flying: fly > 0.02, wing: fly > 0.02 ? flapW(t, 9) : 0.05,
      beakOpen: glare > 0.5 ? 0.65 : 0,
    });

    RING_3D.forEach(([x, y, z], i) => {
      const lit = sm(vineT(i) + 0.36, vineT(i) + 0.46, t);
      const lookMask = glare > 0.5;
      const targetRy = lookMask ? Math.atan2(-x, -1.8 - z) : Math.atan2(-x, 0.65 - z);
      gl.crows[i + 1].pose({
        x: x + fly * (x < 0 ? -2.4 : 2.4),
        y: y + fly * 6.5,
        z, s: i >= 4 ? 0.95 : 1.05,
        ry: targetRy,
        flying: fly > 0.02,
        wing: fly > 0.02 ? flapW(t, i) : 0.03,
        glare: lit > 0.5 || lookMask,
        beakOpen: lookMask ? 0.55 : 0,
      });

      const vProg = EIO(sm(vineT(i), vineT(i) + 0.4, t)) * (1 - fly);
      const vn = gl.vines[i];
      if (vProg > 0.01) {
        vn.mesh.visible = true;
        vn.geo.setDrawRange(0, Math.floor(vn.totalIdx * vProg));
        if (vProg < 0.98) {
          vn.orb.visible = true;
          vn.orb.position.copy(vn.curve.getPoint(vProg));
        }
      }
    });

    if (t > at('dushman')) {
      gl.heroMask.visible = true;
      const mIn = EO(sm(at('dushman'), at('dushman') + 0.32, t));
      const recede = EIO(sm(WT.aur2, at('zyada') + 0.5, t));
      gl.heroMask.position.set(0, lerp(6.2, 2.75, mIn) + recede * 0.25 + Math.sin(t * 2.4) * 0.08, lerp(0.2, -2.6, recede));
      gl.heroMask.scale.setScalar(lerp(4.4, 5.2, recede));
      gl.heroMask.rotation.y = Math.sin(t * 1.8) * 0.26;
    }

    const hp = EIO(sm(31.0, 31.5, t)), out = EIO(sm(WT.aur2 - 0.1, WT.aur2 + 0.3, t));
    if (out < 1) {
      titleCard(ctx, {
        x: lerp(640, 175, hp),
        y: lerp(lerp(-140, 155, EO(sm(at('twist'), at('twist') + 0.35, t))), 72, hp) - out * 240,
        w: 360, h: 102, s: lerp(1, 0.62, hp), border: '#ef4444',
        lines: [{ text: 'THE TWIST', size: 54, y: 2, color: '#ffffff' }],
      });
    }

    if (t > at('sikha') && t < WT.aur2 + 0.3) {
      const u = cl((t - at('sikha')) / 0.12), lift = EIO(sm(WT.aur2 - 0.1, WT.aur2 + 0.3, t));
      stamp(ctx, { x: 640, y: 360 - lift * 520, rot: 0.03, s: lerp(1.48, 1, EO(u)), text: 'SIKHA DIYA', size: 76 });
    }

    if (t > WT.aur2) {
      const yr = Math.round(2006 + 15 * EO(sm(at('nafrat'), at('fifteen') - 0.05, t)));
      const landed = t >= at('fifteen');
      const pulse = landed ? 0.14 * Math.exp(-(t - at('fifteen')) * 6) : 0;
      titleCard(ctx, {
        x: 640, y: 370, w: 580, h: 235, s: 1 + pulse, border: landed ? '#ef4444' : '#fbbf24',
        lines: [
          { text: landed ? '15+ SAAL' : String(yr), size: 96, y: -12, color: landed ? '#fbbf24' : '#ffffff' },
          { text: '2006  →  2021+', size: 28, italic: true, y: 68, color: '#cbd5e1' },
        ],
      });
      if (t > at('zyada')) {
        const uw = 420 * EO(sm(at('zyada'), at('zyada') + 0.35, t));
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(640 - uw / 2, 412, uw, 6);
      }
    }
  }

  // ---------- Scene 8: Dead-Crow Gathering (41.17 -> 51.2s) ----------
  function sceneDead3D(gl, ctx, t) {
    setFov(gl, 36);
    const orbit = (t - SC.dead) * 0.12;
    gl.camera.position.set(Math.sin(orbit) * 6.3, 2.52, Math.cos(orbit) * 6.3);
    gl.camera.lookAt(0, 0.55, 0.2);

    tag(ctx, { x: 130, y: 74, flip: Math.max(0.05, sm(SC.dead, SC.dead + 0.28, t)), w: 174, h: 72, text: '2015', size: 46, accent: '#60a5fa' });

    if (t > at('mar')) {
      const fallIn = EO(sm(at('mar'), at('mar') + 0.5, t));
      gl.crows[0].pose({
        x: 0, y: lerp(0.5, 0.14, fallIn), z: 0.3, s: 1.08,
        rz: Math.PI * 0.85, rx: 0.32, blink: 1, legs: true,
      });
    }

    const spots = [[-1.75, 0, 0.75], [-1.15, 0, -0.85], [1.15, 0, -0.85], [1.75, 0, 0.75], [0, 0, -1.55]];
    spots.forEach(([x, y, z], i) => {
      const t0 = at('jama') + i * 0.38, u = EO(sm(t0, t0 + 0.48, t));
      if (u <= 0) return;
      const air = u < 0.96;
      const bow = sm(t0 + 0.55, t0 + 1.25, t);
      gl.crows[i + 1].pose({
        x: lerp(x * 2.4, x, u), y: lerp(4.8, y, u), z: lerp(z * 2.0, z, u),
        s: 0.96, ry: Math.atan2(-x, 0.3 - z),
        flying: air, wing: air ? flapW(t, i) * 0.7 : 0.02,
        headX: 0.56 * bow, pitch: 0.16 * bow,
      });
    });

    if (t > at('khatra')) {
      gl.mapPin.visible = true;
      const pd = EO(sm(at('khatra'), at('khatra') + 0.26, t));
      gl.mapPin.position.set(0, lerp(5.5, 0.35, pd) + Math.sin(t * 3.5) * 0.06, 0.3);
      gl.mapPin.rotation.y = t * 1.4;
      const pulse = ((t - at('khatra')) * 0.9) % 1;
      gl.mapPin.userData.ring.scale.setScalar(0.8 + pulse * 3.2);
      gl.mapPin.userData.ring.material.opacity = (1 - pulse) * 0.8;
    }

    if (t > at('kaun')) {
      gl.people[2].pose({ x: 3.4, y: 0, z: -1.8, s: 1.05, ry: -0.65, moving: false });
      const mp = toScreen(gl, 3.4, 2.25, -1.8, 1280, 720);
      tag(ctx, { x: cl(mp[0], 180, 1140), y: cl(mp[1], 100, 320), w: 84, h: 86, text: '?', size: 58, accent: '#ef4444' });
    }
  }

  // ---------- Scene 9: Golden-Hour Close-Up Ending + CTA (51.2 -> 60.3s) ----------
  function sceneEnd3D(gl, ctx, t) {
    gl.campus.perchPlinth.visible = true;
    const push = EIO(sm(at('wo'), 56.2, t));
    const shiftCTA = EIO(sm(at('shehar') - 0.1, at('shehar') + 0.45, t));
    const [dx, dy] = camDrift(t, 0.022);

    setFov(gl, lerp(36, 29, push) + shiftCTA * 5);
    gl.camera.position.set(
      lerp(-0.22, -0.35, push) + shiftCTA * 0.58 + dx,
      lerp(1.56, 1.54, push) + dy,
      lerp(3.15, 2.22, push) + shiftCTA * 0.72
    );
    gl.camera.lookAt(lerp(-0.62, -0.58, push) + shiftCTA * 0.48, 1.48, 1.25);

    gl.crows[0].pose({
      x: -0.65, y: 0.80, z: 1.30, s: 1.38,
      ry: 0.24 - push * 0.08,
      headZ: 0.18 * Math.sin(t * 1.15) + birdSnap(t, 0.65, 0.09, 2),
      headX: Math.sin(t * 1.7) * 0.03,
      glare: false,
      blink: blinkAt(t, [53.6, 58.4]),
    });

    const nm = t > at('izzat') ? pop(t, at('izzat'), 0.26) : 0;
    const nmOut = EIO(sm(at('wo') - 0.2, at('wo') + 0.15, t));
    if (nm > 0 && nmOut < 1) {
      namaste(ctx, { x: 960, y: 360 - nmOut * 520, s: nm * 1.1, rot: swing(t, at('izzat') + 0.26, 0.08, 2.5, 8) });
    }

    if (t > at('wo')) {
      const full = 'WOH DEKH RAHA HAI';
      const n = Math.round(full.length * cl((t - WT.wo) / 0.95));
      titleCard(ctx, {
        x: 790, y: lerp(-150, 140, EO(sm(at('wo'), at('wo') + 0.3, t))),
        w: 720, h: 108, s: 1, border: '#fbbf24',
        lines: [{ text: full.slice(0, n), size: 50, y: 2, color: '#ffffff' }],
      });
    }

    if (t > at('shehar')) {
      const u = H.ease.back(cl((t - at('shehar')) / 0.45));
      const by = lerp(850, 535, u) + (t > WT.shehar + 0.4 ? Math.sin((t - WT.shehar - 0.4) * 3.8) * 5 : 0);
      bubble(ctx, { x: 820, y: by, rot: swing(t, at('shehar') + 0.45, 0.03, 1.4, 6) });
    }
  }

  // ---------- Main Frame Entry ----------
  function explainerFrame(ctx, W, Hh, t) {
    const gl = init3D();
    resetActors(gl);
    applyMood(gl, t);

    const pos = gl.campus.motes.geometry.attributes.position;
    for (let i = 0; i < gl.campus.moteBase.length; i++) {
      const [bx, by, bz, ph] = gl.campus.moteBase[i];
      pos.setXYZ(i, bx + Math.sin(t * 0.35 + ph) * 0.45, by + Math.cos(t * 0.45 + ph) * 0.25, bz + Math.sin(t * 0.28 + ph * 1.3) * 0.45);
    }
    pos.needsUpdate = true;

    const hud = lay('hud', W, Hh), hx = hud.getContext('2d');

    if (t < SC.research) sceneHook3D(gl, hx, t);
    else if (t < SC.twist) sceneResearch3D(gl, hx, t);
    else if (t < SC.dead) sceneTwist3D(gl, hx, t);
    else if (t < SC.end) sceneDead3D(gl, hx, t);
    else sceneEnd3D(gl, hx, t);

    const sh1 = t > at('pareshan') ? Math.exp(-(t - at('pareshan')) * 14) * Math.sin((t - at('pareshan')) * 72) * 0.12 : 0;
    const sh2 = t > at('fifteen') && t < SC.dead ? Math.exp(-(t - at('fifteen')) * 10) * Math.sin((t - at('fifteen')) * 55) * 0.14 : 0;
    gl.camera.position.x += sh1 + sh2;
    gl.camera.position.y += (sh1 + sh2) * 0.35;

    gl.renderer.render(gl.scene, gl.camera);

    ctx.drawImage(gl.renderer.domElement, 0, 0, W, Hh);
    cinemaGrade(ctx, W, Hh, t);
    ctx.drawImage(hud, 0, 0, W, Hh);

    if (t < 0.4) {
      ctx.fillStyle = `rgba(0,0,0,${1 - sm(0, 0.4, t)})`; ctx.fillRect(0, 0, W, Hh);
    }
    for (const cut of [SC.research, SC.twist, SC.dead, SC.end]) {
      const d = Math.abs(t - cut);
      if (d < 0.16) {
        ctx.fillStyle = `rgba(0,0,0,${(1 - d / 0.16) * 0.85})`; ctx.fillRect(0, 0, W, Hh);
      }
    }
  }