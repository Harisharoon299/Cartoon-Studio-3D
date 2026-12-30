/* Cartoon Studio 3D — 3D engine, animation, audio, lip sync and video export.
   Runs inside the Android WebView (Three.js r128) and in any modern browser. */
'use strict';

const ENV_FPS = 30;
const DEFAULT_CAM = { yaw: 0.25, pitch: 0.2, zoom: 10, tx: 0, ty: 1.35, tz: 0 };

const BACKGROUNDS = [
  { id: 'home', name: 'Home', icon: '🏠', sky: '#f0d3ac', ground: '#8a5a3a', light: 'day' },
  { id: 'bedroom', name: 'Bedroom', icon: '🛏️', sky: '#e6c8d8', ground: '#7a4b34', light: 'day' },
  { id: 'school', name: 'School', icon: '🏫', sky: '#8fd3ff', ground: '#68b85a', light: 'day' },
  { id: 'classroom', name: 'Classroom', icon: '📚', sky: '#dfe8d8', ground: '#b08a62', light: 'day' },
  { id: 'office', name: 'Office', icon: '🏢', sky: '#cfd8e6', ground: '#8f879e', light: 'day' },
  { id: 'village', name: 'Village', icon: '🏡', sky: '#8fd3ff', ground: '#6bb35a', light: 'day' },
  { id: 'city', name: 'City', icon: '🌆', sky: '#9fd9ff', ground: '#8a8a8f', light: 'day' },
  { id: 'park', name: 'Park', icon: '🌳', sky: '#8fd3ff', ground: '#5cb85c', light: 'day' },
  { id: 'jungle', name: 'Jungle', icon: '🌴', sky: '#7cc7f2', ground: '#2f7d3a', light: 'day' },
  { id: 'road', name: 'Road', icon: '🛣️', sky: '#9fd9ff', ground: '#5d9b52', light: 'day' },
  { id: 'beach', name: 'Beach', icon: '🏖️', sky: '#8fd3ff', ground: '#f0d28a', light: 'day' },
  { id: 'restaurant', name: 'Restaurant', icon: '🍽️', sky: '#4a2320', ground: '#7a4a30', light: 'day' },
  { id: 'night', name: 'Night Market', icon: '🌙', sky: '#0c1030', ground: '#1b3a2a', light: 'night' }
];

const LIGHTINGS = [
  { id: 'day', name: 'Day' }, { id: 'sunset', name: 'Sunset' },
  { id: 'night', name: 'Night' }, { id: 'studio', name: 'Studio' }
];
const WEATHERS = [{ id: 'none', name: 'Clear' }, { id: 'rain', name: 'Rain' }, { id: 'snow', name: 'Snow' }];
const TRANSITIONS = [{ id: 'cut', name: 'Cut' }, { id: 'fade', name: 'Fade' }, { id: 'flash', name: 'White flash' }];

const ANIMS = [
  { id: 'idle', label: 'Idle', icon: '🧍' }, { id: 'stand', label: 'Stand', icon: '🧍‍♂️' },
  { id: 'walk', label: 'Walk', icon: '🚶' }, { id: 'run', label: 'Run', icon: '🏃' },
  { id: 'sit', label: 'Sit', icon: '🪑' }, { id: 'dance', label: 'Dance', icon: '💃' },
  { id: 'talk', label: 'Talk', icon: '🗣️' }, { id: 'laugh', label: 'Laugh', icon: '😂' },
  { id: 'cry', label: 'Cry', icon: '😢' }, { id: 'wave', label: 'Wave', icon: '👋' },
  { id: 'nod', label: 'Nod', icon: '🙂' }, { id: 'jump', label: 'Jump', icon: '🦘' },
  { id: 'point', label: 'Point', icon: '👉' }, { id: 'clap', label: 'Clap', icon: '👏' }
];

/* Shared runtime state (also used by app.js) */
let P = null;
let si = 0;
let ci = 0;
let T = 0;
let playing = false;
let playingAll = false;
let exporting = false;

let renderer = null, threeScene = null, cam3d = null, worldGroup = null, castGroup = null;
let hemiLight = null, sunLight = null, fillLight = null, rimLight = null, fadeMat = null, fadeMesh = null;
let weatherObj = null, bgTexture = null, skyTexture = null;
let lastNow = 0, lastDt = 0.016;
let engineReady = false;

/* Audio */
let AC = null, dest = null, master = null, noiseBuf = null;
const bufCache = new WeakMap();
const envCache = new WeakMap();
const badAudio = new WeakSet();
let sceneNodes = [];           // sources / oscillators for the current scene
let playingAnalysers = new Map(); // char.id -> AnalyserNode
let musicSrc = null, musicGainNode = null;
let t0 = 0;
let preparing = false;
const lipData = new Uint8Array(256);

/* Export */
let exportQuality = 720;
let exportMime = '';
let mediaRecorder = null;
let recParts = [];
let lastVideoBlob = null;
let lastVideoExt = 'mp4';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, f) { return a + (b - a) * f; }
function currentScene() { return (P && P.scenes && P.scenes[si]) || null; }
function currentChar() { const sc = currentScene(); return sc && sc.chars ? sc.chars[ci] : null; }
function ratioValue(r) { const p = String(r || '16/9').split('/').map(Number); return (p[0] && p[1]) ? p[0] / p[1] : 16 / 9; }
function baseScale(c) { return (c.type === 'boy' || c.type === 'girl') ? 0.72 : (c.type === 'alien' ? 1.05 : 1); }
function notify(msg) { if (typeof window.toast === 'function') window.toast(msg); else console.log(msg); }

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse(o => {
    if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    mats.forEach(m => {
      if (!m) return;
      if (m.map) { try { m.map.dispose(); } catch (e) {} }
      try { m.dispose(); } catch (e) {}
    });
    if (o.isSprite && o.material && o.material.map) { try { o.material.map.dispose(); } catch (e) {} }
  });
}
function clearGroup(g) {
  if (!g) return;
  while (g.children.length) {
    const ch = g.children.pop();
    disposeObject(ch);
  }
}

/* ------------------------------------------------------------------ */
/* Three.js setup                                                      */
/* ------------------------------------------------------------------ */
function initThree() {
  if (engineReady) return;
  const mount = document.getElementById('view');
  if (!mount || !window.THREE) { notify('3D engine could not start.'); return; }

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.setAttribute('aria-label', '3D cartoon stage');
  mount.appendChild(renderer.domElement);

  threeScene = new THREE.Scene();
  threeScene.background = new THREE.Color('#8fd3ff');
  cam3d = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 400);
  cam3d.position.set(2.5, 3.2, 9.5);
  threeScene.add(cam3d);

  hemiLight = new THREE.HemisphereLight(0xffffff, 0x555566, 0.95);
  threeScene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xffffff, 0.65);
  sunLight.position.set(7, 13, 9);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -14; sunLight.shadow.camera.right = 14;
  sunLight.shadow.camera.top = 12; sunLight.shadow.camera.bottom = -10;
  sunLight.shadow.camera.near = 0.5; sunLight.shadow.camera.far = 48;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  threeScene.add(sunLight);
  threeScene.add(sunLight.target);
  fillLight = new THREE.DirectionalLight(0xbcd4ff, 0.3);
  fillLight.position.set(-6, 5, 6);
  threeScene.add(fillLight);
  rimLight = new THREE.DirectionalLight(0xfff0d8, 0.25);
  rimLight.position.set(-2, 6, -8);
  threeScene.add(rimLight);

  worldGroup = new THREE.Group();
  castGroup = new THREE.Group();
  threeScene.add(worldGroup, castGroup);

  fadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  fadeMesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), fadeMat);
  fadeMesh.position.set(0, 0, -1.2);
  fadeMesh.renderOrder = 999;
  fadeMesh.frustumCulled = false;
  cam3d.add(fadeMesh);

  bindViewportPointer();
  engineReady = true;
  applyViewportSize();
  requestAnimationFrame(animate);
}

function currentRatios() { return ratioValue(P && P.ratio); }

function applyViewportSize() {
  if (!renderer || !P) return;
  const ratio = currentRatios();
  if (exporting) {
    const h = exportQuality;
    const w = Math.round(h * ratio);
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.objectFit = 'contain';
    cam3d.aspect = w / h;
    cam3d.updateProjectionMatrix();
    return;
  }
  const wrap = document.getElementById('viewportWrap');
  if (!wrap) return;
  const rect = wrap.getBoundingClientRect();
  const cw = Math.max(1, rect.width), ch = Math.max(1, rect.height);
  const fitW = Math.max(1, Math.min(cw, ch * ratio));
  const fitH = Math.max(1, fitW / ratio);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(Math.round(fitW), Math.round(fitH), false);
  renderer.domElement.style.width = Math.round(fitW) + 'px';
  renderer.domElement.style.height = Math.round(fitH) + 'px';
  renderer.domElement.style.objectFit = '';
  cam3d.aspect = ratio;
  cam3d.updateProjectionMatrix();
}
window.addEventListener('resize', () => { applyViewportSize(); });

/* ------------------------------------------------------------------ */
/* Character builder                                                   */
/* ------------------------------------------------------------------ */
function lam(col, rough, metal) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: rough != null ? rough : 0.8, metalness: metal != null ? metal : 0.02 });
}
function bas(col) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(col) }); }
function M3(parent, geo, matOrColor, x, y, z, basic) {
  const mat = (matOrColor && matOrColor.isMaterial) ? matOrColor : (basic ? bas(matOrColor) : lam(matOrColor));
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  parent.add(m);
  return m;
}
function boxM(parent, w, h, d, color, x, y, z, basic) { return M3(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z, basic); }
function sphM(parent, r, color, x, y, z, basic, ws, hs) { return M3(parent, new THREE.SphereGeometry(r, ws || 12, hs || 8), color, x, y, z, basic); }
function cylM(parent, rt, rb, h, color, x, y, z, basic, seg) { return M3(parent, new THREE.CylinderGeometry(rt, rb, h, seg || 10), color, x, y, z, basic); }

function makeBubbleTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 160;
  const tex = new THREE.CanvasTexture(cv);
  tex.encoding = THREE.sRGBEncoding;
  return { cv, ctx: cv.getContext('2d'), tex };
}
function wrapCanvasText(ctx, text, maxWidth, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; if (lines.length >= maxLines) break; }
    else line = test;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}
function drawBubble(b, text) {
  const ctx = b.ctx, cv = b.cv;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(8, 6, 496, 122, 24); ctx.fill(); }
  else ctx.fillRect(8, 6, 496, 122);
  ctx.beginPath(); ctx.moveTo(240, 124); ctx.lineTo(276, 124); ctx.lineTo(258, 152); ctx.closePath(); ctx.fill();
  const rtl = /[\u0600-\u06FF]/.test(text);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const maxLines = 3;
  let size = 30;
  ctx.font = '700 ' + size + 'px "Segoe UI", "Noto Nastaliq Urdu", sans-serif';
  let lines = wrapCanvasText(ctx, text, 452, maxLines);
  if (lines.length > 2) { size = 24; ctx.font = '700 ' + size + 'px "Segoe UI", "Noto Nastaliq Urdu", sans-serif'; lines = wrapCanvasText(ctx, text, 452, maxLines); }
  ctx.fillStyle = '#221a47';
  const ys = lines.length === 1 ? [68] : lines.length === 2 ? [50, 92] : [38, 68, 98];
  lines.forEach((ln, i) => ctx.fillText(ln, 256, ys[i]));
  b.tex.needsUpdate = true;
}
function updateBubble(u, text) {
  if (!u.bubble) return;
  if (u.bubbleText !== text) {
    u.bubbleText = text;
    if (text) drawBubble(u.bubbleData, text);
  }
  u.bubble.visible = !!text;
}

function buildCharacter(c) {
  const k = baseScale(c);
  const g = new THREE.Group();
  const b = new THREE.Group();
  b.scale.setScalar(k);
  g.add(b);

  const skin = c.skin || '#e8b48c';
  const hair = c.hair || '#2b1a10';
  const shirt = c.shirt || '#e5484d';
  const pants = c.pants || '#2d3250';
  const shoes = c.shoes || '#222222';
  const eyeCol = c.eye || '#222222';
  const fem = c.type === 'woman' || c.type === 'girl';
  const outfit = c.outfit || 'shirt';
  const u = g.userData = {
    b, k, scale: k, armL: null, armR: null, legL: null, legR: null, head: null,
    mouth: null, eyeL: null, eyeR: null, browL: null, browR: null, browBaseY: 0.23,
    eyeBase: c.eyeSize || 1, lip: 0, bubble: null, mixer: null
  };

  /* soft blob shadow grounds the character on any background */
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  shadow.scale.setScalar(k);
  g.add(shadow);

  /* torso */
  if (outfit === 'dress') {
    M3(b, new THREE.ConeGeometry(0.5, 1.0, 14), shirt, 0, 1.0, 0);
    M3(b, new THREE.CylinderGeometry(fem ? 0.24 : 0.28, 0.27, 0.68, 10), shirt, 0, 1.55, 0);
  } else {
    M3(b, new THREE.CylinderGeometry(fem ? 0.27 : 0.31, fem ? 0.25 : 0.28, 0.82, 10), shirt, 0, 1.25, 0);
    if (outfit !== 'suit') cylM(b, 0.255, 0.27, 0.22, pants, 0, 0.86, 0, false, 10);
  }
  if (outfit === 'hoodie') {
    boxM(b, 0.36, 0.16, 0.06, shirt, 0, 1.08, 0.29);
    sphM(b, 0.27, shirt, 0, 1.72, -0.17, false, 10, 8);
  }
  if (outfit === 'suit') {
    boxM(b, 0.13, 0.44, 0.04, '#f7f7f7', 0, 1.3, 0.3);
    boxM(b, 0.06, 0.32, 0.05, '#d62d3f', 0, 1.28, 0.33);
  }
  cylM(b, 0.09, 0.1, 0.14, skin, 0, 1.75, 0, false, 8);

  /* arms */
  for (const d of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(d * 0.39, 1.6, 0);
    b.add(arm);
    const longSleeve = outfit === 'hoodie' || outfit === 'suit';
    if (longSleeve) cylM(arm, 0.093, 0.082, 0.72, shirt, 0, -0.36, 0, false, 8);
    else {
      cylM(arm, 0.098, 0.09, 0.36, shirt, 0, -0.18, 0, false, 8);
      cylM(arm, 0.076, 0.07, 0.36, skin, 0, -0.54, 0, false, 8);
    }
    sphM(arm, 0.115, skin, 0, -0.78, 0, false, 10, 8);
    if (d === 1) u.armR = arm; else u.armL = arm;
  }

  /* legs + shoes */
  for (const d of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(d * 0.16, 0.9, 0);
    b.add(leg);
    cylM(leg, 0.13, 0.11, 0.82, pants, 0, -0.41, 0, false, 8);
    boxM(leg, 0.24, 0.14, 0.38, shoes, 0, -0.84, 0.08);
    if (d === 1) u.legR = leg; else u.legL = leg;
  }

  /* head */
  const hr = 0.48 * (c.headSize || 1);
  const h = new THREE.Group();
  h.position.y = 2.15;
  b.add(h);
  u.head = h;
  sphM(h, hr, skin, 0, 0, 0, false, 18, 12);
  sphM(h, 0.09, skin, -hr * 0.98, -0.02, 0, false, 8, 6);
  sphM(h, 0.09, skin, hr * 0.98, -0.02, 0, false, 8, 6);

  const eyeZ = hr * 0.84;
  const eyeX = hr * 0.36;
  for (const d of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(d * eyeX, hr * 0.16, eyeZ);
    h.add(eg);
    sphM(eg, 0.1, '#ffffff', 0, 0, 0, false, 12, 8);
    sphM(eg, 0.052, eyeCol, 0, 0, 0.07, false, 10, 8);
    sphM(eg, 0.018, '#ffffff', 0.02, 0.025, 0.11, true, 6, 5);
    if (d === -1) u.eyeL = eg; else u.eyeR = eg;
    const brow = boxM(h, 0.2, 0.045, 0.05, hair, d * eyeX, hr * 0.48, eyeZ + 0.02);
    if (d === -1) u.browL = brow; else u.browR = brow;
  }
  u.browBaseY = hr * 0.48;

  const nose = sphM(h, 0.075 * (c.noseSize || 1), skin, 0, -hr * 0.1, hr * 1.0, false, 10, 8);
  nose.scale.z = 1.1;
  const mouth = sphM(h, 0.115 * (c.mouthSize || 1), '#5a1420', 0, -hr * 0.48, hr * 0.88, false, 14, 10);
  u.mouth = mouth;
  u.mouthBaseX = 1.25; u.mouthBaseY = 0.28; u.mouthBaseZ = 0.55;
  mouth.scale.set(u.mouthBaseX, u.mouthBaseY, u.mouthBaseZ);

  /* tears (hidden until crying) */
  for (const d of [-1, 1]) {
    const tear = sphM(h, 0.045, '#4db8ff', d * eyeX, hr * 0.0, eyeZ + 0.13, true, 8, 6);
    tear.scale.set(0.8, 1.4, 0.8);
    tear.visible = false;
    if (d === -1) u.tearL = tear; else u.tearR = tear;
  }

  /* hair */
  const hs = Number(c.hs || 0);
  if (hs !== 3) {
    const cap = M3(h, new THREE.SphereGeometry(hr * 1.08, 14, 8, 0, Math.PI * 2, 0, 1.15), hair, 0, 0, 0);
    cap.rotation.x = -0.28;
    if (hs === 1) {
      boxM(h, hr * 1.7, hr * 1.95, 0.22, hair, 0, -hr * 0.3, -hr * 0.86);
      boxM(h, 0.2, hr * 1.6, 0.3, hair, -hr * 0.92, -hr * 0.35, -hr * 0.1);
      boxM(h, 0.2, hr * 1.6, 0.3, hair, hr * 0.92, -hr * 0.35, -hr * 0.1);
    } else if (hs === 2) {
      sphM(h, 0.23, hair, 0, hr * 1.1, -hr * 0.42, false, 10, 8);
    } else if (hs === 4) {
      for (let i = 0; i < 5; i++) {
        const cone = M3(h, new THREE.ConeGeometry(0.1, 0.3, 6), hair, (i - 2) * 0.16, hr * 1.04, (i % 2) * 0.12 - 0.06);
        cone.rotation.x = (i - 2) * 0.12;
      }
    } else if (hs === 5) {
      const tail = sphM(h, 0.18, hair, 0, -hr * 0.25, -hr * 1.13, false, 8, 6);
      tail.scale.set(0.9, 2.0, 0.9);
      boxM(h, 0.24, 0.12, 0.12, '#ff5c8a', 0, -hr * 0.08, -hr * 1.02);
    } else {
      boxM(h, 0.5, 0.08, 0.12, hair, 0, hr * 0.78, hr * 0.5);
    }
  }

  /* accessories */
  const acc = c.acc || 'none';
  if (acc === 'glasses') {
    for (const d of [-1, 1]) {
      const ring = M3(h, new THREE.TorusGeometry(0.145, 0.022, 6, 14), '#1c1c28', d * eyeX, hr * 0.16, eyeZ + 0.14);
      ring.scale.x = 1.08;
    }
    boxM(h, 0.12, 0.025, 0.03, '#1c1c28', 0, hr * 0.17, eyeZ + 0.15);
  } else if (acc === 'cap') {
    cylM(h, hr * 0.98, hr * 1.0, 0.2, '#2f4a8a', 0, hr * 0.78, 0, false, 14);
    boxM(h, hr * 1.35, 0.055, hr * 0.82, '#2f4a8a', 0, hr * 0.7, hr * 0.62);
  } else if (acc === 'headphones') {
    const arch = M3(h, new THREE.TorusGeometry(hr * 1.08, 0.04, 6, 18, Math.PI), '#20202c', 0, 0, 0);
    for (const d of [-1, 1]) sphM(h, 0.13, '#20202c', d * hr * 1.05, 0.02, 0, false, 10, 8).scale.set(0.7, 1.15, 1.0);
  } else if (acc === 'crown') {
    cylM(h, hr * 0.68, hr * 0.72, 0.18, '#ffd24a', 0, hr * 0.98, 0, true, 10);
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.52;
      M3(h, new THREE.ConeGeometry(0.07, 0.18, 4), '#ffd24a', Math.sin(a) * hr * 0.62, hr * 1.14, Math.cos(a) * 0.5 * hr, true);
    }
  } else if (acc === 'beard') {
    const bd = sphM(h, 0.3, hair, 0, -hr * 0.64, hr * 0.6, false, 12, 8);
    bd.scale.set(1.18, 0.72, 0.55);
  } else if (acc === 'mustache') {
    for (const d of [-1, 1]) {
      const ms = sphM(h, 0.075, hair, d * 0.095, -hr * 0.33, hr * 0.93, false, 8, 6);
      ms.scale.set(1.25, 0.55, 0.5);
    }
  }
  if (c.type === 'alien') {
    for (const d of [-1, 1]) {
      cylM(h, 0.018, 0.022, 0.34, '#4d8c4d', d * hr * 0.36, hr * 1.18, 0, false, 6).rotation.z = d * -0.25;
      sphM(h, 0.075, '#ff5c8a', d * hr * 0.48, hr * 1.38, 0, true, 8, 6);
    }
  }

  /* speech bubble sprite (captured in exported video too) */
  const bdata = makeBubbleTexture();
  const bmat = new THREE.SpriteMaterial({ map: bdata.tex, transparent: true, depthTest: false, depthWrite: false });
  const bubble = new THREE.Sprite(bmat);
  bubble.position.set(0, 3.25 * k, 0);
  bubble.scale.set(2.7, 0.84, 1);
  bubble.renderOrder = 20;
  bubble.visible = false;
  g.add(bubble);
  u.bubble = bubble; u.bubbleData = bdata; u.bubbleText = '';

  /* realistic light and soft shadow on every body part */
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });

  g.userData.charId = c.id;
  return g;
}

/* Put a user-uploaded character picture on the stage as a cut-out standee */
function attachImage(blob, group, c) {
  if (!blob || !THREE.TextureLoader) return;
  const url = URL.createObjectURL(blob);
  new THREE.TextureLoader().load(url, tex => {
    URL.revokeObjectURL(url);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    const img = tex.image || {};
    const aspect = (img.width && img.height) ? img.width / img.height : 0.6;
    const k = baseScale(c) * (c.imageScale || 1);
    const h = 2.7 * k;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.02, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.userData.charImage = true;
    sp.scale.set(h * aspect, h, 1);
    sp.position.set(0, h / 2 + 0.01, 0);
    sp.renderOrder = 5;
    group.add(sp);
    group.userData.imageSprite = sp;
  }, undefined, () => {
    URL.revokeObjectURL(url);
    notify('Could not load this character image. Use a PNG or JPG file.');
  });
}

/* Import a .glb/.gltf model into a group */
function attachModel(blob, group, targetHeight, scaleMul, zOffset) {
  if (!blob || !THREE.GLTFLoader) return;
  const url = URL.createObjectURL(blob);
  const loader = new THREE.GLTFLoader();
  loader.load(url, gltf => {
    URL.revokeObjectURL(url);
    const obj = gltf.scene || (gltf.scenes && gltf.scenes[0]);
    if (!obj) return;
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3(); box.getSize(size);
    const sy = size.y > 0.0001 ? size.y : 1;
    obj.scale.setScalar((targetHeight / sy) * (scaleMul || 1));
    obj.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3(); box2.getCenter(center);
    obj.position.x -= center.x;
    obj.position.z -= center.z;
    obj.position.y -= box2.min.y;
    if (zOffset) obj.position.z += zOffset;
    group.add(obj);
    if (gltf.animations && gltf.animations.length) {
      const mixer = new THREE.AnimationMixer(obj);
      mixer.clipAction(gltf.animations[0]).play();
      group.userData.mixer = mixer;
    }
  }, undefined, () => {
    URL.revokeObjectURL(url);
    notify('Could not load this 3D model. Use a single-file .glb/.gltf without Draco compression.');
  });
}

function rebuildCast() {
  if (!castGroup) return;
  clearGroup(castGroup);
  const sc = currentScene();
  if (!sc) return;
  if (!sc.chars || !sc.chars.length) return;
  ci = clamp(ci, 0, sc.chars.length - 1);
  sc.chars.forEach(c => {
    const g = buildCharacter(c);
    castGroup.add(g);
    if (c.customModel) {
      g.userData.b.visible = false;
      attachModel(c.customModel, g, 2.65 * baseScale(c), c.modelScale || 1, 0);
    } else if (c.customImage) {
      g.userData.b.visible = false;
      attachImage(c.customImage, g, c);
    }
  });
}

/* ------------------------------------------------------------------ */
/* 3D background studio                                                */
/* ------------------------------------------------------------------ */
function addBox(g, w, h, d, color, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color));
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m;
}
function addCyl(g, rt, rb, h, color, x, y, z, rx, rz, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), lam(color));
  m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; g.add(m); return m;
}
function addSph(g, r, color, x, y, z, sx, sy, sz, ws, hs) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws || 12, hs || 8), lam(color));
  m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); g.add(m); return m;
}
function addCone(g, r, h, color, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), lam(color));
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m;
}
function addBasicBox(g, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bas(color)); m.position.set(x, y, z); g.add(m); return m;
}
function addBasicSph(g, r, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), bas(color)); m.position.set(x, y, z); g.add(m); return m;
}
function tree(x, z, s, kind) {
  s = s || 1;
  if (kind === 'palm') {
    addCyl(worldGroup, 0.1 * s, 0.17 * s, 3.2 * s, '#8a5a34', x, 1.6 * s, z, 0, 0.08, 8);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const leaf = addSph(worldGroup, 0.48 * s, '#2e9b57', x + Math.cos(a) * 0.72 * s, 3.28 * s, z + Math.sin(a) * 0.72 * s, 1.2, 0.16, 0.5, 8, 6);
      leaf.rotation.y = -a; leaf.rotation.z = 0.35;
    }
    return;
  }
  addCyl(worldGroup, 0.15 * s, 0.22 * s, 1.6 * s, '#7a5230', x, 0.8 * s, z, 0, 0, 8);
  addSph(worldGroup, 0.95 * s, '#2e8b47', x, 2.1 * s, z);
  addSph(worldGroup, 0.68 * s, '#37a85a', x + 0.55 * s, 2.55 * s, z - 0.1 * s);
  addSph(worldGroup, 0.62 * s, '#247a3c', x - 0.5 * s, 2.35 * s, z + 0.25 * s);
}
function bush(x, z, s, col) {
  s = s || 1;
  addSph(worldGroup, 0.55 * s, col || '#2f9a4a', x, 0.45 * s, z, 1.3, 0.8, 0.9);
  addSph(worldGroup, 0.42 * s, col || '#37ad55', x + 0.5 * s, 0.36 * s, z + 0.1 * s, 1.2, 0.8, 0.9);
}
function flower(x, z, col) {
  addCyl(worldGroup, 0.025, 0.03, 0.32, '#2f8a3d', x, 0.16, z, 0, 0, 5);
  addSph(worldGroup, 0.09, col || '#ff7fa8', x, 0.37, z, 1, 0.55, 1, 8, 6);
}
function bench(x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; worldGroup.add(g);
  addBox(g, 2.0, 0.12, 0.55, '#8a5a34', 0, 0.55, 0);
  addBox(g, 2.0, 0.48, 0.1, '#8a5a34', 0, 0.93, -0.26);
  for (const sx of [-0.8, 0.8]) addBox(g, 0.12, 0.55, 0.5, '#3a3a44', sx, 0.275, 0);
}
function table(x, z, s) {
  s = s || 1;
  addCyl(worldGroup, 0.62 * s, 0.62 * s, 0.1, '#b0784a', x, 0.82 * s, z, 0, 0, 14);
  addCyl(worldGroup, 0.1 * s, 0.1 * s, 0.8 * s, '#6b4226', x, 0.41 * s, z, 0, 0, 8);
  addCyl(worldGroup, 0.34 * s, 0.38 * s, 0.06, '#6b4226', x, 0.03, z, 0, 0, 10);
}
function chair(x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; worldGroup.add(g);
  addBox(g, 0.55, 0.09, 0.55, '#8a5a34', 0, 0.5, 0);
  addBox(g, 0.55, 0.55, 0.09, '#8a5a34', 0, 0.82, -0.25);
  for (const sx of [-0.22, 0.22]) for (const sz of [-0.22, 0.22]) addBox(g, 0.07, 0.5, 0.07, '#3a3a44', sx, 0.25, sz);
}
function desk(x, z, ry, monitor) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; worldGroup.add(g);
  addBox(g, 2.0, 0.1, 1.0, '#a9784f', 0, 0.8, 0);
  addBox(g, 0.1, 0.8, 0.9, '#6b4226', -0.9, 0.4, 0);
  addBox(g, 0.1, 0.8, 0.9, '#6b4226', 0.9, 0.4, 0);
  if (monitor) {
    addBox(g, 0.9, 0.56, 0.08, '#1c1c28', 0, 1.35, -0.2);
    addBasicBox(g, 0.8, 0.46, 0.02, '#66d9ff', 0, 1.35, -0.15);
    addBox(g, 0.12, 0.22, 0.12, '#1c1c28', 0, 0.95, -0.2);
    addBox(g, 0.6, 0.04, 0.2, '#d8d8e2', 0, 0.87, 0.22);
  }
}
function sofa(x, z, col) {
  const g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
  addBox(g, 3.0, 0.55, 1.2, col, 0, 0.42, 0);
  addBox(g, 3.0, 0.85, 0.28, col, 0, 0.92, -0.55);
  addBox(g, 0.3, 0.72, 1.2, col, -1.45, 0.55, 0);
  addBox(g, 0.3, 0.72, 1.2, col, 1.45, 0.55, 0);
  addBox(g, 1.3, 0.16, 0.9, '#e8d8e8', -0.7, 0.76, 0.05);
  addBox(g, 1.3, 0.16, 0.9, '#e8d8e8', 0.7, 0.76, 0.05);
}
function bed(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
  addBox(g, 3.0, 0.35, 4.0, '#6b4226', 0, 0.28, 0);
  addBox(g, 2.8, 0.3, 3.8, '#f4f0ff', 0, 0.58, 0);
  addBox(g, 2.85, 0.16, 2.2, '#7d6bff', 0, 0.78, 0.65);
  addBox(g, 1.4, 0.22, 0.6, '#ffffff', -0.6, 0.84, -1.45);
  addBox(g, 3.1, 1.4, 0.25, '#8a5a34', 0, 0.85, -2.05);
}
function lampPost(x, z, lit, col) {
  addCyl(worldGroup, 0.07, 0.1, 4.2, '#2f2f3a', x, 2.1, z, 0, 0, 8);
  addBox(worldGroup, 0.9, 0.08, 0.08, '#2f2f3a', x + 0.4, 4.2, z);
  if (lit) addBasicSph(worldGroup, 0.2, '#ffe28a', x + 0.8, 4.1, z);
  else addSph(worldGroup, 0.18, col || '#c9c9d2', x + 0.8, 4.1, z);
}
function house(x, z, w, h, d, col, roof, lit) {
  addBox(worldGroup, w, h, d, col, x, h / 2, z);
  const rm = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.55, 4), lam(roof));
  rm.position.set(x, h + h * 0.27, z); rm.rotation.y = Math.PI / 4; worldGroup.add(rm);
  addBox(worldGroup, 0.7, 1.35, 0.1, '#5a3420', x, 0.68, z + d / 2 + 0.04);
  addBasicBox(worldGroup, 0.75, 0.75, 0.08, lit ? '#ffe28a' : '#9fdcff', x - w * 0.28, h * 0.62, z + d / 2 + 0.04);
  addBasicBox(worldGroup, 0.75, 0.75, 0.08, lit ? '#ffe28a' : '#9fdcff', x + w * 0.28, h * 0.62, z + d / 2 + 0.04);
}
function building(x, z, w, h, d, col, lit, front) {
  addBox(worldGroup, w, h, d, col, x, h / 2, z);
  addBox(worldGroup, w * 0.7, 0.35, d * 0.7, '#4a4a55', x, h + 0.18, z);
  const zf = z + d / 2 + 0.04;
  const cols = Math.max(2, Math.floor(w / 1.1));
  const rows = Math.max(2, Math.floor(h / 1.3));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x - w * 0.36 + (c / (cols - 1)) * w * 0.72;
      const wy = 1.0 + r * (h - 1.6) / rows;
      const on = lit || ((r * 7 + c * 5) % 3 === 0);
      addBasicBox(worldGroup, w * 0.52 / cols, 0.55, 0.05, on ? '#ffe28a' : '#78b9e8', wx, wy, zf);
    }
  }
  if (front) addBox(worldGroup, w * 0.34, 1.25, 0.08, '#3a2a24', x, 0.65, zf + 0.01);
}
function car(x, z, col, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; worldGroup.add(g);
  addBox(g, 1.9, 0.55, 3.6, col, 0, 0.55, 0);
  addBox(g, 1.6, 0.52, 1.8, col, 0, 1.04, -0.15);
  addBasicBox(g, 1.44, 0.3, 0.06, '#a8e1ff', 0, 1.08, 0.78);
  addBasicBox(g, 1.44, 0.3, 0.06, '#a8e1ff', 0, 1.08, -1.08);
  for (const sx of [-0.98, 0.98]) for (const sz of [-1.12, 1.12]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 10), lam('#14141c'));
    wh.position.set(sx, 0.3, sz); wh.rotation.z = Math.PI / 2; g.add(wh);
  }
  addBasicBox(g, 0.28, 0.14, 0.06, '#fff2b0', -0.62, 0.62, 1.82);
  addBasicBox(g, 0.28, 0.14, 0.06, '#fff2b0', 0.62, 0.62, 1.82);
}
function rock(x, z, s, col) {
  const r = addSph(worldGroup, 0.6 * (s || 1), col || '#7a7a82', x, 0.32 * (s || 1), z, 1.2, 0.75, 1);
  r.rotation.y = x * 1.7;
}
function umbrella(x, z, col) {
  addCyl(worldGroup, 0.045, 0.05, 2.2, '#e8dcc0', x, 1.1, z, 0, 0.12, 8);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.5, 12), lam(col || '#ff6b9a'));
  top.position.set(x + 0.26, 2.35, z); top.rotation.z = -0.1; worldGroup.add(top);
}

const SKY_GRADIENT = {
  day: ['#2f7fd8', '#7cbcff', '#c9e6ff'],
  sunset: ['#2c2466', '#c56a86', '#ffb27a'],
  night: ['#03051a', '#0c1238', '#1c2557'],
  studio: ['#161226', '#2e2748', '#5a5478']
};
function setSky(col, light) {
  if (bgTexture) return;
  const pal = SKY_GRADIENT[light] || SKY_GRADIENT.day;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const ctx = cv.getContext('2d');
  const gr = ctx.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, pal[0]); gr.addColorStop(0.58, pal[1]); gr.addColorStop(1, pal[2]);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 512, 512);
  if (skyTexture) { try { skyTexture.dispose(); } catch (e) {} }
  skyTexture = new THREE.CanvasTexture(cv);
  skyTexture.encoding = THREE.sRGBEncoding;
  threeScene.background = skyTexture;
  threeScene.fog = new THREE.Fog(new THREE.Color(pal[2]), 34, 95);
}
function applyShadows() {
  if (!worldGroup) return;
  worldGroup.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry && o.geometry.parameters ? o.geometry.parameters : {};
    const huge = (p.width && p.width > 30) || (p.depth && p.depth > 30);
    o.receiveShadow = true;
    if (!huge) o.castShadow = true;
  });
}

function buildProcedural(bg, light) {
  const night = light === 'night';
  const sunset = light === 'sunset';
  const wall = BACKGROUNDS.find(b => b.id === bg) || BACKGROUNDS[7];
  const def = wall;
  let sky = def.sky;
  if (night) sky = '#0c1030';
  else if (sunset) sky = (bg === 'home' || bg === 'bedroom' || bg === 'classroom' || bg === 'office' || bg === 'restaurant') ? def.sky : '#ffae78';
  setSky(sky, light);

  const floor = (bg === 'park' || bg === 'school' || bg === 'village' || bg === 'road') ? '#63b357' : def.ground;
  addBox(worldGroup, 46, 0.2, 36, floor, 0, -0.1, 0);

  switch (bg) {
    case 'home': {
      addBox(worldGroup, 22, 8, 0.3, '#f0d3ac', 0, 4, -7.6);
      addBox(worldGroup, 0.3, 8, 13, '#e8c79c', -8.6, 4, -2);
      addBox(worldGroup, 0.3, 8, 13, '#e8c79c', 8.6, 4, -2);
      addBox(worldGroup, 5.2, 0.06, 3.4, '#c4667a', 0, 0.03, -1.2);
      addBasicBox(worldGroup, 3.2, 2.2, 0.06, night ? '#1c2b55' : '#a8e1ff', 3.2, 3.5, -7.4);
      addBox(worldGroup, 3.5, 0.14, 0.14, '#8a5a34', 3.2, 4.66, -7.35);
      addBox(worldGroup, 3.5, 0.14, 0.14, '#8a5a34', 3.2, 2.34, -7.35);
      addBox(worldGroup, 0.14, 2.4, 0.14, '#8a5a34', 1.56, 3.5, -7.35);
      addBox(worldGroup, 0.14, 2.4, 0.14, '#8a5a34', 4.84, 3.5, -7.35);
      sofa(-3.2, -4.9, '#b0486a');
      addBox(worldGroup, 2.7, 1.55, 0.14, '#1c1c28', 3.3, 1.3, -7.25);
      addBasicBox(worldGroup, 2.35, 1.2, 0.04, '#5ce1e6', 3.3, 1.3, -7.17);
      addBox(worldGroup, 2.7, 0.55, 0.6, '#5a3a2a', 3.3, 0.3, -6.95);
      table(0, -4.2, 0.9);
      addCyl(worldGroup, 0.06, 0.06, 2.3, '#33333c', 5.9, 1.15, -5.6, 0, 0, 8);
      addBasicSph(worldGroup, 0.28, '#ffe28a', 5.9, 2.35, -5.6);
      addCyl(worldGroup, 0.3, 0.24, 0.46, '#a0522d', -6.4, 0.23, -5.9, 0, 0, 8);
      addSph(worldGroup, 0.55, '#2e9b57', -6.4, 1.0, -5.9, 0.9, 1.3, 0.9);
      break;
    }
    case 'bedroom': {
      addBox(worldGroup, 20, 8, 0.3, '#e6c8d8', 0, 4, -7.6);
      addBox(worldGroup, 0.3, 8, 13, '#d9b8ca', -8, 4, -2);
      addBox(worldGroup, 0.3, 8, 13, '#d9b8ca', 8, 4, -2);
      addBox(worldGroup, 4.0, 0.06, 3.0, '#b58ad6', 1.2, 0.03, -0.6);
      bed(-3.0, -4.9);
      addBox(worldGroup, 1.8, 3.0, 1.2, '#8a5a34', 5.3, 1.5, -6.4);
      addBox(worldGroup, 0.06, 2.6, 0.9, '#6b4226', 4.37, 1.5, -6.4);
      addBasicBox(worldGroup, 1.9, 1.3, 0.06, night ? '#1c2b55' : '#a8e1ff', 1.5, 3.4, -7.4);
      addBox(worldGroup, 2.2, 0.12, 0.12, '#8a5a34', 1.5, 4.1, -7.35);
      addBox(worldGroup, 0.9, 0.7, 0.7, '#e8d8c8', 1.2, 0.35, -1.0);
      addBox(worldGroup, 1.0, 0.12, 1.8, '#7d6bff', 4.0, 0.03, -1.4);
      addCyl(worldGroup, 0.06, 0.06, 1.8, '#33333c', 4.1, 0.9, -5.2, 0, 0, 8);
      addBasicSph(worldGroup, 0.24, '#ffe28a', 4.1, 1.87, -5.2);
      break;
    }
    case 'school': {
      building(0, -9.5, 12, 5.2, 4.2, '#f0d9a8', false, true);
      addBox(worldGroup, 12.5, 0.45, 4.6, '#a34a3a', 0, 5.4, -9.5);
      addBasicBox(worldGroup, 3.0, 2.4, 0.06, '#a8e1ff', 0, 2.8, -7.34);
      addCyl(worldGroup, 0.05, 0.06, 5.6, '#d8d8e0', 0, 2.8, -4.6, 0, 0, 8);
      addBox(worldGroup, 1.5, 0.95, 0.05, '#2f9b57', 0.75, 4.9, -4.6);
      addBasicBox(worldGroup, 0.38, 0.38, 0.04, '#ffffff', 0.75, 4.9, -4.56);
      tree(-5.6, -4.8, 1.15); tree(5.8, -4.4, 1.05);
      bench(-3.6, -2.2, 0.1); bench(3.6, -2.2, -0.1);
      bush(-6.5, -2.5, 0.9); bush(6.4, -2.8, 0.9);
      addBox(worldGroup, 3.2, 0.06, 10, '#d9c8a8', 0, 0.02, -1.5);
      break;
    }
    case 'classroom': {
      addBox(worldGroup, 20, 8, 0.3, '#dfe8d8', 0, 4, -7.6);
      addBox(worldGroup, 0.3, 8, 13, '#cdd8c6', -8, 4, -2);
      addBox(worldGroup, 0.3, 8, 13, '#cdd8c6', 8, 4, -2);
      addBox(worldGroup, 6.2, 2.9, 0.12, '#1f5c45', 0, 3.4, -7.35);
      addBox(worldGroup, 6.5, 0.16, 0.2, '#8a5a34', 0, 4.92, -7.3);
      addBox(worldGroup, 6.5, 0.16, 0.2, '#8a5a34', 0, 1.88, -7.3);
      addBox(worldGroup, 4.6, 0.08, 0.04, '#f4f0ff', 0, 3.7, -7.28);
      addBox(worldGroup, 3.2, 0.08, 0.04, '#f4f0ff', -0.5, 3.3, -7.28);
      addBox(worldGroup, 2.4, 0.08, 0.04, '#f4f0ff', 0.8, 2.9, -7.28);
      addBasicBox(worldGroup, 2.8, 1.8, 0.06, night ? '#1c2b55' : '#a8e1ff', 6.2, 3.6, -7.4);
      addBox(worldGroup, 2.0, 0.1, 0.9, '#a9784f', 0, 0.82, -5.6);
      addBox(worldGroup, 0.12, 0.8, 0.8, '#6b4226', -0.9, 0.4, -5.6);
      addBox(worldGroup, 0.12, 0.8, 0.8, '#6b4226', 0.9, 0.4, -5.6);
      desk(-4.0, -3.1, 0); desk(4.0, -3.1, 3.14); desk(-4.0, -0.8, 0); desk(4.0, -0.8, 3.14);
      chair(-4.0, -2.2, 3.14); chair(4.0, -2.2, 0);
      break;
    }
    case 'office': {
      addBox(worldGroup, 20, 8, 0.3, '#cfd8e6', 0, 4, -7.6);
      addBox(worldGroup, 0.3, 8, 13, '#bcc8d8', -8, 4, -2);
      addBox(worldGroup, 0.3, 8, 13, '#bcc8d8', 8, 4, -2);
      addBox(worldGroup, 5.0, 0.06, 3.6, '#5c5680', 0, 0.03, -1.2);
      desk(-4.0, -4.6, 0, true);
      desk(4.0, -4.6, 0, true);
      chair(-4.0, -3.5, 0); chair(4.0, -3.5, 0);
      addBox(worldGroup, 2.2, 2.8, 1.0, '#7f8aa3', -7.0, 1.4, -6.8);
      addBox(worldGroup, 2.2, 2.8, 1.0, '#7f8aa3', 7.0, 1.4, -6.8);
      addBasicBox(worldGroup, 3.2, 2.2, 0.06, night ? '#1c2b55' : '#a8e1ff', 0, 3.8, -7.4);
      addBox(worldGroup, 3.5, 0.14, 0.14, '#6b6b7a', 0, 4.98, -7.35);
      addBox(worldGroup, 3.5, 0.14, 0.14, '#6b6b7a', 0, 2.62, -7.35);
      addCyl(worldGroup, 0.3, 0.24, 0.46, '#a0522d', -6.6, 0.23, -3.6, 0, 0, 8);
      addSph(worldGroup, 0.55, '#2e9b57', -6.6, 1.0, -3.6, 0.9, 1.3, 0.9);
      break;
    }
    case 'village': {
      addBox(worldGroup, 46, 0.2, 36, '#6bb35a', 0, -0.1, 0);
      house(-5.5, -7.4, 4.4, 2.7, 3.6, '#dcb98c', '#9c4b35', night);
      house(5.2, -8.2, 4.0, 2.6, 3.4, '#d8a878', '#8c3c2c', night);
      house(0, -10.4, 5.0, 3.0, 3.4, '#e6c79c', '#a8573c', night);
      tree(-8.2, -4.6, 1.25); tree(8.0, -5.0, 1.15); tree(-3.4, -5.6, 0.9);
      addCyl(worldGroup, 0.85, 0.95, 0.85, '#9a9aa2', 0, 0.42, -5.4, 0, 0, 12);
      addCyl(worldGroup, 0.62, 0.62, 0.86, '#3a3a44', 0, 0.43, -5.4, 0, 0, 12);
      addBasicSph(worldGroup, 0.3, '#4db8ff', 0, 0.62, -5.4);
      addCyl(worldGroup, 0.05, 0.05, 2.2, '#6b4226', -0.85, 1.5, -5.4, 0, 0, 6);
      addCyl(worldGroup, 0.05, 0.05, 2.2, '#6b4226', 0.85, 1.5, -5.4, 0, 0, 6);
      addCone(worldGroup, 1.4, 0.8, '#9c4b35', 0, 2.8, -5.4);
      for (let i = -3; i <= 3; i++) addBox(worldGroup, 0.1, 0.9, 0.1, '#8a5a34', i * 1.3 - 3.2, 0.45, -3.4);
      addBox(worldGroup, 8.0, 0.08, 0.08, '#8a5a34', 0.7, 0.75, -3.4);
      addSph(worldGroup, 2.4, '#6aa85a', -13, 1.1, -12, 2.0, 0.8, 1.2);
      addSph(worldGroup, 2.0, '#5e9c52', 13, 0.9, -13, 2.0, 0.8, 1.2);
      break;
    }
    case 'city': {
      addBox(worldGroup, 46, 0.2, 36, '#8a8a8f', 0, -0.1, 0);
      addBox(worldGroup, 46, 0.06, 8, '#3a3a44', 0, 0.02, -3.3);
      for (let i = -6; i < 7; i++) addBasicBox(worldGroup, 1.2, 0.04, 0.18, '#f0d36a', i * 3.0, 0.06, -3.3);
      building(-8.8, -9.5, 4.4, 8.0, 4.0, '#b86a7a', night, false);
      building(-4.2, -10.0, 4.0, 6.2, 4.0, '#6d9bc4', night, false);
      building(0.4, -9.8, 4.4, 9.0, 4.2, '#c9a35a', night, true);
      building(5.2, -10.2, 4.0, 7.0, 4.0, '#8e7cc3', night, false);
      building(9.6, -9.4, 4.2, 5.6, 4.0, '#c47b5a', night, false);
      building(-12.5, -4.0, 3.0, 6.0, 6.0, '#7c8fa8', night, false);
      building(12.4, -4.0, 3.0, 7.2, 6.0, '#b26a8a', night, false);
      car(-7.0, -3.0, '#e5484d', Math.PI / 2);
      car(6.5, -4.2, '#2f80ed', -Math.PI / 2);
      car(-1.5, -4.4, '#ffc83d', Math.PI / 2);
      lampPost(-5.8, -2.1, night); lampPost(5.8, -2.1, night);
      break;
    }
    case 'jungle': {
      addBox(worldGroup, 46, 0.2, 36, '#2f7d3a', 0, -0.1, 0);
      addBox(worldGroup, 8, 0.05, 16, '#2a9fd6', -10.5, 0.05, -4);
      for (const [x, z, s] of [[-7.2, -7.5, 1.5], [-4.0, -8.8, 1.7], [-0.8, -9.0, 1.5], [2.6, -8.6, 1.8], [6.2, -8.8, 1.6], [9.0, -7.0, 1.4], [-9.2, -4.0, 1.3], [9.4, -3.6, 1.4]]) tree(x, z, s);
      for (let i = 0; i < 7; i++) addCyl(worldGroup, 0.03, 0.03, 2.0, '#2e8b47', -5 + i * 1.7, 4.6, -8.0, 0, 0, 5);
      for (const [x, z] of [[-6, -3], [5.4, -2.4], [7.2, -5.2], [-7.8, -1.6]]) {
        for (let j = 0; j < 4; j++) {
          const leaf = addCone(worldGroup, 0.35, 1.8, '#1f7a3a', x + j * 0.35 - 0.5, 0.9, z + 0.2, j * 0.8);
          leaf.rotation.z = 0.5;
        }
      }
      rock(-4.8, -2.2, 1.0); rock(4.6, -5.8, 1.2); rock(2.0, -2.8, 0.7);
      bush(-6.6, -5.2, 1.1, '#1f8a3d'); bush(6.8, -2.6, 1.0, '#2a9a47');
      break;
    }
    case 'road': {
      addBox(worldGroup, 46, 0.2, 36, '#5d9b52', 0, -0.1, 0);
      addBox(worldGroup, 46, 0.08, 9, '#3b3b44', 0, 0.03, -1.6);
      for (let i = -7; i < 8; i++) addBasicBox(worldGroup, 1.4, 0.04, 0.16, '#f0d36a', i * 3.0, 0.08, -1.6);
      for (const x of [-9.5, -5.5, 5.5, 9.5]) tree(x, -7.0, 1.1);
      for (const x of [-8, 8]) tree(x, 3.2, 1.0);
      lampPost(-4.5, -5.6, night); lampPost(4.5, -5.6, night);
      car(-8.0, -3.2, '#e5484d', Math.PI / 2);
      car(7.5, 0.4, '#2f80ed', -Math.PI / 2);
      car(-1.5, 1.5, '#27ae60', Math.PI / 2);
      break;
    }
    case 'beach': {
      addBox(worldGroup, 46, 0.2, 36, '#f0d28a', 0, -0.1, 0);
      addBox(worldGroup, 46, 0.08, 16, '#2a9fd6', 0, 0.04, -15.5);
      addBasicBox(worldGroup, 46, 0.03, 0.5, '#d8f4ff', 0, 0.1, -7.6);
      addBasicBox(worldGroup, 46, 0.03, 0.25, '#bdeeff', 0, 0.1, -8.4);
      tree(-6.8, -4.8, 1.25, 'palm'); tree(6.4, -5.4, 1.1, 'palm');
      umbrella(-4.2, -2.4, '#ff6b9a');
      addSph(worldGroup, 0.22, '#ffffff', -3.6, 0.22, -2.0, 1, 1, 1, 10, 8);
      addSph(worldGroup, 0.22, '#ffc83d', -3.0, 0.22, -1.8, 1, 1, 1, 10, 8);
      addSph(worldGroup, 0.22, '#5ce1e6', -3.3, 0.22, -1.5, 1, 1, 1, 10, 8);
      if (!night) addBasicSph(worldGroup, 1.1, '#fff4b0', 8, 10, -24);
      addSph(worldGroup, 0.7, '#e8c48a', 4.8, 0.1, -2.2, 1.5, 0.4, 1);
      break;
    }
    case 'restaurant': {
      addBox(worldGroup, 20, 8, 0.3, '#4a2320', 0, 4, -7.6);
      addBox(worldGroup, 0.3, 8, 13, '#3e1d1b', -8, 4, -2);
      addBox(worldGroup, 0.3, 8, 13, '#3e1d1b', 8, 4, -2);
      addBox(worldGroup, 6.0, 0.06, 3.0, '#8a2d4a', 0, 0.03, -1.2);
      addBox(worldGroup, 10, 1.1, 1.4, '#8a5a34', 0, 0.55, -5.8);
      addBox(worldGroup, 10.2, 0.12, 1.5, '#d9b27a', 0, 1.14, -5.8);
      addBox(worldGroup, 6.0, 1.0, 0.12, '#1c1c28', 0, 3.3, -7.3);
      addBasicBox(worldGroup, 5.3, 0.7, 0.04, '#ffc83d', 0, 3.3, -7.23);
      for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) {
        addCyl(worldGroup, 0.025, 0.025, 1.1, '#2f2f3a', x, 5.0, -5.6, 0, 0, 5);
        addBasicSph(worldGroup, 0.2, '#ffe28a', x, 4.5, -5.6);
      }
      table(-3.8, -2.7, 1.0); table(3.8, -2.7, 1.0); table(0, -3.6, 1.0);
      chair(-5.1, -2.7, -Math.PI / 2); chair(-2.5, -2.7, Math.PI / 2);
      chair(2.5, -2.7, -Math.PI / 2); chair(5.1, -2.7, Math.PI / 2);
      break;
    }
    case 'night': {
      addBox(worldGroup, 46, 0.2, 36, '#1b3a2a', 0, -0.1, 0);
      const starGeo = new THREE.BufferGeometry();
      const sp = new Float32Array(180 * 3);
      for (let i = 0; i < 180; i++) { sp[i * 3] = (Math.random() - 0.5) * 44; sp[i * 3 + 1] = 6 + Math.random() * 12; sp[i * 3 + 2] = -6 - Math.random() * 22; }
      starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      worldGroup.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })));
      addBasicSph(worldGroup, 1.1, '#fff6c8', 6, 8.5, -12);
      house(-5.5, -7.8, 4.2, 2.7, 3.4, '#4a5a6a', '#2f3a4a', true);
      house(5.0, -8.6, 4.6, 3.0, 3.6, '#5a4a5a', '#3a2a3a', true);
      house(0, -10.6, 4.4, 2.6, 3.2, '#42505a', '#2a333a', true);
      tree(-8.2, -5.0, 1.2); tree(8.2, -5.4, 1.25); tree(-2.8, -6.0, 0.95);
      lampPost(-3.8, -4.0, true); lampPost(3.8, -4.0, true);
      addBox(worldGroup, 46, 0.05, 7, '#2a2a33', 0, 0.03, -3.6);
      car(-7.5, -3.2, '#7a2a35', Math.PI / 2);
      car(7.0, -4.0, '#2a4a7a', -Math.PI / 2);
      break;
    }
    case 'park':
    default: {
      addBox(worldGroup, 46, 0.2, 36, '#5cb85c', 0, -0.1, 0);
      addBox(worldGroup, 4.0, 0.05, 18, '#e7d3a8', 0, 0.03, -1.2);
      addSph(worldGroup, 3.2, '#5aa6a0', -8, 0.0, -8, 1.6, 0.12, 1.4, 18, 8);
      addCyl(worldGroup, 0.9, 1.0, 0.45, '#cfcfd6', 0, 0.22, -5.8, 0, 0, 14);
      addBasicSph(worldGroup, 0.78, '#6fd8ff', 0, 0.42, -5.8, 1, 0.35, 1);
      addCyl(worldGroup, 0.16, 0.2, 1.4, '#cfcfd6', 0, 0.9, -5.8, 0, 0, 10);
      addSph(worldGroup, 0.3, '#cfcfd6', 0, 1.65, -5.8, 1, 1, 1, 10, 8);
      tree(-6.4, -5.6, 1.25); tree(6.2, -5.2, 1.2); tree(-8.2, -2.4, 1.05); tree(8.0, -2.8, 1.1); tree(3.6, -8.6, 1.35); tree(-3.2, -8.8, 1.3);
      bench(-3.4, -2.6, 0.15); bench(3.4, -2.6, -0.15);
      for (const [x, z] of [[-5.2, -2.0], [-4.6, -1.5], [5.2, -2.0], [4.6, -1.5], [-2.5, -4.4], [2.5, -4.4]]) flower(x, z, ['#ff7fa8', '#ffd24a', '#fff', '#8b6cff'][Math.floor(Math.abs(x * 3 + z)) % 4]);
      bush(-7.0, -6.6, 1.0); bush(7.1, -6.3, 1.0);
      break;
    }
  }
}

function buildWeather(type) {
  weatherObj = null;
  if (!worldGroup || type === 'none') return;
  const isRain = type === 'rain';
  const N = isRain ? 520 : 360;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 28;
    pos[i * 3 + 1] = Math.random() * 12;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: isRain ? 0xbfe3ff : 0xffffff,
    size: isRain ? 0.07 : 0.13,
    transparent: true, opacity: isRain ? 0.72 : 0.92, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  worldGroup.add(pts);
  weatherObj = { type, pts, pos, geo };
}
function updateWeather(dt) {
  if (!weatherObj) return;
  const isRain = weatherObj.type === 'rain';
  const speed = isRain ? 13 : 2.2;
  const arr = weatherObj.pos;
  for (let i = 0; i < arr.length; i += 3) {
    arr[i + 1] -= speed * dt;
    if (!isRain) arr[i] += Math.sin((arr[i + 1] + i) * 1.3) * dt * 0.6;
    if (arr[i + 1] < 0) arr[i + 1] = isRain ? 11 : 12;
  }
  weatherObj.geo.attributes.position.needsUpdate = true;
}

function applyLighting(mode) {
  if (!hemiLight || !sunLight) return;
  const cfg = {
    day: { hs: 0xbfdcff, hg: 0x5c5142, hi: 0.4, sc: 0xffe8c4, si: 0.95, p: [7, 13, 9], fc: 0x9cbaff, fi: 0.18, fp: [-7, 6, 6], rc: 0xffe0b5, ri: 0.18, rp: [-3, 7, -9], exp: 0.82 },
    sunset: { hs: 0xffb87a, hg: 0x3a2236, hi: 0.46, sc: 0xff7a2e, si: 1.25, p: [-8, 5.5, 5], fc: 0x7d6cff, fi: 0.25, fp: [7, 5, 6], rc: 0xffc898, ri: 0.3, rp: [2, 6, -9], exp: 1.0 },
    night: { hs: 0x6e7dff, hg: 0x10102a, hi: 0.34, sc: 0x9fb4ff, si: 0.55, p: [-5, 10, -4], fc: 0x4254ff, fi: 0.18, fp: [6, 5, 7], rc: 0xffc070, ri: 0.32, rp: [3, 5, -8], exp: 1.1 },
    studio: { hs: 0xffffff, hg: 0x74748c, hi: 0.52, sc: 0xfff8ee, si: 0.95, p: [4, 10, 8], fc: 0xcfdcff, fi: 0.3, fp: [-7, 6, 5], rc: 0xffffff, ri: 0.32, rp: [-2, 7, -9], exp: 0.96 }
  }[mode] || {};
  hemiLight.color.set(cfg.hs || 0xdff0ff);
  hemiLight.groundColor.set(cfg.hg || 0x8a7a62);
  hemiLight.intensity = cfg.hi != null ? cfg.hi : 0.5;
  sunLight.color.set(cfg.sc || 0xffeccc);
  sunLight.intensity = cfg.si != null ? cfg.si : 1.05;
  const p = cfg.p || [7, 13, 9];
  sunLight.position.set(p[0], p[1], p[2]);
  if (fillLight) { fillLight.color.set(cfg.fc || 0xa9c6ff); fillLight.intensity = cfg.fi != null ? cfg.fi : 0.22; const fp = cfg.fp || [-7, 6, 6]; fillLight.position.set(fp[0], fp[1], fp[2]); }
  if (rimLight) { rimLight.color.set(cfg.rc || 0xffe4bd); rimLight.intensity = cfg.ri != null ? cfg.ri : 0.2; const rp = cfg.rp || [-3, 7, -9]; rimLight.position.set(rp[0], rp[1], rp[2]); }
  if (renderer) renderer.toneMappingExposure = cfg.exp || 0.95;
  if (sunLight.shadow) {
    const size = exporting ? 2048 : 1024;
    if (sunLight.shadow.mapSize.x !== size) {
      sunLight.shadow.mapSize.set(size, size);
      if (sunLight.shadow.map) { try { sunLight.shadow.map.dispose(); } catch (e) {} sunLight.shadow.map = null; }
    }
  }
}

function rebuildWorld() {
  if (!worldGroup) return;
  clearGroup(worldGroup);
  weatherObj = null;
  if (bgTexture) { try { bgTexture.dispose(); } catch (e) {} bgTexture = null; }
  const sc = currentScene();
  if (!sc) return;
  const info = BACKGROUNDS.find(b => b.id === sc.bg) || BACKGROUNDS[7];
  const light = sc.lighting || info.light || 'day';
  applyLighting(light);

  if (sc.bgImage) {
    if (skyTexture) { try { skyTexture.dispose(); } catch (e) {} skyTexture = null; }
    threeScene.fog = null;
    threeScene.background = new THREE.Color(light === 'night' ? '#0c1030' : '#8fd3ff');
    const url = URL.createObjectURL(sc.bgImage);
    new THREE.TextureLoader().load(url, tex => {
      URL.revokeObjectURL(url);
      if (currentScene() !== sc) { try { tex.dispose(); } catch (e) {} return; }
      tex.encoding = THREE.sRGBEncoding;
      if (bgTexture) { try { bgTexture.dispose(); } catch (e) {} }
      bgTexture = tex;
      threeScene.background = tex;
    }, undefined, () => { URL.revokeObjectURL(url); });
  } else {
    buildProcedural(sc.bg, light);
  }

  applyShadows();
  if (sc.bgModel) attachModel(sc.bgModel, worldGroup, 7.5, 1, -8.5);
  buildWeather(sc.weather || 'none');
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */
function getSceneCamera(sc, t) {
  const base = sc.cam || DEFAULT_CAM;
  const keys = sc.camKeys;
  if (keys && keys.length) {
    const sorted = keys.slice().sort((a, b) => a.t - b.t);
    if (t <= sorted[0].t) return Object.assign({}, base, sorted[0]);
    const last = sorted[sorted.length - 1];
    if (t >= last.t) return Object.assign({}, base, last);
    let i = 0;
    while (i < sorted.length - 1 && sorted[i + 1].t <= t) i++;
    const a = sorted[i], b = sorted[i + 1];
    const f = (t - a.t) / Math.max(0.0001, b.t - a.t);
    return {
      yaw: lerp(a.yaw != null ? a.yaw : base.yaw, b.yaw != null ? b.yaw : base.yaw, f),
      pitch: lerp(a.pitch != null ? a.pitch : base.pitch, b.pitch != null ? b.pitch : base.pitch, f),
      zoom: lerp(a.zoom != null ? a.zoom : base.zoom, b.zoom != null ? b.zoom : base.zoom, f),
      tx: lerp(a.tx != null ? a.tx : base.tx, b.tx != null ? b.tx : base.tx, f),
      ty: lerp(a.ty != null ? a.ty : base.ty, b.ty != null ? b.ty : base.ty, f),
      tz: lerp(a.tz != null ? a.tz : base.tz, b.tz != null ? b.tz : base.tz, f)
    };
  }
  return base;
}
function updateCamera() {
  const sc = currentScene();
  if (!sc || !cam3d) return;
  const c = getSceneCamera(sc, T);
  const target = new THREE.Vector3(c.tx || 0, c.ty != null ? c.ty : 1.35, c.tz || 0);
  const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
  cam3d.position.set(
    target.x + Math.sin(c.yaw) * cp * c.zoom,
    target.y + sp * c.zoom,
    target.z + Math.cos(c.yaw) * cp * c.zoom
  );
  cam3d.lookAt(target);
}

/* ------------------------------------------------------------------ */
/* Animation & lip sync                                                */
/* ------------------------------------------------------------------ */
function analyserLevel(an) {
  an.getByteTimeDomainData(lipData);
  let sum = 0;
  for (let i = 0; i < lipData.length; i += 2) {
    const v = (lipData[i] - 128) / 128;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / (lipData.length / 2));
  return clamp(rms * 4.2, 0, 1);
}

function poseCharacter(g, c, t, idx) {
  const u = g.userData;
  if (!u || !u.b) return;
  const keys = (c.keys && c.keys.length) ? c.keys : [{ t: 0, x: 0, z: 0, a: 'idle' }];
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const p = keys[i], n = keys[i + 1] || p;
  const span = n.t - p.t;
  const f = span > 0.0001 ? clamp((t - p.t) / span, 0, 1) : 0;
  const px = p.x || 0, pz = p.z || 0, nx = n.x != null ? n.x : px, nz = n.z != null ? n.z : pz;
  g.position.set(lerp(px, nx, f), 0, lerp(pz, nz, f));
  let a = p.a || 'idle';
  let rot = typeof p.rot === 'number' ? p.rot : 0;
  const dx = nx - px, dz = nz - pz;
  if ((a === 'walk' || a === 'run') && Math.abs(dx) + Math.abs(dz) > 0.05) rot = Math.atan2(dx, dz);
  g.rotation.y = rot;

  const w = t + idx * 0.37;
  const s1 = Math.sin(w * 7), s3 = Math.sin(w * 3.2);
  const b = u.b, h = u.head;

  /* reset each frame */
  b.position.set(0, 0, 0); b.rotation.set(0, 0, 0);
  if (h) h.rotation.set(0, 0, 0);
  if (u.armL) u.armL.rotation.set(0, 0, -0.1);
  if (u.armR) u.armR.rotation.set(0, 0, 0.1);
  if (u.legL) u.legL.rotation.set(0, 0, 0);
  if (u.legR) u.legR.rotation.set(0, 0, 0);

  /* find dialogue bubble line active at this time */
  let say = '';
  for (let j = keys.length - 1; j >= 0; j--) {
    const kk = keys[j];
    if (kk.say && t >= kk.t - 0.001 && t <= kk.t + (kk.sayDur || 3.2)) { say = kk.say; break; }
  }
  updateBubble(u, say);

  /* automatic lip sync (analyser during playback, stored envelope otherwise) */
  let lip = 0;
  if (c.voice && !badAudio.has(c.voice)) {
    const start = c.voiceStart || 0;
    const info = envCache.get(c.voice);
    const an = playingAnalysers.get(c.id);
    const dur = info ? info.dur : (an ? 999 : 0);
    if (t >= start - 0.03 && t <= start + dur + 0.03 && dur > 0) {
      if (an && playing) lip = analyserLevel(an);
      else if (info) {
        const ix = clamp(Math.floor((t - start) * ENV_FPS), 0, info.env.length - 1);
        lip = info.env[ix] || 0;
      }
    }
  }
  if (say && !c.voice) lip = Math.max(lip, 0.22 + 0.24 * Math.abs(Math.sin(w * 15 + idx)));
  u.lip = Math.max(lip, (u.lip || 0) * 0.42);
  const L = u.lip;
  const talking = !!say || L > 0.045 || a === 'talk';

  /* body animation */
  if (a === 'idle') {
    b.position.y = s3 * 0.012;
    if (h) { h.rotation.y = s3 * 0.07; h.rotation.x = s3 * 0.02; }
    if (u.armL) u.armL.rotation.x = s3 * 0.05;
    if (u.armR) u.armR.rotation.x = -s3 * 0.05;
  } else if (a === 'stand') {
    if (u.armL) u.armL.rotation.z = -0.14;
    if (u.armR) u.armR.rotation.z = 0.14;
  } else if (a === 'walk') {
    const amp = 0.6;
    if (u.legL) u.legL.rotation.x = s1 * amp;
    if (u.legR) u.legR.rotation.x = -s1 * amp;
    if (u.armL) u.armL.rotation.x = -s1 * amp * 0.85;
    if (u.armR) u.armR.rotation.x = s1 * amp * 0.85;
    b.position.y = Math.abs(s1) * 0.035; b.rotation.z = s1 * 0.02;
  } else if (a === 'run') {
    const amp = 1.0;
    if (u.legL) u.legL.rotation.x = s1 * amp;
    if (u.legR) u.legR.rotation.x = -s1 * amp;
    if (u.armL) u.armL.rotation.x = -s1 * amp * 0.95;
    if (u.armR) u.armR.rotation.x = s1 * amp * 0.95;
    b.position.y = Math.abs(Math.sin(w * 14)) * 0.07; b.rotation.x = 0.12;
  } else if (a === 'sit') {
    b.position.y = -0.4;
    if (u.legL) u.legL.rotation.x = -1.5;
    if (u.legR) u.legR.rotation.x = -1.5;
    if (u.armL) { u.armL.rotation.x = -0.55; u.armL.rotation.z = -0.05; }
    if (u.armR) { u.armR.rotation.x = -0.55; u.armR.rotation.z = 0.05; }
    if (h) h.rotation.x = 0.03;
  } else if (a === 'dance') {
    const ds = Math.sin(w * 8);
    b.position.y = Math.abs(ds) * 0.16; b.rotation.z = ds * 0.14; b.rotation.y = ds * 0.12;
    if (u.armL) { u.armL.rotation.z = -2.25 + ds * 0.35; u.armL.rotation.x = -0.3; }
    if (u.armR) { u.armR.rotation.z = 2.25 + ds * 0.35; u.armR.rotation.x = -0.3; }
    if (u.legL) u.legL.rotation.x = ds * 0.28;
    if (u.legR) u.legR.rotation.x = -ds * 0.28;
    if (h) h.rotation.z = -ds * 0.1;
  } else if (a === 'talk') {
    if (u.armR) { u.armR.rotation.x = -0.7 - Math.max(0, Math.sin(w * 3)) * 0.55; u.armR.rotation.z = 0.25; }
    if (u.armL) { u.armL.rotation.x = -0.35 - Math.max(0, Math.sin(w * 2.4 + 1)) * 0.4; u.armL.rotation.z = -0.2; }
    if (h) { h.rotation.y = Math.sin(w * 2) * 0.2; h.rotation.x = Math.sin(w * 4) * 0.05; }
  } else if (a === 'laugh') {
    b.position.y = Math.abs(Math.sin(w * 16)) * 0.06;
    if (h) { h.rotation.x = -0.24; h.rotation.z = Math.sin(w * 16) * 0.04; }
    if (u.armL) { u.armL.rotation.x = -0.85; u.armL.rotation.z = 0.2; }
    if (u.armR) { u.armR.rotation.x = -0.85; u.armR.rotation.z = -0.2; }
  } else if (a === 'cry') {
    if (h) { h.rotation.x = 0.34; h.rotation.z = Math.sin(w * 5) * 0.05; }
    if (u.armL) { u.armL.rotation.x = -2.25; u.armL.rotation.z = 0.35; }
    if (u.armR) { u.armR.rotation.x = -2.25; u.armR.rotation.z = -0.35; }
    b.position.y = Math.sin(w * 10) * 0.015;
  } else if (a === 'wave') {
    if (u.armR) { u.armR.rotation.z = 2.45 + Math.sin(w * 11) * 0.35; u.armR.rotation.x = -0.25; }
    if (h) h.rotation.z = -0.08;
    b.position.y = Math.abs(s1) * 0.025;
  } else if (a === 'nod') {
    if (h) h.rotation.x = Math.sin(w * 8) * 0.28;
  } else if (a === 'jump') {
    b.position.y = Math.abs(Math.sin(w * 6)) * 0.38;
    if (u.armL) u.armL.rotation.z = -1.2;
    if (u.armR) u.armR.rotation.z = 1.2;
    if (u.legL) u.legL.rotation.x = -0.25;
    if (u.legR) u.legR.rotation.x = 0.25;
  } else if (a === 'point') {
    if (u.armR) { u.armR.rotation.x = -1.5; u.armR.rotation.z = 0.06; }
    if (h) h.rotation.y = -0.15;
    b.position.y = s3 * 0.01;
  } else if (a === 'clap') {
    const cp = Math.abs(Math.sin(w * 14));
    if (u.armL) { u.armL.rotation.x = -1.35; u.armL.rotation.z = 0.55 - cp * 0.35; }
    if (u.armR) { u.armR.rotation.x = -1.35; u.armR.rotation.z = -0.55 + cp * 0.35; }
    if (h) h.rotation.x = Math.sin(w * 14) * 0.03;
  }

  /* talking gestures when a dialogue line is active */
  if (say && (a === 'idle' || a === 'stand')) {
    if (u.armR) u.armR.rotation.x = -0.45 - Math.max(0, Math.sin(w * 3)) * 0.35;
    if (u.armL) u.armL.rotation.x = -0.2;
    if (h) h.rotation.y = Math.sin(w * 2) * 0.12;
  }

  /* face */
  if (u.mouth) {
    let my = (u.mouthBaseY || 0.28) + L * 1.65;
    let mx = u.mouthBaseX || 1.25;
    if (a === 'laugh' || say) my = Math.max(my, a === 'laugh' ? 1.15 : 0.5);
    if (a === 'cry') { my = 0.32; mx = 0.85; u.mouth.rotation.z = 0.18; }
    else u.mouth.rotation.z = 0;
    u.mouth.scale.set(mx * (1 + L * 0.12), my, u.mouthBaseZ || 0.55);
  }
  let squint = 1;
  if (a === 'laugh') squint = 0.46;
  else if (a === 'cry') squint = 0.72;
  const blink = Math.sin(w * 1.7 + idx * 2.1) > 0.988;
  if (blink) squint *= 0.16;
  const es = u.eyeBase || 1;
  if (u.eyeL) u.eyeL.scale.set(es, es * squint, es);
  if (u.eyeR) u.eyeR.scale.set(es, es * squint, es);
  if (u.browL) { u.browL.rotation.z = 0; u.browL.position.y = u.browBaseY; }
  if (u.browR) { u.browR.rotation.z = 0; u.browR.position.y = u.browBaseY; }
  if (a === 'cry') {
    if (u.browL) u.browL.rotation.z = -0.42;
    if (u.browR) u.browR.rotation.z = 0.42;
  } else if (a === 'laugh' || say) {
    if (u.browL) u.browL.position.y = u.browBaseY + 0.035;
    if (u.browR) u.browR.position.y = u.browBaseY + 0.035;
  }
  if (u.tearL) u.tearL.visible = a === 'cry';
  if (u.tearR) u.tearR.visible = a === 'cry';
}

function poseAll(dt) {
  const sc = currentScene();
  if (!sc || !castGroup) return;
  if (!sc.chars) return;
  sc.chars.forEach((c, idx) => {
    const g = castGroup.children[idx];
    if (!g) return;
    poseCharacter(g, c, T, idx);
    if (g.userData.mixer) { try { g.userData.mixer.update(dt); } catch (e) {} }
  });
}

/* ------------------------------------------------------------------ */
/* Fade transitions                                                    */
/* ------------------------------------------------------------------ */
function updateFade() {
  if (!fadeMat) return;
  const sc = currentScene();
  let op = 0;
  if (sc && (playingAll || exporting)) {
    const kind = sc.transition || 'cut';
    if (kind !== 'cut') {
      const d = 0.35;
      op = Math.max(1 - T / d, 1 - ((sc.dur || 8) - T) / d);
      op = clamp(op, 0, 1);
      if (kind === 'flash') fadeMat.color.set(0xffffff);
      else fadeMat.color.set(0x000000);
    }
  }
  fadeMat.opacity = op;
  if (fadeMesh) fadeMesh.visible = op > 0.002;
}

/* ------------------------------------------------------------------ */
/* Audio engine                                                        */
/* ------------------------------------------------------------------ */
function initAudio() {
  if (AC) return AC;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) { notify('Audio is not supported on this device.'); return null; }
  AC = new Ctx();
  master = AC.createGain();
  master.gain.value = 1;
  master.connect(AC.destination);
  dest = AC.createMediaStreamDestination();
  master.connect(dest);
  const len = Math.floor(AC.sampleRate);
  noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return AC;
}

async function decodeBlob(blob) {
  if (!blob) return null;
  const hit = bufCache.get(blob);
  if (hit) return hit;
  if (badAudio.has(blob)) return null;
  initAudio();
  if (!AC) return null;
  try {
    const ab = await blob.arrayBuffer();
    let buf;
    try { buf = await AC.decodeAudioData(ab.slice(0)); }
    catch (e) {
      buf = await new Promise((res, rej) => {
        try {
          const p = AC.decodeAudioData(ab.slice(0), res, rej);
          if (p && p.catch) p.catch(rej);
        } catch (err) { rej(err); }
      });
    }
    if (!buf) throw new Error('empty');
    bufCache.set(blob, buf);
    return buf;
  } catch (e) {
    badAudio.add(blob);
    return null;
  }
}

function computeEnvelope(buf) {
  const fps = ENV_FPS;
  const n = Math.max(1, Math.ceil(buf.duration * fps));
  const env = new Float32Array(n);
  const sr = buf.sampleRate;
  const c0 = buf.getChannelData(0);
  const c1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : c0;
  const win = Math.max(1, Math.floor(sr / fps));
  let max = 0.0001;
  for (let i = 0; i < n; i++) {
    const start = i * win;
    const end = Math.min(c0.length, start + win);
    let sum = 0, cnt = 0;
    for (let j = start; j < end; j += 4) {
      const v = (c0[j] + (c1[j] || 0)) * 0.5;
      sum += v * v; cnt++;
    }
    const rms = Math.sqrt(sum / Math.max(1, cnt));
    env[i] = rms;
    if (rms > max) max = rms;
  }
  const k = 1 / (max * 0.92);
  for (let i = 0; i < n; i++) env[i] = Math.pow(clamp(env[i] * k, 0, 1), 0.62);
  return { env, dur: buf.duration };
}

async function ensureEnvelope(c) {
  if (!c || !c.voice) return null;
  if (envCache.has(c.voice)) return envCache.get(c.voice);
  if (badAudio.has(c.voice)) return null;
  const buf = await decodeBlob(c.voice);
  if (!buf) return null;
  const info = computeEnvelope(buf);
  envCache.set(c.voice, info);
  return info;
}

async function prepareAudio(project) {
  if (!project || !initAudio()) return;
  try { if (AC.state === 'suspended') await AC.resume(); } catch (e) {}
  for (const sc of (project.scenes || [])) {
    for (const c of (sc.chars || [])) {
      if (c.voice) {
        const buf = await decodeBlob(c.voice);
        if (buf) await ensureEnvelope(c);
      }
    }
    for (const sfx of (sc.sfx || [])) {
      if (sfx.blob) await decodeBlob(sfx.blob);
    }
  }
  if (project.music) await decodeBlob(project.music);
}

function stopSceneAudio() {
  sceneNodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
  sceneNodes = [];
  playingAnalysers.forEach(an => { try { an.disconnect(); } catch (e) {} });
  playingAnalysers = new Map();
}
function stopAllAudio() {
  stopSceneAudio();
  if (musicSrc) { try { musicSrc.stop(); } catch (e) {} try { musicSrc.disconnect(); } catch (e) {} musicSrc = null; }
  if (musicGainNode) { try { musicGainNode.disconnect(); } catch (e) {} musicGainNode = null; }
}

function startMusic(offset) {
  if (!P || !P.music || !AC) return;
  const buf = bufCache.get(P.music);
  if (!buf) return;
  try {
    musicSrc = AC.createBufferSource();
    musicSrc.buffer = buf;
    musicSrc.loop = true;
    musicGainNode = AC.createGain();
    musicGainNode.gain.value = P.musicVol != null ? P.musicVol : 0.35;
    musicSrc.connect(musicGainNode);
    musicGainNode.connect(master);
    const off = (offset || 0) % Math.max(0.1, buf.duration);
    musicSrc.start(0, off);
  } catch (e) {}
}

function scheduleVoice(c, when, T0) {
  if (!c.voice || !AC) return;
  const buf = bufCache.get(c.voice);
  if (!buf) return;
  const start = c.voiceStart || 0;
  const offset = T0 - start;
  if (offset >= buf.duration) return;
  try {
    const src = AC.createBufferSource();
    src.buffer = buf;
    const gain = AC.createGain();
    gain.gain.value = c.voiceVol != null ? c.voiceVol : 1;
    const an = AC.createAnalyser();
    an.fftSize = 512;
    an.smoothingTimeConstant = 0.55;
    src.connect(gain); gain.connect(an); an.connect(master);
    playingAnalysers.set(c.id, an);
    if (offset >= 0) src.start(when, offset);
    else src.start(when + (-offset), 0);
    sceneNodes.push(src);
  } catch (e) {}
}

function builtPlaySfx(id, when) {
  if (!AC) return;
  const t = when;
  try {
    if (id === 'whoosh') {
      const src = AC.createBufferSource(); src.buffer = noiseBuf;
      const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(450, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.18); f.frequency.exponentialRampToValueAtTime(500, t + 0.42); f.Q.value = 1.1;
      const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + 0.5); sceneNodes.push(src);
    } else if (id === 'boom') {
      const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.5);
      const g = AC.createGain(); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.6); sceneNodes.push(o);
      const n = AC.createBufferSource(); n.buffer = noiseBuf; const ng = AC.createGain(); ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.2); n.connect(ng); ng.connect(master); n.start(t); n.stop(t + 0.22); sceneNodes.push(n);
    } else if (id === 'ding') {
      [1175, 1760, 2349].forEach((fq, i) => {
        const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = fq;
        const g = AC.createGain(); g.gain.setValueAtTime(0.28 / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.8); sceneNodes.push(o);
      });
    } else if (id === 'boing') {
      const o = AC.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.12); o.frequency.exponentialRampToValueAtTime(210, t + 0.4);
      const g = AC.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.5); sceneNodes.push(o);
    } else if (id === 'clap') {
      [0, 0.07, 0.14].forEach((d, i) => {
        const n = AC.createBufferSource(); n.buffer = noiseBuf;
        const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 1.2;
        const g = AC.createGain(); g.gain.setValueAtTime(0.42 / (i + 1), t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.08);
        n.connect(f); f.connect(g); g.connect(master); n.start(t + d); n.stop(t + d + 0.1); sceneNodes.push(n);
      });
    } else if (id === 'sparkle') {
      [2093, 2637, 3136, 4186].forEach((fq, i) => {
        const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = fq;
        const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.055); g.gain.linearRampToValueAtTime(0.2, t + i * 0.055 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.4);
        o.connect(g); g.connect(master); const tt = t + i * 0.055; o.start(tt); o.stop(tt + 0.45); sceneNodes.push(o);
      });
    } else if (id === 'drum') {
      const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
      const g = AC.createGain(); g.gain.setValueAtTime(0.75, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.3); sceneNodes.push(o);
    } else { /* pop */
      const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(780, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.13);
      const g = AC.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.18); sceneNodes.push(o);
    }
  } catch (e) {}
}

function startSceneAudio(sc, T0) {
  if (!sc || !AC) return;
  const now = AC.currentTime;
  playingAnalysers = new Map();
  for (const c of (sc.chars || [])) scheduleVoice(c, now, T0);
  for (const sfx of (sc.sfx || [])) {
    const at = sfx.t || 0;
    if (at < T0 - 0.02) continue;
    const when = now + Math.max(0, at - T0);
    if (sfx.blob) {
      const buf = bufCache.get(sfx.blob);
      if (buf) {
        try {
          const src = AC.createBufferSource(); src.buffer = buf;
          const g = AC.createGain(); g.gain.value = sfx.vol != null ? sfx.vol : 0.8;
          src.connect(g); g.connect(master); src.start(when); sceneNodes.push(src);
        } catch (e) {}
      }
    } else {
      builtPlaySfx(sfx.id || 'pop', when);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Playback                                                            */
/* ------------------------------------------------------------------ */
function beginPlayback(all) {
  if (!P || !AC) return;
  stopAllAudio();
  if (all) { si = 0; T = 0; playingAll = true; }
  else { playingAll = false; const sc = currentScene(); if (!sc) return; if (T >= (sc.dur || 8) - 0.02) T = 0; }
  t0 = AC.currentTime - T;
  startMusic(all ? 0 : T);
  startSceneAudio(currentScene(), T);
  playing = true;
  updateTransportUI();
  if (window.onTransport) window.onTransport();
}

async function startPlayback(all) {
  if (!P || exporting || preparing) return;
  const sc = currentScene();
  if (!sc) return;
  preparing = true;
  try {
    initAudio();
    if (AC && AC.state === 'suspended') { try { await AC.resume(); } catch (e) {} }
    if (all) { si = 0; T = 0; ci = Math.min(ci, (P.scenes[0].chars || []).length - 1); rebuildWorld(); rebuildCast(); updateTransportUI(); if (window.onSceneChanged) window.onSceneChanged(); }
    await prepareAudio(P);
    beginPlayback(all);
    if (all) notify('Previewing all scenes');
  } catch (e) {
    notify('Could not start playback.');
  } finally {
    preparing = false;
  }
}

function stopPlayback() {
  if (exporting) return;
  playing = false; playingAll = false;
  stopAllAudio();
  updateTransportUI();
  if (window.onTransport) window.onTransport();
}

/* Jump to a scene (used by UI) */
function loadScene(index) {
  if (!P || exporting) return;
  if (playing) stopPlayback();
  si = clamp(index, 0, P.scenes.length - 1);
  T = 0; ci = 0;
  rebuildWorld();
  rebuildCast();
  applyViewportSize();
  updateTransportUI();
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */
function pickMime() {
  if (!window.MediaRecorder) return '';
  const list = [
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  for (const m of list) {
    try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {}
  }
  return '';
}
// MediaRecorder.isTypeSupported() can say true while the constructor still fails.
// Try real recorders in order and return the first one that constructs.
function createRecorderForStream(stream, bitrate) {
  if (!window.MediaRecorder) return null;
  const list = [
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  for (const m of list) {
    try {
      const rec = new MediaRecorder(stream, { mimeType: m, videoBitsPerSecond: bitrate });
      return { rec, mime: rec.mimeType || m };
    } catch (e) { /* try the next one */ }
  }
  try {
    const rec = new MediaRecorder(stream, { videoBitsPerSecond: bitrate });
    return { rec, mime: rec.mimeType || 'video/webm' };
  } catch (e) { return null; }
}
function canExport4k() {
  try {
    const gl = renderer.getContext();
    const rb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    return rb >= 4096 && vp && vp[0] >= 2160 && vp[1] >= 2160;
  } catch (e) { return false; }
}
function setExportStatus(text, pct) {
  const m = document.getElementById('exportMsg'); if (m) m.textContent = text || '';
  if (pct != null) { const b = document.getElementById('exportBar'); if (b) b.style.width = clamp(pct, 0, 100) + '%'; }
}
function projectDuration() {
  if (!P || !P.scenes) return 0;
  return P.scenes.reduce((a, s) => a + (s.dur || 8), 0);
}
function updateExportProgress() {
  if (!exporting || !P) return;
  let done = 0;
  for (let i = 0; i < si; i++) done += (P.scenes[i].dur || 8);
  done += T;
  const total = Math.max(0.1, projectDuration());
  const pct = clamp(done / total * 100, 0, 100);
  setExportStatus('Recording video... ' + Math.round(pct) + '%  (keep the app open)', pct);
}

function cleanupExport() {
  exporting = false;
  mediaRecorder = null;
  recParts = [];
  const badge = document.getElementById('recordBadge'); if (badge) badge.hidden = true;
  applyViewportSize();
  if (window.onTransport) window.onTransport();
}

async function finishExport() {
  if (!exporting) return;
  playing = false; playingAll = false;
  stopAllAudio();
  updateTransportUI();
  setExportStatus('Finishing video...', 100);
  const mr = mediaRecorder;
  if (mr && mr.state !== 'inactive') {
    setTimeout(() => { try { mr.stop(); } catch (e) { cleanupExport(); } }, 250);
  } else {
    cleanupExport();
  }
}

async function startExport(quality) {
  if (!P || exporting) return;
  if (!window.MediaRecorder) { notify('Video export is not supported in this browser.'); setExportStatus('Video export is not supported on this device.', 0); return; }
  if (playing) stopPlayback();
  quality = Number(quality) || 720;
  if (quality === 2160 && !canExport4k()) {
    notify('4K is not supported on this device. Use 1080p.');
    setExportStatus('4K is not supported by this device. Choose 1080p or 720p.', 0);
    return;
  }
  const sc = currentScene();
  if (!sc) return;
  if (!window.MediaRecorder) { notify('MediaRecorder is not available on this device.'); setExportStatus('Video recording is not available on this device.', 0); return; }

  initAudio();
  if (AC && AC.state === 'suspended') { try { await AC.resume(); } catch (e) {} }
  setExportStatus('Preparing audio and scenes...', 0);
  await prepareAudio(P);

  // Start from the first scene
  si = 0; T = 0; ci = 0;
  rebuildWorld(); rebuildCast();
  if (window.onSceneChanged) window.onSceneChanged();
  updateTransportUI();

  exportQuality = quality;
  exporting = true;
  applyLighting(currentScene() ? (currentScene().lighting || 'day') : 'day');
  applyViewportSize();
  const total = projectDuration();
  setExportStatus('Recording video... 0%  (keep the app open)', 0);

  try {
    const stream = renderer.domElement.captureStream(30);
    const at = dest && dest.stream ? dest.stream.getAudioTracks() : [];
    at.forEach(track => stream.addTrack(track));
    const bitrate = quality >= 2160 ? 40000000 : quality >= 1080 ? 16000000 : 8000000;
    const made = createRecorderForStream(stream, bitrate);
    if (!made) throw new Error('no-recorder');
    mediaRecorder = made.rec;
    exportMime = made.mime;
    recParts = [];
    mediaRecorder.ondataavailable = e => { if (e.data && e.data.size) recParts.push(e.data); };
    mediaRecorder.onerror = e => {
      notify('Recording error: ' + (e.error ? e.error.name : 'unknown'));
      cleanupExport();
    };
    mediaRecorder.onstop = () => {
      const mm = exportMime || 'video/webm';
      const blob = new Blob(recParts, { type: mm.split(';')[0] });
      const ext = mm.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
      cleanupExport();
      saveVideoBlob(blob, ext);
    };
    mediaRecorder.start(1000);
    const badge = document.getElementById('recordBadge'); if (badge) badge.hidden = false;
  } catch (e) {
    exporting = false;
    applyViewportSize();
    notify('Could not start video recording on this device.');
    setExportStatus('Could not start video recording on this device.', 0);
    return;
  }

  // Schedule audio and start the clock after the recorder has started
  stopAllAudio();
  t0 = AC.currentTime;
  startMusic(0);
  startSceneAudio(P.scenes[0], 0);
  playing = true; playingAll = true;
  if (window.onTransport) window.onTransport();
  if (total < 0.5) { T = 0; finishExport(); }
}

function saveVideoBlob(blob, ext) {
  lastVideoBlob = blob;
  lastVideoExt = ext;
  const mime = ext === 'mp4' ? 'video/mp4' : 'video/webm';
  const name = 'CartoonStudio-' + Date.now() + '.' + ext;
  const sizeMb = (blob.size / 1048576).toFixed(1);
  if (window.Android && typeof window.Android.begin === 'function') {
    setExportStatus('Saving ' + name + ' (' + sizeMb + ' MB) to Gallery...', 100);
    try {
      const ok = window.Android.begin(name, mime);
      if (!ok) { setExportStatus('Could not create the video file in Gallery.', 100); notify('Could not save video.'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = String(reader.result);
          const b64 = data.slice(data.indexOf(',') + 1);
          const CH = 262144;
          for (let i = 0; i < b64.length; i += CH) window.Android.chunk(b64.slice(i, i + CH));
          const msg = window.Android.end();
          setExportStatus(String(msg) + ' • ' + sizeMb + ' MB', 100);
          notify(String(msg));
        } catch (e) {
          setExportStatus('Could not save the video file.', 100);
          notify('Could not save video.');
        }
      };
      reader.onerror = () => { setExportStatus('Could not read the recorded video.', 100); };
      reader.readAsDataURL(blob);
    } catch (e) {
      setExportStatus('Could not save the video.', 100);
    }
    return;
  }
  // Browser fallback: download the video
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 1200);
  setExportStatus('Video ready: ' + name + ' (' + sizeMb + ' MB). Download started.', 100);
  notify('Video saved: ' + name);
}

function shareLastVideo() {
  if (window.Android && typeof window.Android.shareLast === 'function') {
    const msg = window.Android.shareLast();
    notify(String(msg || 'Opening share...'));
    return;
  }
  if (!lastVideoBlob) { notify('Export a video first.'); return; }
  const mime = lastVideoExt === 'mp4' ? 'video/mp4' : 'video/webm';
  const file = new File([lastVideoBlob], 'CartoonStudio.' + lastVideoExt, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'My Cartoon', text: 'Made with Cartoon Studio 3D' }).catch(() => {});
  } else {
    notify('Sharing files is not supported here. The video is in Gallery → Movies / CartoonStudio.');
  }
}

/* ------------------------------------------------------------------ */
/* Main loop                                                           */
/* ------------------------------------------------------------------ */
function updateTransportUI() {
  const sc = currentScene();
  if (!sc) return;
  const dur = sc.dur || 8;
  const sl = document.getElementById('timeSlider');
  if (sl) { sl.max = String(dur); sl.value = String(clamp(T, 0, dur)); }
  const tl = document.getElementById('timeLabel');
  if (tl) tl.textContent = T.toFixed(1) + ' / ' + dur.toFixed(1) + 's';
  const hud = document.getElementById('sceneHud');
  if (hud) hud.textContent = 'Scene ' + (si + 1) + (sc.name && !/^Scene\s*\d+$/i.test(sc.name) ? ': ' + sc.name : '') + '  •  ' + (sc.dur || 8) + 's';
  const badge = document.getElementById('recordBadge');
  if (badge && !exporting) badge.hidden = true;
  const ph = document.getElementById('playhead');
  if (ph) ph.style.left = clamp(T / dur * 100, 0, 100) + '%';
}

function animate(now) {
  requestAnimationFrame(animate);
  if (!renderer) return;
  const dt = clamp((now - lastNow) / 1000 || 0.016, 0.001, 0.06);
  lastNow = now;
  lastDt = dt;
  const studioEl = document.getElementById('studioView');
  if (studioEl && studioEl.hidden && !playing && !exporting) return;
  if (P) {
    if (playing) {
      const sc = currentScene();
      if (sc) {
        if (AC && AC.state === 'running') T = AC.currentTime - t0;
        else T += dt;
        if (T < 0) T = 0;
        if (T >= sc.dur) {
          if (playingAll && si < P.scenes.length - 1) {
            stopSceneAudio();
            si++; T = 0;
            if (AC && AC.state === 'running') t0 = AC.currentTime; else t0 = 0;
            rebuildWorld();
            rebuildCast();
            applyViewportSize();
            updateTransportUI();
            if (window.onSceneChanged) window.onSceneChanged();
            startSceneAudio(currentScene(), 0);
            if (exporting) updateExportProgress();
          } else {
            T = sc.dur;
            if (exporting) { updateExportProgress(); finishExport(); }
            else { playing = false; playingAll = false; stopAllAudio(); updateTransportUI(); if (window.onTransport) window.onTransport(); }
          }
        }
      } else { playing = false; }
    }
    updateCamera();
    poseAll(dt);
    updateWeather(dt);
    updateFade();
    renderer.render(threeScene, cam3d);
    updateTransportUI();
    if (exporting) updateExportProgress();
  }
}

/* ------------------------------------------------------------------ */
/* Viewport pointer controls (orbit, pan, pinch, drag character)       */
/* ------------------------------------------------------------------ */
const pointers = new Map();
let dragRoot = null, pinchDist = 0;
const raycaster = new THREE.Raycaster();
const dragPlane = null;

function rayForEvent(e) {
  const el = renderer.domElement;
  const r = el.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
  const ny = 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2;
  raycaster.setFromCamera({ x: nx, y: ny }, cam3d);
}
function rayHitChar(e) {
  if (!castGroup) return null;
  rayForEvent(e);
  const hits = raycaster.intersectObjects(castGroup.children, true);
  for (const h of hits) {
    let o = h.object;
    if (o.isSprite && !o.userData.charImage) continue;
    while (o && o.parent !== castGroup) o = o.parent;
    if (o && o.parent === castGroup) return o;
  }
  return null;
}
function editSceneCam() {
  const sc = currentScene();
  if (!sc) return null;
  if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
  return sc;
}

function bindViewportPointer() {
  if (!renderer || renderer.domElement.dataset.bound) return;
  const el = renderer.domElement;
  el.dataset.bound = '1';
  el.addEventListener('pointerdown', e => {
    if (!P) return;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      let hit = null;
      if (!playing && !exporting) hit = rayHitChar(e);
      if (hit) {
        dragRoot = hit;
        ci = castGroup.children.indexOf(hit);
        if (ci < 0) ci = 0;
        if (window.onCharacterSelected) window.onCharacterSelected(ci);
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
      } else {
        dragRoot = null;
      }
    } else if (pointers.size === 2) {
      dragRoot = null;
      const arr = Array.from(pointers.values());
      pinchDist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
    }
    e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p || !P) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    const sc = editSceneCam();
    if (!sc) return;
    if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
    if (pointers.size === 1) {
      if (dragRoot && !playing && !exporting) {
        rayForEvent(e);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const v = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
        if (v && window.moveCharAtTime) window.moveCharAtTime(ci, clamp(v.x, -9, 9), clamp(v.z, -7, 7));
      } else {
        sc.cam.yaw -= dx * 0.008;
        sc.cam.pitch = clamp((sc.cam.pitch != null ? sc.cam.pitch : DEFAULT_CAM.pitch) + dy * 0.004, 0.0, 1.25);
        if (window.syncCamUI) window.syncCamUI();
      }
    } else if (pointers.size === 2) {
      const arr = Array.from(pointers.values());
      const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      if (pinchDist > 0 && d > 0) sc.cam.zoom = clamp((sc.cam.zoom || 10) * (pinchDist / d), 3, 26);
      pinchDist = d;
      const k = 0.0035 * (sc.cam.zoom || 10) / 10;
      const yaw = sc.cam.yaw || 0;
      sc.cam.tx = clamp((sc.cam.tx || 0) - (Math.cos(yaw) * dx - Math.sin(yaw) * dy) * k, -6, 6);
      sc.cam.tz = clamp((sc.cam.tz || 0) - (-Math.sin(yaw) * dx - Math.cos(yaw) * dy) * k, -6, 6);
      if (window.syncCamUI) window.syncCamUI();
    }
    e.preventDefault();
  });
  const endPointer = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (pointers.size === 0) dragRoot = null;
    try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
  };
  el.addEventListener('pointerup', endPointer);
  el.addEventListener('pointercancel', endPointer);
  el.addEventListener('wheel', e => {
    if (!P) return;
    const sc = editSceneCam(); if (!sc) return;
    if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
    sc.cam.zoom = clamp((sc.cam.zoom || 10) * (e.deltaY > 0 ? 1.08 : 0.92), 3, 26);
    if (window.syncCamUI) window.syncCamUI();
    e.preventDefault();
  }, { passive: false });
}

/* expose for tests / app */
window.CartoonEngine = {
  initThree, rebuildCast, rebuildWorld, rebuildAll: () => { rebuildWorld(); rebuildCast(); applyViewportSize(); },
  applyViewportSize, loadScene, startPlayback, stopPlayback, startExport, shareLastVideo,
  ensureEnvelope, initAudio, getState: () => ({ P, si, ci, T, playing, playingAll, exporting }),
  BACKGROUNDS, LIGHTINGS, WEATHERS, TRANSITIONS, ANIMS, DEFAULT_CAM
};
