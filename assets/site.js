/* Hollin Bay: site UI (header, drawer, reveal, tabs, filters, lightbox, forms). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("static");

  /* tide line (sample times from a simple 12h25m cycle) */
  var tideEl = $("#tide");
  if (tideEl) {
    var CYC = 745, ref = Date.UTC(2026, 0, 1, 3, 10) / 60000, now = Date.now() / 60000, ph = ((now - ref) % CYC + CYC) % CYC;
    var nextLow = now + (CYC - ph) % CYC, nextHigh = now + ((CYC / 2 - ph) % CYC + CYC) % CYC;
    var fmt = function (m) { return new Date(m * 60000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }); };
    tideEl.textContent = "Low tide " + fmt(nextLow) + " · High tide " + fmt(nextHigh) + " (sample times)";
  }

  /* header */
  var top = $("#top"), burger = $(".burger"), drawer = $("#drawer");
  function onScroll() { top.classList.toggle("is-solid", window.scrollY > 24); }
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  function setMenu(open) {
    top.classList.toggle("is-open", open); document.body.classList.toggle("menu-open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false"); burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    drawer.inert = !open;
  }
  if (burger) {
    drawer.inert = true;
    burger.addEventListener("click", function () { setMenu(!top.classList.contains("is-open")); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && top.classList.contains("is-open")) { setMenu(false); burger.focus(); } });
    $$("a", drawer).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    window.addEventListener("resize", function () { if (window.innerWidth >= 900 && top.classList.contains("is-open")) setMenu(false); });
  }

  /* reveal */
  var rv = $$(".rv");
  if (reduce || !("IntersectionObserver" in window)) rv.forEach(function (e) { e.classList.add("in"); });
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    rv.forEach(function (e) { io.observe(e); });
  }

  /* horizontal strip: drag with mouse, native scroll on touch */
  $$("[data-drag]").forEach(function (t) {
    var down = false, sx = 0, sl = 0, moved = false;
    t.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") return; down = true; moved = false; sx = e.clientX; sl = t.scrollLeft; });
    window.addEventListener("pointermove", function (e) { if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 4) { moved = true; t.classList.add("is-drag"); } t.scrollLeft = sl - dx; });
    window.addEventListener("pointerup", function () { down = false; t.classList.remove("is-drag"); });
    t.addEventListener("click", function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
    t.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") t.scrollBy({ left: 300, behavior: "smooth" }); if (e.key === "ArrowLeft") t.scrollBy({ left: -300, behavior: "smooth" }); });
  });

  /* tabs */
  $$("[data-tabs]").forEach(function (box) {
    var tabs = $$("[role=tab]", box), panels = $$("[role=tabpanel]", box);
    function show(t, focus) {
      tabs.forEach(function (x) { var on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; });
      panels.forEach(function (p) { p.hidden = p.id !== t.getAttribute("aria-controls"); });
      if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { show(t); });
      t.addEventListener("keydown", function (e) {
        var n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
        if (n === null) return; e.preventDefault(); show(tabs[(n + tabs.length) % tabs.length], true);
      });
    });
    var m = new Date().getMonth(), cur = m === 11 || m < 2 ? "winter" : m < 5 ? "spring" : m < 8 ? "summer" : "autumn";
    var start = tabs.filter(function (t) { return t.dataset.k === cur; })[0]; if (start) show(start);
  });

  /* chip filters */
  function filterChips(kind, items, attr, emptyEl) {
    var box = $('[data-chips="' + kind + '"]'); if (!box) return;
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      $$(".chip", box).forEach(function (c) { var on = c === b; c.classList.toggle("is-on", on); c.setAttribute("aria-pressed", on); });
      var v = b.dataset.v, shown = 0;
      items().forEach(function (it) {
        var val = it.getAttribute(attr), ok = v === "all" || val === v || (kind === "season" && val === "all-year" && v !== "winter" && v !== "summer" && v === "all-year") ;
        if (kind === "season" && (v === "winter" || v === "summer")) ok = val === v || val === "all-year";
        it.hidden = !ok; if (ok) shown++;
      });
      if (emptyEl) emptyEl.hidden = shown > 0;
    });
  }
  filterChips("cat", function () { return $$("#gal .mas__i"); }, "data-cat");
  filterChips("season", function () { return $$("#exp-list .row"); }, "data-season", $("#exp-empty"));

  /* lightbox */
  var lbItems = $$("[data-lb]");
  if (lbItems.length) {
    var lb = document.createElement("div");
    lb.className = "lb"; lb.hidden = true; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Photo viewer");
    lb.innerHTML = '<button class="lb__x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><button class="lb__p" type="button" aria-label="Previous photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><img alt=""><p></p><button class="lb__n" type="button" aria-label="Next photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>';
    document.body.appendChild(lb);
    var cur = 0, opener = null, limg = $("img", lb), lcap = $("p", lb);
    var vis = function () { return lbItems.filter(function (a) { return !a.hidden; }); };
    var show = function (i) { var v = vis(); cur = (i + v.length) % v.length; var a = v[cur]; limg.src = a.getAttribute("href"); limg.alt = a.dataset.cap || ""; lcap.textContent = (a.dataset.cap || "") + "  ·  " + (cur + 1) + " / " + v.length; };
    var open = function (a) { opener = a; lb.hidden = false; document.body.style.overflow = "hidden"; show(vis().indexOf(a)); $(".lb__x", lb).focus(); };
    var close = function () { lb.hidden = true; document.body.style.overflow = ""; if (opener) opener.focus(); };
    lbItems.forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); open(a); }); });
    $(".lb__x", lb).addEventListener("click", close); $(".lb__p", lb).addEventListener("click", function () { show(cur - 1); }); $(".lb__n", lb).addEventListener("click", function () { show(cur + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") close(); if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1);
      if (e.key === "Tab") { var f = $$("button", lb), first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
  }

  /* faq search */
  var fq = $("#faq-q");
  if (fq) fq.addEventListener("input", function () {
    var q = fq.value.trim().toLowerCase(), any = false;
    $$(".faq__g").forEach(function (g) {
      var gAny = false;
      $$("details", g).forEach(function (d) { var ok = !q || d.textContent.toLowerCase().indexOf(q) > -1; d.hidden = !ok; if (ok) { gAny = true; if (q) d.open = true; } });
      g.hidden = !gAny; if (gAny) any = true;
    });
    $("#faq-empty").hidden = any;
  });

  /* forms */
  function msgFor(el) {
    var v = (el.value || "").trim(), n = el.name;
    if (el.type === "checkbox") return el.checked ? "" : "Please tick this box to continue.";
    if (el.required && !v) return { first: "Enter your first name.", last: "Enter your last name.", email: "Enter your email address.", phone: "Enter a phone number.", name: "Enter your name.", date: "Choose a date.", message: "Write a message." }[n] || "This field is required.";
    if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "That email does not look right. Check the part after the @.";
    if (el.type === "tel" && v && (!/^[+()\d][\d\s().-]{6,}$/.test(v) || v.replace(/\D/g, "").length < 7 || v.replace(/\D/g, "").length > 15 || /^(\d)\1+$/.test(v.replace(/\D/g, "")))) return "Enter a phone number with 7 to 15 digits, for example +1 541 555 0100.";
    return "";
  }
  function setErr(field, text) {
    var p = $(".err", field); if (!p) return;
    p.textContent = text; p.hidden = !text; field.classList.toggle("is-bad", !!text);
    var inp = $("input,select,textarea", field); if (inp) { if (text) { inp.setAttribute("aria-invalid", "true"); inp.setAttribute("aria-describedby", p.id || (p.id = "e" + Math.random().toString(36).slice(2, 8))); } else inp.removeAttribute("aria-invalid"); }
  }
  function validateForm(form) {
    var bad = null;
    $$(".field", form).forEach(function (f) {
      var el = $("input,select,textarea", f); if (!el || !$(".err", f)) return;
      var m = msgFor(el); setErr(f, m); if (m && !bad) bad = el;
    });
    return bad;
  }
  window.HBForm = { validate: validateForm, setErr: setErr, msgFor: msgFor };
  $$("form[data-form], #book-form").forEach(function (form) {
    $$(".field input,.field textarea,.field select", form).forEach(function (el) {
      el.addEventListener("blur", function () { var f = el.closest(".field"); if (f && $(".err", f) && (el.value || f.classList.contains("is-bad"))) setErr(f, msgFor(el)); });
      el.addEventListener("input", function () { var f = el.closest(".field"); if (f && f.classList.contains("is-bad")) setErr(f, msgFor(el)); });
    });
  });
  $$("form[data-form]").forEach(function (form) {
    var wrap = form.parentElement, done = $("[data-done]", wrap);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = validateForm(form);
      if (form.id === "table-form" && window.HBTable && !window.HBTable.check()) bad = bad || $("#t-date");
      if (form.id === "spa-form" && window.HBSpa && !window.HBSpa.check()) bad = bad || $("#s-name");
      if (bad) { bad.focus(); return; }
      var txt = form.id === "table-form" && window.HBTable ? window.HBTable.text() : form.id === "spa-form" && window.HBSpa ? window.HBSpa.text() : null;
      if (txt) $("[data-done-text]", done).textContent = txt;
      form.hidden = true; done.hidden = false; $("h3", done).focus();
    });
    var again = $("[data-again]", done); if (again) again.addEventListener("click", function () { done.hidden = true; form.hidden = false; $("input,select", form).focus(); });
  });
})();

/* ---------- согласие на cookies и карта Google (карта грузится только после согласия) ---------- */
(function () {
  'use strict';
  var KEY = 'hollinbay-consent';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var mem = null;
  function get() { try { var v = localStorage.getItem(KEY); return v ? JSON.parse(v) : mem; } catch (e) { return mem; } }
  function set(v) { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* приватный режим */ } }
  var pl = $('a[href*="privacy.html"]'), base = pl ? pl.getAttribute('href').replace(/privacy\.html.*$/, '') : '';

  // баннер на каждой странице сайта
  var bar = $('[data-consent-bar]');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'gm-bar'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-labelledby', 'gm-bar-t'); bar.setAttribute('data-consent-bar', ''); bar.hidden = true;
    bar.innerHTML = '<p id="gm-bar-t"><strong>Cookies.</strong> The site works without them. Maps and&nbsp;other embedded content come from Google and&nbsp;set their own cookies. <a href="' + base + 'privacy.html#cookies">Details</a></p><div class="gm-bar__b"><button class="gm-b gm-b--ghost" type="button" data-consent="necessary">Necessary only</button><button class="gm-b" type="button" data-consent="all">Accept all</button></div>';
    document.body.appendChild(bar);
  }

  // «Cookie settings» в подвале: после последней ссылки на политику конфиденциальности в каждом блоке подвала
  if (!$('[data-consent-open]')) {
    var done = [];
    $$('footer a[href*="privacy.html"], .sheet__sm a[href*="privacy.html"]').forEach(function (a) {
      var host = a.closest('footer, .sheet__sm'); if (!host) return;
      var group = $$('a[href*="privacy.html"]', host), last = group[group.length - 1];
      if (a !== last || done.indexOf(host) > -1) return; done.push(host);
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gm-cs'; b.setAttribute('data-consent-open', ''); b.textContent = 'Cookie settings';
      var li = a.closest('li');
      if (li) { var n = document.createElement('li'); n.appendChild(b); li.parentNode.insertBefore(n, li.nextSibling); }
      else { a.parentNode.insertBefore(b, a.nextSibling); if (a.parentNode.tagName === 'P' && /·/.test(a.parentNode.textContent)) a.parentNode.insertBefore(document.createTextNode(' · '), b); }
    });
  }

  function mapSrc(m) { return 'https://www.google.com/maps?q=' + encodeURIComponent(m.getAttribute('data-gmap-q')) + '&output=embed'; }
  function sync() {
    var c = get(), on = !!(c && c.maps);
    bar.hidden = !!c;
    $$('[data-gmap]').forEach(function (m) {
      var frame = $('[data-gmap-frame]', m), ph = $('[data-gmap-ph]', m), f = $('iframe', frame);
      if (on) {
        if (f && f.getAttribute('src') !== mapSrc(m)) { f.remove(); f = null; }
        if (!f) {
          f = document.createElement('iframe'); f.src = mapSrc(m); f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
          f.title = m.getAttribute('data-gmap-title') || 'Map'; f.allowFullscreen = true; frame.appendChild(f);
        }
      } else if (f) f.remove();
      frame.hidden = !on; ph.hidden = on;
    });
  }
  $$('[data-consent]').forEach(function (b) { b.addEventListener('click', function () { set({ maps: b.getAttribute('data-consent') === 'all' }); sync(); }); });
  $$('[data-gmap-show]').forEach(function (b) { b.addEventListener('click', function () { set({ maps: true }); sync(); }); });
  $$('[data-consent-open]').forEach(function (b) { b.addEventListener('click', function () { bar.hidden = false; var f = $('button', bar); if (f) f.focus(); }); });
  // для карт, у которых адрес меняется (список магазинов)
  window.GMap = { setQuery: function (m, q, title, href) { m.setAttribute('data-gmap-q', q); if (title) m.setAttribute('data-gmap-title', title); var a = $('[data-gmap-link]', m); if (a) a.href = href || ('https://www.google.com/maps?q=' + encodeURIComponent(q)); sync(); } };
  sync();
})();

/* Окно открыто: страница под ним заблокирована (html/body {overflow:hidden}), полоса прокрутки исчезает, вёрстка не должна ехать.
   Пока блокировка включена, вместо полосы ставим отступ справа такой же ширины. Следит за class/style у html и body,
   поэтому работает с любым способом блокировки (стиль, класс). Источник: tools/site/scroll-lock-pad.snippet.js (2026-12-14). */
(function () {
  var h = document.documentElement, b, sw = 0, on = false;
  function locked() { return /hidden|clip/.test(getComputedStyle(h).overflowY) || /hidden|clip/.test(getComputedStyle(b).overflowY); }
  function measure() { if (!on) sw = Math.max(0, innerWidth - h.clientWidth); }
  function sync() {
    var l = locked();
    if (l && !on) { on = true; h.style.paddingRight = sw ? sw + 'px' : ''; }
    else if (!l && on) { on = false; h.style.paddingRight = ''; measure(); }
  }
  function start() {
    b = document.body; measure();
    var mo = new MutationObserver(sync), cfg = { attributes: true, attributeFilter: ['class', 'style'] };
    mo.observe(h, cfg); mo.observe(b, cfg);
    addEventListener('resize', measure);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
