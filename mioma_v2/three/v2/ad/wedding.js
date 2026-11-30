// Свадьба от первого лица: зритель сидит за праздничным столом. Стол и посуда — резкие и объёмные,
// зал с люстрами и танцующими гостями — заранее размытый фон (как при малой глубине резкости), гости двигаются.
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';

let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Зал: тёплый полумрак, гирлянды и люстры в виде боке, силуэты гостей — всё размыто. */
function hallTex() {
  return canvasTex(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1c0d0b'); g.addColorStop(0.45, '#4a2416'); g.addColorStop(1, '#2a140d');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.filter = 'blur(18px)';
    // столы и гости сидят вдали
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${230},${220},${210},${0.18 + rnd() * 0.1})`; c.fillRect(rnd() * w, h * (0.62 + rnd() * 0.12), 120 + rnd() * 200, 40); }
    for (let i = 0; i < 60; i++) {
      const x = rnd() * w, y = h * (0.5 + rnd() * 0.12), s = 0.7 + rnd() * 0.6;
      c.fillStyle = ['#7a2b3a', '#2f4a7a', '#c9a44a', '#e8e2d8', '#3a2a2a', '#8a4a6a'][i % 6];
      c.globalAlpha = 0.55; c.beginPath(); c.ellipse(x, y + 40 * s, 26 * s, 60 * s, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2a1a14'; c.beginPath(); c.arc(x, y - 30 * s, 18 * s, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    }
    // боке: гирлянды и люстры
    c.filter = 'blur(6px)';
    for (let i = 0; i < 140; i++) {
      const x = rnd() * w, y = h * (0.05 + rnd() * 0.4), r = 10 + rnd() * 30;
      const gg = c.createRadialGradient(x, y, 0, x, y, r);
      gg.addColorStop(0, 'rgba(255,226,160,0.9)'); gg.addColorStop(0.7, 'rgba(255,190,110,0.45)'); gg.addColorStop(1, 'rgba(255,170,90,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    for (const x of [0.2, 0.5, 0.8]) {
      const gg = c.createRadialGradient(w * x, h * 0.12, 0, w * x, h * 0.12, 170);
      gg.addColorStop(0, 'rgba(255,240,200,0.95)'); gg.addColorStop(0.4, 'rgba(255,200,120,0.45)'); gg.addColorStop(1, 'rgba(255,180,100,0)');
      c.fillStyle = gg; c.fillRect(w * x - 200, 0, 400, 360);
    }
  });
}
/** Размытый силуэт танцующей гостьи или гостя. */
function guestTex(dress, i) {
  return canvasTex(256, 512, (c, w, h) => {
    c.filter = 'blur(12px)';
    c.fillStyle = dress; c.beginPath(); c.moveTo(w * 0.5, h * 0.28); c.lineTo(w * 0.82, h * 0.95); c.lineTo(w * 0.18, h * 0.95); c.closePath(); c.fill();
    c.fillRect(w * 0.38, h * 0.25, w * 0.24, h * 0.2);
    c.fillStyle = i % 2 ? '#2a1a14' : '#d9b38c'; c.beginPath(); c.arc(w * 0.5, h * 0.17, w * 0.13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = dress; c.lineWidth = 26; c.lineCap = 'round';
    c.beginPath(); c.moveTo(w * 0.4, h * 0.32); c.lineTo(w * 0.15, h * (i % 3 ? 0.12 : 0.45)); c.stroke();
    c.beginPath(); c.moveTo(w * 0.6, h * 0.32); c.lineTo(w * 0.86, h * (i % 2 ? 0.1 : 0.42)); c.stroke();
  });
}

export function makeWedding(eng) {
  const root = eng.group(eng.scene, [0, 0, 0]);
  const M = (role, c, o = {}) => eng.M(role, c, o);
  // фон зала: широкая плоскость, светится сама (её не освещают лампы сцены)
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: hallTex(), toneMapped: false }));
  hall.position.set(0, 3.2, -11); root.add(hall);
  const guests = [];
  ['#8a2f45', '#2f5a8a', '#d4b04f', '#efe8dc', '#6a3a7a', '#2e6a5a', '#b4483a'].forEach((col, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.0), new THREE.MeshBasicMaterial({ map: guestTex(col, i), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 }));
    m.position.set(-3 + i * 1.05 + (rnd() - 0.5) * 0.4, 1.0, -6 - rnd() * 2.5); root.add(m);
    guests.push({ m, x: m.position.x, ph: rnd() * 6, sp: 1.6 + rnd() * 1.2 });
  });
  // стол со скатертью
  const cloth = M('cloth', 0xf6f1ea);
  eng.mesh(new THREE.BoxGeometry(1.5, 0.06, 7), cloth, root, [0, 0.74, -1.8]);
  eng.mesh(new THREE.BoxGeometry(1.52, 0.35, 0.02), cloth, root, [0, 0.58, 1.69]);
  // посуда: тарелки с золотым кантом, бокалы, приборы
  const porcelain = M('enamel', 0xfbfaf6), gold = M('metal', 0xd4a94a), glass = M('enamel', 0xdfeef5, { transparent: true, opacity: 0.32, depthWrite: false });
  const plate = new THREE.LatheGeometry([[0, 0], [0.12, 0.004], [0.13, 0.014], [0.15, 0.018], [0.152, 0.024], [0.145, 0.026], [0.13, 0.02], [0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1])), 48);
  const rim = new THREE.TorusGeometry(0.149, 0.004, 8, 48);
  const cup = new THREE.LatheGeometry([[0, 0], [0.035, 0.002], [0.008, 0.01], [0.007, 0.08], [0.03, 0.1], [0.045, 0.17], [0.042, 0.18]].map((p) => new THREE.Vector2(p[0], p[1])), 32);
  for (const [x, z] of [[0, 1.2], [-0.48, 0.2], [0.48, 0.2], [-0.48, -0.9], [0.48, -0.9], [-0.48, -2.0], [0.48, -2.0], [-0.48, -3.1], [0.48, -3.1]]) {
    eng.mesh(plate, porcelain, root, [x, 0.773, z]);
    const r = eng.mesh(rim, gold, root, [x, 0.797, z]); r.rotation.x = Math.PI / 2;
    eng.mesh(cup, glass, root, [x + 0.18, 0.773, z - 0.15], null);
  }
  // лепёшки, фрукты, сладости, цветы, свечи
  const bread = new THREE.LatheGeometry([[0, 0.02], [0.08, 0.018], [0.12, 0.02], [0.135, 0.035], [0.13, 0.05], [0.11, 0.055], [0.09, 0.04], [0, 0.035]].map((p) => new THREE.Vector2(p[0], p[1])), 40);
  for (const [x, z] of [[-0.12, -0.35], [0.15, -1.5], [-0.15, -2.6]]) eng.mesh(bread, M('bread', 0xc98a45), root, [x, 0.773, z]);
  const fruit = [];
  for (const [x, z, col, r] of [[0.05, -0.55, 0xa3172c, 0.045], [0.12, -0.6, 0xa3172c, 0.04], [0.0, -0.66, 0xd8b23a, 0.038], [-0.05, -1.65, 0xa3172c, 0.045], [0.08, -2.4, 0x7a2f6a, 0.03]]) fruit.push(eng.mesh(new THREE.SphereGeometry(r, 24, 16), M('enamel', col), root, [x, 0.79 + r, z]));
  for (let i = 0; i < 18; i++) eng.mesh(new THREE.SphereGeometry(0.018, 10, 8), M('enamel', 0x5a2a5a), root, [0.2 + (rnd() - 0.5) * 0.08, 0.8 + rnd() * 0.04, -2.45 + (rnd() - 0.5) * 0.08]);
  // цветы: букет роз в вазе
  eng.mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.22, 24), glass, root, [0, 0.88, -1.1]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.05 + rnd() * 0.05;
    eng.mesh(new THREE.SphereGeometry(0.05, 16, 12), M('cloth', [0xf5e4ea, 0xe38aa0, 0xfaf3ee][i % 3]), root, [Math.cos(a) * r, 1.04 + rnd() * 0.06, -1.1 + Math.sin(a) * r]);
  }
  // свечи: пламя светится и даёт ореол
  const flames = [];
  for (const [x, z] of [[-0.3, -0.4], [0.3, -1.4], [-0.3, -2.5]]) {
    eng.mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 16), M('enamel', 0xfff6e0), root, [x, 0.84, z]);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }));
    f.scale.set(1, 1.8, 1); f.position.set(x, 0.93, z); root.add(f); flames.push(f);
    const glow = new THREE.PointLight(0xffb060, 0.6, 1.6, 2); glow.position.set(x, 0.96, z); root.add(glow);
  }
  /** Танцы и огоньки — функции времени. */
  function pose(t) {
    guests.forEach((g, i) => {
      g.m.position.x = g.x + 0.35 * Math.sin(t * g.sp + g.ph);
      g.m.position.y = 1.0 + 0.06 * Math.abs(Math.sin(t * g.sp * 2 + g.ph));
      g.m.rotation.z = 0.06 * Math.sin(t * g.sp + g.ph);
    });
    flames.forEach((f, i) => { f.scale.set(1, 1.8 + 0.25 * Math.sin(t * 13 + i * 2), 1); });
  }
  return { root, hall, pose };
}
