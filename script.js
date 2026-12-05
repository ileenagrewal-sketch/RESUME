/* Ileena Singh Grewal: resume site behaviour.
   Everything here is an enhancement: with JavaScript off, the page is fully readable. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val);
    } catch (e) { /* storage blocked: fine */ }
    return null;
  }

  /* footer year */
  var yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  /* skip link */
  var main = document.getElementById("top");
  if (main) {
    var skip = document.createElement("a");
    skip.className = "skip";
    skip.href = "#top";
    skip.textContent = "Skip to content";
    document.body.insertBefore(skip, document.body.firstChild);
    main.setAttribute("tabindex", "-1");
  }

  /* theme toggle (light / dark, remembers choice) */
  var LIGHT = "#4b2a7a", DARK = "#12111c";
  var nav = document.querySelector(".nav");
  var navIn = document.querySelector(".nav-in");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  var btn = null;

  function currentTheme() {
    return root.getAttribute("data-theme") || (darkQuery.matches ? "dark" : "light");
  }
  function syncToggle() {
    var t = currentTheme();
    if (themeMeta) themeMeta.setAttribute("content", t === "dark" ? DARK : LIGHT);
    if (btn) {
      btn.setAttribute("aria-pressed", String(t === "dark"));
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
  }
  function applyTheme(t, persist) {
    root.setAttribute("data-theme", t);
    syncToggle();
    if (persist) store("theme", t);
  }

  if (navIn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-toggle";
    btn.innerHTML =
      '<svg class="i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/>' +
      '<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      '<svg class="i-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
    navIn.appendChild(btn);
    btn.addEventListener("click", function () {
      applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
    });
  }
  var saved = store("theme");
  if (saved === "dark" || saved === "light") applyTheme(saved, false); else syncToggle();
  if (darkQuery.addEventListener) darkQuery.addEventListener("change", function () { if (!store("theme")) syncToggle(); });

  /* scroll progress + nav border */
  var bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.insertBefore(bar, document.body.firstChild);

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY || root.scrollTop;
      var max = root.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(y / max, 1) : 0) + ")";
      if (nav) nav.classList.toggle("is-stuck", y > 8);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* active section in nav */
  var links = Array.prototype.slice.call(document.querySelectorAll("nav a[href^='#']"));
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
  var sections = Object.keys(byId).map(function (id) { return document.getElementById(id); }).filter(Boolean);

  function setActive(id) {
    links.forEach(function (a) {
      var on = a.getAttribute("href") === "#" + id;
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      var sec = document.getElementById(a.getAttribute("href").slice(1));
      if (sec) sec.classList.toggle("is-active", on);
      if (on && a.offsetParent) {
        var wrap = a.parentElement;
        if (wrap.scrollWidth > wrap.clientWidth) {
          wrap.scrollTo({ left: a.offsetLeft - wrap.clientWidth / 2 + a.offsetWidth / 2, behavior: reduceMotion ? "auto" : "smooth" });
        }
      }
    });
  }
  if ("IntersectionObserver" in window && sections.length) {
    var current = null;
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) current = e.target.id; });
      if (current) setActive(current);
    }, { rootMargin: "-35% 0px -55% 0px" });
    sections.forEach(function (s) { spy.observe(s); });
    window.addEventListener("scroll", function () {
      if ((window.scrollY || 0) < 120) {
        current = null;
        links.forEach(function (a) { a.removeAttribute("aria-current"); });
        sections.forEach(function (s) { s.classList.remove("is-active"); });
      }
    }, { passive: true });
  }

  /* numbers count up from zero */
  function countUp(el, dur) {
    var raw = el.textContent.trim();
    var target = parseFloat(raw);
    if (isNaN(target) || reduceMotion) return;
    var decimals = (raw.split(".")[1] || "").length;
    var start = null;
    dur = dur || 1200;
    el.textContent = (0).toFixed(decimals);
    function frame(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / dur, 1);
      el.textContent = (target * (1 - Math.pow(1 - p, 3))).toFixed(decimals);
      if (p < 1) requestAnimationFrame(frame); else el.textContent = raw;
    }
    requestAnimationFrame(frame);
  }

  /* SGPA bands fill in, and their values count up, when scrolled into view */
  var bands = Array.prototype.slice.call(document.querySelectorAll(".bars"));
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-visible");
        Array.prototype.forEach.call(e.target.querySelectorAll(".bar b"), function (b) { countUp(b, 1000); });
        io.unobserve(e.target);
      });
    }, { threshold: 0.3 });
    bands.forEach(function (el) { io.observe(el); });
  } else {
    bands.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ======================================================================
     MOTION LAYER. Skipped entirely when the visitor prefers reduced motion.
     ====================================================================== */
  function qa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function cssVar(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (!reduceMotion) {

    /* 1. Name assembles letter by letter */
    var h1 = document.querySelector(".hero h1");
    if (h1) {
      var name = h1.textContent.trim();
      var n = 0;
      h1.setAttribute("aria-label", name);
      h1.innerHTML = name.split(" ").map(function (w) {
        return '<span class="word" aria-hidden="true">' + w.split("").map(function (c) {
          return '<span class="ch" style="--i:' + (0.1 + (n++) * 0.045).toFixed(3) + 's">' + c + "</span>";
        }).join("") + "</span>";
      }).join(" ");
      requestAnimationFrame(function () { requestAnimationFrame(function () { h1.classList.add("ready"); }); });
    }

    /* 2. Everything else reveals on scroll, staggered within groups */
    var revealTargets = qa(".hero-text > :not(h1), .plate figcaption, .stats li, section.wrap > *, .grid > .card, .more li, .chips span");
    revealTargets = revealTargets.filter(function (el) {
      if (el.matches(".grid, .chips, .more")) return false;   // their children reveal instead
      return !revealTargets.some(function (o) { return o !== el && o.contains(el) && !o.matches(".grid, .chips, .more"); });
    });
    revealTargets.forEach(function (el, k) {
      el.classList.add("reveal");
      var group = el.parentElement.matches(".grid, .stats, .more, .chips, .hero-text");
      var idx = Array.prototype.indexOf.call(el.parentElement.children, el);
      el.style.setProperty("--d", (group ? Math.min(idx, 8) * 0.08 + (el.closest(".hero") ? 0.9 : 0) : 0) + "s");
    });
    if ("IntersectionObserver" in window) {
      var rio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-visible");
          if (e.target.matches(".stats li")) countUp(e.target.querySelector("strong"), 1400);
          rio.unobserve(e.target);
        });
      }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
      revealTargets.forEach(function (el) { rio.observe(el); });
    } else {
      revealTargets.forEach(function (el) { el.classList.add("is-visible"); });
    }

    /* 3. The culture plate comes alive */
    var plate = document.querySelector(".plate");
    if (plate) {
      var svg = plate.querySelector("svg");
      var NS = "http://www.w3.org/2000/svg";
      var colonyGroup = plate.querySelector(".colonies");

      // colonies grow one after another
      qa(".colonies circle", plate).forEach(function (c, i) { c.style.setProperty("--i", (0.7 + i * 0.1) + "s"); });
      setTimeout(function () { plate.classList.add("grown"); }, 60);

      // cells wander with Brownian motion, shy away from the pointer
      var drifters = qa(".drift", plate).map(function (g) { return { g: g, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0 }; });
      var nuclei = qa(".nucleus", plate);
      var reticle = plate.querySelector(".reticle");
      var px = 0, py = 0, overPlate = false;

      plate.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect();
        px = ((e.clientX - r.left) / r.width - 0.5) * 2;
        py = ((e.clientY - r.top) / r.height - 0.5) * 2;
        overPlate = true;
        svg.style.transform = "perspective(900px) rotateX(" + (-py * 9).toFixed(2) + "deg) rotateY(" + (px * 9).toFixed(2) + "deg)";
      });
      plate.addEventListener("pointerleave", function () { px = py = 0; overPlate = false; svg.style.transform = ""; });

      function tick(t) {
        drifters.forEach(function (d, i) {
          d.vx += (Math.random() - 0.5) * 0.4;
          d.vy += (Math.random() - 0.5) * 0.4;
          d.va += (Math.random() - 0.5) * 0.15;
          d.vx -= d.x * 0.004; d.vy -= d.y * 0.004; d.va -= d.a * 0.004;   // tethered home
          if (overPlate) { d.vx -= px * 0.12 * (i + 1); d.vy -= py * 0.12 * (i + 1); }
          d.vx *= 0.92; d.vy *= 0.92; d.va *= 0.9;
          d.x += d.vx; d.y += d.vy; d.a += d.va;
          d.g.setAttribute("transform", "translate(" + d.x.toFixed(2) + " " + d.y.toFixed(2) + ") rotate(" + d.a.toFixed(2) + " 200 200)");
        });
        // the dividing cell keeps trying to split
        if (nuclei.length === 2) {
          var s = (Math.sin(t / 650) + 1) * 2.5;
          nuclei[0].setAttribute("cx", (-14 - s).toFixed(2));
          nuclei[1].setAttribute("cx", (14 + s).toFixed(2));
        }
        // eyepiece reticle slowly turns
        if (reticle) reticle.setAttribute("transform", "rotate(" + ((t / 120) % 360).toFixed(2) + " 200 200)");
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);

      // click/tap the agar to inoculate a new colony
      svg.addEventListener("click", function (e) {
        var pt = svg.createSVGPoint();
        pt.x = e.clientX; pt.y = e.clientY;
        var p = pt.matrixTransform(svg.getScreenCTM().inverse());
        if (Math.hypot(p.x - 200, p.y - 200) > 168) return;
        var rp = document.createElementNS(NS, "circle");
        rp.setAttribute("class", "ripple");
        rp.setAttribute("cx", p.x); rp.setAttribute("cy", p.y); rp.setAttribute("r", 10);
        colonyGroup.parentNode.appendChild(rp);
        setTimeout(function () { rp.remove(); }, 900);
        var c = document.createElementNS(NS, "circle");
        c.setAttribute("class", "new-colony");
        c.setAttribute("cx", p.x); c.setAttribute("cy", p.y);
        c.setAttribute("r", (4 + Math.random() * 9).toFixed(1));
        colonyGroup.appendChild(c);
        var extra = colonyGroup.querySelectorAll(".new-colony");
        if (extra.length > 30) extra[0].remove();
      });
    }

    /* 4. Microbes drifting behind the whole page; they scatter from the cursor and stream with scroll */
    var cv = document.createElement("canvas");
    cv.className = "microbe-field";
    cv.setAttribute("aria-hidden", "true");
    document.body.insertBefore(cv, document.body.firstChild);
    var ctx = cv.getContext("2d");
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function sizeField() {
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    sizeField();
    window.addEventListener("resize", sizeField, { passive: true });

    var mobs = [];
    var total = W < 640 ? 14 : 30;
    for (var m = 0; m < total; m++) {
      mobs.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
        a: Math.random() * Math.PI * 2, va: (Math.random() - 0.5) * 0.01,
        k: m % 4, s: 5 + Math.random() * 9, ph: Math.random() * 6.28
      });
    }
    var cx = -999, cy = -999, lastY = window.scrollY, frameN = 0;
    var colViolet, colSaf, colIodine;
    function readColours() { colViolet = cssVar("--violet"); colSaf = cssVar("--safranin"); colIodine = cssVar("--iodine"); }
    readColours();
    if (btn) btn.addEventListener("click", function () { setTimeout(readColours, 30); });
    if (darkQuery.addEventListener) darkQuery.addEventListener("change", function () { setTimeout(readColours, 30); });
    window.addEventListener("pointermove", function (e) { cx = e.clientX; cy = e.clientY; }, { passive: true });

    function drawMicrobe(mb, t) {
      var s = mb.s;
      ctx.save();
      ctx.translate(mb.x, mb.y);
      ctx.rotate(mb.a);
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (mb.k === 0) {                       // bacillus with a wiggling flagellum
        ctx.fillStyle = colSaf;
        ctx.ellipse(0, 0, s * 1.5, s * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.strokeStyle = colSaf;
        ctx.moveTo(-s * 1.5, 0);
        for (var q = 1; q <= 12; q++) ctx.lineTo(-s * 1.5 - q * 2.2, Math.sin(t / 120 + q * 0.9 + mb.ph) * 3);
        ctx.stroke();
      } else if (mb.k === 1) {                // eukaryotic cell, breathing
        var r = s * (1.1 + Math.sin(t / 900 + mb.ph) * 0.08);
        ctx.strokeStyle = colViolet;
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = colSaf;
        ctx.arc(-r * 0.25, -r * 0.15, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (mb.k === 2) {                // cocci chain
        ctx.fillStyle = colViolet;
        for (var c2 = 0; c2 < 4; c2++) {
          ctx.moveTo(c2 * s * 0.9 + s * 0.4, Math.sin(c2 + t / 700 + mb.ph) * 2);
          ctx.arc(c2 * s * 0.9, Math.sin(c2 + t / 700 + mb.ph) * 2, s * 0.4, 0, Math.PI * 2);
        }
        ctx.fill();
      } else {                                // diatom
        ctx.strokeStyle = colIodine;
        ctx.ellipse(0, 0, s * 1.8, s * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (var d2 = -3; d2 <= 3; d2++) {
          ctx.moveTo(d2 * s * 0.4, -s * 0.45);
          ctx.lineTo(d2 * s * 0.4, s * 0.45);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    function field(t) {
      var dy = window.scrollY - lastY;
      lastY = window.scrollY;
      ctx.clearRect(0, 0, W, H);
      mobs.forEach(function (mb) {
        var dx = mb.x - cx, dyy = mb.y - cy, dist = Math.hypot(dx, dyy);
        if (dist < 140 && dist > 0) { mb.vx += (dx / dist) * 0.25; mb.vy += (dyy / dist) * 0.25; mb.va += 0.002; }
        mb.vx += (Math.random() - 0.5) * 0.03;
        mb.vy += (Math.random() - 0.5) * 0.03;
        mb.vx *= 0.98; mb.vy *= 0.98; mb.va *= 0.995;
        mb.va += (Math.random() - 0.5) * 0.0008;
        mb.x += mb.vx;
        mb.y += mb.vy - dy * 0.12 * (mb.s / 10);       // deeper microbes move less with scroll
        mb.a += mb.va;
        if (mb.x < -40) mb.x = W + 40; else if (mb.x > W + 40) mb.x = -40;
        if (mb.y < -40) mb.y = H + 40; else if (mb.y > H + 40) mb.y = -40;
        drawMicrobe(mb, t);
      });
      frameN++;
      requestAnimationFrame(field);
    }
    requestAnimationFrame(field);

    /* 5. Scroll-linked: plate parallax, brand cell spins */
    var brandCell = document.querySelector(".brand-cell");
    var heroText = document.querySelector(".hero-text");
    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      if (brandCell) brandCell.style.transform = "rotate(" + (y * 0.5).toFixed(1) + "deg)";
      if (plate && !plate.classList.contains("is-3d") && y < window.innerHeight * 1.2) {
        plate.style.translate = "0 " + (y * 0.18).toFixed(1) + "px";
        plate.style.rotate = (y * 0.03).toFixed(2) + "deg";
      }
      if (heroText && y < window.innerHeight) heroText.style.opacity = String(Math.max(0.2, 1 - y / 700));
    }, { passive: true });

    /* 6. Cards tilt toward the pointer with a stain-coloured glow */
    qa(".card").forEach(function (c) {
      c.classList.add("tilt");
      c.addEventListener("pointermove", function (e) {
        if (e.pointerType !== "mouse") return;
        var r = c.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        var k = r.width > 500 ? 3 : 7;                 // wide cards tilt less
        c.style.setProperty("--ry", ((x - 0.5) * k).toFixed(2) + "deg");
        c.style.setProperty("--rx", ((0.5 - y) * k).toFixed(2) + "deg");
        c.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
        c.classList.add("hovering");
      });
      c.addEventListener("pointerleave", function () {
        c.classList.remove("hovering");
        c.style.setProperty("--rx", "0deg");
        c.style.setProperty("--ry", "0deg");
      });
    });

    /* 7. Buttons are magnetic */
    if (finePointer) {
      qa(".btn, .theme-toggle").forEach(function (b) {
        b.classList.add("magnet");
        b.addEventListener("pointermove", function (e) {
          var r = b.getBoundingClientRect();
          b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1) + "px";
        });
        b.addEventListener("pointerleave", function () { b.style.translate = ""; });
      });
    }

    /* 8. Skill chips wobble like a cell membrane when touched */
    qa(".chips span").forEach(function (s) {
      s.addEventListener("pointerenter", function () {
        s.classList.remove("wobble");
        void s.offsetWidth;
        s.classList.add("wobble");
      });
      s.addEventListener("animationend", function () { s.classList.remove("wobble"); });
    });

    /* 9. A cell follows the mouse and swells over anything clickable */
    if (finePointer) {
      var cur = document.createElement("div");
      cur.className = "cursor-cell";
      cur.setAttribute("aria-hidden", "true");
      document.body.appendChild(cur);
      var tx = -100, ty = -100, ux = -100, uy = -100;
      window.addEventListener("pointermove", function (e) {
        if (e.pointerType !== "mouse") return;
        tx = e.clientX; ty = e.clientY;
        cur.classList.add("on");
        var hot = e.target.closest && e.target.closest("a, button, .chips span, .plate svg, .scope");
        cur.classList.toggle("big", !!hot);
      }, { passive: true });
      document.addEventListener("mouseleave", function () { cur.classList.remove("on"); });
      (function follow() {
        var vx = tx - ux, vy = ty - uy;
        ux += vx * 0.2; uy += vy * 0.2;
        var speed = Math.min(Math.hypot(vx, vy) / 60, 0.4);
        var ang = Math.atan2(vy, vx) * 180 / Math.PI;
        cur.style.transform = "translate(" + ux.toFixed(1) + "px," + uy.toFixed(1) + "px) rotate(" + ang.toFixed(1) + "deg) scale(" + (1 + speed).toFixed(2) + "," + (1 - speed * 0.6).toFixed(2) + ")";
        requestAnimationFrame(follow);
      })();
    }
  }

  /* certificate lightbox */
  var box = document.getElementById("lightbox");
  if (!box) return;
  var boxImg = box.querySelector("img");
  var closeBtn = box.querySelector(".close");
  var zooms = Array.prototype.slice.call(document.querySelectorAll(".zoom"));
  var opener = null, index = 0, hideTimer = null;

  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "Certificate viewer");

  var prev = document.createElement("button");
  var next = document.createElement("button");
  prev.type = next.type = "button";
  prev.className = "nav-btn prev"; next.className = "nav-btn next";
  prev.setAttribute("aria-label", "Previous certificate");
  next.setAttribute("aria-label", "Next certificate");
  prev.innerHTML = "&#8592;"; next.innerHTML = "&#8594;";
  if (zooms.length > 1) { box.appendChild(prev); box.appendChild(next); }

  function show(i) {
    index = (i + zooms.length) % zooms.length;
    boxImg.src = zooms[index].dataset.src;
    boxImg.alt = zooms[index].dataset.alt || "";
  }
  function openBox(i) {
    clearTimeout(hideTimer);
    opener = zooms[i];
    show(i);
    box.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { box.classList.add("is-open"); closeBtn.focus(); });
  }
  function closeBox() {
    box.classList.remove("is-open");
    document.body.style.overflow = "";
    hideTimer = setTimeout(function () { box.hidden = true; boxImg.removeAttribute("src"); }, reduceMotion ? 0 : 220);
    if (opener) opener.focus();
  }

  zooms.forEach(function (z, i) { z.addEventListener("click", function () { openBox(i); }); });
  box.addEventListener("click", function (e) { if (e.target === box || e.target === closeBtn) closeBox(); });
  prev.addEventListener("click", function (e) { e.stopPropagation(); show(index - 1); });
  next.addEventListener("click", function (e) { e.stopPropagation(); show(index + 1); });

  document.addEventListener("keydown", function (e) {
    if (box.hidden) return;
    if (e.key === "Escape") closeBox();
    else if (e.key === "ArrowLeft" && zooms.length > 1) show(index - 1);
    else if (e.key === "ArrowRight" && zooms.length > 1) show(index + 1);
    else if (e.key === "Tab") {
      var f = Array.prototype.slice.call(box.querySelectorAll("button"));
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();
