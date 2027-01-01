/* 描画エンジン: 場面の切り替え、空、光、カメラ、画質の自動調整、ランタン。 */
window.createWorld = function (canvas, opts) {
  const T = window.THREE, k = makeKit(T), SC = makeScenes(k), END = SC.length - 1, { clamp, mix, ease } = k, still = !!opts.still;
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.info.autoReset = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 4000); scene.fog = new T.FogExp2(0xffffff, 0);
  const coarse = matchMedia('(pointer: coarse)').matches; let Q = opts.quality ?? (coarse ? 1 : 2), P2;

  // ---- 空: 太陽・月・雲・星 ----
  const U = { z: { value: new T.Color() }, h: { value: new T.Color() }, s: { value: new T.Vector3() }, c: { value: new T.Color() }, size: { value: 1 }, moon: { value: 0 }, cl: { value: 0 }, st: { value: 0 }, t: k.time, gr: { value: new T.Color() } };
  const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 z,h,s,c,gr;uniform float size,moon,cl,st,t;varying vec3 d;' + k.HASH + `
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 col=mix(h,z,1.-pow(1.-y,2.6));float sd=max(dot(v,normalize(s)),0.);
    col+=c*(pow(sd,7.)*.16+pow(sd,60.)*.35)*(1.-moon*.72)*step(.001,size);
    vec3 a=floor(v*190.),f=fract(v*190.)-.5;float r=hh(a.xy+a.z*17.3);col+=st*step(.988,r)*smoothstep(.42,.0,length(f))*(.6+.6*sin(t*2.+r*900.))*smoothstep(.02,.25,v.y)*1.6;
    vec2 q=v.xz/(v.y+.12)*1.1+t*.006;float n=fb(q*1.3+fb(q*2.1)*.7);float m=smoothstep(.62-cl*.26,.92-cl*.1,n)*smoothstep(.0,.16,v.y);float n2=fb((q+normalize(s).xz*.12)*1.3+fb(q*2.1)*.7);vec3 cc=mix(h,vec3(1.),.45)*(.72+.6*clamp(n-n2+.25,0.,1.))+c*pow(sd,5.)*.3;cc*=mix(1.,.32,moon);
    float ang=acos(clamp(dot(v,normalize(s)),-1.,1.)),rad=.028*size;
    if(size>0.){if(moon>.5){vec3 e=normalize(s),x=normalize(cross(vec3(0,1,0),e)),w=cross(e,x);vec2 p=vec2(dot(v,x),dot(v,w))/rad;float dk=smoothstep(1.,.96,ang/rad);float cr=fb(p*1.7+4.)*.75+fb(p*5.+9.)*.25;col=mix(col,c*(.95+.45*smoothstep(.62,.36,cr))*1.15*(.82+.18*sqrt(max(0.,1.-dot(p,p)))),dk);col+=c*exp(-max(ang-rad,0.)*9.)*.2*(1.-dk);}else col+=c*smoothstep(rad,rad*.75,ang)*9.;}
    col=mix(col,cc,m*.85);col=mix(col,mix(h,gr,.5),smoothstep(0.,-.25,v.y));gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const sky = new T.Mesh(new T.SphereGeometry(3000, 48, 32), skyM); sky.renderOrder = -9; sky.frustumCulled = false; scene.add(sky);
  const hemi = new T.HemisphereLight(0xffffff, 0x888888, 1), sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(hemi, sun, sun.target);
  const pm = new T.PMREMGenerator(R), es = new T.Scene(), esky = new T.Mesh(sky.geometry, skyM); es.add(esky); let envRT = null, envU = -9;
  const bake = () => { const o = pm.fromScene(es, 0, 1, 4000); if (envRT) envRT.dispose(); envRT = o; scene.environment = o.texture; };

  // ---- 場面転換: 雲を突き抜ける ----
  const V = { a: { value: 0 }, c: { value: new T.Color() }, t: k.time, x: { value: 1 } }, veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: V, vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float a,t,x;uniform vec3 c;varying vec2 v;' + k.HASH + 'void main(){vec2 p=v*vec2(x,1.);float r=length(p);vec2 d=p/(r+.15);float n=fb(d*2.2+vec2(r*1.5-t*1.4,t*.3))*.7+fb(p*3.+t*.4)*.4;float m=smoothstep(1.05-a*1.25,1.3-a*1.25,n+.35+r*.35*(1.-a));gl_FragColor=vec4(c*(.82+.3*n),clamp(m,0.,1.));}' })); veil.frustumCulled = false; veil.renderOrder = 99; scene.add(veil);

  // ---- ランタン ----
  const LN = 60, lm = k.patch(new T.MeshStandardMaterial({ color: 0xffb060, roughness: .8, side: T.DoubleSide, fog: false }), {}, 'totalEmissiveRadiance+=mix(vec3(3.4,1.5,.35),vec3(1.1,.28,.05),smoothstep(0.,2.1,vLP.y*0.+position2));'.replace('position2', 'vLN.y+.9')), lan = new T.InstancedMesh(k.lathe([[.42, 0], [.55, .2], [.78, .9], [.76, 1.5], [.5, 1.95], [0, 2.1]], 20), lm, LN); lan.frustumCulled = false; scene.add(lan);
  const lp = k.points(scene, new Array(LN * 3).fill(-9999), 0xff8a2c, 5, 1.1); lp.material.fog = false; const ls = [], lo = new T.Object3D(), ray = new T.Raycaster(), v3 = new T.Vector3(); let li = 0;
  const lantern = (x, y) => { ray.setFromCamera({ x, y }, cam); v3.copy(ray.ray.direction).multiplyScalar(10 + Math.random() * 9).add(ray.ray.origin); ls[li++ % LN] = { x: v3.x, y: v3.y, z: v3.z, t: now, k: Math.random() * 6, s: .42, n: cur }; if (still) draw(); };

  // ---- 組み立てと切り替え ----
  const built = [], get = i => { if (!SC[i]) return null; if (!built[i]) { const g = new T.Group(); g.visible = false; scene.add(g); SC[i].build(g); g.traverse(m => { if (m.isMesh && !m.material.transparent && !(m.material instanceof T.ShaderMaterial)) { m.castShadow = m.castShadow !== false || true; m.receiveShadow = true; } }); built[i] = g; } return built[i]; };
  const C = (u, v) => u.value.set ? (v && v.isColor ? u.value.copy(v) : u.value.set(v)) : 0;
  function dress(e) { C(U.z, e.z); C(U.h, e.h); U.s.value.set(...e.sun); C(U.c, e.sc); U.size.value = e.size ?? 1; U.moon.value = e.moon || 0; U.cl.value = e.cl || 0; U.st.value = e.st || 0; C(U.gr, e.gr); scene.fog.color.copy(U.h.value); scene.fog.density = e.fog; sun.color.set(e.l); if (e.l.isColor) sun.color.copy(e.l); sun.intensity = e.i; hemi.intensity = e.hm * .55; hemi.color.copy(U.z.value).lerp(U.h.value, .6).lerp(new T.Color(0xffffff), .3); hemi.groundColor.set(e.gr); R.toneMappingExposure = e.ex; scene.environmentIntensity = e.moon ? .75 : .6; }
  let cur = -1; const fc = new T.Vector3();
  function enter(i) { const g = get(i); built.forEach(b => { if (b) b.visible = b === g; }); cur = i; const s = SC[i].shadow || 30, c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 260; c.updateProjectionMatrix(); dress(SC[i].env); bake(); envU = 0; ls.forEach((q, j) => { if (q && q.n !== i) ls[j] = null; }); }

  // ---- 画質 ----
  let comp, bloom, ink, W = 1, H = 1;
  // 旅ノート風の仕上げ: 茶色のペン線、水彩のにじみ、紙の目
  const INK = { uniforms: { tDiffuse: { value: null }, px: { value: new T.Vector2(1 / 800, 1 / 600) }, s: { value: 1 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform vec2 px;uniform float s;varying vec2 v;' + k.HASH + `
    float L(vec2 p){return dot(texture2D(tDiffuse,p).rgb,vec3(.299,.587,.114));}
    void main(){vec2 f=gl_FragCoord.xy/s;vec2 w=(vec2(nn(f*.045),nn(f*.045+19.))-.5)*px*s*3.2;vec2 p=v+w;
      vec3 c=texture2D(tDiffuse,p).rgb;c=mix(c,(texture2D(tDiffuse,p+px*s*vec2(2.,1.)).rgb+texture2D(tDiffuse,p-px*s*vec2(1.,2.)).rgb)*.5,.35);
      vec2 d=px*s*1.15;float a=L(p-d),b=L(p+vec2(0.,-d.y)),cc=L(p+vec2(d.x,-d.y)),dd=L(p+vec2(-d.x,0.)),e=L(p+vec2(d.x,0.)),g=L(p+vec2(-d.x,d.y)),h=L(p+vec2(0.,d.y)),i=L(p+d);
      float gx=cc+2.*e+i-a-2.*dd-g,gy=g+2.*h+i-a-2.*b-cc;float edge=smoothstep(.22,.8,length(vec2(gx,gy)));
      float l=dot(c,vec3(.299,.587,.114));float q=(floor(l*6.)+smoothstep(.3,.7,fract(l*6.)))/6.;c*=mix(1.,(q+.04)/(l+.04),.45);
      c=mix(vec3(dot(c,vec3(.333))),c,.92);c=c*.86+vec3(.13,.115,.085);c*=vec3(1.,.975,.92);
      c=mix(c,vec3(.23,.17,.15),edge*(.45+.35*nn(f*.12)));c*=.9+.12*fb(f*.02)+.07*nn(f*.75);
      gl_FragColor=vec4(c,1.);}` };
  function quality(q) { Q = q; const pr = Math.min(devicePixelRatio || 1, [1, 1.4, 1.75][q]); R.setPixelRatio(pr); sun.shadow.mapSize.setScalar([1024, 1024, 2048][q]); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.castShadow = q > 0; if (comp) { comp.dispose(); comp = null; } if (q > 0) { const rt = new T.WebGLRenderTarget(W * pr, H * pr, { type: T.HalfFloatType, samples: q > 1 ? 4 : 2 }); comp = new T.EffectComposer(R, rt); comp.addPass(new T.RenderPass(scene, cam)); bloom = new T.UnrealBloomPass(new T.Vector2(W / 2, H / 2), .5, .55, 1); comp.addPass(bloom); comp.addPass(new T.OutputPass()); ink = new T.ShaderPass(INK); comp.addPass(ink); } resize(); }
  function resize() { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; R.setSize(W, H, false); if (comp) { comp.setPixelRatio(R.getPixelRatio()); comp.setSize(W, H); } if (ink) { const pr = R.getPixelRatio(); ink.uniforms.px.value.set(1 / (W * pr), 1 / (H * pr)); ink.uniforms.s.value = pr; } cam.aspect = W / H; V.x.value = W / H; W < H ? cam.setViewOffset(W, H, 0, H * .17, W, H) : cam.setViewOffset(W, H, -W * (W < 1200 ? .2 : .15), 0, W, H); cam.updateProjectionMatrix(); }

  let target = 0, p = 0, last = 0, now = 0, raf = 0, on = false, mx = 0, my = 0, sx = 0, sy = 0, vel = 0, slow = 0, cnt = 0; const A = new T.Vector3(), B = new T.Vector3();
  const local = p => { const i = clamp(Math.round(p), 0, END), q = p - i; return [i, i === 0 ? clamp(q * 2) : i === END ? clamp((q + .5) * 2) : clamp(q + .5)]; };
  function draw() {
    const [i, u] = local(p), s = SC[i]; if (i !== cur) enter(i); k.time.value = now; s.update(u, now); if (s.env.live) { dress(s.env); if (Math.abs(u - envU) > .12) { bake(); envU = u; } }
    const d = Math.abs(p - Math.floor(p) - .5); V.a.value = p < .3 || p > END - .3 ? 0 : 1 - ease(d, .012, .13); veil.visible = V.a.value > .001; if (veil.visible) { const a = Math.floor(p), b = Math.min(END, a + 1); V.c.value.set(SC[a].env.veil).lerp(new T.Color(SC[b].env.veil), ease(p - a, .42, .58)); }
    s.cam(u, now, A, B); A.sub(B).multiplyScalar(W < H ? s.pull || 1.3 : W < 1200 ? 1.2 : 1.06).add(B); cam.position.copy(A); cam.up.set(0, 1, 0); cam.lookAt(B); cam.translateX(sx * A.distanceTo(B) * .05); cam.translateY(sy * A.distanceTo(B) * .025); cam.lookAt(B); cam.rotateZ(clamp(vel * .02, -.03, .03)); const fov = (W < H ? 66 : 50) + Math.min(16, Math.abs(vel) * 7) + V.a.value * 14; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } sky.position.copy(cam.position);
    s.focus ? s.focus(fc) : fc.copy(B); sun.target.position.copy(fc); v3.set(...s.env.sun).normalize(); v3.y = Math.max(v3.y, .32); sun.position.copy(fc).addScaledVector(v3.normalize(), 120);
    const P = lp.geometry.attributes.position; for (let j = 0; j < LN; j++) { const q = ls[j]; if (!q) { lo.scale.setScalar(0); lo.updateMatrix(); lan.setMatrixAt(j, lo.matrix); P.setXYZ(j, 0, -9999, 0); continue; } const e = now - q.t, a = Math.min(1, .15 + e * 1.5) * clamp(1 - (e - 20) / 6) * q.s; lo.position.set(q.x + Math.sin(e * .6 + q.k) * .5, q.y + e * .75, q.z - e * .3); lo.rotation.set(Math.sin(e + q.k) * .1, e * .25, Math.cos(e * .8 + q.k) * .08); lo.scale.setScalar(a); lo.updateMatrix(); lan.setMatrixAt(j, lo.matrix); P.setXYZ(j, lo.position.x, a ? lo.position.y + .3 : -9999, lo.position.z); } P.needsUpdate = true; lan.instanceMatrix.needsUpdate = true;
    if (comp) { bloom.strength = s.env.bl * .4; comp.render(); } else R.render(scene, cam);
  }
  function loop(ms) { if (!on) return; raf = requestAnimationFrame(loop); const raw = Math.max(0, (ms - last) / 1000 || 0), d = Math.min(.05, raw), o = p, c = cur; last = ms; now += d; const e = 1 - Math.exp(-d * 5); p += (target - p) * e; if (Math.abs(target - p) > 1.2) p = target - Math.sign(target - p) * .62; vel += ((d ? (p - o) / d : 0) - vel) * .12; sx += (mx - sx) * e * .5; sy += (my - sy) * e * .5; draw();
    if (c === cur && raw < .5) { slow += raw; if (++cnt >= 50) { if (slow / cnt > .03 && Q > 0 && !opts.fixed) quality(Q - 1); slow = cnt = 0; } } else slow = cnt = 0; }
  quality(Q); setTimeout(function warm() { for (let i = 0; i <= END; i++) { const j = [cur + 1, cur + 2, i].find(n => SC[n] && !built[n]); if (j !== undefined) { const g = get(j); g.visible = true; try { R.compile(scene, cam); } catch (e) {} g.visible = false; return setTimeout(warm, 350); } } }, still || opts.fixed ? 1e9 : 900);
  return { size() { resize(); if (!on) draw(); }, lantern, end: END, go(x) { target = clamp(x, 0, END); if (still) { p = Math.round(target); if (p === 0) p = 0; draw(); } }, look(x, y) { if (!still) { mx = x; my = y; } },
    run(x) { if (still || on === x) return; on = x; cancelAnimationFrame(raf); if (x) { last = performance.now(); raf = requestAnimationFrame(loop); } }, snap(x, t = 5) { target = p = x; now = t; vel = 0; draw(); } };
};
