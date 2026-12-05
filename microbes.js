/* Ileena Singh Grewal: 3D specimen stage.
   Eight procedurally modelled organisms rendered with three.js in a dark-field
   "eyepiece". Drag to rotate, use the arrows to change specimen, click a
   background organism to bring it into focus. If WebGL or the CDN is
   unavailable, the static SVG culture plate stays in place. */
import * as THREE from "three";

const plate = document.querySelector(".plate");
if (plate) init();

function init() {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const M = reduceMotion ? 0 : 1;   // motion multiplier

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) { return; }           // no WebGL: keep the SVG plate

  /* ---------- DOM ---------- */
  const scope = document.createElement("div");
  scope.className = "scope";
  scope.tabIndex = 0;
  scope.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-hidden", "true");
  scope.appendChild(renderer.domElement);
  const hint = document.createElement("span");
  hint.className = "scope-hint";
  hint.textContent = "Drag to rotate";
  scope.appendChild(hint);
  plate.insertBefore(scope, plate.firstChild);
  plate.classList.add("is-3d");
  plate.removeAttribute("aria-hidden");

  const cap = plate.querySelector("figcaption");
  cap.className = "specimen-nav";
  cap.innerHTML =
    '<button type="button" class="sp-btn" data-dir="-1" aria-label="Previous specimen">&#8249;</button>' +
    '<span class="sp-text" aria-live="polite"><strong></strong><span class="sp-note"></span></span>' +
    '<button type="button" class="sp-btn" data-dir="1" aria-label="Next specimen">&#8250;</button>';
  const capName = cap.querySelector("strong"), capNote = cap.querySelector(".sp-note");

  /* ---------- scene ---------- */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0, 5.6);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const LIGHT = new THREE.Vector3(0.45, 0.65, 0.6).normalize();

  /* Dark-field material: lit core plus a bright Fresnel rim, the way
     unstained cells glow against a dark field. */
  function stain(core, rim, opts = {}) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uCore: { value: new THREE.Color(core) },
        uRim: { value: new THREE.Color(rim) },
        uA: { value: opts.alpha ?? 0.9 },
        uPow: { value: opts.pow ?? 2.4 },
        uL: { value: LIGHT },
        uDim: opts.dim
      },
      vertexShader: `
        varying vec3 vN; varying vec3 vV;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uCore, uRim, uL; uniform float uA, uPow, uDim;
        varying vec3 vN; varying vec3 vV;
        void main(){
          vec3 n = normalize(vN);
          if (!gl_FrontFacing) n = -n;
          float f = pow(1.0 - abs(dot(n, vV)), uPow);
          float d = max(dot(n, uL), 0.0);
          float s = pow(max(dot(reflect(-uL, n), vV), 0.0), 28.0);
          vec3 c = uCore * (0.28 + 0.72 * d) + uRim * f * 1.5 + vec3(s * 0.35);
          gl_FragColor = vec4(c * uDim, mix(uA, 1.0, f) * mix(0.25, 1.0, uDim));
        }`,
      transparent: true,
      side: opts.side ?? THREE.FrontSide,
      depthWrite: opts.depthWrite ?? true,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
  }

  const fib = (n) => {          // even points on a sphere
    const pts = [], g = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), t = g * i;
      pts.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r));
    }
    return pts;
  };
  const UP = new THREE.Vector3(0, 1, 0);
  function alignTo(obj, dir) { obj.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); }
  function wobble(geo, amp, freq) { // organic surface irregularity
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + amp * (Math.sin(v.x * freq + 1.3) * Math.sin(v.y * freq * 1.3) * Math.cos(v.z * freq * 0.9 + 0.7));
      v.multiplyScalar(k);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }
  class Helix extends THREE.Curve {
    constructor(len, amp, turns) { super(); this.len = len; this.amp = amp; this.turns = turns; }
    getPoint(t, out = new THREE.Vector3()) {
      const a = this.amp * Math.min(1, t * 4);
      return out.set(-this.len * t, a * Math.sin(t * this.turns * 6.283), a * Math.cos(t * this.turns * 6.283));
    }
  }

  const C = {
    violet: 0x9d7fe0, violetRim: 0xd9c8ff,
    saf: 0xd94f7d, safRim: 0xffb3cb,
    iodine: 0xc99a3c, iodineRim: 0xffe3a3,
    green: 0x4fa86a, greenRim: 0xc4f5c9,
    glass: 0x6f8fb0, glassRim: 0xd6ecff
  };

  /* ---------- the specimens ---------- */
  const builders = [
    {
      name: "Bacteriophage T4",
      note: "Virus of E. coli, about 200 nm. Icosahedral head, contractile tail, six tail fibres.",
      build(dim, anim) {
        const g = new THREE.Group();
        const headGeo = new THREE.IcosahedronGeometry(0.5, 0);
        headGeo.scale(1, 1.38, 1);
        const head = new THREE.Mesh(headGeo, stain(C.violet, C.violetRim, { dim, alpha: 0.55 }));
        head.position.y = 0.55;
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(headGeo),
          new THREE.LineBasicMaterial({ color: C.violetRim, transparent: true, opacity: 0.7 }));
        head.add(edges);
        const dna = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16).scale(1, 1.4, 1),
          stain(C.saf, C.safRim, { dim, alpha: 0.35, depthWrite: false }));
        head.add(dna);
        g.add(head);
        const mat = stain(C.violet, C.violetRim, { dim, alpha: 0.85 });
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.08, 6), mat);
        collar.position.y = -0.18; g.add(collar);
        const sheath = new THREE.Group();
        for (let i = 0; i < 16; i++) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 8, 18), mat);
          r.rotation.x = Math.PI / 2; r.position.y = -0.26 - i * 0.055; sheath.add(r);
        }
        g.add(sheath);
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 12), stain(C.violetRim, C.violetRim, { dim, alpha: 0.6 }));
        tube.position.y = -0.7; g.add(tube);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.08, 6), mat);
        base.position.y = -1.18; g.add(base);
        const fibres = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          const ca = Math.cos(a), sa = Math.sin(a);
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.26 * ca, -1.18, 0.26 * sa),
            new THREE.Vector3(0.6 * ca, -1.0, 0.6 * sa),
            new THREE.Vector3(0.95 * ca, -1.05, 0.95 * sa),
            new THREE.Vector3(1.05 * ca, -1.55, 1.05 * sa),
            new THREE.Vector3(1.0 * ca, -1.85, 1.0 * sa)
          ]);
          const f = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.022, 6), stain(C.saf, C.safRim, { dim }));
          const pivot = new THREE.Group(); pivot.position.y = -1.18; f.position.y = 1.18;
          pivot.add(f); g.add(pivot); fibres.push({ pivot, a });
        }
        anim.push((t) => {
          fibres.forEach((f, i) => { f.pivot.rotation.set(Math.sin(t * 1.6 + i) * 0.06, 0, Math.cos(t * 1.3 + i) * 0.06); });
          const s = 1 - 0.18 * Math.max(0, Math.sin(t * 0.7)) ** 8;   // sheath twitches now and then
          sheath.scale.y = s; sheath.position.y = (1 - s) * -0.26;
        });
        g.rotation.z = 0.25;
        return g;
      }
    },
    {
      name: "Escherichia coli",
      note: "Gram-negative rod, about 2 µm long. Peritrichous flagella and pili.",
      build(dim, anim) {
        const g = new THREE.Group();
        const bodyGeo = wobble(new THREE.CapsuleGeometry(0.36, 1.25, 16, 32), 0.025, 9);
        bodyGeo.rotateZ(Math.PI / 2);
        g.add(new THREE.Mesh(bodyGeo, stain(C.saf, C.safRim, { dim, alpha: 0.5 })));
        const nucleoid = new THREE.Mesh(wobble(new THREE.SphereGeometry(0.2, 24, 16).scale(2.6, 1, 1), 0.15, 14),
          stain(C.violet, C.violetRim, { dim, alpha: 0.45, depthWrite: false }));
        g.add(nucleoid);
        for (let i = 0; i < 14; i++) {        // ribosomes
          const r = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), stain(C.safRim, C.safRim, { dim }));
          r.position.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4);
          g.add(r);
        }
        const piliMat = stain(C.safRim, C.safRim, { dim, alpha: 0.5 });
        fib(70).forEach((d) => {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4), piliMat);
          const pos = new THREE.Vector3(d.x * 0.98 + Math.sign(d.x) * 0.62, d.y * 0.36, d.z * 0.36);
          alignTo(p, d); p.position.copy(pos).addScaledVector(d, 0.08); g.add(p);
        });
        const flags = [];
        const fMat = stain(C.iodine, C.iodineRim, { dim, alpha: 0.85 });
        const geo = new THREE.TubeGeometry(new Helix(1.3, 0.08, 3), 120, 0.014, 5);
        [[-0.6, 0.25, 0.2], [-0.3, -0.33, 0.1], [0.1, 0.3, -0.2], [-0.75, -0.1, -0.25], [0.35, -0.2, 0.28], [-0.1, 0.05, 0.36]]
          .forEach(([x, y, z], i) => {
            const holder = new THREE.Group(); holder.position.set(x, y, z);
            holder.rotation.set(0, (i % 2 ? 0.25 : -0.25), (y > 0 ? -0.18 : 0.18));
            const f = new THREE.Mesh(geo, fMat); holder.add(f); g.add(holder); flags.push(f);
          });
        anim.push((t) => { flags.forEach((f, i) => { f.rotation.x = t * 9 + i; }); });
        g.position.x = 0.35;
        return g;
      }
    },
    {
      name: "Taenia solium",
      note: "Pork tapeworm scolex, about 1 mm. Armed rostellum with a double crown of hooks and four suckers.",
      build(dim, anim) {
        const g = new THREE.Group();
        const prof = [[0, 1.02], [0.1, 1.0], [0.18, 0.94], [0.22, 0.86], [0.26, 0.8], [0.38, 0.7], [0.47, 0.55], [0.52, 0.35],
          [0.5, 0.15], [0.42, -0.02], [0.3, -0.16], [0.22, -0.3], [0.2, -0.6], [0.21, -0.85]].map(([r, y]) => new THREE.Vector2(r, y));
        const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), stain(C.iodine, C.iodineRim, { dim, alpha: 0.6, side: THREE.DoubleSide }));
        g.add(body);
        // proglottids
        const segMat = stain(C.iodine, C.iodineRim, { dim, alpha: 0.55 });
        let y = -0.86;
        for (let i = 0; i < 5; i++) {
          const w = 0.22 + i * 0.035, h = 0.12 + i * 0.03;
          const seg = new THREE.Mesh(new THREE.CapsuleGeometry(w, h, 6, 24).scale(1, 1, 0.55), segMat);
          seg.position.y = y - h / 2 - w * 0.4; y -= h + w * 0.55; g.add(seg);
        }
        // suckers
        const sMat = stain(C.violet, C.violetRim, { dim, alpha: 0.7 });
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
          const s = new THREE.Group();
          s.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 12, 28), sMat));
          const cup = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), stain(C.saf, C.safRim, { dim, alpha: 0.6, side: THREE.DoubleSide }));
          cup.rotation.x = Math.PI / 2; cup.position.z = 0.0; s.add(cup);
          s.position.copy(dir.clone().multiplyScalar(0.47)).setY(0.36);
          s.lookAt(s.position.clone().add(dir)); g.add(s);
        }
        // double crown of rostellar hooks
        const hook = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 0.06, 0), new THREE.Vector3(0.16, -0.05, 0)), 12, 0.012, 5);
        const hMat = stain(0xe9e2ff, 0xffffff, { dim, alpha: 0.95 });
        const crown = new THREE.Group();
        [[0.19, 0.9, 14, 1.0], [0.25, 0.81, 14, 0.72]].forEach(([r, yy, n, sc], k) => {
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + k * 0.22;
            const m = new THREE.Mesh(hook, hMat); m.scale.setScalar(sc);
            m.position.set(Math.cos(a) * r, yy, Math.sin(a) * r); m.rotation.y = -a; crown.add(m);
          }
        });
        g.add(crown);
        anim.push((t) => { body.scale.set(1 + Math.sin(t * 1.2) * 0.02, 1, 1 + Math.sin(t * 1.2) * 0.02); });
        g.position.y = 0.5; g.rotation.x = 0.35;
        return g;
      }
    },
    {
      name: "Enveloped coronavirus",
      note: "Spherical virion, about 100 nm, with a crown of club-shaped spike proteins.",
      build(dim, anim) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(wobble(new THREE.IcosahedronGeometry(0.62, 5), 0.02, 12), stain(C.violet, C.violetRim, { dim, alpha: 0.6 })));
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), stain(C.saf, C.safRim, { dim, alpha: 0.3, depthWrite: false })));
        const stalk = new THREE.CylinderGeometry(0.025, 0.04, 0.22, 6);
        const club = new THREE.SphereGeometry(0.075, 12, 8).scale(1, 1.3, 1);
        const sMat = stain(C.saf, C.safRim, { dim, alpha: 0.95 });
        const spikes = [];
        fib(46).forEach((d, i) => {
          const s = new THREE.Group();
          const st = new THREE.Mesh(stalk, sMat); st.position.y = 0.1; s.add(st);
          const cl = new THREE.Mesh(club, sMat); cl.position.y = 0.25; s.add(cl);
          alignTo(s, d); s.position.copy(d).multiplyScalar(0.58); g.add(s); spikes.push(s);
        });
        const mMat = stain(C.iodine, C.iodineRim, { dim });
        fib(90).forEach((d) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), mMat);
          m.position.copy(d).multiplyScalar(0.63); g.add(m);
        });
        anim.push((t) => { spikes.forEach((s, i) => s.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04)); });
        return g;
      }
    },
    {
      name: "Paramecium caudatum",
      note: "Ciliate protist, about 200 µm. Beating cilia, macronucleus and contractile vacuoles.",
      build(dim, anim) {
        const g = new THREE.Group();
        const geo = new THREE.SphereGeometry(1, 64, 40);
        const p = geo.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const taper = v.x > 0 ? 1 - v.x * 0.25 : 1 + v.x * 0.05;
          let z = v.z * 0.62 * taper, y = v.y * 0.55 * taper;
          const groove = Math.exp(-((v.x + 0.05) ** 2) * 6) * Math.max(0, v.z) * 0.32;   // oral groove
          z -= groove;
          p.setXYZ(i, v.x * 1.65, y, z);
        }
        geo.computeVertexNormals();
        const shell = new THREE.Mesh(geo, stain(C.glass, C.glassRim, { dim, alpha: 0.12, depthWrite: false }));
        g.add(shell);
        g.add(new THREE.Mesh(wobble(new THREE.SphereGeometry(0.26, 24, 16).scale(1.5, 0.9, 0.9), 0.06, 8),
          stain(C.violet, C.violetRim, { dim, alpha: 0.7 })));
        const mic = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), stain(C.saf, C.safRim, { dim }));
        mic.position.set(0.3, 0.12, 0.12); g.add(mic);
        const vacs = [];
        [-1.05, 1.0].forEach((x) => {
          const cv = new THREE.Group(); cv.position.set(x, 0.12, -0.05);
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), stain(C.glassRim, C.glassRim, { dim, alpha: 0.35 }));
          cv.add(b);
          for (let k = 0; k < 7; k++) {
            const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.3, 5), stain(C.glassRim, C.glassRim, { dim, alpha: 0.5 }));
            const a = (k / 7) * Math.PI * 2; const d = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.4, Math.sin(a));
            alignTo(c, d); c.position.copy(d.normalize().multiplyScalar(0.2)); cv.add(c);
          }
          g.add(cv); vacs.push(b);
        });
        for (let k = 0; k < 9; k++) {          // food vacuoles
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.05, 10, 8), stain(C.iodine, C.iodineRim, { dim, alpha: 0.75 }));
          f.position.set((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5); g.add(f);
        }
        // cilia: one instanced mesh, metachronal wave
        const N = 620, cil = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.005, 0.008, 0.13, 3).translate(0, 0.065, 0),
          stain(C.glassRim, C.glassRim, { dim, alpha: 0.7 }), N);
        const base = [], tmp = new THREE.Object3D(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), ax = new THREE.Vector3();
        const idx = fib(N);
        idx.forEach((d) => {
          // project fib direction onto the deformed surface by sampling nearest vertex
          let best = 0, bd = 9;
          for (let i = 0; i < p.count; i += 7) {
            v.fromBufferAttribute(p, i);
            const dd = v.clone().normalize().distanceToSquared(new THREE.Vector3(d.x * 1.65, d.y * 0.55, d.z * 0.62).normalize());
            if (dd < bd) { bd = dd; best = i; }
          }
          const pos = new THREE.Vector3().fromBufferAttribute(p, best);
          const nrm = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, best);
          base.push({ pos, nrm, x: pos.x });
        });
        cil.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        g.add(cil);
        anim.push((t) => {
          for (let i = 0; i < N; i++) {
            const b = base[i];
            q.setFromUnitVectors(UP, b.nrm);
            ax.set(0, 0, 1).applyQuaternion(q);
            tilt.setFromAxisAngle(ax, Math.sin(t * 7 - b.x * 5) * 0.7);
            tmp.quaternion.copy(tilt).multiply(q);
            tmp.position.copy(b.pos);
            tmp.updateMatrix(); cil.setMatrixAt(i, tmp.matrix);
          }
          cil.instanceMatrix.needsUpdate = true;
          vacs.forEach((b, i) => b.scale.setScalar(0.6 + 0.4 * Math.abs(Math.sin(t * 0.9 + i * 1.5))));
        });
        g.rotation.set(0.2, 0, -0.15);
        return g;
      }
    },
    {
      name: "Centric diatom",
      note: "Coscinodiscus-type, about 100 µm. Silica frustule pierced by rings of areolae.",
      build(dim, anim) {
        const g = new THREE.Group();
        const cv = document.createElement("canvas"); cv.width = cv.height = 512;
        const x = cv.getContext("2d");
        x.fillStyle = "#000"; x.fillRect(0, 0, 512, 512);
        x.strokeStyle = "rgba(255,225,150,.9)"; x.lineWidth = 3;
        x.beginPath(); x.arc(256, 256, 250, 0, 7); x.stroke();
        for (let ring = 1; ring < 17; ring++) {
          const r = ring * 15, n = Math.round(ring * 6.2);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + ring * 0.13;
            x.beginPath(); x.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 3.6 + ring * 0.12, 0, 7);
            x.fillStyle = `rgba(255,${200 + ring * 3},${120 + ring * 5},${0.95 - ring * 0.03})`; x.fill();
          }
        }
        for (let s = 0; s < 24; s++) {
          const a = (s / 24) * Math.PI * 2;
          x.beginPath(); x.moveTo(256 + Math.cos(a) * 20, 256 + Math.sin(a) * 20); x.lineTo(256 + Math.cos(a) * 248, 256 + Math.sin(a) * 248);
          x.strokeStyle = "rgba(255,230,170,.25)"; x.lineWidth = 1.5; x.stroke();
        }
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const valveMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const top = new THREE.Mesh(new THREE.CircleGeometry(1, 64), valveMat); top.rotation.x = -Math.PI / 2; top.position.y = 0.2;
        const bot = top.clone(); bot.position.y = -0.2;
        g.add(top, bot);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 12, 0, Math.PI * 2, 0, 0.35).scale(1, 0.4, 1),
          stain(C.iodine, C.iodineRim, { dim, alpha: 0.12, depthWrite: false, side: THREE.DoubleSide }));
        dome.position.y = 0.2 - 0.4 * Math.cos(0.35) ; g.add(dome);
        const dome2 = dome.clone(); dome2.rotation.x = Math.PI; dome2.position.y = -dome.position.y; g.add(dome2);
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.4, 64, 4, true), stain(C.iodine, C.iodineRim, { dim, alpha: 0.2, depthWrite: false, side: THREE.DoubleSide, pow: 1.5 })));
        const bands = new THREE.Mesh(new THREE.CylinderGeometry(1.005, 1.005, 0.02, 64, 1, true), stain(C.iodineRim, C.iodineRim, { dim, alpha: 0.6, side: THREE.DoubleSide }));
        g.add(bands);
        const plast = [];
        for (let i = 0; i < 26; i++) {           // chloroplasts
          const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.65;
          const c = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 6).scale(1, 0.45, 0.8), stain(0x9a7a28, 0xe8cf7a, { dim, alpha: 0.9 }));
          c.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 0.2, Math.sin(a) * r); c.rotation.y = a; g.add(c); plast.push(c);
        }
        anim.push((t) => { plast.forEach((c, i) => { c.position.y = Math.sin(t * 0.6 + i) * 0.06; }); });
        g.rotation.x = 0.9;
        return g;
      }
    },
    {
      name: "Chlorella vulgaris",
      note: "Green microalga, about 5 µm. Cup-shaped chloroplast with a pyrenoid; mother cell releasing autospores.",
      build(dim, anim) {
        const g = new THREE.Group();
        function cell(r, withSpores) {
          const c = new THREE.Group();
          c.add(new THREE.Mesh(wobble(new THREE.SphereGeometry(r, 40, 28), 0.015, 7), stain(C.green, C.greenRim, { dim, alpha: withSpores ? 0.15 : 0.25, depthWrite: false })));
          if (withSpores) {
            [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].forEach(([a, b, d]) => {
              const s = cell(r * 0.42, false); s.position.set(a, b, d).multiplyScalar(r * 0.3); c.add(s);
            });
            return c;
          }
          const cup = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 32, 20, 0, Math.PI * 2, 0.9, Math.PI - 0.9),
            stain(0x2f8a45, 0x9ff0a8, { dim, alpha: 0.85, side: THREE.DoubleSide }));
          c.add(cup);
          const pyr = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 16, 10), stain(C.glassRim, 0xffffff, { dim, alpha: 0.8 }));
          pyr.position.y = -r * 0.55; c.add(pyr);
          const nuc = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 16, 10), stain(C.violet, C.violetRim, { dim, alpha: 0.8 }));
          nuc.position.y = r * 0.35; c.add(nuc);
          return c;
        }
        const cells = [];
        [[0.55, -0.35, 0.1, 0, true], [0.38, 0.55, 0.15, 0.1, false], [0.3, -0.25, 0.75, -0.2, false], [0.26, 0.6, -0.55, -0.3, false], [0.22, -0.8, -0.4, 0.3, false]]
          .forEach(([r, x, y, z, sp], i) => {
            const c = cell(r, sp); c.position.set(x, y, z); c.rotation.set(i, i * 2, 0); g.add(c); cells.push(c);
          });
        anim.push((t) => { cells.forEach((c, i) => { c.rotation.y += 0.004 * (i % 2 ? 1 : -1); c.position.y += Math.sin(t + i) * 0.0008; }); });
        return g;
      }
    },
    {
      name: "Streptococcus",
      note: "Gram-positive cocci, about 1 µm each, dividing in a chain.",
      build(dim, anim) {
        const g = new THREE.Group();
        const mat = stain(C.violet, C.violetRim, { dim, alpha: 0.75 });
        const caps = [];
        const curve = new THREE.CatmullRomCurve3([[-1.6, -0.5, 0], [-0.8, 0.2, 0.3], [0, 0, -0.1], [0.8, 0.35, 0.2], [1.6, -0.2, 0]].map((a) => new THREE.Vector3(...a)));
        const n = 9;
        for (let i = 0; i < n; i++) {
          const pt = curve.getPoint(i / (n - 1)), tan = curve.getTangent(i / (n - 1));
          const pair = new THREE.Group();
          const a = new THREE.Mesh(wobble(new THREE.SphereGeometry(0.2, 32, 20).scale(1, 0.85, 1), 0.02, 18), mat);
          pair.add(a);
          const sept = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.015, 6, 24), stain(C.violetRim, 0xffffff, { dim }));
          sept.rotation.y = Math.PI / 2; pair.add(sept);
          pair.position.copy(pt); pair.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);
          g.add(pair); caps.push({ m: pair, base: pt.clone() });
        }
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.26, 16), stain(C.violet, C.violetRim, { dim, alpha: 0.08, depthWrite: false, pow: 3 })));
        anim.push((t) => { caps.forEach((c, i) => { c.m.position.y = c.base.y + Math.sin(t * 1.2 + i * 0.7) * 0.04; c.m.scale.x = 1 + Math.sin(t * 0.8 + i) * 0.06; }); });
        return g;
      }
    }
  ];

  const specimens = builders.map((b, i) => {
    const dim = { value: 1 }, anim = [];
    const inner = b.build(dim, anim);
    const box = new THREE.Box3().setFromObject(inner), sph = box.getBoundingSphere(new THREE.Sphere());
    const holder = new THREE.Group(), spin = new THREE.Group();
    inner.position.sub(sph.center);
    spin.add(inner); holder.add(spin);
    holder.scale.setScalar(1.25 / sph.radius);
    holder.userData.norm = 1.25 / sph.radius;
    holder.userData.index = i;
    scene.add(holder);
    return { ...b, holder, spin, dim, anim, pos: new THREE.Vector3(), scale: 0, rx: 0, ry: 0, vx: 0, vy: 0 };
  });

  /* drifting debris for depth */
  const dust = new THREE.BufferGeometry(), DN = 260, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - 0.5) * 9; dp[i * 3 + 1] = (Math.random() - 0.5) * 9; dp[i * 3 + 2] = -Math.random() * 8 + 1.5; }
  dust.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dustPts = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0xbfb4e8, size: 0.035, transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(dustPts);

  /* ---------- focus & layout ---------- */
  let focus = 0, lastInteract = 0;
  function setFocus(i, user) {
    focus = (i + specimens.length) % specimens.length;
    const s = specimens[focus];
    capName.textContent = s.name;
    capNote.textContent = s.note;
    scope.setAttribute("aria-label", "3D model: " + s.name + ". " + s.note);
    if (user) lastInteract = performance.now();
  }
  cap.addEventListener("click", (e) => {
    const b = e.target.closest(".sp-btn"); if (b) setFocus(focus + Number(b.dataset.dir), true);
  });
  scope.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { setFocus(focus + 1, true); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { setFocus(focus - 1, true); e.preventDefault(); }
  });
  setFocus(0);

  function targetFor(s, k, t) {
    if (k === focus) return { x: 0, y: 0, z: 0, sc: 1, dim: 1 };
    const others = specimens.length - 1, j = (k - focus - 1 + specimens.length) % specimens.length;
    const a = (j / others) * Math.PI * 2 + t * 0.05 * M;
    return { x: Math.cos(a) * 2.6, y: Math.sin(a) * 2.2, z: -4.5 - (j % 3) * 0.9, sc: 0.42, dim: 0.32 };
  }

  /* ---------- pointer ---------- */
  let drag = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  scope.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    scope.setPointerCapture(e.pointerId);
    hint.classList.add("gone");
  });
  scope.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    const s = specimens[focus];
    s.vy = dx * 0.012; s.vx = dy * 0.012;
    s.ry += s.vy; s.rx += s.vx;
    lastInteract = performance.now();
  });
  scope.addEventListener("pointerup", (e) => {
    if (drag && drag.moved < 6) {
      const r = scope.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(specimens.map((s) => s.holder), true)[0];
      if (hit) {
        let o = hit.object; while (o && o.userData.index === undefined) o = o.parent;
        if (o && o.userData.index !== focus) setFocus(o.userData.index, true);
      }
    }
    drag = null;
  });
  scope.addEventListener("pointercancel", () => { drag = null; });

  /* ---------- sizing & visibility ---------- */
  function resize() {
    const w = scope.clientWidth || 1;
    renderer.setSize(w, w, false);
    camera.aspect = 1; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(scope);
  resize();
  let onScreen = true;
  new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; }).observe(scope);

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let first = true;
  function frame() {
    requestAnimationFrame(frame);
    if ((!onScreen || document.hidden) && !first) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    // auto-advance after 9 s without interaction
    if (M && performance.now() - lastInteract > 9000 && t > 1) { setFocus(focus + 1); lastInteract = performance.now(); }
    const ease = first || !M ? 1 : 1 - Math.pow(0.02, dt);
    specimens.forEach((s, k) => {
      const tg = targetFor(s, k, t);
      s.pos.lerp(new THREE.Vector3(tg.x, tg.y, tg.z), ease);
      s.scale += (tg.sc - s.scale) * ease;
      s.dim.value += (tg.dim - s.dim.value) * ease;
      s.holder.position.copy(s.pos);
      s.holder.scale.setScalar(s.holder.userData.norm * s.scale);
      if (!drag || k !== focus) { s.vx *= 0.94; s.vy *= 0.94; s.rx += s.vx; s.ry += s.vy; }
      s.ry += dt * 0.25 * M;                       // idle turntable
      s.rx *= k === focus ? 0.995 : 0.98;
      s.spin.rotation.set(s.rx, s.ry, 0);
      if (M) s.anim.forEach((f) => f(t));
    });
    if (first) specimens.forEach((s) => s.anim.forEach((f) => f(0)));
    dustPts.rotation.z = t * 0.01 * M;
    dustPts.position.y = Math.sin(t * 0.2) * 0.1 * M;
    renderer.render(scene, camera);
    first = false;
  }
  frame();
}
