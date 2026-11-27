import {createCelFlame} from './cel-flame.js'
import {createEffectPool} from './effect-pool.js'

// Procedural UV-mapped curved ribbon geometry for calligraphic sword & vortex trails.
// u = 0 (feathered dry-brush tail) -> 1 (sharp glowing blade head)
// v = 0 (inner ink mist edge) -> 1 (outer razor cutting edge)
export function createArcRibbonGeometry(T, {inner=0.58, outer=1.0, span=Math.PI*1.38, segs=64, lift=0.22}={}) {
 const positions=[], uvs=[], indices=[]
 for (let i=0; i<=segs; i++) {
  const u = i / segs
  const a = u * span
  const ca = Math.cos(a), sa = Math.sin(a)
  // Taper width naturally at both ends like a loaded calligraphy brush stroke
  const taper = Math.sin(Math.pow(u, 0.72) * Math.PI)
  const w = (outer - inner) * (0.18 + 0.82 * taper)
  const rOut = outer
  const rIn = Math.max(0.05, rOut - w)
  const y = (u - 0.5) * lift
  positions.push(ca * rIn, y * 0.6, sa * rIn)
  positions.push(ca * rOut, y, sa * rOut)
  uvs.push(u, 0, u, 1)
  if (i < segs) {
   const b = i * 2
   indices.push(b, b+1, b+2, b+1, b+3, b+2)
  }
 }
 const geo = new T.BufferGeometry()
 geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
 geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
 geo.setIndex(indices)
 return geo
}

// Calligraphic sumi-ink & incandescent ember ribbon shader (feibai dry-brush bristles + glowing rim)
export function createBrushArcMaterial(T, {inkColor=0x0b0e13, rimColor=0xff4024, coreColor=0xfff2d6, clock={value:0}, opacity=1.0, boss=false}={}) {
 return new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  uniforms: {
   uTime: clock,
   uOpacity: { value: opacity },
   uInk: { value: new T.Color(inkColor) },
   uRim: { value: new T.Color(rimColor) },
   uCore: { value: new T.Color(coreColor) },
   uBoss: { value: boss ? 1.0 : 0.0 }
  },
  vertexShader: `
   varying vec2 vUv;
   void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
   }
  `,
  fragmentShader: `
   varying vec2 vUv;
   uniform float uTime;
   uniform float uOpacity;
   uniform vec3 uInk;
   uniform vec3 uRim;
   uniform vec3 uCore;
   uniform float uBoss;

   float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
   }
   float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
     mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
     f.y
    );
   }

   void main() {
    float u = vUv.x;
    float v = vUv.y;

    // Fine calligraphy bristles streaked along the arc (feibai / dry-brush split effect)
    float bristle1 = noise(vec2(u * 6.5 - uTime * 3.8, v * 26.0));
    float bristle2 = noise(vec2(u * 14.0 - uTime * 6.2, v * 48.0));
    float streak = bristle1 * 0.65 + bristle2 * 0.35;

    // Smooth feathered tail (u->0), razor sharp head (u->1)
    float tailFade = smoothstep(0.0, 0.42, u);
    float headFade = 1.0 - smoothstep(0.91, 1.0, u);
    float drySplit = smoothstep(0.18 + (1.0 - tailFade) * 0.48, 0.72, streak + u * 0.25);

    // Soft inner edge (v->0), sharp glowing outer blade edge (v->1)
    float innerSoft = smoothstep(0.0, 0.46, v);
    float outerCut = 1.0 - smoothstep(0.92, 1.0, v);
    float bodyAlpha = innerSoft * outerCut * tailFade * headFade * (0.35 + 0.65 * drySplit);

    // Glowing cinnabar-gold blade edge concentrated near outer rim & leading tip
    float bladeRim = smoothstep(0.68, 0.94, v) * smoothstep(0.28, 0.92, u) * outerCut * headFade;
    float tipFlash = smoothstep(0.76, 0.96, v) * smoothstep(0.62, 0.95, u) * outerCut * headFade;
    float emberVeins = smoothstep(0.66, 0.84, bristle2) * smoothstep(0.35, 0.85, v) * tailFade * headFade;

    vec3 col = mix(uInk, uRim, clamp(bladeRim * 0.92 + emberVeins * 0.55 + uBoss * 0.28, 0.0, 1.0));
    col = mix(col, uCore, clamp(tipFlash * 0.95, 0.0, 1.0));

    float alpha = clamp(bodyAlpha * 0.86 + bladeRim * 0.62 + tipFlash * 0.5, 0.0, 1.0) * uOpacity;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, alpha);
   }
  `
 })
}

// Swirling cinnabar ink-smoke & ember ground vortex shader for Eve's Firefield
function createInkFieldMaterial(T, clock) {
 return new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  uniforms: { uTime: clock, uFade: { value: 1.0 } },
  vertexShader: `
   varying vec2 vUv;
   void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
   varying vec2 vUv;
   uniform float uTime;
   uniform float uFade;

   float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
   float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
   }

   void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);

    // Organic ink-smoke spiral inside the circle
    float swirl = noise(vec2(a * 2.5 + uTime * 1.1, r * 5.0 - uTime * 0.9));
    float fine = noise(p * 6.5 + vec2(uTime * 0.4, -uTime * 0.35));

    // Soft feathered ink wash base (no hard flat edge)
    float smoke = (1.0 - smoothstep(0.25, 0.96, r)) * (0.28 + 0.55 * swirl);

    // Broken calligraphic outer brush ring with ember glow
    float ringDist = abs(r - (0.84 + (fine - 0.5) * 0.08));
    float inkRing = (1.0 - smoothstep(0.018, 0.09, ringDist)) * (0.4 + 0.6 * noise(vec2(a * 4.0 - uTime * 1.6, 2.0)));
    float emberEdge = (1.0 - smoothstep(0.006, 0.042, ringDist)) * (0.55 + 0.45 * sin(a * 6.0 - uTime * 4.5));

    // Inner glowing ember cracks
    float cracks = smoothstep(0.68, 0.86, fine) * (1.0 - smoothstep(0.2, 0.85, r));

    vec3 inkCol = vec3(0.05, 0.04, 0.05);
    vec3 crimson = vec3(0.92, 0.18, 0.10);
    vec3 gold = vec3(1.0, 0.82, 0.44);

    vec3 col = mix(inkCol, crimson, clamp(emberEdge * 0.88 + cracks * 0.72, 0.0, 1.0));
    col = mix(col, gold, clamp(emberEdge * cracks * 1.1, 0.0, 1.0));

    float alpha = clamp(smoke * 0.42 + inkRing * 0.68 + emberEdge * 0.6 + cracks * 0.32, 0.0, 0.9) * uFade;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
   }
  `
 })
}

// Subtle atmospheric blood-ink ground wash for Boss telegraphs (zero plastic solid slabs)
function createTelegraphMaterial(T, clock) {
 return new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  uniforms: {
   uTime: clock,
   uProgress: { value: 0.5 },
   uActive: { value: 0.0 },
   uMode: { value: 0.0 } // 0 = circle/fan, 1 = lane
  },
  vertexShader: `
   varying vec2 vUv;
   void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
   varying vec2 vUv;
   uniform float uTime;
   uniform float uProgress;
   uniform float uActive;
   uniform float uMode;

   float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
   float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
   }

   void main() {
    float n = noise(vUv * 10.0 + vec2(uTime * 0.4, -uTime * 0.3));
    float wash = 0.0;
    float edge = 0.0;
    if (uMode > 0.5) {
     // Lane: soft ink bleed wash with delicate glowing brush rails on left/right + advancing wave
     float sideFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
     float lenFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(0.0, 0.16, 1.0 - vUv.y);
     float rail = (smoothstep(0.16, 0.05, vUv.x) + smoothstep(0.16, 0.05, 1.0 - vUv.x)) * lenFade;
     float wave = 1.0 - smoothstep(0.0, 0.08, abs(vUv.y - uProgress));
     wash = sideFade * lenFade * (0.14 + 0.12 * n) * smoothstep(uProgress + 0.12, uProgress - 0.1, vUv.y);
     edge = (rail * 0.42 + wave * sideFade * 0.55) * (0.7 + 0.3 * n);
    } else {
     vec2 p = vUv * 2.0 - 1.0;
     float r = length(p);
     if (r > 1.0) discard;
     float outerRing = 1.0 - smoothstep(0.015, 0.075, abs(r - 0.93));
     float innerWave = 1.0 - smoothstep(0.012, 0.06, abs(r - max(0.08, uProgress * 0.93)));
     wash = (1.0 - smoothstep(0.1, 0.95, r)) * (0.12 + 0.1 * n);
     edge = (outerRing * 0.48 + innerWave * 0.52) * (0.72 + 0.28 * n);
    }
    vec3 col = mix(vec3(0.42, 0.04, 0.05), vec3(0.95, 0.22, 0.16), clamp(edge * 1.3, 0.0, 1.0));
    float alpha = clamp(wash + edge * 0.65, 0.0, 0.62) * mix(1.0, 0.55, uActive);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
   }
  `
 })
}

export function createAdvancedEffects(T, scene, {heightAt, displaySpace}) {
 const objects = new Map(), geometries = [], pool = createEffectPool()
 const clock = { value: 0 }

 const fieldPlane = new T.PlaneGeometry(2, 2)
 const telePlane = new T.PlaneGeometry(2, 2)
 const teleLane = new T.PlaneGeometry(1, 1)
 const teleFan = new T.CircleGeometry(1, 48, -Math.PI/2 - Math.PI*0.39, Math.PI*0.78)
 for (const g of [fieldPlane, telePlane, teleLane, teleFan]) { g.rotateX(-Math.PI/2); geometries.push(g) }

 const heroRibbonA = createArcRibbonGeometry(T, { inner: 0.50, outer: 1.0, span: Math.PI * 1.48, segs: 64, lift: 0.28 })
 const heroRibbonB = createArcRibbonGeometry(T, { inner: 0.62, outer: 0.94, span: Math.PI * 1.15, segs: 48, lift: -0.22 })
 const bossRibbonA = createArcRibbonGeometry(T, { inner: 0.44, outer: 1.02, span: Math.PI * 1.55, segs: 64, lift: 0.35 })
 const bossRibbonB = createArcRibbonGeometry(T, { inner: 0.60, outer: 0.92, span: Math.PI * 1.2, segs: 48, lift: -0.26 })
 geometries.push(heroRibbonA, heroRibbonB, bossRibbonA, bossRibbonB)

 const flame = createCelFlame(T, {displaySpace, animated: true})
 const sharedHeroArcMat = createBrushArcMaterial(T, { inkColor: 0x090c11, rimColor: 0xf2341d, coreColor: 0xfff3d9, clock, opacity: 0.95, boss: false })
 const sharedHeroSubMat = createBrushArcMaterial(T, { inkColor: 0x11151d, rimColor: 0xff6b35, coreColor: 0xfff6e5, clock, opacity: 0.72, boss: false })
 const sharedBossArcMat = createBrushArcMaterial(T, { inkColor: 0x140608, rimColor: 0xe61c18, coreColor: 0xffc699, clock, opacity: 0.92, boss: true })

 function get(key, type, make) {
  if (!objects.has(key)) {
   const g = pool.acquire(type, () => {
    const root = new T.Group()
    make(root)
    return root
   }, root => root.traverse(m => {
    if (m.isMesh && !m.userData.sharedMat && !m.userData.sharedFlame) m.material.dispose()
   }))
   g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1)
   scene.add(g); objects.set(key, g)
  }
  return objects.get(key)
 }
 function remove(key) { pool.release(objects.get(key)); objects.delete(key) }
 function markFlame(g) { g.traverse(m => { if (m.isMesh) m.userData.sharedFlame = true }); return g }

 return {
  update(dt, game, camera) {
   clock.value = game.time
   flame.userData.flameClock.value = game.time
   const keys = new Set()

   // Eve's Ink-Ember Firefield
   for (const f of game.fields) {
    const key = 'field' + f.id; keys.add(key)
    const g = get(key, 'field', g => {
     const ground = new T.Mesh(fieldPlane, createInkFieldMaterial(T, clock))
     g.add(ground)
     for (let i = 0; i < 6; i++) g.add(markFlame(flame.clone()))
    })
    g.position.set(f.x, heightAt(f.x, f.z) + 0.13, f.z)
    const fade = Math.min(1, f.left / 0.65)
    g.children[0].scale.setScalar(f.r * 1.08)
    g.children[0].material.uniforms.uFade.value = fade
    g.children.slice(1).forEach((m, i) => {
     const a = (i / 5) * Math.PI * 2 + game.time * 0.28
     const r = i === 5 ? 0 : f.r * 0.66
     m.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r)
     m.quaternion.copy(camera.quaternion)
     m.scale.setScalar((i === 5 ? 0.82 : 0.56) * fade)
    })
   }

   // Volumetric Calligraphic Ink-Blade Whirlwind (Hero & Boss)
   for (const a of [...game.heroes, ...game.enemies]) {
    const boss = a.action?.kind === 'spin'
    if (!(a.spinLeft > 0) && !boss) continue
    const key = 'spin' + a.id; keys.add(key)
    const g = get(key, boss ? 'boss-spin' : 'hero-spin', g => {
     const m1 = new T.Mesh(boss ? bossRibbonA : heroRibbonA, boss ? sharedBossArcMat : sharedHeroArcMat)
     m1.userData.sharedMat = true; m1.rotation.x = 0.11; m1.position.y = 0.12
     const m2 = new T.Mesh(boss ? bossRibbonB : heroRibbonB, boss ? sharedBossArcMat : sharedHeroSubMat)
     m2.userData.sharedMat = true; m2.rotation.x = -0.10; m2.rotation.y = Math.PI * 0.92; m2.position.y = -0.14
     g.add(m1, m2)
    })
    g.position.set(a.x, heightAt(a.x, a.z) + (boss ? 1.05 : 0.78), a.z)
    g.rotation.y = -(a.spinAngle || 0)
    const r = boss ? a.action.r : a.spinRadius
    g.scale.set(r, 1, r)
   }

   // Subtle Painted Blood-Ink Boss Telegraphs
   for (const z of game.telegraphs) {
    const key = z.id; keys.add(key)
    const g = get(key, 'telegraph', g => {
     const mesh = new T.Mesh(telePlane, createTelegraphMaterial(T, clock))
     g.add(mesh)
    })
    const m = g.children[0]
    const isLane = z.kind === 'lane', isFan = z.kind === 'fan'
    m.geometry = isLane ? teleLane : isFan ? teleFan : telePlane
    m.material.uniforms.uMode.value = isLane ? 1.0 : 0.0
    m.material.uniforms.uProgress.value = z.progress
    m.material.uniforms.uActive.value = z.active ? 1.0 : 0.0
    g.position.set(z.x, heightAt(z.x, z.z) + 0.15, z.z)
    g.rotation.y = isFan ? z.angle : 0
    if (isLane) {
     const length = Math.hypot(z.targetX - z.x, z.targetZ - z.z)
     g.position.x = (z.x + z.targetX) / 2
     g.position.z = (z.z + z.targetZ) / 2
     g.rotation.y = Math.atan2(z.targetX - z.x, z.targetZ - z.z)
     m.scale.set(z.r * 2.1, 1, length)
    } else {
     m.scale.setScalar(z.r)
    }
   }

   for (const key of objects.keys()) if (!keys.has(key)) remove(key)
  },
  clear() { for (const key of objects.keys()) remove(key) },
  dispose() {
   this.clear(); pool.dispose()
   geometries.forEach(g => g.dispose())
   sharedHeroArcMat.dispose(); sharedHeroSubMat.dispose(); sharedBossArcMat.dispose()
   flame.userData.dispose()
  }
 }
}
