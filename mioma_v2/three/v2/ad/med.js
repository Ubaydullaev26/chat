// Реалистичная медицинская анимация для ролика «Аденомиоз»: матка, разрез стенки, очаги, артерии, ЭМА.
// Стиль «Мягкое 3D» (физичные материалы): влажная ткань с бликом, фактура мышечных волокон, тёмный студийный фон.
// Всё стоит в точке ORIGIN, в стороне от свадебного зала. Позы — функции времени.
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';

export const ORIGIN = new THREE.Vector3(400, 0, 0);
const eio = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const seg = (t, a, b) => clamp((t - a) / (b - a));
let seed = 21; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// форма матки: та же «груша», что и в прошлых роликах
const kOf = (y) => lerp(0.42, 1.08, eio(clamp((y + 1) / 1.45)));
const deform = (x, y, z) => { const k = kOf(y); return [x * k * 1.05, y > 0 ? y * 0.82 : y, z * k * 0.72]; };

function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Шум для рельефа влажной ткани. */
function noiseTex(scale = 6) {
  const t = canvasTex(512, 512, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = 128 + 60 * Math.sin(x * 0.11 + Math.sin(y * 0.07) * 2) * Math.sin(y * 0.13 + Math.sin(x * 0.05) * 3) + (Math.random() - 0.5) * 50;
      const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, true);
  t.colorSpace = THREE.NoColorSpace; t.repeat.set(scale, scale);
  return t;
}
/** Фон медицинских планов: тёмный, с тёплым ореолом и размытыми «клетками». */
export const BG = canvasTex(1080, 1920, (c, w, h) => {
  const g = c.createRadialGradient(w * 0.5, h * 0.48, 60, w * 0.5, h * 0.5, h * 0.75);
  g.addColorStop(0, '#5a2a34'); g.addColorStop(0.5, '#2a121a'); g.addColorStop(1, '#0a0709');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.filter = 'blur(10px)';
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 34;
    c.fillStyle = `rgba(${200 + rnd() * 55 | 0},${90 + rnd() * 60 | 0},${110 + rnd() * 50 | 0},${0.05 + rnd() * 0.1})`;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
});

export function makeMed(eng) {
  const root = eng.group(eng.scene, [ORIGIN.x, ORIGIN.y, ORIGIN.z]);
  const body = eng.group(root, [0, 1.5, 0]);       // матка вместе с разрезом; её масштаб — «увеличенная матка»
  const bump = noiseTex(5);
  const rim = new THREE.DirectionalLight(0xffb3a8, 1.6); rim.position.set(2, 3, -5); rim.target = body; root.add(rim);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.5); fill.position.set(-4, -1, 3); fill.target = body; root.add(fill);
  const tissue = (color, { rough = 0.5, cc = 0.55, ccr = 0.22, b = 0.012, unique = true, ...o } = {}) => {
    const m = eng.M('head', color, { unique, ...o });
    m.roughness = rough; m.clearcoat = cc; m.clearcoatRoughness = ccr; m.bumpMap = bump; m.bumpScale = b;
    if (!o.emissive) { m.emissive = new THREE.Color(0x4a0e10); m.emissiveIntensity = 0.12; }
    if ('sheen' in m) { m.sheen = 0.35; m.sheenColor = new THREE.Color(0xffc4c4); m.sheenRoughness = 0.5; }
    return m;
  };
  const muscle = tissue(0xd58a85, { rough: 0.62, cc: 0.3, ccr: 0.35 });

  // две половины оболочки: передняя (снимается, открывая разрез) и задняя
  const half = (front) => {
    const g = new THREE.SphereGeometry(1, 128, 96, front ? 0 : Math.PI, Math.PI);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = deform(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); }
    g.computeVertexNormals(); return g;
  };
  const backShell = eng.mesh(half(false), muscle, body);
  const frontMat = tissue(0xd58a85, { rough: 0.62, cc: 0.3, ccr: 0.35, transparent: true, opacity: 1 });
  const frontShell = eng.mesh(half(true), frontMat, body);
  // шейка матки
  const cervix = eng.mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.62, 48, 1, false, Math.PI / 2, Math.PI), tissue(0xd58a85, { rough: 0.62, cc: 0.3 }), body, [0, -1.22, 0]);
  cervix.rotation.y = Math.PI;
  // трубы и яичники
  for (const sx of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0.8, 0.45, -0.05], [1.4, 0.85, 0], [2.05, 0.7, 0.05], [2.35, 0.15, 0.12]].map((v) => new THREE.Vector3(v[0] * sx, v[1], v[2])));
    eng.mesh(new THREE.TubeGeometry(c, 64, 0.06, 16), tissue(0xd99590, { rough: 0.6, cc: 0.3 }), body);
    const ov = eng.mesh(new THREE.SphereGeometry(0.3, 48, 32), tissue(0xe8b8aa, { b: 0.02, rough: 0.7, cc: 0.2 }), body, [sx * 1.7, -0.25, 0.05]); ov.scale.set(1, 0.68, 0.7);
  }

  // ---- срез стенки (плоскость z = 0): мышца с волокнами, эндометрий, полость, очаги
  const contour = []; for (let i = 0; i < 160; i++) { const a = (i / 160) * Math.PI * 2; const v = deform(Math.cos(a), Math.sin(a), 0); contour.push(new THREE.Vector2(v[0], v[1])); }
  const shape = (pts) => new THREE.Shape(pts);
  const fitUV = (g) => {
    g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
    return g;
  };
  // волокна миометрия: концентрические «годовые кольца» по форме матки
  const fibers = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#c97a78'; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h * 0.46); c.scale(w / 2.4, -h / 2.4);
    for (let r = 1.0; r > 0.25; r -= 0.012) {
      c.beginPath();
      contour.forEach((p, i) => { const x = p.x * r, y = p.y * r + 0.08 * (1 - r); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.closePath();
      c.strokeStyle = `rgba(${170 + rnd() * 50 | 0},${80 + rnd() * 40 | 0},${85 + rnd() * 35 | 0},${0.3 + rnd() * 0.35})`;
      c.lineWidth = 0.004 + rnd() * 0.006; c.stroke();
    }
    c.restore();
  });
  const capMat = tissue(0xffffff, { map: fibers, rough: 0.62, cc: 0.35, b: 0.008 });
  const cap = eng.mesh(fitUV(new THREE.ShapeGeometry(shape(contour), 1)), capMat, body, [0, 0, 0.002]);
  // эндометрий: перевёрнутый треугольник полости с выпуклыми сторонами
  const tri = (w, top, bot, n = 60) => {
    const pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push(new THREE.Vector2(lerp(-w, w, u), top - 0.06 * Math.sin(Math.PI * u))); }
    for (let i = 1; i < n; i++) { const u = i / n; pts.push(new THREE.Vector2(lerp(w, 0.06, u) + 0.05 * Math.sin(Math.PI * u), lerp(top, bot, u))); }
    pts.push(new THREE.Vector2(0, bot - 0.04));
    for (let i = n - 1; i > 0; i--) { const u = i / n; pts.push(new THREE.Vector2(-(lerp(w, 0.06, u) + 0.05 * Math.sin(Math.PI * u)), lerp(top, bot, u))); }
    return pts;
  };
  const endoMat = tissue(0x8a1a28, { rough: 0.85, cc: 0.35, b: 0.05 });
  eng.mesh(new THREE.ShapeGeometry(shape(tri(0.5, 0.5, -0.8)), 1), endoMat, body, [0, 0, 0.006]);
  eng.mesh(new THREE.ShapeGeometry(shape(tri(0.3, 0.38, -0.7)), 1), tissue(0xa5323d, { rough: 0.8, cc: 0.4, b: 0.04 }), body, [0, 0, 0.008]);
  eng.mesh(new THREE.ShapeGeometry(shape(tri(0.13, 0.3, -0.62)), 1), tissue(0x4a0d16, { rough: 0.25, cc: 1.0, b: 0 }), body, [0, 0, 0.01]);
  // срез шейки с каналом
  eng.mesh(new THREE.PlaneGeometry(0.5, 0.62), capMat, body, [0, -1.22, 0.002]);
  eng.mesh(new THREE.PlaneGeometry(0.05, 0.62), tissue(0x8f1d2b, { rough: 0.7 }), body, [0, -1.22, 0.006]);
  // очаги аденомиоза: островки эндометрия в толще мышцы
  const islands = [[-0.78, 0.18, 0.11], [-0.62, -0.32, 0.08], [0.74, 0.28, 0.12], [0.6, -0.22, 0.09], [-0.25, 0.66, 0.1], [0.3, 0.68, 0.08], [-0.88, 0.48, 0.07], [0.86, -0.05, 0.07]].map(([x, y, r], i) => {
    const pts = []; for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2, rr = r * (0.92 + 0.1 * Math.sin(a * 2 + i) + 0.05 * Math.sin(a * 5 + i * 2)); pts.push(new THREE.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8)); }
    const m = tissue(0x7a1424, { rough: 0.45, cc: 0.8, b: 0.03, emissive: new THREE.Color(0xff2030), emissiveIntensity: 0 });
    const g = eng.group(body, [0, 0, 0]);
    eng.mesh(new THREE.ShapeGeometry(shape(pts), 1), m, g, [0, 0, 0.012]);
    // кровь внутри очага — капля, растёт на «месячных»
    const drop = eng.mesh(new THREE.CircleGeometry(r * 0.3, 24), tissue(0x5a0812, { rough: 0.2, cc: 1.0, b: 0.0 }), g, [x + r * 0.15, y - r * 0.1, 0.016]);
    return { g, m, drop, x, y, r };
  });

  // ---- артерии: маточные артерии по бокам и ветви по срезу к очагам
  const vessel = tissue(0xa8101e, { rough: 0.35, cc: 0.8, b: 0.005, emissive: new THREE.Color(0xff1020), emissiveIntensity: 0.05 });
  const branchMat = tissue(0xa8101e, { rough: 0.35, cc: 0.8, b: 0.005, emissive: new THREE.Color(0xff1020), emissiveIntensity: 0.05 });
  const arts = [];
  for (const sx of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[2.2, -2.3, 0.04], [1.25, -1.45, 0.04], [0.62, -0.95, 0.03], [0.98, -0.2, 0.03], [1.04, 0.4, 0.03], [0.82, 0.78, 0.03]].map((v) => new THREE.Vector3(v[0] * sx, v[1], v[2])));
    arts.push(c);
    eng.mesh(new THREE.TubeGeometry(c, 96, 0.045, 16), vessel, body);
  }
  const branchCurves = islands.map((is) => {
    const sx = is.x > 0 ? 1 : -1, a = arts[sx > 0 ? 1 : 0].getPointAt(clamp(0.62 + is.y * 0.22)).clone(); a.z = 0.016;
    const mid = new THREE.Vector3(lerp(a.x, is.x, 0.5), lerp(a.y, is.y, 0.5) + 0.06, 0.016);
    return new THREE.CatmullRomCurve3([a, mid, new THREE.Vector3(is.x, is.y, 0.016)]);
  });
  branchCurves.forEach((c) => { const m = eng.mesh(new THREE.TubeGeometry(c, 32, 0.011, 8), branchMat, body); m.scale.z = 0.4; });
  // катетер по правой маточной артерии (на экране справа)
  const cathPath = new THREE.CatmullRomCurve3(arts[1].getPoints(80).map((p) => p.clone().add(new THREE.Vector3(0.02, 0, 0.06))));
  const cathGeo = new THREE.TubeGeometry(cathPath, 160, 0.02, 10);
  const cath = eng.mesh(cathGeo, tissue(0xf2f6f8, { rough: 0.25, cc: 1.0, b: 0, emissive: new THREE.Color(0x6a7a88), emissiveIntensity: 0.4 }), body);
  // микросферы: идут по ветвям и оседают у очагов
  const MS = 120, micro = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 12, 8), tissue(0x7fb8ff, { rough: 0.2, cc: 1, b: 0, emissive: new THREE.Color(0x3a8cff), emissiveIntensity: 0.6, unique: true }), MS);
  micro.frustumCulled = false; micro.castShadow = false; body.add(micro);
  const msD = Array.from({ length: MS }, (_, i) => ({ b: i % branchCurves.length, d: rnd(), sp: 0.7 + rnd() * 0.6, o: [(rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.03] }));
  const dummy = new THREE.Object3D();

  /** Состояние медицинской части. st — набор чисел 0…1: open (передняя половина снята), bleed (кровоточат), grow (матка больше),
   *  cath (катетер), emb (микросферы), heal (очаги затихли), pain (красная пульсация). */
  function pose(t, st) {
    const { open = 0, bleed = 0, grow = 0, cath: ca = 0, emb = 0, heal = 0, pain = 0, spin = 0 } = st;
    body.rotation.y = spin + Math.sin(t * 0.4) * 0.04;
    const s = 1 + 0.16 * grow * (1 - 0.7 * heal);
    body.scale.setScalar(s * (1 + 0.012 * Math.sin(t * 2.2)));
    frontShell.visible = open < 0.999;
    frontShell.position.z = 1.6 * eio(open); frontMat.opacity = 1 - eio(clamp(open * 1.3));
    frontMat.depthWrite = open < 0.3;   // прозрачность включена с самого начала: смена флага на лету требует перекомпиляции
    const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);
    muscle.emissive.set(0xff2030); muscle.emissiveIntensity = 0.18 * pain * pulse;
    frontMat.emissive.set(0xff2030); frontMat.emissiveIntensity = 0.18 * pain * pulse;
    islands.forEach((is, i) => {
      const b = bleed * (1 - heal), p = 0.5 + 0.5 * Math.sin(t * 5 + i);
      is.m.emissiveIntensity = 0.7 * b * p;
      is.m.color.set(0x7a1424).lerp(new THREE.Color(0xb77c80), heal);
      is.drop.scale.setScalar(lerp(0.3, 1.15, b)); is.drop.visible = b > 0.02;
    });
    const per = 10 * 6; cathGeo.setDrawRange(0, Math.floor(cathGeo.index.count * clamp(ca) / per) * per); cath.visible = ca > 0.01;
    branchMat.color.set(0xa8101e).lerp(new THREE.Color(0x4a2a32), heal); branchMat.emissiveIntensity = 0.05 + 0.25 * emb * (1 - heal) * pulse;
    msD.forEach((d, i) => {
      const k = clamp(emb * 1.6 - d.d * 0.6);
      if (k <= 0) dummy.scale.setScalar(0);
      else { const p = branchCurves[d.b].getPointAt(clamp(k * d.sp)); dummy.position.set(p.x + d.o[0], p.y + d.o[1], p.z + 0.01); dummy.scale.setScalar(1); }
      dummy.updateMatrix(); micro.setMatrixAt(i, dummy.matrix);
    });
    micro.instanceMatrix.needsUpdate = true;
  }
  return { root, body, pose };
}
