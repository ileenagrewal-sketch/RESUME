/* Ileena Singh Grewal: resume site behaviour.
   Everything here is an enhancement: with JavaScript off, the page is fully readable. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  /* ---------- helpers ---------- */
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val);
    } catch (e) { /* storage blocked: fine */ }
    return null;
  }

  /* ---------- footer year ---------- */
  var yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- skip link ---------- */
  var main = document.getElementById("top");
  if (main) {
    var skip = document.createElement("a");
    skip.className = "skip";
    skip.href = "#top";
    skip.textContent = "Skip to content";
    document.body.insertBefore(skip, document.body.firstChild);
    main.setAttribute("tabindex", "-1");
  }

  /* ---------- theme toggle (light / dark, remembers choice) ---------- */
  var nav = document.querySelector(".nav");
  var navIn = document.querySelector(".nav-in");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function currentTheme() {
    return root.getAttribute("data-theme") || (darkQuery.matches ? "dark" : "light");
  }
  function applyTheme(t, persist) {
    root.setAttribute("data-theme", t);
    if (themeMeta) themeMeta.setAttribute("content", t === "dark" ? "#0d131b" : "#1f3a5f");
    if (btn) {
      btn.setAttribute("aria-pressed", String(t === "dark"));
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
    if (persist) store("theme", t);
  }

  var btn = null;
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
  function syncToggle() {
    var t = currentTheme();
    if (themeMeta) themeMeta.setAttribute("content", t === "dark" ? "#0d131b" : "#1f3a5f");
    if (btn) {
      btn.setAttribute("aria-pressed", String(t === "dark"));
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
  }
  var saved = store("theme");
  if (saved === "dark" || saved === "light") applyTheme(saved, false); else syncToggle();
  if (darkQuery.addEventListener) darkQuery.addEventListener("change", function () { if (!store("theme")) syncToggle(); });

  /* ---------- scroll progress + sticky nav shadow ---------- */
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

  /* ---------- active section in nav ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll("nav a[href^='#']"));
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
  var sections = Object.keys(byId)
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function setActive(id) {
    links.forEach(function (a) {
      var on = a.getAttribute("href") === "#" + id;
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      if (on && a.scrollIntoView && a.offsetParent) {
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
      if ((window.scrollY || 0) < 120) { current = null; links.forEach(function (a) { a.removeAttribute("aria-current"); }); }
    }, { passive: true });
  }

  /* ---------- scroll reveal ---------- */
  var revealTargets = Array.prototype.slice.call(document.querySelectorAll(
    ".hero .wrap > *, section.wrap > *, .grid > .card, .stats li, .more li"
  ));
  // nested targets: only reveal the outermost so things don't fade twice
  revealTargets = revealTargets.filter(function (el) {
    return !revealTargets.some(function (o) { return o !== el && o.contains(el); });
  });
  // stagger siblings inside the same grid / list
  revealTargets.forEach(function (el) {
    el.classList.add("reveal");
    var sib = Array.prototype.indexOf.call(el.parentElement.children, el);
    var inGroup = el.parentElement.matches(".grid, .stats, .more");
    el.style.setProperty("--d", (inGroup ? Math.min(sib, 6) * 0.07 : 0) + "s");
  });

  function countUp(el) {
    var raw = el.textContent.trim();
    var target = parseFloat(raw);
    if (isNaN(target) || reduceMotion) return;
    var decimals = (raw.split(".")[1] || "").length;
    var start = null, dur = 1100;
    el.textContent = (0).toFixed(decimals);
    function frame(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(decimals);
      if (p < 1) requestAnimationFrame(frame); else el.textContent = raw;
    }
    requestAnimationFrame(frame);
  }

  var animated = Array.prototype.slice.call(document.querySelectorAll(".bars"));
  var animTargets = revealTargets.concat(animated);
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add("is-visible");
        var num = el.matches(".stats li") ? el.querySelector("strong") : null;
        if (num) countUp(num);
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    animTargets.forEach(function (el) { io.observe(el); });
  } else {
    animTargets.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- certificate lightbox ---------- */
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
    hideTimer = setTimeout(function () {
      box.hidden = true;
      boxImg.removeAttribute("src");
    }, reduceMotion ? 0 : 220);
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
    else if (e.key === "Tab") {                      // keep focus inside the dialog
      var f = Array.prototype.slice.call(box.querySelectorAll("button"));
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();
