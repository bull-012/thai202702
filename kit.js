/* 3D部品集: 素材・地形・乗りもの・建物・人物。scenes.js から使う。 */
window.makeKit = function (T) {
  let seed = 11;
  const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const time = { value: 0 }, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  // ---- 素材 ----
  const cache = {};
  const S = (color, r = .75, m = 0, e = 0) => cache[[color, r, m, e]] ||= new T.MeshStandardMaterial({ color, roughness: r, metalness: m, emissive: e ? color : 0, emissiveIntensity: e });
  const vary = (r = .8, m = 0) => new T.MeshStandardMaterial({ roughness: r, metalness: m });
  const GOLD = S(0xe8a62a, .28, .85), GLASS = new T.MeshPhysicalMaterial({ color: 0x9cc4d8, roughness: .05, metalness: .1, transparent: true, opacity: .28, depthWrite: false });
  const HASH = 'float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*nn(p);p=p*2.03+17.;a*=.5;}return s;}';
  const patch = (mat, uniforms, body, where = 'emissivemap_fragment') => {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = 'varying vec3 vLP;varying vec3 vLN;varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 q4=vec4(transformed,1.);vec3 n3=normal;\n#ifdef USE_INSTANCING\nq4=instanceMatrix*q4;n3=mat3(instanceMatrix)*n3;\n#endif\nvLP=q4.xyz;vLN=normalize(n3);vWP=(modelMatrix*q4).xyz;');
      s.fragmentShader = 'varying vec3 vLP;varying vec3 vLN;varying vec3 vWP;\n' + Object.keys(uniforms).map(k => 'uniform float ' + k + ';').join('') + HASH + '\n' + s.fragmentShader.replace('#include <' + where + '>', '#include <' + where + '>\n' + body);
    }; mat.customProgramCacheKey = () => body; return mat;
  };
  // 窓を1枚ずつ描く建物。lit=灯りの割合 glow=明るさ
  const towers = (lit, glow) => patch(vary(.7), { uLit: { value: lit }, uGlow: { value: glow } }, `
    vec2 wg=(abs(vLN.x)>.5?vLP.zy:vLP.xy)/vec2(1.5,2.2);float sd=step(abs(vLN.y),.5);vec2 wc=floor(wg),wf=fract(wg);float far=smoothstep(.35,1.1,max(fwidth(wg.x),fwidth(wg.y)));
    float wn=smoothstep(.1,.15,wf.x)*smoothstep(.9,.85,wf.x)*smoothstep(.2,.25,wf.y)*smoothstep(.88,.83,wf.y);wn=mix(wn,.5,far)*sd;
    float id=hh(wc+floor(diffuseColor.r*97.)*3.1+floor(diffuseColor.b*53.));float on=mix(step(1.-uLit,id),uLit,far);
    vec3 wl=mix(vec3(1.,.72,.38),vec3(.72,.88,1.),step(.8,hh(wc.yx+7.)));
    diffuseColor.rgb=mix(diffuseColor.rgb*(.82+.18*nn(vLP.xy*.6+vLP.z)),vec3(.05,.09,.13),wn*.85);roughnessFactor=mix(roughnessFactor,.12,wn);totalEmissiveRadiance+=wl*wn*on*uGlow*(.5+.8*hh(wc+3.));`);
  const water = (color, amp = 1, speed = 1, extra = {}) => patch(new T.MeshStandardMaterial({ color, roughness: .1, metalness: .15, ...extra }), { uT: time, uA: { value: amp }, uS: { value: speed } }, `
    vec2 wp=vWP.xz;float tt=uT*uS,e1=.25;float fd=uA/(1.+length(vViewPosition)*.018);
    #define WH(p) (nn((p)*.55+vec2(tt*.7,tt*.3))+.5*nn((p)*1.3-vec2(tt*.5,tt*.9))+.25*nn((p)*3.1+tt))
    float h0=WH(wp);normal=normalize((viewMatrix*vec4(normalize(vec3((h0-WH(wp+vec2(e1,0.)))*fd,e1*1.4,(h0-WH(wp+vec2(0.,e1)))*fd)),0.)).xyz);`, 'normal_fragment_maps');
  const rough = (color, scale = .4, k = .45, r = .95) => patch(new T.MeshStandardMaterial({ color, roughness: r }), { uK: { value: k }, uC: { value: scale } }, 'float rn=fb(vWP.xz*uC+vWP.y*uC);diffuseColor.rgb*=1.-uK+uK*1.6*rn;');
  const brick = color => patch(new T.MeshStandardMaterial({ color, roughness: .95 }), {}, 'vec2 bq=vec2((abs(vLN.x)>abs(vLN.z)?vLP.z:vLP.x),vLP.y)*vec2(1.1,2.6);bq.x+=.5*mod(floor(bq.y),2.);vec2 bf=fract(bq);float mo=smoothstep(.0,.08,bf.x)*smoothstep(.0,.14,bf.y);float fa=smoothstep(.3,1.,fwidth(bq.y));diffuseColor.rgb*=mix(mix(.62,1.,mo)*(.8+.4*hh(floor(bq))),.86,fa)*(.65+.6*fb(vLP.xz*.35+vLP.y*.3));');

  // ---- 形 ----
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, s = 16) => new T.CylinderGeometry(a, b, h, s), ball = (r, a = 20, b = 14) => new T.SphereGeometry(r, a, b);
  const lathe = (p, s = 32) => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), s), caps = (r, h) => new T.CapsuleGeometry(r, h, 5, 12);
  const unit = box(1, 1, 1), sph = ball(1, 12, 9);
  const flat = (g, w, d, mat, x = 0, y = 0, z = 0) => { const q = new T.PlaneGeometry(w, d); q.rotateX(-Math.PI / 2); return add(g, q, mat, x, y, z); };
  const inst = (g, geo, mat, list) => {
    const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color();
    list.forEach((q, i) => { o.position.set(q.x || 0, q.y || 0, q.z || 0); o.scale.set(q.sx ?? q.s ?? 1, q.sy ?? q.s ?? 1, q.sz ?? q.s ?? 1); o.rotation.set(q.rx || 0, q.r || 0, q.rz || 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q.c !== undefined) m.setColorAt(i, c.set(q.c)); });
    m.frustumCulled = false; g.add(m); return m;
  };
  const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const dot = canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(.55, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const puff = [0, 1, 2].map(() => canvasTex(256, 256, (x) => { for (let i = 0; i < 70; i++) { const a = rnd(6.283), d = rnd(70) * rnd(.4, 1), r = rnd(18, 52), px = 128 + Math.cos(a) * d * 1.15, py = 140 + Math.sin(a) * d * .7, g = x.createRadialGradient(px, py - r * .25, 0, px, py, r), v = 255 - clamp((py - 95) / 110) * 70 | 0; g.addColorStop(0, `rgba(${v},${v},${v + 6},.34)`); g.addColorStop(1, `rgba(${v},${v},${v + 6},0)`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); } }));
  const glow = (g, color, s, x, y, z, k = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: dot, color: new T.Color(color).multiplyScalar(k * .5), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); m.scale.setScalar(s); m.position.set(x, y, z); g.add(m); return m; };
  const points = (g, arr, color, size, k = 1) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); const m = new T.Points(q, new T.PointsMaterial({ map: dot, color: new T.Color(color).multiplyScalar(k), size, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.frustumCulled = false; g.add(m); return m; };
  const clouds = (g, n, place, color = 0xffffff, op = .9) => Array.from({ length: n }, (_, i) => { const q = place(i), m = new T.Sprite(new T.SpriteMaterial({ map: puff[i % 3], color, transparent: true, opacity: op, depthWrite: false })); m.position.set(q[0], q[1], q[2]); m.scale.set(q[3] * 1.5, q[3], 1); g.add(m); return m; });
  const board = (txt, bg, fg, w = 256, h = 128, font = 64) => canvasTex(w, h, x => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `900 ${font}px "Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = [].concat(txt); L.forEach((s, i) => x.fillText(s, w / 2, h / 2 + (i - (L.length - 1) / 2) * font * 1.15, w * .92)); });
  const signMat = (t, k = 1) => new T.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k, roughness: .5 });
  const trees = (g, list) => { // ヤシ: [x, z, 高さ]
    const tr = [], lf = [], q = new T.PlaneGeometry(1.1, 5.4, 2, 7), P = q.attributes.position; q.translate(0, 2.7, 0);
    for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 5.4, x = P.getX(i); P.setXYZ(i, x * Math.sin(clamp(y * .9 + .12) * 3.1) * 1.3, 1.5 * Math.sin(y * 2) - y * y * 2.3 - Math.abs(x) * .55, y * 4.6); } q.computeVertexNormals();
    list.forEach(([x, z, h]) => { const a = rnd(6), b = rnd(.02, .1); tr.push({ x: x + Math.sin(a) * b * h * .5, y: h / 2, z, sy: h, rz: -Math.sin(a) * b, c: 0x8a6a4c }); for (let i = 0; i < 13; i++) lf.push({ x: x + Math.sin(a) * b * h, y: h, z, r: i * .483 + a, rx: (i % 3) * .24 - .15, s: rnd(.8, 1.15) * h / 12, c: [0x3f7d3a, 0x56913f, 0x2f6b35][i % 3] }); });
    inst(g, cyl(.16, .3, 1, 8), vary(.95), tr); const m = vary(.7); m.side = T.DoubleSide; inst(g, q, m, lf);
  };
  const bushes = (g, list) => inst(g, new T.IcosahedronGeometry(1, 2), patch(vary(.95), {}, 'diffuseColor.rgb*=.55+.9*fb(vLP.xz*2.2+vLP.y*1.7);'), list);

  // ---- 乗りもの ----
  function plane() {
    const g = new T.Group(), W = S(0xf4f6f8, .25, .1), P = S(0xe0195f, .3, .1), f = lathe([[0, -11], [.35, -10.8], [.85, -10.1], [1.2, -9], [1.42, -7.4], [1.5, -5], [1.5, 4], [1.38, 6.5], [1, 9], [.5, 11], [.12, 12], [0, 12]], 40); f.rotateX(Math.PI / 2); add(g, f, W);
    const wing = (span, c0, c1, sw, th) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(span, sw); s.lineTo(span, sw + c1); s.lineTo(0, c0); s.closePath(); const q = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .06, bevelThickness: .05, bevelSegments: 2 }); q.rotateX(Math.PI / 2); return q; };
    [1, -1].forEach(s => {
      const w = new T.Group(); w.scale.x = s; w.position.y = -.55; g.add(w); const wm = W.clone(); wm.side = T.DoubleSide;
      const a = add(w, wing(12, 4.4, 1.2, 5, .2), wm, .8, 0, -3); a.rotation.z = .07; add(w, box(.1, 1.3, 1.1), P, 12.8, 1.35, 2.6).rotation.z = -.2;
      const t = add(w, wing(4.4, 2.2, .9, 2, .12), wm, .5, 1.1, 8.3); t.rotation.z = .06;
      const e = new T.Group(); e.position.set(4.6, -.75, -1.9); w.add(e); const q = lathe([[.62, -1.4], [.8, -1.35], [.86, -.8], [.8, .6], [.5, 1.6], [.42, 1.6]], 28); q.rotateX(Math.PI / 2); const em = P.clone(); em.side = T.DoubleSide; add(e, q, em);
      const fan = new T.Group(); fan.position.z = -1.1; e.add(fan); for (let i = 0; i < 16; i++) { const b = add(fan, box(.11, .66, .04), S(0x8d949c, .3, .9), 0, 0, 0); b.rotation.z = i * .3927; b.translateY(.34); } const nose = new T.ConeGeometry(.16, .34, 12); nose.rotateX(-Math.PI / 2); add(fan, nose, S(0x22262c, .4), 0, 0, -.1); (g.userData.fans ||= []).push(fan);
      add(w, box(.25, .55, .9), W, 4.6, -.1, -.6); const nav = glow(w, s > 0 ? 0x33ff88 : 0xff3344, 1.6, 12.9, .5, 2.4, 2); (g.userData.nav ||= []).push(nav); (g.userData.land ||= []).push(glow(w, 0xfff4dd, 1.8, 1.5, .1, -3.4, 1.4));
      const leg = new T.Group(); leg.position.set(1.7, -.3, 1.2); w.add(leg); add(leg, cyl(.08, .08, 1.5), S(0xc4c9ce, .3, .8), 0, -.75, 0); const wh = cyl(.42, .42, .3, 20); wh.rotateZ(Math.PI / 2); [-.5, .5].forEach(z => add(leg, wh, S(0x17181b, .9), 0, -1.5, z)); (g.userData.gear ||= []).push(leg);
    });
    const fin = new T.Shape(); fin.moveTo(0, 0); fin.lineTo(3.4, 0); fin.lineTo(4.5, 4.3); fin.lineTo(3.1, 4.3); fin.closePath(); const fq = new T.ExtrudeGeometry(fin, { depth: .2, bevelEnabled: true, bevelSize: .05, bevelThickness: .05 }); fq.rotateY(-Math.PI / 2); add(g, fq, P, .1, 1.1, 7.2);
    const nl = new T.Group(); nl.position.set(0, -1.1, -7.4); g.add(nl); add(nl, cyl(.07, .07, 1.2), S(0xc4c9ce, .3, .8), 0, -.4, 0); const nw = cyl(.34, .34, .36, 18); nw.rotateZ(Math.PI / 2); add(nl, nw, S(0x17181b, .9), 0, -1, 0); g.userData.gear.push(nl);
    const win = []; for (let i = 0; i < 26; i++) [1, -1].forEach(s => win.push({ x: s * 1.47, y: .28, z: -6.6 + i * .5 })); inst(g, box(.08, .34, .22), S(0x16222e, .1, .4), win);
    [1, -1].forEach(s => { const c = add(g, box(.08, .42, .9), S(0x0d1620, .08, .5), s * .72, .62, -9.55); c.rotation.y = s * .72; c.rotation.x = -.3; add(g, box(.05, .22, 15), P, s * 1.49, -.25, -.5); });
    g.userData.beacon = glow(g, 0xff2222, 3, 0, 1.7, 0, 3); return g;
  }
  const wheel = (g, r, x, y, z, w = .28) => { const q = cyl(r, r, w, 20); q.rotateZ(Math.PI / 2); const m = new T.Group(); m.position.set(x, y, z); add(m, q, S(0x15161a, .9)); const h = cyl(r * .55, r * .55, w + .02, 6); h.rotateZ(Math.PI / 2); add(m, h, S(0xc9ced4, .3, .9)); g.add(m); (g.userData.wheels ||= []).push(m); };
  function car(color, glass) { // 前は -z
    const g = new T.Group(), s = new T.Shape(); s.moveTo(-2.3, .35); s.lineTo(-2.3, .85); s.quadraticCurveTo(-2.2, 1.02, -1.3, 1.08); s.lineTo(2, 1.12); s.quadraticCurveTo(2.35, 1.1, 2.3, .8); s.lineTo(2.25, .35); s.closePath();
    const q = new T.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelSize: .08, bevelThickness: .1, bevelSegments: 3 }); q.translate(0, 0, -.85); q.rotateY(Math.PI / 2 * -1); q.rotateY(0); add(g, q, S(color, .25, .25));
    const c = new T.Shape(); c.moveTo(-1.3, 1.08); c.lineTo(-.55, 1.78); c.lineTo(1, 1.8); c.lineTo(1.75, 1.1); c.closePath(); const r = new T.ExtrudeGeometry(c, { depth: 1.5, bevelEnabled: false }); r.translate(0, 0, -.75); r.rotateY(-Math.PI / 2); add(g, r, glass ? GLASS : S(0x10161d, .1, .4)); add(g, box(1.56, .07, 1.7), S(color, .25, .25), 0, 1.82, .22);
    [[-.85, -1.45], [.85, -1.45], [-.85, 1.45], [.85, 1.45]].forEach(p => wheel(g, .36, p[0], .36, p[1])); [-.62, .62].forEach(x => { add(g, box(.36, .16, .06), S(0xfff2d0, .3, 0, 4), x, .78, -2.38); add(g, box(.4, .14, .06), S(0xff1a2a, .3, 0, 3), x, .86, 2.38); glow(g, 0xff2030, 1.1, x, .86, 2.5, 1.2); glow(g, 0xfff0cc, 1.6, x, .78, -2.6, 1.4); }); return g;
  }
  function tuktuk(c) {
    const g = new T.Group(), B = S(c, .25, .3), Y = S(0xffc62e, .4), C = S(0xe3e7ea, .2, .9); const nose = lathe([[0, -.9], [.45, -.85], [.62, -.3], [.68, .6]], 20); nose.rotateX(Math.PI / 2); nose.scale(.95, 1, 1); add(g, nose, B, 0, 1.05, -1.5);
    add(g, box(1.75, .14, 3.1), S(0x2a2d33, .8), 0, .62, .35); [1, -1].forEach(s => { add(g, box(.1, .55, 1.9), B, s * .9, .95, 1); add(g, box(.05, .05, 2), C, s * .93, 1.36, .9); [-.95, 1.95].forEach(z => add(g, cyl(.04, .04, 1.75), C, s * .86, 1.85, z)); add(g, box(.03, .22, 3.1), Y, s * .94, 2.62, .45); });
    add(g, box(1.75, .55, .1), B, 0, .95, 1.98); add(g, box(1.6, .2, .75), S(0x8c1f3d, .5), 0, 1.02, 1.45); add(g, box(1.6, .7, .16), S(0x8c1f3d, .5), 0, 1.45, 1.86); add(g, box(.7, .18, .55), S(0x8c1f3d, .5), 0, 1.05, -.5); add(g, box(1.95, .08, 3.3), Y, 0, 2.74, .45); add(g, box(1.4, .8, .03), GLASS, 0, 1.95, -1.02).rotation.x = -.2;
    const bar = cyl(.03, .03, 1.1, 8); bar.rotateZ(Math.PI / 2); add(g, bar, C, 0, 1.5, -1.15); const hl = ball(.17); add(g, hl, S(0xfff2cf, .2, 0, 1.3), 0, 1.15, -2.36); glow(g, 0xffe9b8, 1.5, 0, 1.15, -2.6, 1); [-.7, .7].forEach(x => { add(g, box(.18, .14, .05), S(0xff1a2a, .3, 0, 4), x, .95, 2.06); glow(g, 0xff2030, 1, x, .95, 2.15, 1.3); });
    const led = []; for (let i = 0; i < 24; i++) [1, -1].forEach(s => led.push({ x: s * .97, y: 2.5, z: -1.1 + i * .135, c: [0xff3d8f, 0x35d6ff, 0xffe14d][i % 3] })); const lm = new T.MeshBasicMaterial(); lm.color.setScalar(2.2); g.userData.led = inst(g, ball(.035, 6, 5), lm, led);
    wheel(g, .36, 0, .36, -1.9, .18); wheel(g, .36, -.82, .36, 1.35, .2); wheel(g, .36, .82, .36, 1.35, .2); return g;
  }
  function longtail(len = 9) { // 舳先は -z
    const g = new T.Group(), n = 24, q = new T.PlaneGeometry(1, 1, 10, n), P = q.attributes.position;
    for (let i = 0; i < P.count; i++) { const k = P.getY(i) + .5, a = P.getX(i) * 2, w = Math.pow(Math.sin(clamp(k * .86 + .1) * Math.PI), .55) * 1.05, bow = Math.pow(1 - k, 4) * 2.4 + Math.pow(k, 8) * .5; P.setXYZ(i, a * w * (.75 + .25 * Math.abs(a)), a * a * .85 + bow, (k - .5) * len); }
    q.computeVertexNormals(); const m = rough(0x8b4a22, 2.5, .4, .55); m.side = T.DoubleSide; add(g, q, m); add(g, box(1.5, .06, len * .62), S(0xb98352, .7), 0, .3, .3); for (let i = 0; i < 4; i++) add(g, box(1.7, .07, .4), S(0xd09a63, .6), 0, .62, -1.6 + i * 1.25);
    const cn = new T.Group(); g.add(cn); g.userData.canopy = cn; const r = new T.CylinderGeometry(1.15, 1.15, len * .5, 20, 1, true, -1.05, 2.1); r.rotateX(Math.PI / 2); const cm = new T.MeshStandardMaterial({ color: 0xe0195f, side: T.DoubleSide, roughness: .7 }); add(cn, r, cm, 0, 1.55, .6).rotation.z = 0; [1, -1].forEach(s => [-1.4, .6, 2.6].forEach(z => add(cn, cyl(.03, .03, 1.5, 6), S(0xe3e7ea, .3, .8), s * .95, 1.4, z)));
    const gl = []; [0xffa61c, 0xe0195f, 0xffffff].forEach((c, j) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; gl.push({ x: Math.cos(a) * .3, y: 2.15 - j * .28 + Math.sin(a) * .25, z: -len / 2 + .3 + j * .16, s: .1, c }); } }); inst(g, sph, vary(.9), gl); add(g, box(.5, .5, .8), S(0x3a3f47, .5, .6), 0, 1.1, len / 2 - .4); const sh = add(g, cyl(.04, .04, 4, 6), S(0x9aa0a6, .4, .8), 0, .5, len / 2 + 1.5); sh.rotation.x = 1.25; return g;
  }
  function speedboat() { const g = new T.Group(), q = longtail(8); q.children.slice(1).forEach(c => c.visible = false); q.children[0].material = Object.assign(new T.MeshStandardMaterial({ color: 0xf6f8fa, roughness: .2, side: T.DoubleSide })); q.scale.set(1.15, .75, 1); g.add(q); add(g, box(1.9, .1, 5), S(0xdfe4e8, .5), 0, .5, .6); add(g, box(1.9, .1, 3), S(0x1f6fd6, .4), 0, 2.3, .8); [1, -1].forEach(s => [-.5, 2.1].forEach(z => add(g, cyl(.04, .04, 1.8, 6), S(0xe3e7ea, .2, .9), s * .85, 1.4, z))); [-.5, .5].forEach(x => add(g, box(.45, 1, .5), S(0x20242a, .3), x, .9, 4.1)); return g; }
  function train(n = 3) { // 先頭は -z
    const g = new T.Group(); for (let k = 0; k < n; k++) {
      const c = new T.Group(); c.position.z = k * 15.4; g.add(c); add(c, box(3, 1.9, 14.6), S(0xf3efe4, .35, .15), 0, 2, 0); add(c, box(3.04, .5, 14.62), S(0xe0195f, .35, .15), 0, 1.35, 0); add(c, box(3.04, .18, 14.62), S(0xffb81c, .35, .15), 0, 1.75, 0);
      const rs = new T.Shape(); rs.moveTo(-1.6, 0); rs.quadraticCurveTo(-1.5, .75, 0, .8); rs.quadraticCurveTo(1.5, .75, 1.6, 0); rs.closePath(); const rf = new T.ExtrudeGeometry(rs, { depth: 14.7, bevelEnabled: false, curveSegments: 10 }); rf.translate(0, 0, -7.35); add(c, rf, S(0x9aa3ab, .45, .4), 0, 3.9, 0);
      [1, -1].forEach(s => [-5.6, 5.6].forEach(z => add(c, box(.25, 1, 2.8), S(0xf3efe4, .35, .15), s * 1.38, 3.4, z))); for (let i = 0; i < 6; i++) [1, -1].forEach(s => add(c, box(.16, 1, .28), S(0xf3efe4, .35, .15), s * 1.42, 3.4, -4.1 + i * 1.64)); add(c, box(2.9, 1, .2), S(0xf3efe4, .35, .15), 0, 3.4, -7.2); add(c, box(2.9, 1, .2), S(0xf3efe4, .35, .15), 0, 3.4, 7.2); add(c, box(2.6, .1, 8), S(0xffd89a, .5, 0, 1.6), 0, 3.85, 0);
      add(c, box(2.4, .5, 13), S(0x25282d, .8), 0, .85, 0); [-5, -3.6, 3.6, 5].forEach(z => wheel(c, .42, -1, .45, z, .2)); [-5, -3.6, 3.6, 5].forEach(z => wheel(c, .42, 1, .45, z, .2)); (g.userData.wheels ||= []).push(...c.userData.wheels);
    }
    add(g, box(2.3, .8, .1), S(0x10161d, .08, .5), 0, 3.35, -7.36); add(g, ball(.24), S(0xfff2cf, .2, 0, 3), 0, 4.05, -7.3); glow(g, 0xffedc0, 2.4, 0, 4.05, -7.7, 1.2); return g;
  }

  // ---- 建物 ----
  function prang(h) {
    const g = new T.Group(), W = patch(new T.MeshStandardMaterial({ color: 0xefe6d8, roughness: .55 }), {}, 'vec2 dd=vec2(atan(vLP.z,vLP.x)*9.,vLP.y*1.6);vec2 df=fract(dd)-.5;float fl=smoothstep(.34,.28,length(df));vec3 tc=mix(vec3(.75,.2,.3),mix(vec3(.1,.5,.42),vec3(.9,.62,.15),step(.66,hh(floor(dd)))),step(.33,hh(floor(dd))));float fq=smoothstep(.35,1.,fwidth(dd.y));diffuseColor.rgb=mix(diffuseColor.rgb,tc,fl*.7*(1.-fq)+.16*fq);diffuseColor.rgb*=.75+.5*fb(vLP.xy*.5);'), n = 13; let y = 0;
    for (let i = 0; i < n; i++) { const k = 1 - i / n, r = h * (.055 + .3 * Math.pow(k, 2.1)), hh = h * (i < 4 ? .05 : .068), s = new T.Shape(), st = r * .2; [[-r, -r + 2 * st], [-r + st, -r + 2 * st], [-r + st, -r + st], [-r + 2 * st, -r + st], [-r + 2 * st, -r], [r - 2 * st, -r], [r - 2 * st, -r + st], [r - st, -r + st], [r - st, -r + 2 * st], [r, -r + 2 * st], [r, r - 2 * st], [r - st, r - 2 * st], [r - st, r - st], [r - 2 * st, r - st], [r - 2 * st, r], [-r + 2 * st, r], [-r + 2 * st, r - st], [-r + st, r - st], [-r + st, r - 2 * st], [-r, r - 2 * st]].forEach((p, j) => j ? s.lineTo(...p) : s.moveTo(...p)); const q = new T.ExtrudeGeometry(s, { depth: hh, bevelEnabled: true, bevelSize: h * .006, bevelThickness: h * .006, bevelSegments: 1 }); q.rotateX(-Math.PI / 2); q.translate(0, y, 0); add(g, q, W); y += hh + h * .006; }
    const top = lathe([[.055, 0], [.06, .03], [.05, .07], [.02, .1], [0, .11]].map(p => [p[0] * h, p[1] * h]), 20); add(g, top, W, 0, y, 0); add(g, new T.ConeGeometry(h * .012, h * .14, 8), GOLD, 0, y + h * .16, 0); return g;
  }
  const bell = [[.3, 0], [.3, .05], [.275, .055], [.275, .11], [.245, .115], [.245, .16], [.215, .17], [.21, .2], [.2, .26], [.17, .34], [.13, .41], [.105, .45], [.1, .46], [.1, .5], [.075, .505], [.07, .53], [.066, .535], [.06, .57], [.056, .575], [.05, .61], [.046, .615], [.04, .66], [.034, .7], [.02, .84], [.001, 1]];
  const chedi = (h, mat) => { const g = new T.Group(); add(g, lathe(bell.map(p => [p[0] * h, p[1] * h]), 40), mat); return g; };
  function temple(w, d) {
    const g = new T.Group(), M1 = S(0xf7f1e8, .5), tile = (c, e) => patch(new T.MeshStandardMaterial({ color: c, roughness: .38, side: T.DoubleSide }), {}, `vec2 tq=vLP.zy*vec2(2.6,4.);tq.x+=.5*mod(floor(tq.y),2.);vec2 tf=fract(tq);float ta=smoothstep(.35,1.,fwidth(tq.y));diffuseColor.rgb*=mix(.6+.5*smoothstep(0.,.45,tf.y)*smoothstep(.5,.25,abs(tf.x-.5)),.85,ta);${e}`);
    add(g, box(w * 1.6, 1, d * 1.35), S(0xe9e0d3, .6), 0, .5, 0); add(g, box(w * 1.45, .5, d * 1.25), M1, 0, 1.2, 0); add(g, box(w, 7, d), M1, 0, 4.9, 0);
    const col = []; for (let i = 0; i < 9; i++) [1, -1].forEach(s => col.push({ x: s * w * .64, y: 4.9, z: -d * .56 + i * d * .14 })); for (let i = 0; i < 4; i++) [1, -1].forEach(s => col.push({ x: -w * .42 + i * w * .28, y: 4.9, z: s * d * .58 })); inst(g, cyl(.36, .44, 7, 16), M1, col); inst(g, cyl(.56, .4, .7, 16), GOLD, col.map(c => ({ ...c, y: 8.1 })));
    const wn = []; for (let i = 0; i < 6; i++) [1, -1].forEach(s => wn.push({ x: s * (w / 2 + .03), y: 4.6, z: -d * .4 + i * d * .16, sx: .15, sy: 2.8, sz: 1.2 })); inst(g, unit, S(0xffc46a, .5, 0, 1.3), wn); inst(g, unit, GOLD, wn.flatMap(q => [{ ...q, sx: .2, sy: .25, sz: 1.7, y: 6.15 }, { ...q, sx: .2, sy: .2, sz: 1.7, y: 3.1 }]));
    const roof = (rw, rh, rd, y) => {
      const pt = k => [rw * k, rh * Math.pow(1 - k, 1.45)];
      [[1, 0x1c7a5a, 0, 1], [.9, 0xd2542a, .09, .97]].forEach(([k1, c, up, zz]) => [1, -1].forEach(s => { const q = new T.PlaneGeometry(1, rd * zz, 14, 1), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const k = (P.getX(i) + .5) * k1, [x, yy] = pt(k); P.setXYZ(i, s * x, yy + up, P.getY(i)); } if (s > 0) q.index.array.reverse(); q.computeVertexNormals(); add(g, q, tile(c, ''), 0, y, 0); }));
      const sh = new T.Shape(); sh.moveTo(-rw * .8, pt(.8)[1]); for (let i = 7; i >= 0; i--) { const p = pt(i / 10); sh.lineTo(-p[0], p[1]); } for (let i = 1; i <= 8; i++) { const p = pt(i / 10); sh.lineTo(p[0], p[1]); } sh.closePath();
      [1, -1].forEach(z => { const q = new T.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }); add(g, q, GOLD, 0, y - .1, z * rd * .47); const pts = [[0, 0], [0, .9], [.25, 1.9], [.05, 2.7], [-.25, 3.3]].map(p => new T.Vector3(0, rh + p[1], z * (rd / 2 + p[0] * 1.4))); add(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 14, .13, 7), GOLD, 0, y, 0); [1, -1].forEach(s => { const c = []; for (let i = 0; i <= 10; i++) { const p = pt(i / 10); c.push(new T.Vector3(s * p[0], p[1] + .1, z * rd / 2)); } c.push(new T.Vector3(s * (rw + .5), .9, z * rd / 2)); add(g, new T.TubeGeometry(new T.CatmullRomCurve3(c), 26, .15, 7), GOLD, 0, y, 0); }); });
    };
    roof(w * .86, 4.6, d * 1.3, 8.2); roof(w * .66, 5, d * 1.02, 10.1); roof(w * .48, 5.4, d * .74, 12.2); [1, -1].forEach(s => { add(g, box(2.4, 4.6, .2), S(0x7a1730, .4), 0, 3.8, s * (d / 2 + .05)); add(g, box(3, .4, .3), GOLD, 0, 6.3, s * (d / 2 + .08)); }); glow(g, 0xffa84a, 10, 0, 4, d / 2 + 1.5, .8); return g;
  }
  function city(g, n, f, mat, tones = [0x8d8f9c, 0xa59a94, 0x6f7f95, 0xb4aaa0, 0x59667d, 0x94827e]) {
    const a = [], t = []; for (let i = 0; i < n; i++) { const q = f(i); if (!q) continue; const [x, z, w, d, h] = q, c = tones[i % tones.length]; a.push({ x, y: h / 2, z, sx: w, sy: h, sz: d, c }); if (h > 24) { a.push({ x, y: h + 1.5, z, sx: w * .6, sy: 3, sz: d * .6, c }); if (i % 3 === 0) { t.push(x, h + 9, z); a.push({ x, y: h + 5, z, sx: .3, sy: 9, sz: .3, c: 0x444444 }); } } }
    inst(g, unit, mat, a); return t.length ? points(g, t, 0xff2a2a, 3, 2.5) : null;
  }
  function fuji(s) { const q = new T.ConeGeometry(1, 1, 96, 40, true), P = q.attributes.position, c = [], k = new T.Color(); for (let i = 0; i < P.count; i++) { const y = P.getY(i) + .5, a = Math.atan2(P.getZ(i), P.getX(i)), rg = Math.sin(a * 11) * .5 + Math.sin(a * 23 + 2) * .3 + Math.sin(a * 41) * .2, r = (Math.pow(1 - y, 1.55) * .95 + .055) * (1 + rg * .035 * (1 - y)); P.setXYZ(i, Math.cos(a) * r, y * .62 + rg * .004, Math.sin(a) * r); k.set(0x41597f).lerp(new T.Color(0xffffff), ease(y + rg * .09, .5, .62)); c.push(k.r, k.g, k.b); } q.setAttribute('color', new T.Float32BufferAttribute(c, 3)); q.computeVertexNormals(); const m = new T.Mesh(q, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: T.DoubleSide })); m.scale.setScalar(s); return m; }

  // ---- 人物（デフォルメ） ----
  const MEMBERS = [
    { n: 'さぁや', tag: '#ffe08a', hair: 0xa07a55, len: 1.05, top: 0xf6f1e6, inner: 0x22202b, low: 0xc9b6a2, skirt: 1 },
    { n: 'あおい', tag: '#ffb3c9', hair: 0x6e2a2a, len: 1.9, top: 0xf3e3bd, inner: 0x1f2233, low: 0x9a6238, skirt: 1 },
    { n: 'さやねえ', tag: '#a8eee2', hair: 0x1f1b22, len: 1.2, top: 0xdcc7a6, inner: 0xdcc7a6, low: 0xdcc7a6, skirt: 1 },
    { n: 'ぶる', tag: '#bcd0ff', hair: 0x17151b, len: 0, top: 0x26272d, inner: 0x3a3c45, low: 0x33343c, skirt: 0 }];
  function person(d, sit) {
    const g = new T.Group(), b = new T.Group(), K = S(0xf3c9a5, .6), H = S(d.hair, .45), A = S(d.top, .8), L = S(d.low, .85); g.add(b);
    const legs = [-.27, .27].map(x => { const l = new T.Group(); l.position.set(x, 1.35, 0); const q = cyl(.19, .15, 1.15, 12); q.translate(0, -.58, 0); add(l, q, d.skirt ? K : L); add(l, caps(.15, .22), S(0xfafafa, .6), 0, -1.2, .1).rotation.x = 1.57; if (sit) l.rotation.x = -1.45; b.add(l); return l; });
    if (d.skirt) { const q = lathe([[.46, .85], [.56, .5], [.82, 0], [.78, -.02]], 24), m = L.clone(); m.side = T.DoubleSide; const s = add(b, q, m, 0, 1, 0); if (sit) { s.scale.set(1, .6, 1.25); s.position.set(0, 1.2, .2); } }
    add(b, lathe([[.5, 0], [.56, .25], [.58, .7], [.46, 1.05], [.2, 1.2], [0, 1.22]], 24), A, 0, 1.45, 0).scale.z = .8; add(b, box(.34, .95, .1), S(d.inner, .8), 0, 1.98, .43); add(b, cyl(.17, .19, .3, 12), K, 0, 2.7, 0);
    const arms = [-1, 1].map(s => { const a = new T.Group(), e = new T.Group(); a.position.set(s * .54, 2.42, 0); add(a, caps(.16, .4), A, 0, -.3, 0); e.position.y = -.58; add(e, caps(.13, .36), A, 0, -.24, 0); add(e, ball(.15, 12, 9), K, 0, -.55, 0); a.add(e); a.userData.elbow = e; b.add(a); return a; });
    const hd = new T.Group(); hd.position.y = 3.35; b.add(hd); add(hd, ball(.78, 32, 24), K).scale.set(1, .98, .94); [-1, 1].forEach(s => add(hd, ball(.13, 10, 8), K, s * .77, -.05, 0));
    add(hd, new T.SphereGeometry(.87, 32, 18, 0, 6.3, 0, 1.5), H, 0, .07, -.07).rotation.x = -.34; const fr = H.clone(); fr.side = T.DoubleSide; for (let i = 0; i < 9; i++) { const a = -.95 + i * .2375, l = add(hd, caps(.13, .3 + (i % 2) * .07), fr, Math.sin(a) * .74, .42 + Math.cos(a * 1.4) * .08, Math.cos(a) * .7); l.rotation.set(.35, a, d.len ? 0 : .35); l.scale.z = .5; }
    const back = new T.Group(); hd.add(back); if (d.len) { add(back, caps(.68, d.len * .8), H, 0, -.1 - d.len * .42, -.26).scale.set(1.08, 1, .6); [-1, 1].forEach(s => { const q = add(back, caps(.16, d.len * .8), H, s * .74, -.05 - d.len * .4, .2); q.scale.z = .8; }); }
    const eyes = [-.27, .27].map(x => { const e = add(hd, ball(.095, 12, 10), S(0x2a1a20, .15), x, -.06, .7); e.scale.set(.85, 1.35, .5); add(e, ball(.03, 6, 5), S(0xffffff, .2, 0, .6), .03, .04, .09); add(hd, box(.2, .035, .03), H, x, .14, .74); add(hd, ball(.12, 10, 8), S(0xf59a97, .9), x * 1.75, -.25, .6).scale.set(1, .6, .3); return e; });
    const mo = new T.TorusGeometry(.13, .026, 8, 16, Math.PI); add(hd, mo, S(0xb04252, .6), 0, -.25, .73).rotation.z = Math.PI;
    const tg = d.n && new T.Sprite(new T.SpriteMaterial({ map: canvasTex(256, 80, x => { x.fillStyle = d.tag; x.beginPath(); x.roundRect(6, 8, 244, 64, 32); x.fill(); x.fillStyle = '#2b0d33'; x.font = '900 38px "Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d.n, 128, 42); }), fog: false, depthTest: false, transparent: true, toneMapped: false })); if (tg) { tg.scale.set(2.5, .78, 1); tg.position.y = 4.9; tg.renderOrder = 9; g.add(tg); }
    const k = rnd(9);
    // mode: idle / walk / cheer / type / ride / candle
    g.userData.act = (t, mode) => {
      t += k; const q = t * 6, bl = t % 3.7 < .13 ? .1 : 1.35; eyes.forEach(e => { e.scale.y = bl; }); hd.rotation.set(Math.sin(t * .9) * .05, Math.sin(t * .6) * .22, Math.sin(t * .8) * .05); b.position.y = 0; b.rotation.z = 0; b.scale.y = 1 + Math.sin(t * 2.2) * .008;
      const [l, r] = arms, el = l.userData.elbow, er = r.userData.elbow, set = (a, x, z, e, ex) => { a.rotation.set(x, 0, z); e.rotation.set(ex, 0, 0); };
      if (mode === 'walk') { legs[0].rotation.x = Math.sin(q) * .55; legs[1].rotation.x = -Math.sin(q) * .55; set(l, -Math.sin(q) * .5, -.12, el, -.35); set(r, Math.sin(q) * .5, .12, er, -.35); b.position.y = Math.abs(Math.cos(q)) * .08; }
      else if (mode === 'cheer') { const j = Math.abs(Math.sin(t * 4.6)); b.position.y = sit ? j * .08 : j * .55; if (!sit) legs.forEach((g, i) => { g.rotation.x = -j * .3 * (i ? 1 : .4); }); set(l, -.1, -2.55 + Math.sin(q) * .25, el, -.2); set(r, -.1, 2.55 - Math.sin(q + 1) * .25, er, -.2); hd.rotation.x = -.14; }
      else if (mode === 'type') { set(l, -.65 + Math.sin(t * 17) * .025, .1, el, -1); set(r, -.65 + Math.sin(t * 19 + 2) * .025, -.1, er, -1); hd.rotation.x = .16 + Math.sin(t * .7) * .04; }
      else if (mode === 'ride') { b.rotation.z = Math.sin(t * 1.7) * .06; set(l, -.5, -.1, el, -.5); set(r, -.2, 2.3 + Math.sin(t * 5) * .28, er, -.3); hd.rotation.y = Math.sin(t * .8) * .5; }
      else if (mode === 'candle') { legs[0].rotation.x = Math.sin(t * 3.4) * .32; legs[1].rotation.x = -Math.sin(t * 3.4) * .32; set(l, -.75, .28, el, -1.2); set(r, -.75, -.28, er, -1.2); hd.rotation.set(.12, 0, 0); }
      else { set(l, 0, -.16, el, -.2); set(r, 0, k % 2 > 1 ? 2.5 + Math.sin(t * 7) * .3 : .16, er, -.25); b.rotation.z = Math.sin(t * 1.4) * .025; }
    }; return g;
  }
  const crew = (sc, sit) => MEMBERS.map(d => { const p = person(d, sit); p.scale.setScalar(sc); return p; });
  return { T, rnd, time, clamp, mix, ease, S, vary, GOLD, GLASS, HASH, patch, towers, water, rough, brick, add, box, cyl, ball, lathe, caps, unit, sph, flat, inst, canvasTex, dot, puff, glow, points, clouds, board, signMat, trees, bushes, plane, car, tuktuk, longtail, speedboat, train, prang, chedi, bell, temple, city, fuji, MEMBERS, person, crew };
};
