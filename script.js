/* Ileena Singh Grewal: resume as a comic about microorganisms.

   One fixed WebGL canvas holds five scenes, side by side in space:
     0 prologue     a pond-water microscope field (bacterium, phage, amoeba...)
     1 replication  helicase unzips DNA, polymerases build two new strands
     2 transcription RNA polymerase reads DNA and writes an mRNA chain
     3 translation  a ribosome reads the mRNA, tRNAs deliver amino acids,
                    the chain folds into a protein
     4 division     binary fission: one bacterium becomes a colony
   Scrolling flies the camera from scene to scene; resume content sits in comic
   panels on top. Without WebGL (or three.js) the panels still read normally. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ======================================================================
     PAGE CHROME: year, skip link, progress, nav, pop-in panels, lightbox
     ====================================================================== */
  var yr = $("#yr"); if (yr) yr.textContent = new Date().getFullYear();

  var mainEl = $("#top");
  if (mainEl) {
    var skip = document.createElement("a");
    skip.className = "skip"; skip.href = "#top"; skip.textContent = "Skip to content";
    document.body.insertBefore(skip, document.body.firstChild);
    mainEl.setAttribute("tabindex", "-1");
  }

  var bar = document.createElement("div");
  bar.className = "progress"; bar.setAttribute("aria-hidden", "true");
  document.body.insertBefore(bar, document.body.firstChild);
  var brandCell = $(".brand-cell");

  var tick = false;
  function onScroll() {
    if (tick) return; tick = true;
    requestAnimationFrame(function () {
      var y = window.scrollY, max = root.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";
      if (brandCell && !reduce) brandCell.style.transform = "rotate(" + (y * 0.4).toFixed(1) + "deg)";
      tick = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* nav highlights the section being read */
  var links = $$("nav a[href^='#']");
  var navSecs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  function setNav(id) {
    links.forEach(function (a) {
      var on = a.getAttribute("href") === "#" + id;
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      if (on && a.offsetParent) {
        var w = a.parentElement;
        if (w.scrollWidth > w.clientWidth) w.scrollTo({ left: a.offsetLeft - w.clientWidth / 2 + a.offsetWidth / 2, behavior: reduce ? "auto" : "smooth" });
      }
    });
  }
  if ("IntersectionObserver" in window) {
    var cur = null;
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) cur = e.target.id; });
      if (cur) setNav(cur);
    }, { rootMargin: "-40% 0px -50% 0px" });
    navSecs.forEach(function (s) { if (s) spy.observe(s); });
    window.addEventListener("scroll", function () {
      if (window.scrollY < 200) { cur = null; links.forEach(function (a) { a.removeAttribute("aria-current"); }); }
    }, { passive: true });
  }

  /* comic panels pop onto the page; SGPA bars fill when seen */
  var popEls = $$(".panel, .cap, .bubble, .burst, .scroll-hint");
  var bars = $$(".bars");
  if ("IntersectionObserver" in window && !reduce) {
    popEls.forEach(function (el) { el.classList.add("pop"); });
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        var d = el.matches(".burst") ? $$(".burst").indexOf(el) * 0.12 + 0.9 : 0;
        el.style.transitionDelay = d + "s";
        el.classList.add("in");
        if (el.matches(".bars")) el.classList.add("is-visible");
        seen.unobserve(el);
      });
    }, { threshold: 0.12 });
    popEls.concat(bars).forEach(function (el) { seen.observe(el); });
  } else {
    bars.forEach(function (b) { b.classList.add("is-visible"); });
  }

  /* certificate lightbox */
  (function () {
    var box = $("#lightbox"); if (!box) return;
    var img = $("img", box), closeBtn = $(".close", box), zooms = $$(".zoom");
    var opener = null, idx = 0, hideT = null;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Certificate viewer");
    var prev = document.createElement("button"), next = document.createElement("button");
    prev.type = next.type = "button"; prev.className = "nav-btn prev"; next.className = "nav-btn next";
    prev.setAttribute("aria-label", "Previous certificate"); next.setAttribute("aria-label", "Next certificate");
    prev.innerHTML = "&#8592;"; next.innerHTML = "&#8594;";
    if (zooms.length > 1) { box.appendChild(prev); box.appendChild(next); }
    function show(i) { idx = (i + zooms.length) % zooms.length; img.src = zooms[idx].dataset.src; img.alt = zooms[idx].dataset.alt || ""; }
    function open(i) { clearTimeout(hideT); opener = zooms[i]; show(i); box.hidden = false; document.body.style.overflow = "hidden"; requestAnimationFrame(function () { box.classList.add("is-open"); closeBtn.focus(); }); }
    function close() { box.classList.remove("is-open"); document.body.style.overflow = ""; hideT = setTimeout(function () { box.hidden = true; img.removeAttribute("src"); }, reduce ? 0 : 220); if (opener) opener.focus(); }
    zooms.forEach(function (z, i) { z.addEventListener("click", function () { open(i); }); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target === closeBtn) close(); });
    prev.addEventListener("click", function (e) { e.stopPropagation(); show(idx - 1); });
    next.addEventListener("click", function (e) { e.stopPropagation(); show(idx + 1); });
    document.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft" && zooms.length > 1) show(idx - 1);
      else if (e.key === "ArrowRight" && zooms.length > 1) show(idx + 1);
      else if (e.key === "Tab") {
        var f = $$("button", box), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
  })();

  /* ======================================================================
     THE WORLD
     ====================================================================== */
  function initWorld() {
    var canvas = $("#world");
    var T = window.THREE;
    if (!canvas || !T) { root.classList.add("no3d"); return; }
    var renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false }); }
    catch (err) { root.classList.add("no3d"); return; }

    var small = window.innerWidth < 800;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));

    var STAGE_DX = 70;
    var BG = [0x1b1147, 0x0c2a4a, 0x3a1346, 0x0b3a3a, 0x33210c].map(function (c) { return new T.Color(c); });
    var bgNow = new T.Color(BG[0]);
    var scene = new T.Scene();
    scene.fog = new T.Fog(bgNow.getHex(), 38, 105);
    var camera = new T.PerspectiveCamera(45, 1, 0.1, 400);
    scene.add(new T.AmbientLight(0xffffff, 0.66));
    var key = new T.DirectionalLight(0xffffff, 0.85); key.position.set(6, 12, 14); scene.add(key);
    var rim = new T.DirectionalLight(0x9a7bff, 0.55); rim.position.set(-8, 4, -10); scene.add(rim);

    /* ---------- toon look: stepped shading + black ink outlines ---------- */
    var gradData = new Uint8Array([70, 150, 255]);
    var gradFmt = renderer.capabilities.isWebGL2 ? T.RedFormat : T.LuminanceFormat;
    var grad = new T.DataTexture(gradData, 3, 1, gradFmt);
    grad.minFilter = grad.magFilter = T.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
    var INK = 0x120c22;
    var inkMat = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    function toon(color, extra) {
      var o = { color: color, gradientMap: grad };
      if (extra) for (var k in extra) o[k] = extra[k];
      return new T.MeshToonMaterial(o);
    }
    var geoSphere = new T.SphereGeometry(1, 22, 16);
    var geoCyl = new T.CylinderGeometry(1, 1, 1, 14, 1, false);

    function inkedMesh(geo, color, pad, extra) {
      var g = new T.Group();
      var m = new T.Mesh(geo, toon(color, extra));
      var o = new T.Mesh(geo, inkMat);
      o.scale.setScalar(1 + (pad === undefined ? 0.07 : pad));
      g.add(m, o); g.userData.m = m; g.userData.o = o;
      return g;
    }

    /* instanced spheres/cylinders with a matching ink layer, for the many-bead structures */
    function Inst(parent, geo, n) {
      this.n = n;
      this.m = new T.InstancedMesh(geo, toon(0xffffff), n);
      this.o = new T.InstancedMesh(geo, inkMat, n);
      this.m.frustumCulled = this.o.frustumCulled = false;
      this.d = new T.Object3D(); this.col = new T.Color(); this.dirty = false;
      this.d.scale.set(0, 0, 0); this.d.updateMatrix();
      for (var i = 0; i < n; i++) {
        this.m.setMatrixAt(i, this.d.matrix); this.o.setMatrixAt(i, this.d.matrix);
        this.m.setColorAt(i, this.col.setHex(0xffffff));
      }
      parent.add(this.m, this.o);
    }
    Inst.prototype.put = function (i, x, y, z, sx, sy, sz, color, q, pad) {
      var d = this.d;
      if (sx <= 0.001) { d.position.set(0, -9999, 0); d.scale.set(0, 0, 0); }
      else { d.position.set(x, y, z); d.scale.set(sx, sy, sz); }
      if (q) d.quaternion.copy(q); else d.quaternion.set(0, 0, 0, 1);
      d.updateMatrix(); this.m.setMatrixAt(i, d.matrix);
      if (color !== undefined && color !== null) { this.m.setColorAt(i, this.col.setHex(color)); this.dirty = true; }
      if (sx > 0.001) { var p = pad === undefined ? 0.06 : pad; d.scale.set(sx + p, sy + p, sz + p); d.updateMatrix(); }
      this.o.setMatrixAt(i, d.matrix);
    };
    Inst.prototype.sph = function (i, x, y, z, r, color) { this.put(i, x, y, z, r, r, r, color, null, 0.06); };
    Inst.prototype.commit = function () {
      this.m.instanceMatrix.needsUpdate = true; this.o.instanceMatrix.needsUpdate = true;
      if (this.dirty && this.m.instanceColor) { this.m.instanceColor.needsUpdate = true; this.dirty = false; }
    };

    var _q = new T.Quaternion(), _up = new T.Vector3(0, 1, 0), _dir = new T.Vector3();
    /* a cylinder from A to the midpoint of A-B (half of a base pair) */
    function halfRung(inst, i, ax, ay, az, bx, by, bz, r, color) {
      _dir.set(bx - ax, by - ay, bz - az);
      var L = _dir.length();
      if (L < 1e-4 || r <= 0.001) { inst.put(i, 0, 0, 0, 0, 0, 0, color); return; }
      _dir.multiplyScalar(1 / L); _q.setFromUnitVectors(_up, _dir);
      inst.put(i, ax + (bx - ax) * 0.25, ay + (by - ay) * 0.25, az + (bz - az) * 0.25, r, L * 0.5, r, color, _q, 0.05);
    }

    /* ---------- cute faces: the machines look at your cursor ---------- */
    var pointer = { x: 0, y: 0 };
    window.addEventListener("pointermove", function (e) {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    var pupils = [];
    function makeEye() {
      var g = new T.Group();
      var w = new T.Mesh(geoSphere, toon(0xffffff)), o = new T.Mesh(geoSphere, inkMat);
      o.scale.setScalar(1.14);
      var p = new T.Mesh(geoSphere, new T.MeshBasicMaterial({ color: INK }));
      p.scale.setScalar(0.5); p.position.set(0, 0, 0.58);
      g.add(w, o, p); pupils.push(p);
      return g;
    }
    function addEyes(parent, s, ox, oy, oz) {
      [-1, 1].forEach(function (sd) {
        var e = makeEye(); e.scale.setScalar(0.27 * s);
        e.position.set((ox || 0) + sd * 0.32 * s, (oy || 0) + 0.42 * s, (oz || 0) + 0.86 * s);
        parent.add(e);
      });
    }
    function makeBlob(color, face) {
      var g = inkedMesh(geoSphere, color, 0.05);
      if (face) addEyes(g, 1);
      return g;
    }
    function makeRod(color) {
      var g = new T.Group();
      var body = inkedMesh(geoCyl, color, 0.06); body.rotation.z = Math.PI / 2;
      var a = inkedMesh(geoSphere, color, 0.06), b = inkedMesh(geoSphere, color, 0.06);
      g.add(body, a, b);
      g.userData.set = function (len, r) {
        body.scale.set(r, len, r); a.scale.setScalar(r); b.scale.setScalar(r);
        a.position.x = -len / 2; b.position.x = len / 2;
      };
      return g;
    }

    /* ---------- shared data ---------- */
    var BASES = [0xffd93b, 0xff4f8b, 0x37d6c8, 0x8b6bff];   /* A  T/U  G  C */
    function comp(b) { return b ^ 1; }
    var CODON = [0xffd93b, 0xff4f8b, 0x37d6c8, 0x8b6bff, 0xff9f43, 0x7be07b];

    var stages = [];
    var faceStage = [];

    /* ======================================================================
       STAGE 0: prologue, a drop of pond water
       ====================================================================== */
    function buildHero(g) {
      var hero = makeRod(0xff6f9c); hero.userData.set(3.0, 1.15);
      addEyes(hero, 1.15, 1.3, 0.2, 0.0);
      g.add(hero);
      var FL = 4, FN = 26;
      var fl = new Inst(hero, geoSphere, FL * FN);

      /* bacteriophage */
      var phage = new T.Group();
      var head = inkedMesh(new T.IcosahedronGeometry(1, 0), 0x37d6c8, 0.07); head.scale.setScalar(1.5); head.position.y = 2.4;
      var collar = inkedMesh(geoCyl, 0xb9a3ff, 0.08); collar.scale.set(0.38, 0.6, 0.38); collar.position.y = 1.0;
      var tail = inkedMesh(geoCyl, 0xcbbcff, 0.08); tail.scale.set(0.26, 2.2, 0.26); tail.position.y = -0.4;
      var plate = inkedMesh(geoCyl, 0xff4f8b, 0.08); plate.scale.set(0.75, 0.22, 0.75); plate.position.y = -1.6;
      phage.add(head, collar, tail, plate);
      var legs = [];
      for (var i = 0; i < 6; i++) {
        var lg = inkedMesh(geoCyl, 0xff4f8b, 0.1); lg.scale.set(0.07, 1.9, 0.07);
        var ang = i / 6 * Math.PI * 2;
        lg.position.set(Math.cos(ang) * 0.85, -2.25, Math.sin(ang) * 0.85);
        lg.rotation.set(Math.sin(ang) * 0.6, 0, -Math.cos(ang) * 0.6);
        phage.add(lg); legs.push(lg);
      }
      phage.position.set(-12, 5, -3); g.add(phage);

      /* amoeba, a wobbling blob with a nucleus */
      var geoA = new T.SphereGeometry(2.3, 32, 24);
      var posA = geoA.attributes.position, baseA = posA.array.slice();
      var amoeba = new T.Group();
      var aBody = new T.Mesh(geoA, toon(0xffb347, { transparent: true, opacity: 0.93 }));
      var aInk = new T.Mesh(geoA, inkMat); aInk.scale.setScalar(1.045);
      var nuc = inkedMesh(geoSphere, 0x8b4bd8, 0.1); nuc.scale.setScalar(0.85); nuc.position.set(0.2, 0.1, 0.4);
      var vac = [0, 1, 2].map(function (k) { var v = inkedMesh(geoSphere, 0xfff1b0, 0.12); v.scale.setScalar(0.35 + k * 0.08); amoeba.add(v); return v; });
      amoeba.add(aBody, aInk, nuc); addEyes(amoeba, 1.3, 0, 0.3, 0.3);
      amoeba.position.set(12, -2, -6); g.add(amoeba);

      /* spirillum */
      var hpts = [];
      for (var hp = 0; hp <= 90; hp++) {
        var ht = hp / 90;
        hpts.push(new T.Vector3((ht - 0.5) * 10, Math.sin(ht * Math.PI * 7) * 0.9, Math.cos(ht * Math.PI * 7) * 0.9));
      }
      var tubeGeo = new T.TubeGeometry(new T.CatmullRomCurve3(hpts), 160, 0.26, 8, false);
      var spiril = inkedMesh(tubeGeo, 0x7be07b, 0.1); spiril.position.set(-9, -6, 1); g.add(spiril);

      /* diatom */
      var diatom = new T.Group();
      var d1 = inkedMesh(new T.TorusGeometry(2, 0.32, 10, 28), 0xffd93b, 0.08);
      var d2 = inkedMesh(new T.TorusGeometry(0.9, 0.2, 10, 20), 0xffd93b, 0.1);
      diatom.add(d1, d2);
      for (var k = 0; k < 8; k++) {
        var sp = inkedMesh(geoCyl, 0xffe78a, 0.12); sp.scale.set(0.1, 1.15, 0.1);
        var aa = k / 8 * Math.PI * 2; sp.position.set(Math.cos(aa) * 1.45, Math.sin(aa) * 1.45, 0); sp.rotation.z = aa - Math.PI / 2;
        diatom.add(sp);
      }
      diatom.position.set(9, 6.5, -3); g.add(diatom);

      /* cocci chain */
      var cocci = [];
      for (var c = 0; c < 7; c++) { var cb = inkedMesh(geoSphere, 0x8b6bff, 0.09); cb.scale.setScalar(0.62); g.add(cb); cocci.push(cb); }

      return {
        loop: 0,
        update: function (lt, t) {
          hero.position.set(Math.sin(t * 0.35) * 2.2, Math.sin(t * 0.5) * 0.9, 0);
          hero.rotation.set(0, Math.sin(t * 0.3) * 0.3, Math.sin(t * 0.35) * 0.16 + 0.08);
          var sq = 1 + Math.sin(t * 2.2) * 0.025; hero.scale.set(sq, 1 / sq, sq);
          for (var f = 0; f < FL; f++) {
            var by = (f % 2 ? 0.5 : -0.5), bz = (f < 2 ? 0.5 : -0.5);
            for (var s = 0; s < FN; s++) {
              var u = s / (FN - 1), ph = t * 7 - u * 9 + f * 1.3;
              fl.sph(f * FN + s, -2.55 - u * 5.5, by * (1 - u * 0.3) + Math.sin(ph) * 0.6 * u, bz + Math.cos(ph) * 0.6 * u, lerp(0.17, 0.08, u), 0xffd0dc);
            }
          }
          fl.commit();
          phage.position.y = 5 + Math.sin(t * 0.6) * 0.8; phage.rotation.y = t * 0.3; phage.rotation.z = Math.sin(t * 0.4) * 0.3;
          legs.forEach(function (lg, i) { lg.rotation.x = Math.sin(i / 6 * 6.28) * (0.6 + Math.sin(t * 1.5 + i) * 0.12); });
          for (var v = 0; v < posA.count; v++) {
            var x = baseA[v * 3], y = baseA[v * 3 + 1], z = baseA[v * 3 + 2], l = Math.sqrt(x * x + y * y + z * z), nx = x / l, ny = y / l, nz = z / l;
            var d = 1 + 0.15 * Math.sin(nx * 3.1 + t * 1.3) + 0.12 * Math.sin(ny * 3.7 - t * 1.7) + 0.1 * Math.sin(nz * 4.1 + t * 1.1);
            posA.setXYZ(v, x * d, y * d, z * d);
          }
          posA.needsUpdate = true; geoA.computeVertexNormals();
          amoeba.position.y = -2 + Math.sin(t * 0.45) * 0.8; amoeba.rotation.y = Math.sin(t * 0.25) * 0.4;
          vac.forEach(function (v, i) { v.position.set(Math.cos(t * 0.5 + i * 2.1) * 1.2, Math.sin(t * 0.4 + i * 2.1) * 1.0 - 0.4, Math.sin(t * 0.3 + i) * 0.7 + 0.5); });
          nuc.position.set(Math.sin(t * 0.7) * 0.3, Math.cos(t * 0.6) * 0.2, 0.3);
          spiril.rotation.x = t * 1.4; spiril.rotation.z = Math.sin(t * 0.4) * 0.3; spiril.position.y = -6 + Math.sin(t * 0.55) * 0.7;
          diatom.rotation.set(t * 0.5, t * 0.35, t * 0.2); diatom.position.y = 6.5 + Math.sin(t * 0.5) * 0.6;
          cocci.forEach(function (cb, i) { cb.position.set(-3 + i * 1.05 + Math.sin(t * 0.8) * 0.5, -7 + Math.sin(i * 0.9 + t * 1.6) * 0.55, 0.5 + Math.cos(i * 0.7 + t) * 0.3); });
        }
      };
    }

    /* ======================================================================
       STAGE 1: replication
       ====================================================================== */
    function buildReplication(g) {
      var N = 40, SP = 0.5, STEP = 0.45, R = 1.3;
      var r1 = rng(7), bs = [];
      for (var i = 0; i < N; i++) bs.push(Math.floor(r1() * 4));
      var sph = new Inst(g, geoSphere, N * 4), rg = new Inst(g, geoCyl, N * 6);
      var free = new Inst(g, geoSphere, 22);

      var helicase = new T.Group();
      var ring = inkedMesh(new T.TorusGeometry(1.8, 0.45, 14, 32), 0xff9f43, 0.07); ring.rotation.y = Math.PI / 2;
      helicase.add(ring); addEyes(helicase, 1.3, 0, -0.1, 1.45);
      g.add(helicase);

      var pol1 = makeBlob(0xff4f8b, true), pol2 = makeBlob(0xff4f8b, true);
      g.add(pol1, pol2);

      return {
        loop: 0,
        update: function (lt, t) {
          var F = clamp((lt - 2.5) / 8.5, 0, 1) * (N + 8) - 4;
          var spin = lt * 0.5;
          for (var i = 0; i < N; i++) {
            var x = (i - (N - 1) / 2) * SP;
            var u = smooth((F - i) / 6), gg = smooth((F - i - 3) / 6);
            var D = 2.4 * u, th = i * STEP + spin, c = Math.cos(th), s = Math.sin(th);
            var p1y = D + R * c, p1z = R * s, p2y = -D - R * c, p2z = -R * s;
            var n1y = D - R * gg * c, n1z = -R * gg * s, n2y = -D + R * gg * c, n2z = R * gg * s;
            sph.sph(i * 4, x, p1y, p1z, 0.3, 0xc9b8ff);
            sph.sph(i * 4 + 1, x, p2y, p2z, 0.3, 0xffc4d6);
            sph.sph(i * 4 + 2, x, n1y, n1z, 0.3 * gg, 0xfff0a0);
            sph.sph(i * 4 + 3, x, n2y, n2z, 0.3 * gg, 0xfff0a0);
            var z0 = 1 - smooth(u / 0.35), b1 = bs[i], b2 = comp(b1);
            halfRung(rg, i * 6, x, p1y, p1z, x, p2y, p2z, 0.17 * z0, BASES[b1]);
            halfRung(rg, i * 6 + 1, x, p2y, p2z, x, p1y, p1z, 0.17 * z0, BASES[b2]);
            halfRung(rg, i * 6 + 2, x, p1y, p1z, x, n1y, n1z, 0.17 * gg, BASES[b1]);
            halfRung(rg, i * 6 + 3, x, n1y, n1z, x, p1y, p1z, 0.17 * gg, BASES[b2]);
            halfRung(rg, i * 6 + 4, x, p2y, p2z, x, n2y, n2z, 0.17 * gg, BASES[b2]);
            halfRung(rg, i * 6 + 5, x, n2y, n2z, x, p2y, p2z, 0.17 * gg, BASES[b1]);
          }
          sph.commit(); rg.commit();

          var xF = (F - (N - 1) / 2) * SP;
          var hs = smooth((F + 3) / 2) * (1 - smooth((F - N - 2) / 2));
          helicase.position.set(xF + 0.8, 0, 0); helicase.scale.setScalar(hs * (1 + Math.sin(t * 6) * 0.04) + 0.001);
          var ip = F - 6, xp = (ip - (N - 1) / 2) * SP, ps = smooth((F - 4) / 2);
          var D2 = 2.4 * smooth((F - ip) / 6);
          var wob = 1 + Math.sin(t * 3.1) * 0.04;
          pol1.position.set(xp, D2, -1.3); pol1.scale.set(1.7 * ps * wob + 0.001, 1.7 * ps / wob + 0.001, 1.7 * ps + 0.001);
          pol2.position.set(xp, -D2, -1.3); pol2.scale.set(1.7 * ps / wob + 0.001, 1.7 * ps * wob + 0.001, 1.7 * ps + 0.001);

          var fs = smooth((F - 1) / 3);
          for (var k = 0; k < 22; k++) {
            var side = k % 2 ? 1 : -1;
            free.sph(k, (F - 3 - (N - 1) / 2) * SP + Math.sin(k * 1.7 + t * 0.8) * 3.6, side * (3.9 + Math.sin(k + t) * 1.1),
              Math.sin(k * 2.3 + t * 0.6) * 2.2 + 0.4, 0.2 * fs, BASES[k % 4]);
          }
          free.commit();
        }
      };
    }

    /* ======================================================================
       STAGE 2: transcription
       ====================================================================== */
    function buildTranscription(g) {
      var N = 40, SP = 0.5, STEP = 0.45, R = 1.3;
      var r1 = rng(31), bs = [];
      for (var i = 0; i < N; i++) bs.push(Math.floor(r1() * 4));
      var sph = new Inst(g, geoSphere, N * 2), rg = new Inst(g, geoCyl, N * 2);
      var mr = new Inst(g, geoSphere, N);
      var pol = makeBlob(0xff4f8b, true); g.add(pol);

      return {
        loop: 17,
        update: function (lt, t) {
          var c = lt % 17, spin = lt * 0.4;
          var P = clamp((c - 2) / 9, 0, 1) * (N + 4) - 2;
          var leave = smooth((c - 13) / 3);
          var ps = smooth((c - 0.2) / 1.2) * (1 - smooth((c - 13.2) / 1.4));
          var Dk = [];
          for (var i = 0; i < N; i++) {
            var x = (i - (N - 1) / 2) * SP;
            var u = 1 - smooth(Math.abs(i - P) / 2.8), D = 1.0 * u;
            Dk[i] = D;
            var th = i * STEP + spin, co = Math.cos(th), si = Math.sin(th);
            var p1y = D + R * co, p1z = R * si, p2y = -D - R * co, p2z = -R * si;
            sph.sph(i * 2, x, p1y, p1z, 0.3, 0xc9b8ff);
            sph.sph(i * 2 + 1, x, p2y, p2z, 0.3, 0xffc4d6);
            var z0 = 1 - smooth(u / 0.6);
            halfRung(rg, i * 2, x, p1y, p1z, x, p2y, p2z, 0.17 * z0, BASES[bs[i]]);
            halfRung(rg, i * 2 + 1, x, p2y, p2z, x, p1y, p1z, 0.17 * z0, BASES[comp(bs[i])]);
          }
          sph.commit(); rg.commit();
          var xP = (P - (N - 1) / 2) * SP, wob = 1 + Math.sin(t * 4) * 0.04;
          pol.position.set(xP, 1.1, -1.5);
          pol.scale.set(2.7 * ps * wob + 0.001, 2.7 * ps / wob + 0.001, 2.7 * ps + 0.001);
          for (var k = 0; k < N; k++) {
            var a = P - k;
            if (a < 0 || leave > 0.995) { mr.sph(k, 0, 0, 0, 0, null); continue; }
            var sec = a * (9 / (N + 4)), h = smooth(sec / 2.2), xk = (k - (N - 1) / 2) * SP;
            var bx = xk + 0.4 * Math.sin(k * 0.3 + lt * 0.8) * h;
            var by = lerp(1.6, 4.7, h) + 0.3 * Math.sin(k * 0.55 + lt * 1.4) * h;
            var bz = lerp(0.3, 1.4, h) + 0.5 * Math.sin(k * 0.4 + lt) * h;
            bx += leave * 17; by += leave * 5;
            mr.sph(k, bx, by, bz, 0.3 * (1 - leave * 0.7), BASES[comp(bs[k])]);
          }
          mr.commit();
        }
      };
    }

    /* ======================================================================
       STAGE 3: translation
       ====================================================================== */
    function buildTranslation(g) {
      var RES = 22, SPACE = 0.55, T0 = 1.6, M = 50, ML = 21;
      var big = makeBlob(0x7b5cff, true), sml = makeBlob(0xb9a3ff, false);
      big.scale.setScalar(2.9); big.position.set(0, 1.8, 0);
      sml.scale.setScalar(2.0); sml.position.set(0, -1.8, 0.3);
      g.add(big, sml);

      var mr = new Inst(g, geoSphere, M);
      var chain = new Inst(g, geoSphere, RES);
      var rc = new T.Color(), resCol = [];
      for (var i = 0; i < RES; i++) { rc.setHSL((0.72 + i / RES * 0.62) % 1, 0.8, 0.6); resCol.push(rc.getHex()); }

      var trnas = [];
      for (var j = 0; j < 4; j++) {
        var tg = new T.Group();
        var stem = inkedMesh(geoCyl, 0x7be0d6, 0.1); stem.scale.set(0.12, 1.3, 0.12);
        var arm = inkedMesh(geoCyl, 0x7be0d6, 0.1); arm.scale.set(0.09, 0.9, 0.09); arm.rotation.z = Math.PI / 2; arm.position.y = 0.25;
        var anti = inkedMesh(geoSphere, 0xffffff, 0.12); anti.scale.setScalar(0.25); anti.position.y = -0.7;
        var aa = inkedMesh(geoSphere, 0xffffff, 0.1); aa.scale.setScalar(0.34); aa.position.y = 0.8;
        tg.add(stem, arm, anti, aa); tg.userData = { anti: anti, aa: aa };
        g.add(tg); trnas.push(tg);
      }
      var DOCK = new T.Vector3(1.2, 0.55, 3.0);
      var r2 = rng(11);
      var offs = []; for (var q = 0; q < RES + 4; q++) offs.push(new T.Vector3((r2() < 0.5 ? -1 : 1) * (5 + r2() * 3), -4 - r2() * 3, 2 + r2() * 3));
      var gl = []; for (var gI = 0; gI < RES; gI++) {
        var yy = 1 - (gI / (RES - 1)) * 2, rr = Math.sqrt(1 - yy * yy), ph = gI * 2.39996;
        gl.push([Math.cos(ph) * rr, yy, Math.sin(ph) * rr]);
      }
      var EX = -0.8, EZ = 0.8;

      return {
        loop: 20,
        update: function (lt, t) {
          var c = lt % 20;
          var br = 1 + Math.sin(t * 2.6) * 0.02;
          big.scale.setScalar(2.9 * br); sml.position.y = -1.8 + Math.sin(c * (6.283 / SPACE)) * 0.05;
          for (var k = 0; k < M; k++) {
            var x = ((k * (ML / M) + lt * 0.45) % ML) - ML / 2;
            var e = clamp((ML / 2 - Math.abs(x)) / 2.5, 0, 1);
            mr.sph(k, x, 0.35, 3.0 + Math.sin(k * 0.9 + lt * 2) * 0.15, 0.25 * e, CODON[Math.floor(k / 3) % 6]);
          }
          mr.commit();

          var kc = Math.floor((c - T0) / SPACE);
          trnas.forEach(function (tg, j) {
            var kk = -999;
            for (var d = -1; d <= 3; d++) {
              var cand = kc + d;
              if (cand >= 0 && cand < RES && cand % 4 === j) { var ph = c - (T0 + cand * SPACE); if (ph >= -0.8 && ph <= 0.55) kk = cand; }
            }
            if (kk < 0) { tg.visible = false; return; }
            tg.visible = true;
            var ph2 = c - (T0 + kk * SPACE), o = offs[kk];
            var pos = new T.Vector3();
            if (ph2 < 0) { var ea = smooth((ph2 + 0.8) / 0.8); pos.copy(DOCK).add(o.clone().multiplyScalar(1 - ea)); pos.y += Math.sin(ea * Math.PI) * 0.8; }
            else { var ed = smooth(ph2 / 0.55); pos.copy(DOCK).add(new T.Vector3(-o.x * 0.9 * ed, -3 * ed, 2 * ed)); }
            tg.position.copy(pos); tg.rotation.z = (ph2 < 0 ? (1 - smooth((ph2 + 0.8) / 0.8)) * Math.sign(o.x) * 0.9 : 0);
            tg.userData.anti.userData.m.material.color.setHex(CODON[kk % 6]);
            tg.userData.aa.userData.m.material.color.setHex(resCol[kk]);
            tg.userData.aa.scale.setScalar(ph2 > 0.05 ? 0.001 : 0.34);
          });

          var glob = smooth((c - 14.2) / 2.2), pop = smooth((c - 17.2) / 0.55);
          for (var r = 0; r < RES; r++) {
            var a = c - (T0 + r * SPACE);
            if (a < 0 || c > 17.9) { chain.sph(r, 0, 0, 0, 0, null); continue; }
            var sx = EX + 0.18 * Math.sin(a * 3 + r) * smooth(a / 1.5), sy = 4.9 + 0.91 * a, sz = EZ;
            var ang = r * 0.38 + c * 0.5;
            var hx = EX + 1.5 * Math.cos(ang), hy = 8.0 + r * 0.12, hz = EZ + 1.5 * Math.sin(ang);
            var f = smooth((a - 1.2) / 2.0);
            var px = lerp(sx, hx, f), py = lerp(sy, hy, f), pz = lerp(sz, hz, f);
            if (glob > 0) {
              var gp = gl[r], gr = (0.8 + 0.5 * ((r * 7) % 5) / 5) * (1 + (glob >= 1 ? Math.sin(t * 5 + r) * 0.04 : 0));
              px = lerp(px, EX + gp[0] * 1.5 * gr, glob); py = lerp(py, 9.2 + gp[1] * 1.5 * gr, glob); pz = lerp(pz, EZ + gp[2] * 1.5 * gr, glob);
            }
            if (pop > 0) { px = EX + (px - EX) * (1 + pop * 1.4); py = 9.2 + (py - 9.2) * (1 + pop * 1.4); pz = EZ + (pz - EZ) * (1 + pop * 1.4); }
            chain.sph(r, px, py, pz, 0.3 * (1 - pop), resCol[r]);
          }
          chain.commit();
        }
      };
    }

    /* ======================================================================
       STAGE 4: binary fission, one bacterium becomes a colony
       ====================================================================== */
    function buildColony(g) {
      var dish = new T.Mesh(new T.CircleGeometry(15, 64), toon(0x2f1f0b)); dish.rotation.x = -Math.PI / 2; dish.position.y = -0.05; g.add(dish);
      var rim = inkedMesh(new T.TorusGeometry(15, 0.5, 10, 64), 0xd9a441, 0.08); rim.rotation.x = Math.PI / 2; g.add(rim);
      for (var s = 0; s < 14; s++) {
        var sp = new T.Mesh(new T.CircleGeometry(0.4 + (s % 4) * 0.22, 14), toon(0x7a5220)); sp.rotation.x = -Math.PI / 2;
        sp.position.set(Math.cos(s * 2.4) * (4 + s), 0, Math.sin(s * 2.4) * (3 + s * 0.7)); g.add(sp);
      }
      var rn = rng(21), L = [[{ x: 0, z: 0, a: 0.35 }]];
      for (var gi = 0; gi < 4; gi++) {
        var next = [];
        L[gi].forEach(function (c) {
          var ax = Math.cos(c.a), az = -Math.sin(c.a);
          [-1, 1].forEach(function (sd) { next.push({ x: (c.x + sd * 1.55 * ax) * 1.32, z: (c.z + sd * 1.55 * az) * 1.32, a: c.a + (rn() - 0.5) * 0.9 }); });
        });
        L.push(next);
      }
      var cols = [0xff6f9c, 0xff86ad, 0xff5a8f, 0xff9bbb];
      var rods = [];
      for (var i = 0; i < 16; i++) { var rd = makeRod(cols[i % 4]); rd.userData.set(1.7, 0.6); rd.visible = false; g.add(rd); rods.push(rd); }
      var GEN = 3.4;

      function place(rd, x, z, a, len, sc) {
        rd.visible = sc > 0.01; if (!rd.visible) return;
        rd.userData.set(len, 0.6 * sc);
        rd.position.set(x, 0.62 * sc, z); rd.rotation.y = a;
      }
      return {
        loop: 18,
        update: function (lt, t) {
          var cc = lt % 18, i, gI = Math.floor(cc / GEN);
          if (gI > 3) {                                  /* the finished colony */
            var out = smooth((cc - 16.6) / 1.2);
            for (i = 0; i < 16; i++) { var c4 = L[4][i], br = 1 + Math.sin(t * 2 + i) * 0.03; place(rods[i], c4.x, c4.z, c4.a + Math.sin(t * 0.5 + i) * 0.05, 1.7 * br, 1 - out); }
            return;
          }
          var u = (cc - gI * GEN) / GEN, born = gI === 0 ? smooth(cc / 0.8) : 1;
          var el = lerp(1.7, 3.4, smooth(u / 0.5)), e = smooth((u - 0.55) / 0.4);
          for (i = 0; i < 16; i++) rods[i].visible = false;
          L[gI].forEach(function (p, j) {
            if (e <= 0) { place(rods[2 * j], p.x, p.z, p.a, el, born); return; }
            [0, 1].forEach(function (sd) {
              var ch = L[gI + 1][2 * j + sd];
              place(rods[2 * j + sd], lerp(p.x, ch.x, e), lerp(p.z, ch.z, e), lerp(p.a, ch.a, e), lerp(3.4, 1.7, e), 1);
            });
          });
        }
      };
    }

    /* ---------- build all five scenes, spaced along x ---------- */
    var builders = [buildHero, buildReplication, buildTranscription, buildTranslation, buildColony];
    builders.forEach(function (b, i) {
      var g = new T.Group(); g.position.x = i * STAGE_DX; scene.add(g);
      var st = b(g); st.g = g; stages.push(st);
    });

    /* ---------- depth dressing: plankton and out-of-focus bubbles ---------- */
    var pr = rng(5), pc = 700, ppos = new Float32Array(pc * 3);
    for (var pi = 0; pi < pc; pi++) { ppos[pi * 3] = -40 + pr() * 340; ppos[pi * 3 + 1] = (pr() - 0.5) * 60; ppos[pi * 3 + 2] = -35 + pr() * 50; }
    var pgeo = new T.BufferGeometry(); pgeo.setAttribute("position", new T.BufferAttribute(ppos, 3));
    var plank = new T.Points(pgeo, new T.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.4, depthWrite: false }));
    scene.add(plank);
    var bubbles = [], bcol = [0xff4f8b, 0x7b5cff, 0x37d6c8, 0xffd93b];
    for (var bi = 0; bi < 22; bi++) {
      var bm = new T.Mesh(geoSphere, new T.MeshBasicMaterial({ color: bcol[bi % 4], transparent: true, opacity: 0.1, depthWrite: false }));
      bm.userData = { x: -10 + pr() * 300, y: (pr() - 0.5) * 22, z: 7 + pr() * 9, r: 0.8 + pr() * 2.4, ph: pr() * 6.28 };
      scene.add(bm); bubbles.push(bm);
    }

    /* ======================================================================
       STORY: camera, captions, sound effects
       ====================================================================== */
    var CAMS = [
      { p: [0, 0.8, 27], l: [0, 0, 0] },
      { p: [0, 2.5, 29], l: [0, 0.3, 0] },
      { p: [0, 2.5, 28], l: [0, 1.5, 0] },
      { p: [0, 4, 27], l: [0, 4.2, 0] },
      { p: [0, 25, 20], l: [0, 0, 0] }
    ];
    var META = [
      { n: "Prologue", t: "Welcome to the microscope" },
      { n: "Chapter 1", t: "Replication" },
      { n: "Chapter 2", t: "Transcription" },
      { n: "Chapter 3", t: "Translation" },
      { n: "Chapter 4", t: "Division" }
    ];
    var BEATS = [
      [[0, "Somewhere in a drop of pond water..."], [4, "...a billion tiny machines are busy living.", "BLUB!"]],
      [[0, "A double helix: two strands, one set of instructions."], [3, "Helicase arrives and unzips the strands.", "ZZZIP!"], [6.5, "Polymerase builds a new partner for each old strand.", "CLICK!"], [11.5, "One DNA became two. Each copy keeps one old strand.", "COPY!"]],
      [[0, "To use a gene, the cell makes an RNA copy of it."], [3, "RNA polymerase slides along, reading the code.", "SHHK!"], [13.2, "The mRNA message peels away and sets off.", "WHOOSH!"]],
      [[0, "The ribosome grabs the mRNA message."], [3, "tRNAs deliver amino acids, one codon at a time.", "CLICK!"], [9, "The chain grows and starts to fold."], [14.4, "It tangles into a working shape...", "WHOOP!"], [17.2, "A finished protein!", "POP!"]],
      [[0, "Time to divide."], [4, "Binary fission: one bacterium becomes two.", "SPLIT!"], [10, "Two become four, then eight..."], [13.8, "...and soon, a whole colony.", "COLONY!"]]
    ];
    var hudNum = $("#hudNum"), hudTitle = $("#hudTitle"), hudNarr = $("#hudNarr"), hudSfx = $("#hudSfx");

    /* layout marks: where each scene's panels sit on the page */
    var marks = [];
    function layout() {
      marks = $$("[data-stage]").map(function (el) {
        var r = el.getBoundingClientRect();
        return { y: r.top + window.scrollY + r.height / 2, s: +el.getAttribute("data-stage"), side: el.getAttribute("data-side") || "left" };
      }).sort(function (a, b) { return a.y - b.y; });
    }
    function stageAt(y) {
      if (!marks.length) return { s: 0, side: "left" };
      if (y <= marks[0].y) return { s: marks[0].s, side: marks[0].side };
      for (var i = 0; i < marks.length - 1; i++) {
        var a = marks[i], b = marks[i + 1];
        if (y <= b.y) {
          var t = (y - a.y) / (b.y - a.y);
          return { s: lerp(a.s, b.s, a.s === b.s ? 0 : smooth((t - 0.08) / 0.34)), side: t < 0.5 ? a.side : b.side };
        }
      }
      var l = marks[marks.length - 1]; return { s: l.s, side: l.side };
    }

    var W = 1, H = 1, aspect = 1, shift = 0;
    function resize() {
      W = window.innerWidth; H = window.innerHeight; aspect = W / H;
      renderer.setSize(W, H, false);
      camera.aspect = aspect; camera.fov = aspect < 0.9 ? 62 : 45;
      camera.updateProjectionMatrix();
      layout();
    }
    window.addEventListener("resize", resize);
    resize();
    if ("ResizeObserver" in window) new ResizeObserver(layout).observe(document.body);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

    var sNow = 0, sTarget = 0, side = "left", active = -1, enter = [0, 1e9, 1e9, 1e9, 1e9], beatI = -1;
    var tmpA = new T.Vector3(), tmpB = new T.Vector3();
    var lastFrame = 0, shiftNow = 0, enterReset = false;

    function setActive(i, t) {
      active = i; enter[i] = t; beatI = -1;
      hudNum.textContent = META[i].n; hudTitle.textContent = META[i].t;
      hudSfx.classList.remove("boom"); hudNarr.textContent = "";
    }
    function runBeats(lt) {
      var list = BEATS[active], loop = stages[active].loop, tt = loop ? lt % loop : lt, bi = 0;
      for (var i = 0; i < list.length; i++) if (tt >= list[i][0]) bi = i;
      if (bi !== beatI) {
        beatI = bi;
        hudNarr.textContent = list[bi][1];
        hudNarr.classList.remove("swap"); void hudNarr.offsetWidth; hudNarr.classList.add("swap");
        if (list[bi][2]) {
          hudSfx.textContent = list[bi][2];
          hudSfx.classList.toggle("left", side === "right");
          hudSfx.classList.remove("boom"); void hudSfx.offsetWidth; hudSfx.classList.add("boom");
        }
      }
    }

    function frame(now) {
      var t = now / 1000, dt = Math.min(t - lastFrame, 0.05); lastFrame = t;
      var mid = window.scrollY + window.innerHeight * 0.5;
      var sa = stageAt(mid); sTarget = sa.s; side = sa.side;
      sNow += (sTarget - sNow) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5));
      var near = Math.round(sNow);
      if (near !== active) setActive(near, t);
      var lt = reduce ? [3, 12, 7, 9, 14][near] : Math.max(0, t - enter[near]);

      /* background colour and fog follow the scene */
      var i0 = Math.floor(sNow), i1 = Math.min(i0 + 1, 4), f = sNow - i0;
      bgNow.copy(BG[i0]).lerp(BG[i1], f);
      renderer.setClearColor(bgNow, 1); scene.fog.color.copy(bgNow);

      /* camera flies between scenes, with a gentle sway and parallax */
      var c0 = CAMS[i0], c1 = CAMS[i1], zoom = aspect < 0.9 ? 1.28 : aspect < 1.3 ? 1.12 : 1;
      var sway = reduce ? 0 : 1;
      tmpA.set(lerp(c0.p[0], c1.p[0], f) + i0 * STAGE_DX + f * (i1 - i0) * STAGE_DX, 0, 0);
      var px = tmpA.x + Math.sin(t * 0.21) * 1.2 * sway + pointer.x * 1.4 * sway;
      var py = lerp(c0.p[1], c1.p[1], f) * 1 + Math.sin(t * 0.17) * 0.6 * sway + pointer.y * 0.9 * sway;
      var pz = lerp(c0.p[2], c1.p[2], f) * zoom;
      camera.position.set(px, py, pz);
      tmpB.set(lerp(c0.l[0], c1.l[0], f) + tmpA.x, lerp(c0.l[1], c1.l[1], f), lerp(c0.l[2], c1.l[2], f));
      camera.lookAt(tmpB);

      /* keep the cells clear of the comic panels: shift the picture away from the panel side */
      var want = aspect < 1 ? 0 : (side === "left" ? -1 : 1) * 0.14;
      shiftNow += (want - shiftNow) * (reduce ? 1 : 1 - Math.exp(-dt * 3));
      var vy = aspect < 1 ? H * 0.16 : 0;
      camera.setViewOffset(W, H, shiftNow * W, vy, W, H);

      /* animate the scenes the camera can see */
      for (var i = 0; i < stages.length; i++) {
        var st = stages[i], vis = Math.abs(sNow - i) < 1.2;
        st.g.visible = vis;
        if (vis) st.update(reduce ? (i === near ? lt : 0) : (i === near ? lt : Math.max(0, t - enter[i])), t);
      }
      for (var p = 0; p < pupils.length; p++) {
        pupils[p].position.x = clamp(pointer.x, -1, 1) * 0.3; pupils[p].position.y = clamp(pointer.y, -1, 1) * 0.3;
      }
      plank.position.set(Math.sin(t * 0.1) * 1.5, Math.cos(t * 0.13) * 1.2, 0);
      for (var b = 0; b < bubbles.length; b++) {
        var u = bubbles[b].userData;
        bubbles[b].position.set(u.x + Math.sin(t * 0.2 + u.ph) * 1.5, u.y + Math.sin(t * 0.3 + u.ph) * 1.2, u.z);
        bubbles[b].scale.setScalar(u.r);
      }
      runBeats(lt);
      renderer.render(scene, camera);
      if (!reduce) requestAnimationFrame(frame);
    }

    if (reduce) {
      var again = function () { requestAnimationFrame(function () { frame(performance.now()); }); };
      window.addEventListener("scroll", again, { passive: true }); window.addEventListener("resize", again);
      frame(performance.now());
    } else {
      requestAnimationFrame(frame);
    }
    window.__world = { scene: scene, camera: camera, stages: stages };
  }

  initWorld();
})();
