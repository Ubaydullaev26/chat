// «Аденомиоз»: свадьба от первого лица → боль → реалистичная медицинская анимация (разрез матки, очаги, ЭМА) → призыв.
// Стиль движка — «Мягкое 3D» (?style=soft). Реплики — lines.json (voice_ad.py); для подбора вида — ?look=<план>&u=0…1.
import * as THREE from 'three';
import { createEngine } from '../core/engine.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { makeWedding } from './wedding.js';
import { makeMed, ORIGIN, BG } from './med.js';

const SHOT_OF = ['wedding', 'pain', 'uterus', 'cut', 'bleed', 'mri', 'ema1', 'ema2', 'end'];
const TXT = {
  ru: {
    pov: 'POV: свадьба подруги 💍', hook: 'Боль до потери сознания — <b>НЕ норма</b>',
    uterus: ['может быть', '<b>Аденомиоз</b>'], cut: ['что происходит', 'Эндометрий <b>врастает</b> в мышцу матки'],
    bleed: ['симптомы', 'Каждый месяц очаги <b>кровоточат</b>'], rows: ['🩸 Обильные месячные', '⚡ Сильная боль', '⬆️ Увеличенная матка'],
    mri: ['диагностика', 'Видно на <b>УЗИ</b> или <b>МРТ</b>'], ema1: ['лечение без разреза', '<b>ЭМА</b> — эмболизация маточных артерий'],
    ema2: ['как работает', 'Микросферы перекрывают <b>питание очагов</b>'], heal: ['результат', 'Боль и кровотечения <b>уменьшаются</b>, матка сохраняется'],
    lbl: { endo: 'эндометрий', myo: 'мышца матки', isl: 'очаги аденомиоза', art: 'маточная артерия', cath: 'катетер' },
    cta: 'Напишите <b>«ЭМА»</b> в комментариях 👇', tiny: 'Подходит не всем. Метод лечения выбирает врач после обследования',
  },
  uz: {
    pov: 'POV: dugonamning to‘yi 💍', hook: 'Hushdan ketguncha og‘riq — <b>normal EMAS</b>',
    uterus: ['bo‘lishi mumkin', '<b>Adenomioz</b>'], cut: ['nima sodir bo‘ladi', 'Endometriy mushakka <b>o‘sib kiradi</b>'],
    bleed: ['belgilar', 'Har oy o‘choqlar <b>qonaydi</b>'], rows: ['🩸 Mo‘l hayz', '⚡ Kuchli og‘riq', '⬆️ Bachadon kattalashadi'],
    mri: ['tashxis', '<b>UTT</b> yoki <b>MRT</b>da ko‘rinadi'], ema1: ['kesiksiz davolash', '<b>EMA</b> — bachadon arteriyalari embolizatsiyasi'],
    ema2: ['qanday ishlaydi', 'Mikrosferalar <b>o‘choqlar oziqlanishini</b> to‘xtatadi'], heal: ['natija', 'Og‘riq va qon ketish <b>kamayadi</b>, bachadon saqlanadi'],
    lbl: { endo: 'endometriy', myo: 'bachadon mushagi', isl: 'adenomioz o‘choqlari', art: 'bachadon arteriyasi', cath: 'kateter' },
    cta: 'Izohlarda <b>«EMA»</b> deb yozing 👇', tiny: 'Hammaga ham mos emas. Davolash usulini shifokor tekshiruvdan keyin tanlaydi',
  },
};
const q = new URLSearchParams(location.search);
const LANG = q.get('lang') || 'ru', T = TXT[LANG] || TXT.ru;
let eng, wed, med, L, DUR, ov = {};

export async function init(canvas, layer) {
  try { const J = await (await fetch(LANG === 'ru' ? './lines.json' : `./lines_${LANG}.json`)).json(); L = J.lines; DUR = J.duration; }
  catch (e) { L = SHOT_OF.map((s, i) => ({ who: 'nar', text: '', start: i * 5 + 0.25, end: i * 5 + 4.5, env: [] })); DUR = 45; }
  eng = await createEngine(canvas);
  eng.sun.shadow.mapSize.set(2048, 2048);
  wed = makeWedding(eng);
  med = makeMed(eng);
  eng.cuts = [L[2].start - 0.6, L[8].start - 0.3].filter((x) => x > 0);
  if (layer) {
    const mk = (cls, html, top) => { const e = document.createElement('div'); e.className = 'ov ' + cls; e.style.top = top + 'px'; e.innerHTML = '<div>' + html + '</div>'; layer.appendChild(e); return e; };
    const title = (k, h) => mk('title', `<div class="k">${k}</div><div class="h">${h}</div>`, 250);
    ov.pov = mk('tag', T.pov, 250); ov.hook = mk('hook', T.hook, 300);
    ov.t = { uterus: title(...T.uterus), cut: title(...T.cut), bleed: title(...T.bleed), mri: title(...T.mri), ema1: title(...T.ema1), ema2: title(...T.ema2), heal: title(...T.heal) };
    ov.list = mk('list', T.rows.map((r) => `<div class="row">${r}</div>`).join(''), 1180);
    ov.sub = mk('sub', '', 1460);
    ov.cta = mk('cta', T.cta, 300); ov.tiny = mk('tiny', T.tiny, 470);
    ov.lbl = {};
    for (const [k, txt] of Object.entries(T.lbl)) { const e = document.createElement('div'); e.className = 'lbl'; e.innerHTML = `<i></i><em></em><span>${txt}</span>`; layer.appendChild(e); ov.lbl[k] = e; }
    ov.vig = document.getElementById('vig'); ov.black = document.getElementById('black'); ov.scan = document.getElementById('scan');
  }
  return { duration: DUR, fps: 30 };
}

// план в момент t: по репликам; в режиме подбора — фиксированный
function shotAt(t) {
  if (q.get('look')) { const s = q.get('look'), i = SHOT_OF.indexOf(s); return { name: s, i, u: +(q.get('u') || 0.5), t0: 0, t1: 5 }; }
  let i = 0; for (let k = 0; k < L.length; k++) if (t >= L[k].start - (k ? 0.25 : 1)) i = k;
  const t0 = i ? L[i].start - 0.25 : 0, t1 = L[i + 1] ? L[i + 1].start - 0.25 : DUR;
  return { name: SHOT_OF[i], i, u: clamp((t - t0) / (t1 - t0)), t0, t1 };
}
const eio = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const O = (x, y, z) => [ORIGIN.x + x, ORIGIN.y + y, ORIGIN.z + z];

function update(t) {
  const S = shotAt(t), n = S.name, u = S.u, inMed = S.i >= 2;
  wed.root.visible = !inMed; med.root.visible = inMed;
  eng.scene.background = inMed ? BG : new THREE.Color('#1a0c08');
  if (!inMed) {
    eng.look({ sunDir: [0.25, 0.9, 0.45], sun: '#ffd9ae', sunI: 1.7, sky: '#ffcf9e', skyI: 0.75, ground: '#5a3424' });
    wed.pose(t);
    // от первого лица: лёгкое покачивание; на боли голова опускается и кренится
    const p = n === 'pain' ? eio(u) : 0;
    const sway = [0.012 * Math.sin(t * 1.3), 0.008 * Math.sin(t * 1.9 + 1), 0];
    eng.setCamera({ pos: [sway[0] + 0.05 * p, 1.2 - 0.18 * p + sway[1], 1.85 - 0.1 * p], look: [0.02 + 0.2 * p, 0.92 - 0.35 * p, -1.6], fov: 52, roll: 0.02 * Math.sin(t * 0.8) + 0.16 * p * (0.7 + 0.3 * Math.sin(t * 3)), near: 0.05, far: 60 });
    eng.focus = 2.2; eng.aperture = 0;
    eng.shadow.center.set(0, 0.8, -0.6); eng.shadow.radius = 3;
  } else {
    eng.look({ sunDir: [-0.5, 0.7, 0.6], sun: '#fff1e6', sunI: 2.2, sky: '#d8d0ff', skyI: 0.7, ground: '#4a2028' });
    const st = { open: 0, bleed: 0, grow: 0, cath: 0, emb: 0, heal: 0, pain: 0, spin: 0 };
    let cam = { d: 7.4, a: 0, y: 1.5, look: 1.35, fov: 32 };
    if (n === 'uterus') { st.pain = 1; st.spin = lerp(-0.6, -0.1, eio(u)); cam = { d: lerp(13, 11.5, eio(u)), a: lerp(-0.25, 0.05, u), y: 2.2, look: 1.2, fov: 32 }; }
    if (n === 'cut') { st.open = eio(seg(u, 0.05, 0.55)); st.spin = lerp(-0.1, 0, eio(u)); cam = { d: lerp(11.5, 9.4, eio(u)), a: lerp(0.05, 0, u), y: 1.9, look: 1.2, fov: 32 }; }
    if (n === 'bleed') { st.open = 1; st.bleed = eio(seg(u, 0.05, 0.45)); st.grow = eio(seg(u, 0.35, 0.9)); st.pain = 0.6 * st.bleed; cam = { d: lerp(9.4, 8.9, eio(u)), a: 0, y: 1.8, look: 1.2, fov: 32 }; }
    if (n === 'mri') { st.open = 1; st.bleed = 1; st.grow = 1; cam = { d: 9.2, a: 0, y: 1.8, look: 1.2, fov: 32 }; }
    if (n === 'ema1') { st.open = 1; st.bleed = 1; st.grow = 1; st.cath = eio(seg(u, 0.1, 1)); cam = { d: lerp(11, 9.6, eio(u)), a: lerp(-0.12, -0.04, u), y: 1.5, look: 1.0, fov: 32 }; }
    if (n === 'ema2') { st.open = 1; st.bleed = 1; st.grow = 1; st.cath = 1; st.emb = eio(seg(u, 0.05, 0.5)); st.heal = eio(seg(u, 0.5, 0.95)); cam = { d: lerp(9.0, 9.6, eio(u)), a: -0.04, y: 1.8, look: 1.2, fov: 32 }; }
    if (n === 'end') { st.open = 1; st.heal = 1; st.grow = 1; st.cath = 0; st.spin = 0.05 * Math.sin(t * 0.5); cam = { d: 12, a: lerp(0, 0.18, u), y: 2.3, look: 1.15, fov: 32 }; }
    med.pose(t, st);
    eng.setCamera({ pos: O(Math.sin(cam.a) * cam.d, cam.y, Math.cos(cam.a) * cam.d), look: O(0, cam.look, 0), fov: cam.fov, near: 0.1, far: 200 });
    eng.focus = cam.d; eng.aperture = 0.03;
    eng.shadow.center.set(ORIGIN.x, 1.4, ORIGIN.z); eng.shadow.radius = 3.6;
  }
}
const seg = (t, a, b) => clamp((t - a) / (b - a));

const _v = new THREE.Vector3();
function toScreen(p) { _v.set(...p).project(eng.camera); return [(_v.x * 0.5 + 0.5) * 1080, (-_v.y * 0.5 + 0.5) * 1920]; }
function overlay(t) {
  if (!ov.pov) return;
  const S = shotAt(t), n = S.name, u = S.u;
  const fade = (a, b, f = 0.25) => clamp(Math.min((t - a) / f, (b - t) / f));
  const set = (e, o, tr) => { e.style.opacity = clamp(o).toFixed(3); e.style.transform = tr || ''; };
  const iL = (i) => L[i] || { start: DUR, end: DUR };
  set(ov.pov, fade(0.2, iL(1).start - 0.2));
  set(ov.hook, fade(iL(1).start + 0.4, iL(2).start - 0.3, 0.3), `scale(${1 + 0.02 * Math.sin(t * 7)})`);
  // боль: картинка плывёт, темнеет, красная виньетка, удары сердца; затем затемнение и переход внутрь
  const canvas = eng.R3.domElement;
  if (n === 'pain' || n === 'wedding') {
    const p = n === 'pain' ? eio(u) : 0, beat = Math.pow(Math.max(0, Math.sin(t * 7.2)), 8);
    canvas.style.filter = `blur(${(p * 5 + beat * 3 * p).toFixed(2)}px) brightness(${(1 - 0.35 * p).toFixed(3)}) saturate(${(1 - 0.4 * p).toFixed(3)})`;
    ov.vig.style.opacity = (p * (0.7 + 0.3 * beat)).toFixed(3);
  } else if (n === 'mri') {
    canvas.style.filter = 'grayscale(1) contrast(1.35) brightness(1.1)';
    ov.vig.style.opacity = 0;
  } else { canvas.style.filter = ''; ov.vig.style.opacity = 0; }
  const bt = iL(2).start - 0.25;
  ov.black.style.opacity = Math.max(0, 1 - Math.abs(t - bt) / 0.5, 1 - Math.abs(t - (iL(8).start - 0.25)) / 0.35).toFixed(3);
  ov.scan.style.opacity = n === 'mri' ? '1' : '0'; ov.scan.style.top = (300 + ((t * 600) % 1300)) + 'px';
  // заголовки медицинской части
  const tt = { uterus: 2, cut: 3, bleed: 4, mri: 5, ema1: 6 };
  for (const [k, i] of Object.entries(tt)) set(ov.t[k], fade(iL(i).start - 0.1, iL(i + 1).start - 0.3), `translateY(${(1 - clamp((t - iL(i).start + 0.1) / 0.4)) * 30}px)`);
  const e2 = iL(7), mid = lerp(e2.start, e2.end, 0.5);
  set(ov.t.ema2, fade(e2.start - 0.1, mid)); set(ov.t.heal, fade(mid, iL(8).start - 0.3));
  ov.list.style.opacity = fade(iL(4).start, iL(5).start - 0.3);
  [...ov.list.querySelectorAll('.row')].forEach((r, i) => { const a = lerp(iL(4).start, iL(4).end, 0.3 + i * 0.2); r.style.opacity = clamp((t - a) / 0.3).toFixed(3); r.style.transform = `translateX(${(1 - clamp((t - a) / 0.3)) * -60}px)`; });
  // выноски к точкам модели
  const body = med.body, wp = (x, y, z) => { _v.set(x, y, z); body.localToWorld(_v); return [_v.x, _v.y, _v.z]; };
  const show = { endo: n === 'cut', myo: n === 'cut', isl: n === 'bleed' || n === 'ema2', art: n === 'ema1', cath: n === 'ema1' };
  const pts = { endo: wp(0.18, 0.1, 0.02), myo: wp(-0.62, 0.0, 0.02), isl: wp(0.74, 0.28, 0.03), art: wp(-1.02, -0.6, 0.22), cath: wp(1.02, -0.6, 0.22) };
  const at = { endo: [620, 1320], myo: [90, 1240], isl: [640, 760], art: [80, 1290], cath: [640, 1300] };
  for (const [k, e] of Object.entries(ov.lbl)) {
    const vis = show[k] && (n !== 'cut' || u > 0.55) ? 1 : 0;
    e.style.opacity = vis ? '1' : '0';
    if (!vis) continue;
    const [px, py] = toScreen(pts[k]), [lx, ly] = at[k];
    e.style.left = lx + 'px'; e.style.top = ly + 'px';
    const sp = e.querySelector('span'), i = e.querySelector('i'), dot = e.querySelector('em');
    const ax = lx + (px > lx + 150 ? sp.offsetWidth : 0), ay = ly + sp.offsetHeight / 2;
    const dx = px - ax, dy = py - ay, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    i.style.left = (ax - lx) + 'px'; i.style.top = (ay - ly) + 'px'; i.style.width = len + 'px'; i.style.transform = `rotate(${ang}rad)`;
    dot.style.left = (px - lx - 7) + 'px'; dot.style.top = (py - ly - 7) + 'px';
  }
  // субтитры
  const cur = L.find((l) => l.text && t >= l.start - 0.05 && t < l.end + 0.2);
  if (cur) { if (ov.sub.firstChild.textContent !== cur.text) ov.sub.firstChild.textContent = cur.text; set(ov.sub, fade(cur.start - 0.05, cur.end + 0.2, 0.12)); } else set(ov.sub, 0);
  const ct = lerp(iL(8).start, iL(8).end, 0.15);
  set(ov.cta, fade(ct, DUR + 1), `scale(${0.85 + 0.15 * clamp((t - ct) / 0.4)})`); set(ov.tiny, fade(ct + 0.4, DUR + 1));
}

export function render(t) { eng.frame(t, update); overlay(t); }
