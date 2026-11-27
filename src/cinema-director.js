// Cinema Director: multi-act automated film choreography, dynamic camera rigs,
// impact shake, slow-motion bullet time, and real-time ink/blood-moon grading.
export function createCinemaDirector(T) {
  const state = {
    showcase: false,
    act: 0,
    reelTime: 0,
    mood: 'auto',          // 'auto' | 'snow' | 'bloodmoon' | 'shadow'
    camMode: 'director',   // 'director' | 'hero' | 'orbit' | 'wide'
    slowMo: false,
    bars: true,
    clean: false,
    nightValue: 0,
    kurosawaValue: 0,
    barsValue: 1,
    timeScale: 1,
    shake: 0,
    hitstop: 0,
    orbitAngle: 0.45,
    aiAngle: 0,
    titleCard: null,       // { eyebrow, title, subtitle, opacity }
    bossSpawned: false,
    skirmishStarted: false
  };

  const smoothstep = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  const REEL_LENGTH = 50;

  function configureShowcaseParty(game) {
    game.boons = {
      whirlwind: 7,
      swordwave: 7,
      firefield: 7,
      ricochet: 7,
      volley: 5,
      pierce: 4,
      inferno: 6,
      chain: 5,
      cleave: 6,
      haste: 5,
      edge: 4,
      dash: 6,
      vitality: 5
    };
    for (const h of game.heroes) {
      h.maxHp = h.baseHp * 2.4;
      h.hp = h.maxHp;
      h.whirlCd = 0.8;
      h.swordCd = 0.5;
      h.fieldCd = 0.6;
    }
  }

  function spawnCinemaWave(game, count, faction = 'goblin', maxTotal = 16) {
    const aliveCount = game.enemies.filter(e => e.hp > 0).length;
    const toSpawn = Math.max(0, Math.min(count, maxTotal - aliveCount));
    if (toSpawn <= 0) return;
    const prevStage = game.stage;
    game.stage = faction === 'skeleton' ? 1 : 0;
    const kinds = ['minion', 'minion', 'warrior', 'mage'];
    for (let i = 0; i < toSpawn; i++) {
      const a = (i / toSpawn) * Math.PI * 2 + Math.random() * 0.45;
      const r = 11.5 + Math.random() * 6.5;
      const x = Math.max(-20, Math.min(20, game.centroid.x + Math.cos(a) * r));
      const z = Math.max(-20, Math.min(20, game.centroid.z + Math.sin(a) * r));
      const e = game.spawn(kinds[i % kinds.length], x, z);
      e.hp = Math.round(e.maxHp * 1.15);
      e.maxHp = e.hp;
    }
    game.stage = prevStage;
  }

  function startShowcase(game, changePool, fx) {
    state.showcase = true;
    state.reelTime = 0;
    state.act = 1;
    state.mood = 'auto';
    state.camMode = 'director';
    state.slowMo = false;
    state.bars = true;
    state.bossSpawned = false;
    state.skirmishStarted = false;
    state.orbitAngle = 0.25;
    state.aiAngle = 0;
    fx?.clear();
    changePool('goblin');
    game.start(20261126, false);
    game.wave = 3;
    game.stage = 0;
    game.spawnRemaining = 0;
    game.enemies = [];
    game.centroid = { x: 0, z: 11 };
    game.destination = { x: 0, z: -2 };
    game.heroes.forEach((h, i) => {
      h.x = (i - 1) * 1.8;
      h.z = 11 + (i === 0 ? -1.4 : 0.7);
      h.px = h.x;
      h.pz = h.z;
      h.face = Math.PI;
    });
    configureShowcaseParty(game);
  }

  function stopShowcase() {
    state.showcase = false;
    state.titleCard = null;
  }

  function jumpAct(actNumber, game, changePool, fx) {
    if (!state.showcase) startShowcase(game, changePool, fx);
    const times = { 1: 0.2, 2: 8.2, 3: 17.6, 4: 27.6, 5: 34.5 };
    state.reelTime = times[actNumber] ?? 0.2;
    state.skirmishStarted = state.reelTime >= 8;
    state.bossSpawned = false;
    game.projectiles = [];
    game.fields = [];
    game.telegraphs = [];
    game.hazards = [];
    game.enemies = [];
    fx?.clear();
    if (actNumber >= 4) {
      game.stage = 1;
      changePool('skeleton');
      state.nightValue = actNumber === 4 ? 0.78 : 1.0;
    } else {
      game.stage = 0;
      changePool('goblin');
      state.nightValue = 0;
    }
    if (actNumber === 2 || actNumber === 3) {
      spawnCinemaWave(game, 12, 'goblin', 14);
    } else if (actNumber === 4) {
      spawnCinemaWave(game, 10, 'skeleton', 11);
    } else if (actNumber === 5) {
      game.stage = 1;
      game.wave = 6;
      const boss = game.spawn('boss', 0, -10);
      boss.hp = 18000;
      boss.maxHp = 18000;
      boss.cd = 0.8;
      spawnCinemaWave(game, 5, 'skeleton', 6);
      state.bossSpawned = true;
    }
  }

  function steerShowcaseAI(game, dt) {
    state.aiAngle += dt * 0.42;
    // Keep party healthy & heroic throughout the continuous showcase reel
    for (const h of game.heroes) {
      if (h.hp < h.maxHp * 0.55) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.35 * dt);
    }
    if (game.phase === 'choice') {
      game.phase = 'playing';
      game.offers = [];
    }

    const t = state.reelTime;
    if (t < 7.5) {
      // Act I: Dramatic march straight down the misty snow road
      const z = 11 - t * 1.45;
      const x = Math.sin(t * 0.55) * 1.6;
      game.setDestination(x, z - 3.5);
      return;
    }

    const alive = game.aliveEnemies();
    const boss = alive.find(e => e.kind === 'boss');
    // Dodge boss telegraphs dynamically
    if (game.telegraphs.length && game.dashCooldown <= 0) {
      const threat = game.telegraphs[0];
      const dx = game.centroid.x - threat.x;
      const dz = game.centroid.z - threat.z;
      if (Math.hypot(dx, dz) < threat.r + 2.8) {
        const perpX = -dz;
        const perpZ = dx;
        const len = Math.hypot(perpX, perpZ) || 1;
        game.dash(game.centroid.x + (perpX / len) * 6, game.centroid.z + (perpZ / len) * 6);
      }
    }

    if (boss) {
      const orbitR = 7.2;
      const tx = boss.x + Math.cos(state.aiAngle * 1.25) * orbitR;
      const tz = boss.z + Math.sin(state.aiAngle * 1.25) * orbitR;
      game.setDestination(tx, tz);
    } else if (alive.length > 0) {
      const target = game.nearest(game.centroid, alive);
      const tx = target.x + Math.cos(state.aiAngle * 1.4) * 4.2;
      const tz = target.z + Math.sin(state.aiAngle * 1.4) * 4.2;
      game.setDestination(tx, tz);
      if (game.dashCooldown <= 0 && alive.length >= 6 && Math.random() < dt * 0.45) {
        game.dash(tx + Math.sin(state.aiAngle) * 5, tz + Math.cos(state.aiAngle) * 5);
      }
    } else {
      game.setDestination(Math.cos(state.aiAngle) * 7, Math.sin(state.aiAngle) * 7);
    }
  }

  function updateShowcaseTimeline(game, dt, changePool) {
    state.reelTime += dt;
    if (state.reelTime >= REEL_LENGTH) {
      state.reelTime = 0;
      state.bossSpawned = false;
      state.skirmishStarted = false;
      game.enemies = [];
      game.stage = 0;
      game.wave = 3;
      changePool('goblin');
    }
    const t = state.reelTime;

    // Minimalist opening title only — zero cluttered text over combat
    if (t < 7.5) {
      state.act = 1;
      const alpha = smoothstep(0.9, 2.2, t) * (1 - smoothstep(4.6, 6.2, t));
      state.titleCard = alpha > 0.01 ? { title: '墨 林', opacity: alpha } : null;
    } else if (t < 17) {
      state.act = 2;
      state.titleCard = null;
      if (!state.skirmishStarted) {
        state.skirmishStarted = true;
        spawnCinemaWave(game, 13, 'goblin', 14);
      } else if (game.aliveEnemies().length < 6) {
        spawnCinemaWave(game, 6, 'goblin', 14);
      }
    } else if (t < 25) {
      state.act = 3;
      state.titleCard = null;
      if (game.aliveEnemies().length < 6) spawnCinemaWave(game, 6, 'goblin', 14);
    } else if (t < 34) {
      state.act = 4;
      state.titleCard = null;
      if (game.stage !== 1) {
        game.stage = 1;
        changePool('skeleton');
      }
      if (game.aliveEnemies().length < 5) spawnCinemaWave(game, 6, 'skeleton', 11);
    } else {
      state.act = 5;
      state.titleCard = null;
      if (game.stage !== 1) {
        game.stage = 1;
        changePool('skeleton');
      }
      if (!state.bossSpawned) {
        state.bossSpawned = true;
        game.wave = 6;
        const boss = game.spawn('boss', Math.max(-14, Math.min(14, game.centroid.x - 4)), Math.max(-16, Math.min(14, game.centroid.z - 12)));
        boss.hp = 18000;
        boss.maxHp = 18000;
        boss.cd = 0.6;
        state.shake = Math.max(state.shake, 0.75);
      }
      if (game.aliveEnemies().length < 3) spawnCinemaWave(game, 4, 'skeleton', 6);
    }

    steerShowcaseAI(game, dt);
  }

  function onEvents(events) {
    for (const e of events) {
      if (e.type === 'boss-land' || e.type === 'boss-enrage') {
        state.shake = Math.max(state.shake, 0.95);
        state.hitstop = Math.max(state.hitstop, 0.065);
      } else if (e.type === 'officer-sweep' || e.type === 'whirlwind') {
        state.shake = Math.max(state.shake, 0.42);
      } else if (e.type === 'burst' && e.kind === 'fire') {
        state.shake = Math.max(state.shake, 0.28);
      } else if (e.type === 'kill' && e.kind === 'boss') {
        state.shake = Math.max(state.shake, 1.15);
        state.hitstop = Math.max(state.hitstop, 0.14);
      }
    }
  }

  function stepTimings(rawDt, game, naturalNight) {
    state.shake = Math.max(0, state.shake - rawDt * 2.4);
    state.hitstop = Math.max(0, state.hitstop - rawDt);

    // Smooth mood transitions
    let targetNight = naturalNight;
    let targetKurosawa = 0;
    if (state.mood === 'snow') {
      targetNight = 0;
      targetKurosawa = 0;
    } else if (state.mood === 'bloodmoon') {
      targetNight = 1;
      targetKurosawa = 0;
    } else if (state.mood === 'shadow') {
      targetNight = 0.16;
      targetKurosawa = 1;
    } else if (state.showcase) {
      targetNight = smoothstep(24.2, 28.8, state.reelTime);
      // Brief ultra-stark Zhang Yimou ink flash during Act III slow-mo climax
      targetKurosawa = smoothstep(18.0, 19.6, state.reelTime) * (1 - smoothstep(23.5, 25.0, state.reelTime)) * 0.72;
    }
    const lerpRate = 1 - Math.exp(-rawDt * 2.8);
    state.nightValue += (targetNight - state.nightValue) * lerpRate;
    state.kurosawaValue += (targetKurosawa - state.kurosawaValue) * lerpRate;
    state.barsValue += ((state.bars ? 1 : 0) - state.barsValue) * (1 - Math.exp(-rawDt * 6));

    // Smooth Cinema Bullet-Time Slow-Mo
    const autoSlow = state.showcase && state.reelTime > 18.2 && state.reelTime < 23.6;
    const targetScale = state.hitstop > 0 ? 0.08 : (state.slowMo || autoSlow) ? 0.34 : 1.0;
    state.timeScale += (targetScale - state.timeScale) * (1 - Math.exp(-rawDt * 8));
    return rawDt * state.timeScale;
  }

  const desiredEye = new T.Vector3();
  const desiredLook = new T.Vector3();
  const smoothedEye = new T.Vector3();
  const smoothedLook = new T.Vector3();
  let cameraPrimed = false;

  function applyCamera(camera, game, dt, visualTime, defaultOffset, heightAt) {
    state.orbitAngle += dt * (state.camMode === 'orbit' ? 0.36 : 0.18);
    const boss = game.enemies.find(e => e.kind === 'boss' && e.hp > 0);
    const cx = game.centroid.x;
    const cz = game.centroid.z;
    const cy = heightAt(cx, cz);

    // Base focus blends toward boss during Act V / boss encounters for grand two-shot framing
    let fx = cx;
    let fz = cz;
    let fy = cy + 1.25;
    if (boss && (state.camMode === 'director' || state.camMode === 'hero')) {
      fx = cx * 0.62 + boss.x * 0.38;
      fz = cz * 0.62 + boss.z * 0.38;
      fy = heightAt(fx, fz) + 1.55;
    }

    let fov = 42;
    const mode = state.camMode;

    if (mode === 'wide') {
      desiredLook.set(cx, cy + 0.35, cz - 1.4);
      desiredEye.copy(desiredLook).addScaledVector(defaultOffset, camera.aspect < 1 ? 1.35 : 1.0);
      fov = 46;
    } else if (mode === 'hero') {
      const a = game.heading + Math.PI + Math.sin(visualTime * 0.35) * 0.35;
      desiredLook.set(fx, fy + 0.35, fz);
      desiredEye.set(cx + Math.sin(a) * 8.6, cy + 2.85 + Math.sin(visualTime * 0.7) * 0.14, cz + Math.cos(a) * 8.6);
      fov = 38;
    } else if (mode === 'orbit') {
      const r = boss ? 15.5 : 11.5;
      desiredLook.set(fx, fy + 0.25, fz);
      desiredEye.set(fx + Math.sin(state.orbitAngle) * r, fy + 4.4 + Math.sin(visualTime * 0.4) * 0.9, fz + Math.cos(state.orbitAngle) * r);
      fov = 40;
    } else if (state.showcase) {
      // Multi-act Cinema Director Choreography
      const t = state.reelTime;
      if (t < 7.5) {
        // Act I: Ultra-low heroic front tracking shot through mist & falling maple leaves
        const sweep = (t / 7.5) * 0.55 - 0.25;
        desiredLook.set(cx, cy + 1.65, cz - 0.6);
        desiredEye.set(cx + Math.sin(sweep) * 7.4, cy + 1.85 + Math.sin(t * 0.6) * 0.08, cz - Math.cos(sweep) * 7.8);
        fov = 36;
      } else if (t < 17) {
        // Act II: Dramatic sweeping 3/4 wuxia action crane shot
        const a = 0.55 + (t - 7.5) * 0.14;
        desiredLook.set(cx, cy + 1.0, cz);
        desiredEye.set(cx + Math.sin(a) * 14.2, cy + 7.2, cz + Math.cos(a) * 14.2);
        fov = 42;
      } else if (t < 25) {
        // Act III: Intimate low-angle slow-mo bullet-time closeup orbit
        const a = 1.9 + (t - 17) * 0.42;
        desiredLook.set(cx, cy + 1.35, cz);
        desiredEye.set(cx + Math.sin(a) * 7.8, cy + 2.35, cz + Math.cos(a) * 7.8);
        fov = 34;
      } else if (t < 34) {
        // Act IV: Pull back & tilt slightly upward to reveal Blood Moon rising through dark birches
        const k = smoothstep(25, 32, t);
        const a = 0.28 + (t - 25) * 0.08;
        desiredLook.set(cx - 2.0 * k, cy + 1.7 + 1.4 * k, cz - 4.0 * k);
        desiredEye.set(cx + Math.sin(a) * (10.5 + 3.5 * k), cy + 2.6 + 1.2 * k, cz + Math.cos(a) * (11.5 + 3.5 * k));
        fov = 44;
      } else {
        // Act V: Epic Boss confrontation low-angle wide framing capturing squad, Boss, and Blood Moon
        const a = 0.35 + Math.sin((t - 34) * 0.28) * 0.52;
        desiredLook.set(fx, fy + 0.65, fz - 1.2);
        desiredEye.set(fx + Math.sin(a) * 15.8, fy + 3.8, fz + Math.cos(a) * 16.5);
        fov = 42;
      }
    } else {
      // Default cinematic gameplay camera (slightly lower, richer telephoto feel than vanilla)
      const sway = Math.sin(visualTime * 0.22) * 1.1;
      desiredLook.set(fx, fy - 0.5, fz - 1.2);
      desiredEye.set(fx + defaultOffset.x * 0.88 + sway, fy + defaultOffset.y * 0.78, fz + defaultOffset.z * 0.88);
      fov = 43;
    }

    if (!cameraPrimed) {
      smoothedEye.copy(desiredEye);
      smoothedLook.copy(desiredLook);
      cameraPrimed = true;
    } else {
      const k = 1 - Math.exp(-Math.max(dt, 0.016) * (state.showcase ? 3.2 : 5.2));
      smoothedEye.lerp(desiredEye, k);
      smoothedLook.lerp(desiredLook, k);
    }

    // Subtle organic cinema handheld breathing + impact shake
    const breathX = Math.sin(visualTime * 1.15) * 0.055;
    const breathY = Math.cos(visualTime * 0.85) * 0.045;
    const shakeMag = state.shake * state.shake * 0.52;
    const sx = shakeMag * (Math.sin(visualTime * 53) * 0.7 + Math.cos(visualTime * 31) * 0.3);
    const sy = shakeMag * (Math.cos(visualTime * 47) * 0.7 + Math.sin(visualTime * 29) * 0.3);

    camera.position.set(smoothedEye.x + breathX + sx, smoothedEye.y + breathY + sy, smoothedEye.z);
    camera.lookAt(smoothedLook.x + sx * 0.4, smoothedLook.y + sy * 0.4, smoothedLook.z);
    camera.fov += (fov - camera.fov) * (1 - Math.exp(-Math.max(dt, 0.016) * 4));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    return camera.position.distanceTo(smoothedLook);
  }

  function resetCamera() {
    cameraPrimed = false;
  }

  return {
    state,
    startShowcase,
    stopShowcase,
    jumpAct,
    updateShowcaseTimeline,
    onEvents,
    stepTimings,
    applyCamera,
    resetCamera,
    setMood(m) { state.mood = m; },
    setCamMode(c) { state.camMode = c; },
    toggleSlowMo() { state.slowMo = !state.slowMo; return state.slowMo; },
    toggleBars() { state.bars = !state.bars; return state.bars; },
    toggleClean() { state.clean = !state.clean; return state.clean; },
    snapshot() {
      return {
        showcase: state.showcase,
        act: state.act,
        mood: state.mood,
        camMode: state.camMode,
        slowMo: state.slowMo,
        bars: state.bars,
        clean: state.clean,
        titleCard: state.titleCard
      };
    }
  };
}
