// «Ой, а сколько месяцев?»: тётя на застолье принимает живот Мадины за беременность, а это миома.
// Дворик и подруги — из «Мифов» (mm), анимация матки и катетера — ep/proc.js. Реплики — lines.json (voice_tt.py).
import * as THREE from 'three';
import { createEngine } from '../core/engine.js';
import { makePerson, MOM, DAD, GRANDPA } from '../chars/family.js';
import { actTrack } from '../chars/acting.js';
import { clamp, lerp, smooth } from '../core/util.js';
import * as W from '../mm/world.js';
import { MADINA, DILNOZA } from '../mm/scene.js';
import { makeProcedure, BG } from '../ep/proc.js';

const SC = 1.5;
const AUNT = { ...MOM, name: 'aunt', glasses: true,
  col: { ...MOM.col, hat: 0x7a1f3a, cuff: 0x5e1530, sleeve: 0x6a2f8a, leg: 0x4a2a5a, knee: 0x4a2a5a },
  atlas: ['#6a2f8a', '#e0b23a', '#7a1f3a', '#f4efe4', '#2f5a7a'],
  look: { ...MOM.look, eyeRX: 8.5, eyeRY: 12.5, browUp: 4, mouthW: 24 } };
const DOCTOR = { ...DAD, name: 'doctor', glasses: true, col: { ...DAD.col, jacket: 0xf2f5f7, seam: 0xd5dde3, leg: 0x2f4a6a, knee: 0x2f4a6a } };
const TXT = {
  ru: {
    hook: '«Сколько месяцев?» 😳', weeks: 'Матка — как на <b>14 неделе</b> беременности',
    cards: ['⬆️ Живот растёт', '🚻 Давит на мочевой пузырь', '🪨 Тяжесть внизу живота'],
    ema: '<b>ЭМА</b> — без разреза, через прокол на руке', shrink: 'Узлы <b>уменьшаются</b>', keep: '💗 Матка сохраняется',
    cta: 'Живот растёт без беременности?<br>Напиши <b>«ЭМА»</b> в комментариях 👇',
    tiny: 'Узлы уменьшаются постепенно, за несколько месяцев. Метод лечения выбирает врач',
    names: { aunt: 'Тётя', mad: 'Мадина', doc: 'Врач' },
  },
};
const LANG = new URLSearchParams(location.search).get('lang') || 'ru';
const T = TXT[LANG] || TXT.ru;
const NAME = { aunt: [T.names.aunt, '#ffd27a'], mad: [T.names.mad, '#ffb3c8'], doc: [T.names.doc, '#9fd0ff'] };
const PROC = ['grow', 'xray', 'shrink'];
const CLINIC = new THREE.Vector3(-200, 0, 0);

let eng, world, mad, aunt, dil, gpa, doc, proc, belly, bladder, L, DUR, SHOTS, ACT, ov = {};
const at = (i, k) => lerp(L[i].start, L[i].end, k);

function buildShots() {
  return [
    [0, 'belly2'], [L[1].start - 0.1, 'madCU'], [at(1, 0.55), 'all'], [L[2].start - 0.12, 'mirror'], [L[3].start - 0.15, 'doc'],
    [L[4].start - 0.15, 'grow'], [L[5].start - 0.15, 'xray'], [L[6].start - 0.15, 'shrink'],
    [L[7].start - 0.15, 'after'], [L[8].start - 0.1, 'madCU2'], [L[8].end + 0.25, 'fin'],
  ];
}
function buildActs() {
  return {
    aunt: [[0, 'happy'], [at(0, 0.5), 'wow', 0.7], [L[1].start + 0.3, 'shy'], [L[7].start, 'wow'], [L[8].start + 0.4, 'happy']],
    mad: [[0, 'happy', 0.5], [at(0, 0.6), 'wow', 0.6], [L[1].start, 'shy'], [L[2].start, 'sad'], [L[7].start, 'happy'], [L[8].start, 'wink'], [L[8].end + 0.3, 'wave']],
    dil: [[0, 'happy', 0.6], [L[1].start, 'wow', 0.7], [L[7].start, 'happy'], [L[8].end + 0.3, 'wave']],
    gpa: [[0, 'happy', 0.6], [L[1].start, 'think', 0.7], [L[7].start, 'happy']],
    doc: [[0, 'neutral'], [L[3].start, 'think', 0.6], [at(3, 0.5), 'happy', 0.6]],
  };
}
function mkOv(cls, html, top, layer) {
  const e = document.createElement('div'); e.className = 'ov ' + cls; e.style.top = top + 'px'; e.innerHTML = '<div>' + html + '</div>';
  layer.appendChild(e); return e;
}
/** Кабинет врача: пол, стена с крестом, стол и монитор УЗИ с узлами на снимке. */
function makeClinic(e) {
  const g = e.group(e.scene, [CLINIC.x, 0, CLINIC.z]);
  e.mesh(new THREE.PlaneGeometry(14, 14), e.M('ground', 0xcfe3f2), g, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  e.mesh(new THREE.PlaneGeometry(14, 6), e.M('canvas', 0xe8f3fb), g, [0, 3, -2.2]);
  const cross = e.group(g, [-1.6, 2.2, -2.18]);
  e.mesh(new THREE.BoxGeometry(0.5, 0.5, 0.04), e.M('paint', 0xffffff), cross);
  e.mesh(new THREE.BoxGeometry(0.12, 0.34, 0.06), e.M('paint', 0xe5384f), cross); e.mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), e.M('paint', 0xe5384f), cross);
  e.mesh(new THREE.BoxGeometry(1.4, 0.06, 0.7), e.M('wood', 0xd8dde2), g, [0.55, 0.78, -0.6]);
  for (const [x, z] of [[-0.1, -0.9], [1.2, -0.9], [-0.1, -0.3], [1.2, -0.3]]) e.mesh(new THREE.BoxGeometry(0.05, 0.78, 0.05), e.M('metal', 0x9aa7b0), g, [x, 0.39, z]);
  const us = document.createElement('canvas'); us.width = 512; us.height = 400; const c = us.getContext('2d');
  c.fillStyle = '#0d1418'; c.fillRect(0, 0, 512, 400);
  c.save(); c.beginPath(); c.moveTo(256, 30); c.arc(256, 30, 340, Math.PI * 0.28, Math.PI * 0.72); c.closePath(); c.clip();
  const gr = c.createRadialGradient(256, 30, 20, 256, 30, 340); gr.addColorStop(0, '#9aa5aa'); gr.addColorStop(1, '#2a3338'); c.fillStyle = gr; c.fillRect(0, 0, 512, 400);
  for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(230,240,240,${Math.random() * 0.35})`; c.fillRect(Math.random() * 512, Math.random() * 400, 2, 2); }
  for (const [x, y, r] of [[230, 210, 58], [320, 250, 42], [190, 290, 34]]) { c.fillStyle = '#1a2126'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(230,240,240,.6)'; c.lineWidth = 4; c.stroke(); }
  c.restore(); c.fillStyle = '#ffe14d'; c.font = 'bold 30px sans-serif'; c.fillText('14 нед.', 20, 380);
  const tex = new THREE.CanvasTexture(us); tex.colorSpace = THREE.SRGBColorSpace;
  e.mesh(new THREE.BoxGeometry(0.95, 0.75, 0.06), e.M('metal', 0x3a4650), g, [0.75, 1.32, -0.82]);
  e.mesh(new THREE.PlaneGeometry(0.85, 0.66), e.M('paint', 0xffffff, { map: tex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.35, outline: false }), g, [0.75, 1.32, -0.785]);
  e.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 12), e.M('metal', 0x3a4650), g, [0.75, 1.0, -0.86]);
  return g;
}

export async function init(canvas, layer) {
  const lf = new URLSearchParams(location.search).get('lines');
  const J = await (await fetch(lf ? `./${lf}.json` : LANG === 'ru' ? './lines.json' : `./lines_${LANG}.json`)).json();
  L = J.lines; DUR = J.duration;
  eng = await createEngine(canvas);
  eng.look({ sunDir: W.SUN, sun: '#fff0d8', sunI: 3.0, sky: '#c2dcff', skyI: 1.2, ground: '#b48a62' });
  world = W.build(eng);
  const P = (p, x, z, ry) => { const c = makePerson(eng, p); c.root.scale.setScalar(SC); c.root.position.set(x, 0, z); c.root.rotation.y = ry; eng.scene.add(c.root); return c; };
  mad = P(MADINA, 0.32, 1.75, -0.55);
  aunt = P(AUNT, -0.3, 1.62, 0.75);
  dil = P(DILNOZA, -1.15, 0.95, 0.45);
  gpa = P(GRANDPA, 1.25, 0.85, -0.6);
  doc = P(DOCTOR, CLINIC.x - 0.35, CLINIC.z - 0.2, 0.35);
  // живот Мадины: эллипсоид в той же ткани хан-атласа, что и платье
  let dress = null; mad.chest.traverse((o) => { if (!dress && o.isMesh && o.material && o.material.map) dress = o.material; });
  belly = eng.mesh(new THREE.SphereGeometry(1, 40, 28), dress || eng.M('cloth', 0xc0405e), mad.chest);
  belly.scale.set(0.118, 0.13, 0.115); belly.position.set(0, MADINA.torso.y0 + 0.15, MADINA.torso.r * MADINA.torso.zs * 0.62);
  makeClinic(eng);
  proc = makeProcedure(eng);
  bladder = eng.mesh(new THREE.SphereGeometry(0.42, 40, 28), eng.M('enamel', 0xf0cf6a, { unique: true }), proc.U, [0, -1.55, 0.85]);
  bladder.scale.set(1.1, 0.8, 0.9);
  SHOTS = buildShots(); eng.cuts = SHOTS.slice(1).map((s) => s[0]); ACT = buildActs();
  if (layer) {
    ov.hook = mkOv('hook', T.hook, 280, layer);
    ov.weeks = mkOv('lab', T.weeks, 280, layer);
    ov.cards = T.cards.map((c, i) => mkOv('pill', c, 280 + i * 118, layer));
    ov.ema = mkOv('lab', T.ema, 280, layer); ov.shrink = mkOv('lab', T.shrink, 280, layer); ov.keep = mkOv('green', T.keep, 1250, layer);
    ov.sub = mkOv('sub', '', 1450, layer);
    ov.cta = mkOv('cta2', T.cta, 270, layer); ov.tiny = mkOv('tiny', T.tiny, 610, layer);
    ov.flash = document.getElementById('flash');
  }
  return { duration: DUR, fps: 30 };
}

const blink = (t, off) => { const p = (t + off) % 3.7; return p < 0.11 ? 1 : 0; };
function mouthOf(who, t) {
  for (const l of L) if (l.who === who && t >= l.start && t < l.end) { const f = (t - l.start) * 30, i = Math.floor(f), a = l.env[i] ?? 0, b = l.env[i + 1] ?? a; return lerp(a, b, f - i); }
  return 0;
}
const shotAt = (t) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (SHOTS[i][0] <= t) k = i; return [SHOTS[k][0], SHOTS[k][1], SHOTS[k + 1] ? SHOTS[k + 1][0] : DUR]; };
const eio = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const O = (x, y, z) => [x + 300, y, z];

function camera(t) {
  const [t0, name, t1] = shotAt(t), u = t - t0, k = clamp(u / (t1 - t0));
  // первый кадр: тётя тянется к животу Мадины — живот и рука в центре кадра
  if (name === 'belly2') return { pos: [lerp(1.0, 0.85, k), 1.4, lerp(5.6, 5.1, k)], look: [0.02, 1.12, 1.68], fov: 33 };
  if (name === 'madCU') return { pos: [-0.75 + 0.02 * u, 1.5, 3.95 - 0.06 * u], look: [0.32, 1.48, 1.75], fov: 31 };
  if (name === 'madCU2') return { pos: [-0.7, 1.5, 3.8 - 0.05 * u], look: [0.32, 1.48, 1.75], fov: 30 };
  if (name === 'all') return { pos: [0.15, 1.7, 6.4 - 0.08 * u], look: [0, 1.25, 1.3], fov: 34 };
  // «зеркало»: Мадина одна, руки на животе
  if (name === 'mirror') return { pos: [-1.1 + 0.03 * u, 1.3, 3.2 - 0.06 * u], look: [0.32, 1.15, 1.75], fov: 30 };
  if (name === 'doc') return { pos: [CLINIC.x + 0.35 - 0.02 * u, 1.55, CLINIC.z + 3.0 - 0.05 * u], look: [CLINIC.x + 0.15, 1.32, CLINIC.z - 0.5], fov: 38 };
  if (name === 'after') return { pos: [0.6 - 0.02 * u, 1.45, 4.6 - 0.06 * u], look: [0.0, 1.32, 1.68], fov: 31 };
  if (name === 'fin') { const a = -0.3 + 0.12 * u, r = 5.6; return { pos: [Math.sin(a) * r, 1.7, 1.5 + Math.cos(a) * r], look: [0, 1.25, 1.4], fov: 34 }; }
  if (name === 'grow' || name === 'shrink') {
    const a = name === 'grow' ? lerp(-0.5, 0.2, eio(k)) : lerp(0.3, -0.15, eio(k)), d = name === 'grow' ? lerp(12, 11, eio(k)) : 11;
    return { pos: O(Math.sin(a) * d, 2.4, Math.cos(a) * d), look: O(0, 0.9, 0), fov: 35 };
  }
  const z = eio(k); return { pos: O(lerp(1.3, 0.8, z), lerp(1.9, 1.5, z), -40 + lerp(10.2, 9.0, z)), look: O(lerp(0.7, 0.5, z), lerp(1.55, 1.35, z), -40), fov: 35 };
}

function update(t) {
  const [t0, name, t1] = shotAt(t), k = clamp((t - t0) / (t1 - t0)), inProc = PROC.includes(name);
  world.sky.mesh.visible = !inProc; world.clouds.root.visible = !inProc;
  proc.U.visible = name === 'grow' || name === 'shrink'; proc.X.visible = name === 'xray'; proc.Tn.visible = false;
  eng.scene.background = name === 'xray' ? BG.xray : inProc ? BG.uterus : null;
  eng.scene.fog = null;
  // матка растёт и давит на мочевой пузырь, после ЭМА — уменьшается
  if (name === 'grow') { proc.uterusPose(t, 'grow', k); const g = eio(seg(k, 0.25, 0.9)); proc.U.scale.setScalar(1 + 0.28 * g); bladder.scale.set(1.1 + 0.15 * g, 0.8 - 0.32 * g, 0.9); bladder.position.y = -1.55 - 0.12 * g; }
  if (name === 'shrink') { proc.uterusPose(t, 'shrink', k); proc.U.scale.setScalar(lerp(1.28, 1.0, eio(seg(k, 0.15, 0.85)))); bladder.scale.set(lerp(1.25, 1.1, eio(k)), lerp(0.48, 0.8, eio(k)), 0.9); bladder.position.y = lerp(-1.67, -1.55, eio(k)); }
  if (name === 'xray') proc.xrayPose(t, k);
  // после лечения живота нет
  belly.visible = t < L[7].start - 0.2;
  const pose = (c, who, extra = {}) => { const A = actTrack(ACT[who], t); c.pose({ ...A, crouch: 0, shrink: Math.min(A.shrink ?? 0, 0.3), mouth: mouthOf(who, t), blink: blink(t, c === mad ? 1.9 : c === aunt ? 0.7 : 2.6), t, ...extra(A) }); };
  // тётя тянется к животу в первой реплике
  const reach = (1 - smooth(L[1].start, L[1].start + 0.5, t)) * smooth(0.0, 0.5, t);
  pose(aunt, 'aunt', (A) => (reach > 0.05 ? { gestR: 'reach', gestRK: reach } : {}));
  pose(mad, 'mad', (A) => (name === 'mirror' ? { gestL: 'belly', gestR: 'belly', gestLK: 1, gestRK: 1, headPitch: 0.25 } : {}));
  pose(dil, 'dil', () => ({}));
  pose(gpa, 'gpa', () => ({}));
  const D = actTrack(ACT.doc, t);
  doc.pose({ ...D, crouch: 0, mouth: mouthOf('doc', t), blink: blink(t, 1.1), t, gestR: 'point', gestRK: smooth(L[3].start, L[3].start + 0.4, t) * 0.8 });
  eng.setCamera({ ...camera(t), near: 0.1, far: 12000 });
  if (inProc) {
    const c = name === 'xray' ? [300.5, 1.4, -40] : [300, 1.3, 0];
    eng.focus = eng.camera.position.distanceTo(new THREE.Vector3(...c)); eng.aperture = 0; eng.shadow.center.set(...c); eng.shadow.radius = 5;
  } else if (name === 'doc') {
    eng.focus = 2.8; eng.aperture = 0.02; eng.shadow.center.set(CLINIC.x, 1, CLINIC.z); eng.shadow.radius = 4;
  } else {
    const fp = name.startsWith('mad') || name === 'mirror' ? [0.32, 1.35, 1.75] : [0, 1.25, 1.6];
    eng.focus = eng.camera.position.distanceTo(new THREE.Vector3(...fp)); eng.aperture = name === 'all' || name === 'fin' ? 0.012 : 0.03;
    eng.shadow.center.set(0, 1, 1.0); eng.shadow.radius = 6;
  }
  world.sky.follow(eng.camera); world.clouds.drift(t);
}
const seg = (t, a, b) => clamp((t - a) / (b - a));

const fade = (t, a, b, f = 0.2) => clamp(Math.min((t - a) / f, (b - t) / f));
const pop = (t, a) => { const x = clamp((t - a) / 0.3); const c1 = 1.70158, c3 = c1 + 1; return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function overlay(t) {
  if (!ov.hook) return;
  const set = (e, o, tr) => { e.style.opacity = clamp(o); e.style.transform = tr || ''; };
  set(ov.hook, t < L[1].start + 0.4 ? 1 : fade(t, -1, L[1].start + 0.6, 0.15), `scale(${1 + 0.03 * Math.sin(t * 6)}) rotate(-3deg)`);
  set(ov.weeks, fade(t, at(3, 0.45), L[4].start - 0.2, 0.15), `translateY(${(1 - clamp(pop(t, at(3, 0.45)))) * 40}px)`);
  ov.cards.forEach((c, i) => { const a = at(4, 0.15 + i * 0.25); set(c, fade(t, a, L[5].start - 0.2, 0.15), `translateX(${(1 - clamp(pop(t, a))) * -260}px)`); });
  set(ov.ema, fade(t, L[5].start - 0.05, L[6].start - 0.2, 0.15), `translateY(${(1 - clamp(pop(t, L[5].start))) * 40}px)`);
  set(ov.shrink, fade(t, L[6].start - 0.05, L[7].start - 0.2, 0.15));
  set(ov.keep, fade(t, at(6, 0.5), L[7].start - 0.2, 0.15), `scale(${0.5 + 0.5 * pop(t, at(6, 0.5))})`);
  const cur = L.find((l) => t >= l.start - 0.05 && t < l.end + 0.2);
  if (cur) { const [nm, col] = NAME[cur.who]; const html = `<span class="who" style="color:${col}">${nm}:</span>${cur.text}`; if (ov.sub.firstChild.innerHTML !== html) ov.sub.firstChild.innerHTML = html; set(ov.sub, fade(t, cur.start - 0.05, cur.end + 0.2, 0.1)); } else set(ov.sub, 0);
  const ct = L[8].end + 0.25;
  set(ov.cta, fade(t, ct, DUR + 1), `scale(${0.5 + 0.5 * pop(t, ct)})`); set(ov.tiny, fade(t, ct + 0.5, DUR + 1));
  const f1 = L[4].start - 0.15, f2 = L[7].start - 0.15;
  ov.flash.style.opacity = Math.max(0, 1 - Math.abs(t - f1) / 0.22, 1 - Math.abs(t - f2) / 0.22).toFixed(3);
}

export function render(t) { eng.frame(t, update); overlay(t); }
