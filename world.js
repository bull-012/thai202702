/* タイ旅 2027 の3D世界。9つの場面を z 方向に並べ、スクロール量 p (0〜8) でカメラを飛ばす。 */
window.createWorld = function (canvas, opts) {
  const T = window.THREE, GAP = 260, END = 8, still = !!opts.still;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(55, 1, 0.5, 900);
  scene.fog = new T.Fog(0, 60, 250);

  // ---------- 道具 ----------
  let seed = 7;
  const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const mats = {};
  const M = (c, e = 0) => mats[c + '_' + e] ||= new T.MeshStandardMaterial({ color: c, roughness: .8, flatShading: true, emissive: e ? c : 0, emissiveIntensity: e });
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (a, b, h, s = 8) => new T.CylinderGeometry(a, b, h, s);
  const lathe = (pts, s = 16) => new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), s);
  const GOLD = new T.MeshStandardMaterial({ color: 0xffbd2e, roughness: .35, metalness: .25, emissive: 0xa85a00, emissiveIntensity: .35, flatShading: true });

  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();
  const glow = (g, color, s, x, y, z, o = .8) => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, transparent: true, opacity: o, depthWrite: false, fog: false }));
    m.scale.setScalar(s); m.position.set(x, y, z); g.add(m); return m;
  };
  const points = (g, arr, color, size) => {
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
    const m = new T.Points(geo, new T.PointsMaterial({ map: glowTex, color, size, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    m.frustumCulled = false; g.add(m); return m;
  };
  const inst = (g, geo, mat, list) => {
    const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color();
    list.forEach((q, i) => {
      o.position.set(q.x, q.y, q.z); o.scale.set(q.sx ?? 1, q.sy ?? 1, q.sz ?? 1); o.rotation.set(0, q.r || 0, 0); o.updateMatrix();
      m.setMatrixAt(i, o.matrix); if (q.c !== undefined) m.setColorAt(i, c.set(q.c));
    });
    m.frustumCulled = false; g.add(m); return m;
  };
  const ground = (g, color, y = 0) => { const m = add(g, new T.CircleGeometry(230, 40), M(color), 0, y, 0); m.rotation.x = -Math.PI / 2; return m; };
  const palms = (g, spots) => {
    const trunks = [], leaves = [], leaf = new T.ConeGeometry(.5, 5, 3); leaf.translate(0, 2.5, 0); leaf.rotateX(1.95);
    spots.forEach(([x, z, h]) => {
      trunks.push({ x, y: h / 2, z, sy: h });
      for (let i = 0; i < 7; i++) leaves.push({ x, y: h, z, r: i * .9 + x });
    });
    inst(g, cyl(.18, .32, 1, 6), M(0x7a5236), trunks); inst(g, leaf, M(0x2f8f4e), leaves);
  };
  const updates = [];

  // ---------- 乗りもの・建物 ----------
  function plane() {
    const g = new T.Group(), w = M(0xffffff), body = new T.CapsuleGeometry(1.5, 15, 6, 16); body.rotateX(Math.PI / 2);
    add(g, body, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .4 }));
    const wing = new T.Shape(); wing.moveTo(0, -2.2); wing.lineTo(11, 2.6); wing.lineTo(11, 3.8); wing.lineTo(0, 2); wing.closePath();
    [1, -1].forEach(s => {
      const m = add(g, new T.ExtrudeGeometry(wing, { depth: .25, bevelEnabled: false }), w, 0, -.4, 0); m.rotation.x = Math.PI / 2; m.scale.x = s;
      if (s < 0) m.material = new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide });
      const t = add(g, new T.ExtrudeGeometry(wing, { depth: .2, bevelEnabled: false }), m.material, 0, .6, 7.6); t.rotation.x = Math.PI / 2; t.scale.set(s * .38, .5, 1);
      const e = add(g, cyl(.75, .6, 2.6, 12), M(0xff5c8a), s * 4.2, -1.3, .2); e.rotation.x = Math.PI / 2;
      glow(g, s > 0 ? 0x55ff99 : 0xff4455, 2.2, s * 11, -.4, 3);
    });
    const fin = new T.Shape(); fin.moveTo(0, 0); fin.lineTo(3.6, 0); fin.lineTo(4.4, 4); fin.lineTo(3, 4); fin.closePath();
    const f = add(g, new T.ExtrudeGeometry(fin, { depth: .25, bevelEnabled: false }), M(0xff5c8a), .12, 1, 5); f.rotation.y = -Math.PI / 2;
    const win = []; for (let i = 0; i < 16; i++) [1, -1].forEach(s => win.push({ x: s * 1.46, y: .35, z: -6.5 + i * .85 }));
    inst(g, box(.14, .42, .34), M(0xffd36b, 1), win); g.userData.plane = true;
    return g;
  }
  function prang(h) { // ワット・アルンの仏塔
    const g = new T.Group(), n = 9, tones = [0xf4e9dc, 0xe7cdbf, 0xf4e9dc, 0xbfd6cf];
    let y = 0; const gems = [];
    for (let i = 0; i < n; i++) {
      const k = 1 - i / n, r = h * (.07 + .27 * k * k), hh = h * (i < 4 ? .06 : .105);
      const a = add(g, cyl(r * .88, r, hh, 8), M(tones[i % 4]), 0, y + hh / 2, 0); a.rotation.y = Math.PI / 8;
      add(g, cyl(r * 1.04, r * 1.04, hh * .16, 8), M(0xfffaf0), 0, y + hh, 0).rotation.y = Math.PI / 8;
      for (let j = 0; j < 20; j++) { const t = j / 20 * 6.283; gems.push({ x: Math.cos(t) * r * .95, y: y + hh * .55, z: Math.sin(t) * r * .95, sx: h * .012, sy: h * .018, sz: h * .012, c: [0xff5c8a, 0x19a89a, 0xffb81c][(i + j) % 3] }); }
      y += hh;
    }
    add(g, new T.SphereGeometry(h * .068, 10, 8, 0, 6.3, 0, 1.6), M(0xf4e9dc), 0, y, 0);
    add(g, new T.ConeGeometry(h * .018, h * .2, 6), GOLD, 0, y + h * .15, 0);
    inst(g, new T.SphereGeometry(1, 6, 5), new T.MeshStandardMaterial({ roughness: .3 }), gems);
    return g;
  }
  function chedi(h, color) { // アユタヤの釣鐘形の仏塔
    const g = new T.Group();
    add(g, cyl(h * .36, h * .4, h * .1, 4), M(color), 0, h * .05, 0).rotation.y = Math.PI / 4;
    add(g, lathe([[.3, .1], [.3, .16], [.27, .17], [.27, .22], [.24, .23], [.23, .3], [.18, .42], [.12, .5], [.1, .52], [.1, .57], [.07, .58], [.06, .66], [.045, .74], [.03, .84], [.001, 1]].map(q => [q[0] * h, q[1] * h]), 18), M(color));
    return g;
  }
  function temple(w, d, roofC, edgeC) { // 反り屋根の本堂
    const g = new T.Group();
    add(g, box(w * 1.5, 1, d * 1.3), M(0xf3e6d6), 0, .5, 0); add(g, box(w, 7, d), M(0xfff6ea), 0, 4.5, 0);
    const cols = []; for (let i = 0; i < 8; i++) [1, -1].forEach(s => cols.push({ x: s * w * .64, y: 4.5, z: -d * .56 + i * d * .16 }));
    for (let i = 0; i < 4; i++) cols.push({ x: -w * .42 + i * w * .28, y: 4.5, z: d * .56 });
    inst(g, cyl(.38, .44, 7, 8), GOLD, cols);
    const roof = (rw, rh, rd, y) => {
      const s = new T.Shape(); s.moveTo(-rw, 0); s.quadraticCurveTo(-rw * .3, rh * .25, 0, rh); s.quadraticCurveTo(rw * .3, rh * .25, rw, 0); s.closePath();
      const mk = (S, D, mat) => { const e = new T.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 6 }); e.translate(0, 0, -D / 2); const m = add(g, e, mat, 0, y, 0); m.scale.set(S, S, 1); };
      mk(1, rd, M(edgeC)); mk(.93, rd + .5, M(roofC)); mk(.5, rd + .8, GOLD);
      [1, -1].forEach(z => {
        const horn = add(g, new T.ConeGeometry(.28, 3.2, 5), GOLD, 0, y + rh + 1.1, z * rd / 2); horn.rotation.x = z * .35;
        [1, -1].forEach(x => { const c = add(g, new T.ConeGeometry(.22, 1.9, 5), GOLD, x * rw, y + .7, z * rd / 2); c.rotation.z = -x * .6; });
      });
    };
    roof(w * .8, 4.5, d * 1.25, 7.6); roof(w * .62, 5, d * .98, 9.6); roof(w * .46, 5.4, d * .7, 11.8);
    add(g, box(2.2, 4.4, .3), M(0x8c1f3d), 0, 3.2, d / 2 + .1); glow(g, 0xffb050, 9, 0, 4, d / 2 + 1, .7);
    return g;
  }
  function tuktuk(c) {
    const g = new T.Group();
    add(g, box(2, .9, 3.2), M(c), 0, .95, .3); add(g, box(1.3, 1, 1), M(c), 0, 1, -1.6); add(g, box(2.2, .16, 3.8), M(0xffc62e), 0, 2.9, 0);
    add(g, box(1.7, .9, .3), M(0x8c1f3d), 0, 1.8, 1.6); add(g, box(1.2, .7, .08), M(0xbfe8ff), 0, 2.1, -1.7);
    [[-.95, -1.5], [.95, -1.5], [-.95, 1.7], [.95, 1.7]].forEach(q => add(g, cyl(.05, .05, 1.6, 5), M(0xffffff), q[0], 2.1, q[1]));
    const wg = cyl(.45, .45, .25, 14); wg.rotateZ(Math.PI / 2);
    g.userData.w = [[0, -1.7], [-.95, 1.3], [.95, 1.3]].map(q => add(g, wg, M(0x1d1420), q[0], .45, q[1]));
    glow(g, 0xfff0b0, 2.6, 0, 1.2, -2.3); [-.8, .8].forEach(x => glow(g, 0xff3355, 1.5, x, 1, 2));
    return g;
  }
  function elephant() {
    const g = new T.Group(), c = M(0x8d8a99), s = (r, x, y, z, a = 1, b = 1, d = 1) => { const m = add(g, new T.SphereGeometry(r, 10, 8), c, x, y, z); m.scale.set(a, b, d); return m; };
    s(2, 0, 3.6, 0, .9, .95, 1.3); s(1.25, 0, 4.6, -2.9);
    [1, -1].forEach(x => { s(1.1, x * 1.35, 4.7, -2.5, .9, 1.1, .22).rotation.y = x * .5; add(g, new T.ConeGeometry(.14, 1.3, 6), M(0xfffaf0), x * .55, 3.6, -3.9).rotation.x = -2.1; add(g, new T.SphereGeometry(.13, 6, 5), M(0x1d1420), x * .75, 4.9, -3.85); });
    const tr = new T.CatmullRomCurve3([[0, 4.3, -3.9], [0, 3, -4.7], [0, 1.6, -4.7], [0, 1, -5.3]].map(q => new T.Vector3(...q)));
    g.userData.trunk = add(g, new T.TubeGeometry(tr, 10, .36, 7), c);
    g.userData.legs = [[-.95, -1.5], [.95, -1.5], [-.95, 1.5], [.95, 1.5]].map(q => { const l = new T.CylinderGeometry(.55, .6, 2.8, 8); l.translate(0, -1.4, 0); return add(g, l, c, q[0], 2.8, q[1]); });
    add(g, box(3.7, .25, 2.6), M(0xff5c8a), 0, 5.45, .1); add(g, box(3.9, 1.6, 2), M(0xffb81c), 0, 4.6, .1);
    return g;
  }
  function boat(c) {
    const g = new T.Group(), s = new T.Shape(); s.moveTo(-7, 2.6); s.quadraticCurveTo(-4, .2, 0, 0); s.lineTo(6, 0); s.lineTo(6.4, 1.2); s.lineTo(-3.5, 1.2); s.quadraticCurveTo(-5.5, 1.6, -7, 2.6);
    const h = new T.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: false }); h.translate(0, -.3, -.9); add(g, h, M(0x9a4a25));
    add(g, box(6, .15, 2.1), M(c), 1.4, 2.9, 0);
    [-1.4, 4.2].forEach(x => [-.9, .9].forEach(z => add(g, cyl(.05, .05, 1.8, 5), M(0xffffff), x, 2, z)));
    add(g, new T.TorusGeometry(.55, .17, 6, 12), M(0xffa61c), -5.6, 1.6, 0).rotation.y = Math.PI / 2; glow(g, 0xffd080, 3, 1.4, 2.4, 0, .5);
    return g;
  }
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 20; j++) if (rnd() < .5) { x.fillStyle = ['#ffd58a', '#ffe9c0', '#9fe6ff', '#ff9fbd'][rnd(4) | 0]; x.fillRect(i * 8 + 2, j * 6.4 + 1, 4, 3); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const cityMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: .95, roughness: .7 });
  function city(g, n, x0, x1, z0, z1, hmax) {
    const l = []; for (let i = 0; i < n; i++) { const h = rnd(hmax * .25, hmax); l.push({ x: rnd(x0, x1), y: h / 2, z: rnd(z0, z1), sx: rnd(7, 13), sy: h, sz: rnd(7, 13), c: [0x54365f, 0x6d3b66, 0x3d4a78, 0x7a4a5e][i % 4] }); }
    inst(g, box(1, 1, 1), cityMat, l);
  }
  function signTex(txt, bg, fg) {
    const c = document.createElement('canvas'); c.width = 96; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 96, 256); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(7, 7, 82, 242); x.fillStyle = fg; x.font = 'bold 62px "Noto Sans CJK JP","Hiragino Sans",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...txt].forEach((ch, i, a) => x.fillText(ch, 48, 128 + (i - (a.length - 1) / 2) * 72)); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function clouds(g, n, spread, y0, y1, speed, op = .95) {
    const l = []; for (let i = 0; i < n; i++) { const x = rnd(-spread, spread), y = rnd(y0, y1), z = rnd(-spread, spread * .6); for (let j = 0; j < 5; j++) { const s = rnd(3, 8); l.push({ x: x + (j - 2) * 5, y: y + rnd(-1, 2), z: z + rnd(-4, 4), sx: s * 1.3, sy: s * .6, sz: s }); } }
    const m = inst(g, new T.IcosahedronGeometry(1, 2), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: op < 1, opacity: op }), l);
    updates.push(t => { m.position.z = ((t * speed) % 60) - 30; }); return m;
  }

  // ---------- 9つの場面 ----------
  const G = Array.from({ length: END + 1 }, (_, i) => { const g = new T.Group(); g.position.z = -i * GAP; scene.add(g); return g; });

  { // 0 羽田発・深夜の雲の上
    const g = G[0], p = plane(); g.add(p); clouds(g, 34, 130, -34, -14, 14);
    updates.push(t => { p.position.y = Math.sin(t * .7) * .8; p.rotation.z = Math.sin(t * .45) * .1; });
  }
  { // 1 夜明けのワット・アルン
    const g = G[1]; const w = add(g, new T.PlaneGeometry(460, 460, 46, 46), new T.MeshStandardMaterial({ color: 0xd9768a, roughness: .25, metalness: .35, flatShading: true }), 0, 0, 0); w.rotation.x = -Math.PI / 2;
    const P = w.geometry.attributes.position, bx = P.array.slice();
    updates.push((t, a) => { if (a !== 1) return; for (let i = 0; i < P.count; i++) P.array[i * 3 + 2] = Math.sin(bx[i * 3] * .16 + t * 1.3) * .3 + Math.cos(bx[i * 3 + 1] * .2 + t) * .3; P.needsUpdate = true; });
    add(g, box(300, 3, 70), M(0xb98a72), 0, .2, -62); add(g, box(60, 2, 46), M(0xf3e2d2), 0, 2.4, -56);
    const big = prang(52); big.position.set(0, 3, -58); g.add(big);
    [[-21, -42], [21, -42], [-21, -74], [21, -74]].forEach(q => { const s = prang(23); s.position.set(q[0], 3, q[1]); g.add(s); });
    const spots = []; for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; spots.push([s * rnd(36, 130), rnd(-80, -34), rnd(6, 13)]); } palms(g, spots);
    const bs = [[0xff5c8a, 8, 5, 1], [0x19a89a, -12, -9, -1], [0xffb81c, 26, -20, .7]].map(q => { const b = boat(q[0]); g.add(b); return [b, ...q.slice(1)]; });
    updates.push(t => bs.forEach(([b, x, z, v], i) => { b.position.set(((x - t * 3 * v + 9060) % 120) - 60, .3 + Math.sin(t * 1.4 + i) * .2, z); b.rotation.y = v < 0 ? Math.PI : 0; b.rotation.x = Math.sin(t + i) * .04; }));
  }
  { // 2 ヤワラートの夜
    const g = G[2]; ground(g, 0x2c1a33);
    const l = []; [1, -1].forEach(s => { for (let i = 0; i < 16; i++) l.push({ x: s * rnd(19, 23), y: 0, z: 40 - i * 10, sx: 14, sy: rnd(18, 38), sz: 9.4, c: [0x9c3d54, 0x5f3a73, 0xb35a3c, 0x3d5d7a][i % 4] }); }); l.forEach(q => q.y = q.sy / 2);
    inst(g, box(1, 1, 1), cityMat, l);
    const txt = ['海鮮', '金行', '大酒楼', '燕窩', '茶', '麺', '粥', '甘味'], cs = [['#d9163a', '#ffe08a'], ['#ffc31f', '#a30f2d'], ['#0f8f83', '#fff3c4'], ['#ff4f86', '#fff']];
    for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, h = rnd(7, 11), c = cs[i % 4]; add(g, box(h * .4, h, .5), new T.MeshBasicMaterial({ map: signTex(txt[i % 8], ...c) }), s * rnd(8.5, 11.5), rnd(9, 19), 26 - i * 7.5); glow(g, c[0], h * 2, s * 10, 13, 27 - i * 7.5, .22); }
    const st = []; for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; st.push({ x: s * 10, y: 3.4, z: 30 - i * 8, c: [0xff5c8a, 0xffb81c, 0x19a89a][i % 3] }); add(g, box(3, 1.5, 3), M(0xe8d5c0), s * 10, .8, 30 - i * 8); glow(g, 0xffc070, 7, s * 9.5, 2.8, 30 - i * 8, .6); }
    const um = new T.ConeGeometry(3, 1.2, 8); inst(g, um, new T.MeshStandardMaterial({ flatShading: true, roughness: .8 }), st);
    const ppl = []; for (let i = 0; i < 46; i++) ppl.push({ x: (i % 2 ? 1 : -1) * rnd(6.6, 8.2), y: .95, z: rnd(-80, 34), c: [0xffffff, 0xff9fbd, 0x9fe6ff, 0xffd58a][i % 4] }); inst(g, new T.CapsuleGeometry(.35, 1.1, 3, 7), new T.MeshStandardMaterial(), ppl);
    const ts = [0xff3d6e, 0x1f6fd6, 0x19a89a, 0xff7a1c].map((c, i) => { const k = tuktuk(c); g.add(k); return [k, i % 2 ? 3 : -3, i * 31, i % 2 ? 1 : -1]; });
    updates.push(t => ts.forEach(([k, x, o, d]) => { const u = (t * 11 + o) % 124; k.position.set(x + Math.sin(t + o) * .5, Math.abs(Math.sin(t * 9 + o)) * .06, d > 0 ? 34 - u : -90 + u); k.rotation.y = d > 0 ? 0 : Math.PI; k.userData.w.forEach(q => q.rotation.x = -t * 20); }));
  }
  { // 5 アユタヤの昼
    const g = G[5]; ground(g, 0xa9b84e);
    [[0, -40, 40], [-25, -44, 34], [25, -36, 34]].forEach((q, i) => { const c = chedi(q[2], [0xd99668, 0xcc8257, 0xe0a67a][i]); c.position.set(q[0], 0, q[1]); g.add(c); });
    add(g, box(92, 2.4, 30), M(0xb5623f), 0, .6, -42);
    const br = []; for (let i = 0; i < 90; i++) { const s = rnd(1, 3.6); br.push({ x: rnd(-60, 60), y: s * .35, z: rnd(-26, 6) - 6, sx: s, sy: s * .8, sz: s, r: rnd(3), c: [0xb5623f, 0xcc7b50, 0x99502f][i % 3] }); }
    inst(g, box(1, 1, 1), new T.MeshStandardMaterial({ roughness: 1 }), br.filter(b => Math.abs(b.z + 2) > 5));
    const pil = []; for (let i = 0; i < 12; i++) { const h = rnd(4, 11); pil.push({ x: -44 + i * 8, y: h / 2, z: -22, sy: h }); } inst(g, cyl(1, 1.2, 1, 8), M(0xc4714a), pil);
    const sp = []; for (let i = 0; i < 24; i++) sp.push([(i % 2 ? 1 : -1) * rnd(42, 120), rnd(-90, 0), rnd(8, 15)]); palms(g, sp);
    const es = [0, 1].map(i => { const e = elephant(); e.scale.setScalar(i ? .62 : 1); g.add(e); return e; });
    updates.push(t => es.forEach((e, i) => { const u = ((t * 1.6 + 22 - i * 8.5) % 70 + 70) % 70 - 35; e.position.set(u, 0, 0); e.rotation.y = -Math.PI / 2; e.userData.legs.forEach((l, j) => l.rotation.x = Math.sin(t * 2.6 + (j % 3 ? Math.PI : 0) + i) * .28); e.userData.trunk.rotation.z = Math.sin(t * 1.3 + i) * .06; }));
    clouds(g, 9, 120, 52, 70, 1.5);
  }
  { // 6 満月の万仏節。ろうそくを手に本堂を3周する「ウィアンティアン」
    const g = G[6]; ground(g, 0x3c2447); add(g, new T.CircleGeometry(46, 48), M(0x80566e), 0, .1, -20).rotation.x = -Math.PI / 2;
    const tp = temple(17, 27, 0xd8452b, 0x1c8f6b); tp.position.set(0, 0, -20); g.add(tp);
    [-36, 36].forEach(x => { const c = new T.Group(); add(c, lathe([[9, 0], [9, 2], [7, 2.2], [6.6, 6], [5, 11], [3, 14], [2.4, 15], [2, 19], [1, 24], [0, 32]], 18), GOLD); c.position.set(x, 0, -48); g.add(c); });
    const N = 190, arr = new Float32Array(N * 3), fl = points(g, arr, 0xffb347, 2.3), A = fl.geometry.attributes.position;
    const people = inst(g, new T.CapsuleGeometry(.36, 1.1, 3, 7), new T.MeshStandardMaterial({ emissive: 0x7a3a18, emissiveIntensity: .6 }), Array.from({ length: N }, (_, i) => ({ x: 0, y: 0, z: 0, c: i % 5 ? 0xfff3e0 : 0xff8a1c }))), o = new T.Object3D();
    const ph = Array.from({ length: N }, (_, i) => [i / N * 6.283 + rnd(-.03, .03), (i % 3) * 2.2 + rnd(.8), rnd(6)]);
    updates.push((t, a) => { if (a !== 6) return; ph.forEach(([q, r, k], i) => { const th = q + t * .05, x = Math.cos(th) * (21 + r), z = -20 + Math.sin(th) * (27 + r); o.position.set(x, .95 + Math.abs(Math.sin(t * 3 + k)) * .1, z); o.rotation.y = -th; o.updateMatrix(); people.setMatrixAt(i, o.matrix); A.setXYZ(i, x * 1.01, 2.1 + Math.sin(t * 7 + k) * .05, z + .5); }); people.instanceMatrix.needsUpdate = true; A.needsUpdate = true; });
    const sp = []; for (let i = 0; i < 18; i++) sp.push([(i % 2 ? 1 : -1) * rnd(50, 110), rnd(-90, 10), rnd(9, 15)]); palms(g, sp);
  }
  { // 4 夕暮れの摩天楼とチャオプラヤー
    const g = G[4]; ground(g, 0x3a2350); add(g, box(460, .6, 54), new T.MeshStandardMaterial({ color: 0xd0587a, metalness: .4, roughness: .25 }), 0, .2, 0);
    city(g, 120, -170, 170, -150, -38, 62); const k = new T.Group(), l = []; // マハナコン風の「欠けた」塔
    for (let y = 0; y < 30; y++) for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) { const a = Math.atan2(z - 1.5, x - 1.5) + Math.PI; if (Math.abs(a - (y / 30 * 6.28)) < .75 && y > 4) continue; if (x % 3 && z % 3) continue; l.push({ x: x * 3.4 - 5, y: y * 3 + 1.5, z: z * 3.4 - 5, sx: 3.3, sy: 2.9, sz: 3.3, c: (x * 7 + y * 5 + z * 3) % 6 ? 0x8fb7d9 : 0xffe0a0 }); }
    inst(k, box(1, 1, 1), new T.MeshStandardMaterial({ roughness: .3, metalness: .2, emissive: 0x2b3f78, emissiveIntensity: .6, flatShading: true }), l); add(k, box(8, 90, 8), M(0x4c5f8c), 0, 45, 0); k.position.set(12, 0, -44); g.add(k);
    const wheel = new T.Group(); add(wheel, new T.TorusGeometry(15, .4, 6, 40), M(0xffffff, .6)); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, s = add(wheel, box(.2, 15, .2), M(0xffffff, .4), Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0); s.rotation.z = a - Math.PI / 2; add(wheel, new T.SphereGeometry(1, 8, 6), M([0xff5c8a, 0xffb81c, 0x35d6c5][i % 3], .8), Math.cos(a) * 15, Math.sin(a) * 15, 0); }
    wheel.position.set(-32, 18, -32); g.add(wheel); updates.push(t => { wheel.rotation.z = t * .12; });
    const bs = [0xff5c8a, 0xffb81c, 0x35d6c5].map((c, i) => { const b = boat(c); b.scale.setScalar(1.3); g.add(b); glow(b, c, 11, 1, 3, 0, .5); return [b, i]; });
    updates.push(t => bs.forEach(([b, i]) => b.position.set(((i * 42 - t * 4 + 9060) % 130) - 65, .6, -14 + i * 11)));
  }
  { // 8 富士山へ帰る
    const g = G[8]; const f = new T.ConeGeometry(95, 62, 40, 14, true), pa = f.attributes.position, col = [], c = new T.Color();
    for (let i = 0; i < pa.count; i++) { const y = pa.getY(i), k = (y + 31) / 62, a = Math.atan2(pa.getZ(i), pa.getX(i)), q = Math.pow(1 - k, 1.35) * 95 + 8 * k + Math.sin(a * 9) * 1.6 * (1 - k); pa.setX(i, Math.cos(a) * q); pa.setZ(i, Math.sin(a) * q); c.set(k > .6 + Math.sin(a * 7) * .07 ? 0xffffff : 0x4b6fae); col.push(c.r, c.g, c.b); }
    f.setAttribute('color', new T.Float32BufferAttribute(col, 3)); f.computeVertexNormals(); add(g, f, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: T.DoubleSide }), 20, -14, -120);
    clouds(g, 40, 140, -36, -22, 9); const p = plane(); g.add(p); updates.push(t => { p.position.set(6, Math.sin(t * .7) * .8 - 1, 0); p.rotation.z = -.08 + Math.sin(t * .4) * .1; });
  }

  { // 3 水上マーケット。運河の両岸の高床の店と、果物を積んだ小舟
    const g = G[3]; ground(g, 0x6fae4a, -.4); add(g, box(30, .5, 300), new T.MeshStandardMaterial({ color: 0x3fa08c, roughness: .3, metalness: .2 }), 0, .05, -60);
    add(g, box(64, .5, 40), M(0xb07a4a), 0, .55, 38); const pl = []; for (let i = 0; i < 20; i++) pl.push({ x: 0, y: .82, z: 19 + i * 2, sx: 64 }); inst(g, box(1, .04, .14), M(0x7d5230), pl);
    const wall = [], roof = [], legs = [], deck = [], sign = [], goods = [], R = new T.ConeGeometry(1, 1, 4); R.rotateY(Math.PI / 4);
    const tone = [0xd98a4e, 0xc9704f, 0xe3b062, 0x5fa39a, 0xd77a8c], fruit = [0xff8a1c, 0xffd23f, 0xe0195f, 0x7ac943, 0xb5179e];
    [1, -1].forEach(s => { for (let i = 0; i < 9; i++) {
      const x = s * 21, z = 8 - i * 14, h = rnd(6, 9);
      wall.push({ x, y: 2 + h / 2, z, sx: 10, sy: h, sz: 12, c: tone[(i + (s > 0 ? 2 : 0)) % 5] }); roof.push({ x, y: 2 + h + 2.2, z, sx: 10, sy: 4.6, sz: 11, c: i % 2 ? 0xb5432f : 0x8c3a2a });
      deck.push({ x: s * 14.6, y: 1.7, z, sx: 4, sy: .35, sz: 13 }); sign.push({ x: s * 14.4, y: 6.2, z, sx: 5, sy: .25, sz: 12, c: [0xff5c8a, 0xffb81c, 0x35c6b5][i % 3] });
      for (let k = 0; k < 4; k++) legs.push({ x: s * (13 + (k % 2) * 3), y: .8, z: z + (k < 2 ? -5 : 5) });
      for (let k = 0; k < 12; k++) goods.push({ x: s * (13.6 + (k % 2) * .9), y: 2.3, z: z - 5 + k * .9, sx: .5, sy: .5, sz: .5, c: fruit[(k >> 1) % 5] });
    } });
    const col = () => new T.MeshStandardMaterial({ roughness: .85, flatShading: true });
    inst(g, box(1, 1, 1), col(), wall); inst(g, R, col(), roof); inst(g, box(1, 1, 1), M(0x9a6238), deck); inst(g, box(1, 1, 1), col(), sign); inst(g, cyl(.22, .22, 2.4, 6), M(0x6b4226), legs); const ball = new T.SphereGeometry(1, 8, 6); inst(g, ball, col(), goods);
    const lamps = []; [1, -1].forEach(s => { for (let i = 0; i < 9; i++) lamps.push({ x: s * 12.6, y: 5.2, z: 8 - i * 14 }); }); inst(g, ball, M(0xff5a3c, .6), lamps.map(q => ({ ...q, sx: .7, sy: .85, sz: .7 })));
    const bs = Array.from({ length: 7 }, (_, n) => { // 売り子の小舟
      const b = new T.Group(), h = new T.SphereGeometry(1, 14, 8, 0, 6.3, Math.PI / 2, Math.PI / 2), c = add(b, h, new T.MeshStandardMaterial({ color: 0x8a4f2a, side: T.DoubleSide, flatShading: true }), 0, 1, 0); c.scale.set(1.7, 1, 5.6);
      add(b, box(2.4, .15, 7), M(0xb07a4a), 0, .75, 0); const f = []; for (let k = 0; k < 42; k++) f.push({ x: -.85 + (k % 4) * .56, y: 1.1 + (k % 3) * .16, z: -3 + ((k / 4) | 0) * .5, sx: .32, sy: .32, sz: .32, c: fruit[((k / 8) | 0) % 5] }); inst(b, ball, col(), f);
      add(b, new T.CapsuleGeometry(.5, .9, 4, 8), M([0x2f6fb5, 0xe0195f, 0x7a4fb5][n % 3]), 0, 1.9, 3.3); add(b, new T.SphereGeometry(.42, 10, 8), M(0xe2b48c), 0, 3, 3.3); add(b, new T.ConeGeometry(1.15, .75, 14), M(0xf0d58a), 0, 3.55, 3.3);
      g.add(b); return b;
    });
    updates.push(t => bs.forEach((b, n) => { const s = n % 2 ? 1 : -1, u = (t * 2.2 * (.7 + n * .08) + n * 19) % 120; b.position.set(s * (3.6 + (n % 3) * 1.6), .3 + Math.sin(t * 1.5 + n) * .1, s > 0 ? 12 - u : -108 + u); b.rotation.y = s > 0 ? 0 : Math.PI; b.rotation.z = Math.sin(t * 1.2 + n) * .05; }));
    const sp = []; for (let i = 0; i < 22; i++) sp.push([(i % 2 ? 1 : -1) * rnd(30, 60), rnd(-110, 10), rnd(11, 19)]); palms(g, sp); clouds(g, 7, 130, 74, 96, 1.2);
  }
  { // 7 フルムーンパーティー
    const g = G[7]; const sea = ground(g, 0x3a3fa0); sea.material = new T.MeshStandardMaterial({ color: 0x3f47b4, metalness: .45, roughness: .3 });
    const sand = add(g, new T.CircleGeometry(80, 48), M(0xc99bb0), 0, .2, 34); sand.rotation.x = -Math.PI / 2; sand.scale.y = .72;
    const refl = []; for (let i = 0; i < 60; i++) { const d = rnd(1); refl.push(6 + d * 14 + rnd(-4, 4) * (1 + d), .6, -26 - d * 110); } points(g, refl, 0xfff0c0, 5);
    // DJブース
    add(g, box(22, 1.4, 9), M(0x3a1550), 8, .9, -14); add(g, box(8, 2.6, 2.4), M(0xff3d8f, .7), 8, 2.9, -12); [-4, 20].forEach(x => { add(g, box(3.6, 9, 3.6), M(0x22102e), x, 5.5, -14); [3.4, 6.8].forEach(y => { const c = add(g, cyl(1.25, 1.25, .2, 20), M(0x35d6c5, .8), x, y + .6, -12.1); c.rotation.x = Math.PI / 2; }); });
    add(g, box(28, .8, .8), M(0xffe08a, .8), 8, 14.5, -14); [-5.6, 21.6].forEach(x => add(g, box(.8, 14, .8), M(0xffe08a, .5), x, 7.5, -14));
    const beams = [0xff3d8f, 0x35d6c5, 0xffb81c, 0x8f6bff, 0xff3d8f, 0x35d6c5].map((c, i) => { const q = new T.ConeGeometry(3.4, 46, 12, 1, true); q.translate(0, -23, 0); q.rotateX(Math.PI); const m = add(g, q, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), -3 + i * 4.4, 14, -14); return m; });
    updates.push(t => beams.forEach((m, i) => { m.rotation.z = Math.sin(t * .9 + i * 1.1) * .6; m.rotation.x = Math.cos(t * .7 + i) * .25; }));
    const N = 170, C = [0xff3d8f, 0x35ffd0, 0xffe14d, 0xff8a1c, 0x9d7bff], pp = Array.from({ length: N }, (_, i) => ({ x: rnd(-34, 46), y: 1.2, z: rnd(-8, 14), k: rnd(6), c: C[i % 5] }));
    const crowd = inst(g, new T.CapsuleGeometry(.42, 1.2, 3, 7), new T.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: .12 }), pp), o = new T.Object3D();
    const sticks = points(g, pp.flatMap(q => [q.x, 3, q.z]), 0x7dffe0, 1.7), S = sticks.geometry.attributes.position;
    updates.push((t, a) => { if (a !== 7) return; pp.forEach((q, i) => { const j = Math.abs(Math.sin(t * 5 + q.k)) * .8; o.position.set(q.x, 1.1 + j, q.z); o.rotation.z = Math.sin(t * 2.5 + q.k) * .14; o.updateMatrix(); crowd.setMatrixAt(i, o.matrix); S.setXYZ(i, q.x + Math.sin(t * 5 + q.k) * .6, 3 + j, q.z); }); crowd.instanceMatrix.needsUpdate = true; S.needsUpdate = true; });
    const fires = [[-17, 20], [25, 19]].map(([x, z]) => { add(g, new T.CapsuleGeometry(.5, 1.6, 3, 7), M(0x2b1020), x, 1.6, z); const f = points(g, new Array(72).fill(0), 0xff8a2a, 3.2); f.position.set(x, 3.4, z); return f; });
    updates.push((t, a) => { if (a !== 7) return; fires.forEach((f, n) => { const A = f.geometry.attributes.position; for (let i = 0; i < 24; i++) { const th = t * 6 + (i % 2) * Math.PI - (i >> 1) * .15 + n; A.setXYZ(i, Math.cos(th) * 2.7, Math.sin(th) * 2.7, Math.sin(t * 2) * .8); } A.needsUpdate = true; }); });
    palms(g, [[-30, 2, 13], [-38, 12, 15], [40, 4, 14], [48, 14, 12]]);
  }

  // ---------- 旅のメンバー（デフォルメしたキャラクター） ----------
  function label(txt, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 80; const x = c.getContext('2d'); x.fillStyle = color; x.beginPath(); x.roundRect(8, 8, 240, 64, 32); x.fill();
    x.fillStyle = '#2b0d33'; x.font = '900 38px "Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 42);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, fog: false, depthTest: false, transparent: true })); s.renderOrder = 5; s.scale.set(3.1, .97, 1); return s;
  }
  // hair=髪色 len=髪の長さ top=上着 inner=中 low=下 skirt=ワンピース・スカートか
  const MEMBERS = [
    { n: 'さぁや', tag: '#ffe08a', hair: 0xa9825c, len: 1.15, top: 0xf6f1e6, inner: 0x22202b, low: 0xc9b6a2, skirt: 1 },
    { n: 'あおい', tag: '#ffb3c9', hair: 0x6e2a2a, len: 2, top: 0xf3e3bd, inner: 0x1f2233, low: 0x9a6238, skirt: 1 },
    { n: 'さやねえ', tag: '#a8eee2', hair: 0x1f1b22, len: 1.3, top: 0xdcc7a6, inner: 0xdcc7a6, low: 0xdcc7a6, skirt: 1 },
    { n: 'ぶる', tag: '#bcd0ff', hair: 0x17151b, len: 0, top: 0x26272d, inner: 0x3a3c45, low: 0x33343c, skirt: 0 }
  ];
  function member(d) {
    const g = new T.Group(), b = new T.Group(), S = c => new T.MeshStandardMaterial({ color: c, roughness: .85 }), skin = S(0xf6cfae), hair = S(d.hair); g.add(b);
    [-.3, .3].forEach(x => { add(b, cyl(.17, .17, 1.2, 8), d.skirt ? skin : S(d.low), x, .6, 0); add(b, box(.34, .2, .55), S(0xffffff), x, .1, .08); });
    if (d.skirt) add(b, cyl(.55, .95, 1.1, 12), S(d.low), 0, 1.35, 0);
    add(b, cyl(.5, .68, 1.35, 12), S(d.top), 0, 2.05, 0); add(b, box(.42, 1.2, .2), S(d.inner), 0, 2.08, .56);
    const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .56, 2.6, 0); const q = cyl(.17, .24, 1.1, 8); q.translate(0, -.55, 0); add(a, q, S(d.top)); add(a, new T.SphereGeometry(.18, 8, 6), skin, 0, -1.2, 0); b.add(a); return a; });
    add(b, new T.SphereGeometry(.92, 20, 16), skin, 0, 3.55, 0); add(b, new T.SphereGeometry(1.02, 20, 12, 0, 6.3, 0, 1.55), hair, 0, 3.66, -.1).rotation.x = -.28;
    const fr = add(b, new T.SphereGeometry(.97, 16, 8, .45, 2.25, .75, .5), hair, 0, 3.58, .04); fr.material = new T.MeshStandardMaterial({ color: d.hair, roughness: .85, side: T.DoubleSide });
    if (d.len) { add(b, new T.CapsuleGeometry(.82, d.len * .75, 4, 14), hair, 0, 3.5 - d.len * .42, -.34).scale.z = .62; [-1, 1].forEach(s => add(b, new T.CapsuleGeometry(.2, d.len * .85, 3, 8), hair, s * .84, 3.5 - d.len * .42, .16)); }
    [-.32, .32].forEach(x => { add(b, new T.SphereGeometry(.1, 8, 8), S(0x2b1a22), x, 3.48, .87).scale.y = 1.35; add(b, new T.SphereGeometry(.13, 8, 6), S(0xff9fa8), x * 1.75, 3.24, .74).scale.set(1, .6, .4); });
    const sm = add(b, new T.TorusGeometry(.15, .035, 6, 12, Math.PI), S(0xa83a4a), 0, 3.24, .88); sm.rotation.z = Math.PI;
    const l = label(d.n, d.tag); l.position.y = 5.3; g.add(l); return { g, b, arms };
  }
  // [場面, x, y, z, 間隔, 大きさ, 向き, だれ]
  // [場面, 足もとの高さ, 乗りもの・だれ]。地上の立ち位置は placeCrew() が画面の形に合わせて決める
  const CREW = [[0, 0, 'plane'], [1, .3, 'boat'], [2, 0], [3, .85], [4, .5], [5, 0], [6, .1], [7, .2, 'bull'], [8, 0, 'plane']], walkers = [];
  CREW.forEach(([gi, y, how]) => {
    const team = MEMBERS.filter(d => how !== 'bull' || d.n === 'ぶる').map(member), host = new T.Group(); G[gi].add(host); how === 'plane' ? host.position.set(0, 1.45, -5.5) : walkers.push([gi, y, host, how]);
    if (how === 'boat') { const b = boat(0xff5c8a); b.children[1].visible = false; b.children.slice(2, 6).forEach(m => { m.visible = false; }); b.scale.setScalar(1.15); b.position.set(.6, 0, 0); host.add(b); }
    team.forEach((m, i) => { if (how === 'plane') { m.g.scale.setScalar(.6); m.g.position.z = i * 2.7; m.g.rotation.y = gi ? .7 : -.7; } else m.g.position.set(how === 'bull' ? 0 : (i - 1.5) * 3.2, how === 'boat' ? .5 : 0, 0); host.add(m.g); });
    const ride = how === 'plane' ? G[gi].children.find(c => c.userData.plane) : null; if (ride) ride.add(host);
    updates.push((t, a) => { if (a !== gi) return; if (how === 'boat') { host.position.y = y + Math.sin(t * 1.3) * .18; host.rotation.z = Math.sin(t) * .02; } team.forEach((m, i) => { const q = t * (gi === 7 ? 5 : 2.6) + i * 1.3; m.b.position.y = how === 'plane' || how === 'boat' ? 0 : Math.abs(Math.sin(q)) * (gi === 7 ? .7 : .22); m.b.rotation.z = Math.sin(q) * .05; m.arms[0].rotation.z = -.25 - (gi === 7 || how === 'plane' ? 2.2 : 0) + Math.sin(q) * .15; m.arms[1].rotation.z = (i + gi) % 2 || gi === 7 || how === 'plane' ? 2.5 + Math.sin(q * 1.6) * .3 : .3; }); });
  });

  // ---------- 空・月・星・光 ----------
  const sky = new T.Mesh(new T.SphereGeometry(700, 32, 18), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() } },
    vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b;varying float h;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(0.,.55,h)),1.);\n#include <colorspace_fragment>\n}'
  })); sky.renderOrder = -2; scene.add(sky);
  const starArr = []; for (let i = 0; i < 900; i++) { const a = rnd(6.283), e = Math.asin(rnd(.04, 1)); starArr.push(Math.cos(a) * Math.cos(e) * 600, Math.sin(e) * 600, Math.sin(a) * Math.cos(e) * 600); }
  const stars = points(scene, starArr, 0xffffff, 5); stars.material.fog = false;
  const orb = new T.Group(); scene.add(orb);
  const disc = add(orb, new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({ fog: false, color: 0xffffff })); const halo = glow(orb, 0xffffff, 6, 0, 0, -2, .5);
  const hemi = new T.HemisphereLight(0xffffff, 0x664455, 1), sun = new T.DirectionalLight(0xffffff, 2); scene.add(hemi, sun, sun.target);

  // a=天頂 b=地平線 l=光の色 i=強さ st=星 o=[x,y,大きさ,色] p=カメラ t=注視点
  const K = [
    { a: 0x14104a, b: 0x7a3f8f, l: 0xbfc4ff, i: 1.7, h: 1.1, st: 1, o: [90, 120, 26, 0xfff2cf], p: [-17, 7, 24], t: [0, 1, 0] },
    { a: 0x5b7fd0, b: 0xffa58f, l: 0xffd9b0, i: 2.4, h: 1.3, st: .1, o: [-150, 42, 34, 0xfff0b8], p: [-24, 8, 42], t: [0, 22, -52] },
    { a: 0x1a0d3d, b: 0x8c2f63, l: 0xffb5c8, i: 1, h: 1.3, st: .5, o: [60, 210, 15, 0xfff2cf], p: [1, 5.5, 44], t: [0, 9, -30] },
    { a: 0x1d8fd8, b: 0xbff0ee, l: 0xfff6dc, i: 2.7, h: 1.6, st: 0, o: [-190, 250, 24, 0xffffff], p: [-3, 10, 42], t: [1, 8, -30] },
    { a: 0x49358f, b: 0xff8660, l: 0xffb48c, i: 1.9, h: 1.2, st: .25, o: [-120, 60, 38, 0xffdf9a], p: [-12, 17, 58], t: [4, 30, -44] },
    { a: 0x2c8fe0, b: 0xc8ecf4, l: 0xfff3d6, i: 2.7, h: 1.5, st: 0, o: [230, 260, 24, 0xffffff], p: [-15, 6, 32], t: [0, 13, -30] },
    { a: 0x151050, b: 0x5e3a94, l: 0xcfd2ff, i: 1.5, h: 1.05, st: .8, o: [62, 150, 48, 0xfff4d2], p: [-27, 15, 48], t: [0, 12, -20] },
    { a: 0x0e0b45, b: 0x6a2c9c, l: 0xd6ccff, i: 1.3, h: 1.2, st: 1, o: [40, 150, 60, 0xfff4d2], p: [-16, 9, 42], t: [3, 11, -24] },
    { a: 0x3a8be0, b: 0xffd9c4, l: 0xfff0dc, i: 2.6, h: 1.5, st: 0, o: [-200, 150, 26, 0xffffff], p: [19, 5, 27], t: [4, 2, -10] }
  ].map(k => ({ ...k, a: new T.Color(k.a), b: new T.Color(k.b), l: new T.Color(k.l), oc: new T.Color(k.o[3]) }));

  // ---------- タップで飛ばすランタン ----------
  const LN = 70, lg = lathe([[.5, 0], [.62, .25], [.85, 1.1], [.8, 1.7], [.45, 2.1], [0, 2.2]], 10);
  const lan = new T.InstancedMesh(lg, new T.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7a1c, emissiveIntensity: 1.1, side: T.DoubleSide, fog: false }), LN); lan.frustumCulled = false; scene.add(lan);
  const lp = points(scene, new Array(LN * 3).fill(-9999), 0xff9a3c, 9); lp.material.fog = false; const ls = [], lo = new T.Object3D(); let li = 0;
  const v = new T.Vector3(), ray = new T.Raycaster();
  function lantern(nx, ny) {
    ray.setFromCamera({ x: nx, y: ny }, cam); v.copy(ray.ray.direction).multiplyScalar(26 + Math.random() * 10).add(ray.ray.origin);
    ls[li++ % LN] = { x: v.x, y: v.y, z: v.z, t: now, k: Math.random() * 6 }; if (still) draw();
  }

  // ---------- 描画 ----------
  const ss = x => { x = Math.min(1, Math.max(0, (x - .18) / .64)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  let target = 0, p = 0, mx = 0, my = 0, sx = 0, sy = 0, now = 0, last = 0, raf = 0, on = false; const A = new T.Vector3(), B = new T.Vector3();
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = w / h < .8 ? 74 : 55;
    // 説明カードを避けて被写体を寄せる（縦長は上、横長は右）
    w / h < 1 ? cam.setViewOffset(w, h, 0, h * .17, w, h) : cam.setViewOffset(w, h, -w * .15, 0, w, h); cam.updateProjectionMatrix(); placeCrew(); if (!on || still) draw();
  }
  function placeCrew() {
    const c = cam.clone(), tall = cam.aspect < 1, hit = new T.Vector3(), pl = new T.Plane(new T.Vector3(0, 1, 0), 0), R = new T.Raycaster();
    const fx = tall ? -.1 : .36, fy = tall ? -.22 : -.66, wide = tall ? 1.5 : .84; // 画面上の中心・足もと・横幅（-1〜1）
    walkers.forEach(([gi, y, host, how]) => {
      c.position.set(...K[gi].p); c.lookAt(...K[gi].t); c.updateMatrixWorld(); pl.constant = -y;
      const at = nx => { R.setFromCamera({ x: nx, y: fy }, c); return R.ray.intersectPlane(pl, new T.Vector3()); };
      const a = at(fx - wide / 2), b = at(fx + wide / 2); if (!a || !b) return; hit.lerpVectors(a, b, .5);
      const s = Math.min(1.9, a.distanceTo(b) / 12.8); host.position.copy(hit); host.scale.setScalar(how === 'bull' ? s * 1.35 : s); host.rotation.y = Math.atan2(c.position.x - hit.x, c.position.z - hit.z);
    });
  }
  function draw() {
    const i = Math.min(END - 1, Math.floor(p)), k = ss(p - i), a = K[i], b = K[i + 1], near = Math.round(i + k), dr = (p - near) * 7;
    A.set(mix(a.p[0], b.p[0], k), mix(a.p[1], b.p[1], k) + Math.sin(k * Math.PI) * 46, mix(a.p[2], b.p[2], k) - (i + k) * GAP);
    B.set(mix(a.t[0], b.t[0], k), mix(a.t[1], b.t[1], k) + Math.sin(k * Math.PI) * 30, mix(a.t[2], b.t[2], k) - (i + k) * GAP);
    cam.position.set(A.x + sx * 5 + dr, Math.max(2, A.y - sy * 2.5), A.z); cam.lookAt(B);
    G.forEach((g, j) => { g.visible = Math.abs(i + k - j) < .95; });
    sky.material.uniforms.a.value.lerpColors(a.a, b.a, k); sky.material.uniforms.b.value.lerpColors(a.b, b.b, k); scene.fog.color.copy(sky.material.uniforms.b.value);
    sky.position.copy(cam.position); stars.position.copy(cam.position); stars.material.opacity = mix(a.st, b.st, k); stars.visible = stars.material.opacity > .02;
    orb.position.set(cam.position.x + mix(a.o[0], b.o[0], k), cam.position.y + mix(a.o[1], b.o[1], k), cam.position.z - 420); orb.scale.setScalar(mix(a.o[2], b.o[2], k)); orb.lookAt(cam.position); disc.material.color.lerpColors(a.oc, b.oc, k); halo.material.color.copy(disc.material.color);
    sun.color.lerpColors(a.l, b.l, k); sun.intensity = mix(a.i, b.i, k); hemi.intensity = mix(a.h, b.h, k); sun.target.position.copy(B); sun.position.set(B.x - 50, B.y + 70, B.z + 80);
    updates.forEach(f => f(now, near));
    for (let j = 0; j < LN; j++) { const q = ls[j], P = lp.geometry.attributes.position; if (!q) { lo.scale.setScalar(0); lo.updateMatrix(); lan.setMatrixAt(j, lo.matrix); continue; } const e = now - q.t, s = Math.min(1, .2 + e * 2) * Math.max(0, 1 - Math.max(0, e - 22) / 6); lo.position.set(q.x + Math.sin(e * .6 + q.k) * 1.4, q.y + e * 1.5, q.z - e * .8); lo.rotation.set(Math.sin(e + q.k) * .1, e * .3, 0); lo.scale.setScalar(s); lo.updateMatrix(); lan.setMatrixAt(j, lo.matrix); P.setXYZ(j, lo.position.x, s ? lo.position.y + .9 : -9999, lo.position.z); P.needsUpdate = true; }
    lan.instanceMatrix.needsUpdate = true; renderer.render(scene, cam);
  }
  function loop(ms) { if (!on) return; raf = requestAnimationFrame(loop); const d = Math.max(0, Math.min(.05, (ms - last) / 1000 || 0)); last = ms; now += d; const e = 1 - Math.exp(-d * 6); p += (target - p) * e; sx += (mx - sx) * e * .5; sy += (my - sy) * e * .5; draw(); }
  size();
  return {
    size, lantern,
    go(x) { target = Math.min(END, Math.max(0, x)); if (still) { p = Math.round(target); draw(); } },
    look(x, y) { if (!still) { mx = x; my = y; } },
    run(x) { if (still || on === x) return; on = x; cancelAnimationFrame(raf); if (x) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    snap(x, t = 5) { target = p = x; now = t; draw(); } // 確認用
  };
};
