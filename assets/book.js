/* Hollin Bay: booking wizard, availability widgets, table and sauna slots. Demo only. */
(function () {
  "use strict";
  var C = window.HBC, HB = window.HB; if (!C) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = C.money, params = new URLSearchParams(location.search);
  function pd(k) { var v = params.get(k); return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? C.parse(v) : null; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function enc(s, e) { return "in=" + C.iso(s) + "&out=" + C.iso(e); }

  /* ---- home availability strip ---- */
  var hc = $("#home-cal");
  if (hc) {
    var gSel = $("#home-guests"), sum = $("#home-sum"), go = $("#home-go"), cal;
    var upd = function (s, e, err) {
      if (!s || !e) { sum.innerHTML = err ? '<span>' + err + "</span>" : s ? "Now choose your check-out date." : "Choose a check-in date."; go.setAttribute("aria-disabled", "true"); go.setAttribute("href", "book.html"); return; }
      var rooms = C.roomsForStay(s, e, +gSel.value), n = C.diffDays(s, e), best = rooms.length ? rooms.reduce(function (a, r) { var q = C.quote(r, s, e, +gSel.value, []).sub; return q < a ? q : a; }, 1e9) : 0;
      sum.innerHTML = plural(n, "night") + " · " + rooms.length + (rooms.length === 1 ? " room type" : " room types") + " available<small>From " + money(best) + " in total, before tax.</small>";
      go.removeAttribute("aria-disabled"); go.setAttribute("href", "book.html?" + enc(s, e) + "&guests=" + gSel.value);
    };
    cal = new C.Calendar(hc, { room: "any", guests: function () { return +gSel.value; }, onChange: upd });
    gSel.addEventListener("change", function () { if (cal.start && cal.end) { var err = C.validate(cal.start, cal.end, "any", +gSel.value); if (err) { cal.end = null; cal.error = err; cal.paintRange(); upd(cal.start, null, err); } else upd(cal.start, cal.end); } });
  }

  /* ---- room page widget ---- */
  var rc = $("#room-cal");
  if (rc) {
    var rid = rc.dataset.room, rs = $("#room-sum"), rg = $("#room-go"), room = C.roomById(rid);
    new C.Calendar(rc, { room: rid, single: true, onChange: function (s, e, err) {
      if (!s || !e) { rs.textContent = err || (s ? "Now choose your check-out date." : "Choose a check-in date."); rg.setAttribute("aria-disabled", "true"); rg.setAttribute("href", "book.html?room=" + rid); return; }
      var q = C.quote(room, s, e, 2, []);
      rs.innerHTML = plural(q.n, "night") + ": " + money(q.sub) + "<small>Tax " + money(q.tax) + " · total " + money(q.total) + "</small>";
      rg.removeAttribute("aria-disabled"); rg.setAttribute("href", "book.html?room=" + rid + "&" + enc(s, e));
    } });
  }

  /* ---- rooms page: filters, sort, dates from query ---- */
  var rl = $("#rooms-list");
  if (rl) {
    var rows = $$(".row", rl), view = "all", gs = $("#f-guests"), dg2 = $("#f-dogs"), so = $("#f-sort"), empty = $("#rooms-empty"), dEl = $("#rooms-dates");
    var ds = pd("in"), de = pd("out"), dg = +params.get("guests") || 0;
    if (dg && dg >= 1 && dg <= 5) gs.value = String(Math.min(dg, 4));
    if (ds && de && de > ds) {
      var err0 = C.validate(ds, de, "any", 0);
      dEl.hidden = false; dEl.innerHTML = "Showing prices for <b>" + C.fmtDate(ds, true) + " to " + C.fmtDate(de, true) + "</b> (" + plural(C.diffDays(ds, de), "night") + "). " + (err0 ? err0 + " " : "") + '<a href="rooms.html">Clear dates</a>';
    }
    var apply = function () {
      var g = +gs.value, shown = 0, free = ds && de && de > ds ? C.roomsForStay(ds, de, 0).map(function (r) { return r.id; }) : null;
      rows.forEach(function (r) {
        var ok = (view === "all" || r.dataset.view === view) && +r.dataset.sleeps >= g && (!dg2.checked || C.roomById(r.dataset.room).dogs); r.hidden = !ok; if (ok) shown++;
        var st = $("[data-stay]", r);
        if (free) {
          var room = C.roomById(r.dataset.room), isFree = free.indexOf(r.dataset.room) > -1;
          st.hidden = false; st.classList.toggle("is-no", !isFree);
          st.textContent = isFree ? "Available for your dates: " + money(C.quote(room, ds, de, g, []).sub) + " for " + plural(C.diffDays(ds, de), "night") + ", before tax" : "Not available for your dates";
          var link = $(".btn", r); if (isFree) link.href = room.id + ".html";
        } else st.hidden = true;
      });
      var arr = rows.slice(), key = so.value;
      arr.sort(function (a, b) { var A = +a.dataset.base, B = +b.dataset.base; return key === "asc" ? A - B : key === "desc" ? B - A : key === "size" ? C.roomById(b.dataset.room).size - C.roomById(a.dataset.room).size : rows.indexOf(a) - rows.indexOf(b); });
      arr.forEach(function (r, i) { rl.appendChild(r); r.classList.toggle("row--flip", i % 2 === 1); });
      empty.hidden = shown > 0;
    };
    $('[data-chips="view"]').addEventListener("click", function (e) { var b = e.target.closest(".chip"); if (!b) return; $$(".chip", e.currentTarget).forEach(function (c) { var on = c === b; c.classList.toggle("is-on", on); c.setAttribute("aria-pressed", on); }); view = b.dataset.v; apply(); });
    gs.addEventListener("change", apply); dg2.addEventListener("change", apply); so.addEventListener("change", apply); apply();
  }

  /* ---- booking wizard ---- */
  var bc = $("#book-cal");
  if (bc) {
    var st = { step: 1, start: null, end: null, guests: 2, room: (params.get("room") && C.roomById(params.get("room"))) ? params.get("room") : null, extras: [] };
    var steps = $$(".bstep"), pills = $$(".steps__i"), sumEl = $("#b-sum"), gEl = $("#b-guests");
    var g0 = +params.get("guests"); if (g0 >= 1 && g0 <= 5) { st.guests = g0; gEl.value = String(g0); }
    var bcal = new C.Calendar(bc, { room: "any", guests: function () { return st.guests; }, onChange: function (s, e, err) { st.start = s; st.end = e; $("#e1").hidden = true; if (st.room && e && !C.roomsForStay(s, e, st.guests).some(function (r) { return r.id === st.room; })) st.room = null; summary(); } });
    var ps = pd("in"), pe = pd("out");
    if (ps && pe && pe > ps && !C.validate(ps, pe, "any", 0)) { st.start = ps; st.end = pe; bcal.set(ps, pe); }
    var go = function (n, focus) {
      st.step = n; steps.forEach(function (s) { s.hidden = +s.dataset.step !== n; });
      pills.forEach(function (p) { var i = +p.dataset.s; p.classList.toggle("is-on", i === n); p.classList.toggle("is-done", i < n); if (i === n) p.setAttribute("aria-current", "step"); else p.removeAttribute("aria-current"); });
      if (n === 2) renderRooms(); summary();
      if (focus !== false) { var h = $("h2", steps[n - 1]); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } var y = steps[n - 1].getBoundingClientRect().top + window.scrollY - 150; window.scrollTo({ top: Math.max(0, Math.min(y, document.body.scrollHeight)), behavior: "auto" }); }
    };
    var fail = function (id, text) { var e = $(id); e.textContent = text; e.hidden = false; };
    gEl.addEventListener("change", function () {
      st.guests = +gEl.value;
      if (st.start && st.end) { var err = C.validate(st.start, st.end, "any", st.guests); if (err) { st.end = null; bcal.end = null; bcal.error = err; bcal.paintRange(); } }
      if (st.room && C.roomById(st.room).sleeps < st.guests) st.room = null;
      summary();
    });
    var renderRooms = function () {
      var list = $("#b2-list"), s = st.start, e = st.end, free = C.roomsForStay(s, e, st.guests).map(function (r) { return r.id; });
      $("#b2-range").textContent = C.fmtDate(s, true) + " to " + C.fmtDate(e, true) + " · " + plural(C.diffDays(s, e), "night") + " · " + plural(st.guests, "guest");
      list.innerHTML = HB.rooms.map(function (r) {
        var ok = free.indexOf(r.id) > -1, q = ok ? C.quote(r, s, e, st.guests, []) : null;
        var why = ok ? "" : (r.sleeps < st.guests ? "Sleeps " + r.sleeps + " at most" : "Not available for these nights");
        return '<label class="ropt' + (ok ? "" : " is-off") + '"><input type="radio" name="room" value="' + r.id + '"' + (ok ? "" : " disabled") + (st.room === r.id ? " checked" : "") + '><img src="assets/img/' + r.img + '-672.webp" width="672" height="378" alt="" loading="lazy"><span><b>' + r.name + '</b><small>' + r.size + " m² · " + r.bed + " · sleeps " + r.sleeps + '</small></span><span class="rp">' + (ok ? "<strong>" + money(q.sub) + "</strong> for " + plural(q.n, "night") + "<small>" + money(q.sub / q.n) + " a night on average</small>" : "<small>" + why + "</small>") + "</span></label>";
      }).join("");
      $$("input", list).forEach(function (i) { i.addEventListener("change", function () { st.room = i.value; $("#e2").hidden = true; summary(); }); });
    };
    var quote = function () { return st.room && st.start && st.end ? C.quote(C.roomById(st.room), st.start, st.end, st.guests, st.extras) : null; };
    var summary = function () {
      var h = "<h3>Your stay</h3>";
      if (!st.start || !st.end) { sumEl.innerHTML = h + '<p class="muted">' + (st.start ? "Choose a check-out date." : "Choose dates to see a price.") + "</p>"; return; }
      var n = C.diffDays(st.start, st.end);
      h += '<p class="sumrow"><span>' + C.fmtDate(st.start, true) + " to<br>" + C.fmtDate(st.end, true) + "<small>" + plural(n, "night") + " · " + plural(st.guests, "guest") + "</small></span></p>";
      var q = quote();
      if (!q) { h += '<p class="muted">Choose a room to see the total.</p>'; }
      else {
        var r = C.roomById(st.room);
        h += '<div class="sumrow"><span>' + r.name + "<small>" + plural(n, "night") + " · avg " + money(q.sub / n) + "</small></span><b>" + money(q.sub) + "</b></div>";
        q.extras.forEach(function (x) { h += '<div class="sumrow"><span>' + x.name + (x.qty > 1 ? " × " + x.qty : "") + "</span><b>" + money(x.total) + "</b></div>"; });
        h += '<div class="sumrow"><span>Lodging tax 11.5%</span><b>' + money(q.tax) + "</b></div>";
        h += '<div class="sumrow sumrow--t"><span>Total</span><b>' + money(q.total) + "</b></div>";
        h += '<p class="muted" style="font-size:14px;margin:10px 0 0">Deposit at booking: ' + money(q.deposit) + " (first night). The rest on arrival. Free cancellation until 7 days before arrival.</p>";
      }
      sumEl.innerHTML = h;
    };
    $$("[data-next]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (st.step === 1) {
          if (!st.start) return fail("#e1", "Choose your check-in date in the calendar.");
          if (!st.end) return fail("#e1", "Now choose your check-out date.");
          var err = C.validate(st.start, st.end, "any", st.guests); if (err) return fail("#e1", err);
          $("#e1").hidden = true; return go(2);
        }
        if (st.step === 2) { if (!st.room) return fail("#e2", "Choose a room to continue."); $("#e2").hidden = true; return go(3); }
        if (st.step === 3) return go(4);
      });
    });
    $$("[data-back]").forEach(function (b) { b.addEventListener("click", function () { go(st.step - 1); }); });
    $$("input[name=extra]").forEach(function (i) {
      i.addEventListener("change", function () {
        st.extras = $$("input[name=extra]:checked").map(function (x) { return x.value; });
        if (st.extras.indexOf("dog") > -1 && st.room && !C.roomById(st.room).dogs) { i.checked = false; st.extras = st.extras.filter(function (x) { return x !== "dog"; }); fail("#e3", "Dogs are welcome in the Tide Room and the Boathouse only. Choose one of those rooms to bring a dog."); }
        else $("#e3").hidden = true;
        summary();
      });
    });
    var form = $("#book-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = window.HBForm.validate(form); if (bad) { bad.focus(); return; }
      var q = quote(), ref = "HB-" + (C.hash(C.iso(st.start) + st.room + $("#f-email").value) % 900000 + 100000), r = C.roomById(st.room);
      $("#b-ref").textContent = ref;
      $("#b-done-text").textContent = "Thank you, " + $("#f-first").value.trim() + ". " + r.name + " is held for " + C.fmtDate(st.start, true) + " to " + C.fmtDate(st.end, true) + " (" + plural(q.n, "night") + "). Total " + money(q.total) + ", of which " + money(q.deposit) + " is the deposit.";
      pills.forEach(function (p) { p.classList.remove("is-on"); p.classList.add("is-done"); });
      go(5); pills[4].classList.add("is-on"); pills[4].classList.remove("is-done");
    });
    $("#b-change").addEventListener("click", function () { go(4); });
    go(1, false);
    if (st.start && st.end) { summary(); }
  }

  /* ---- restaurant table ---- */
  var tf = $("#table-form");
  if (tf) {
    var tdate = $("#t-date"), tparty = $("#t-party"), tslots = $("#t-slots"), tsel = null, TIMES = ["5:30 pm", "6:00 pm", "6:30 pm", "7:00 pm", "7:30 pm", "8:00 pm", "8:30 pm"];
    var tmin = C.today(); tdate.min = C.iso(tmin); tdate.max = C.iso(C.addDays(tmin, 180));
    tdate.addEventListener("change", function () { if (tdate.value && tdate.value > tdate.max) { tdate.value = ""; } });
    var tcheck = function () {
      var field = tdate.closest(".field"), d = tdate.value ? C.parse(tdate.value) : null, m = "";
      if (!d) m = "Choose a date."; else if (d < tmin) m = "Choose a date from today."; else if (d.getDay() === 1 || d.getDay() === 2) m = "The restaurant is closed on Monday and Tuesday. Choose Wednesday to Sunday."; else if (C.isClosed(d)) m = "We are closed on that date (January maintenance).";
      window.HBForm.setErr(field, m); return !m;
    };
    var drawSlots = function () {
      tsel = null; var d = tdate.value ? C.parse(tdate.value) : null;
      if (!d || !tcheck()) { tslots.innerHTML = '<p class="muted">Choose a date first.</p>'; return; }
      var party = +tparty.value;
      tslots.innerHTML = TIMES.map(function (t, i) { var left = 12 - (C.hash("t" + tdate.value + i) % 11) ; var full = left < party; return '<button type="button" role="radio" aria-checked="false" class="slot" data-t="' + t + '"' + (full ? " disabled" : "") + ">" + t + "<small>" + (full ? "Full" : left + " seats left") + "</small></button>"; }).join("");
    };
    tdate.addEventListener("change", drawSlots); tparty.addEventListener("change", drawSlots);
    tslots.addEventListener("click", function (e) { var b = e.target.closest(".slot"); if (!b || b.disabled) return; $$(".slot", tslots).forEach(function (s) { s.setAttribute("aria-checked", s === b); }); tsel = b.dataset.t; var p = $(".slots .err"); p.hidden = true; });
    window.HBTable = { check: function () { var ok = tcheck(); if (ok && !tsel) { var p = $(".slots .err", tf); p.textContent = "Choose a time."; p.hidden = false; return false; } return ok; }, text: function () { var d = C.parse(tdate.value); return "A table for " + tparty.value + " at " + tsel + " on " + C.fmtDate(d, true) + " is requested in the name of " + $("#t-name").value.trim() + ". We will confirm by email."; } };
    drawSlots();
  }

  /* ---- sauna sessions ---- */
  var sf = $("#spa-form");
  if (sf) {
    var sd = $("#s-days"), sl = $("#s-slots"), sday = null, stime = null, STIMES = ["7:00 am", "9:00 am", "11:00 am", "1:00 pm", "4:00 pm", "6:00 pm", "7:30 pm"];
    var days = []; for (var i = 0; i < 7; i++) days.push(C.addDays(C.today(), i));
    sd.innerHTML = days.map(function (d, i) { return '<button type="button" role="radio" class="dayb" aria-checked="' + (i === 0) + '" data-i="' + i + '">' + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + "<small>" + C.MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + "</small></button>"; }).join(""); sday = days[0];
    var sdraw = function () {
      stime = null;
      sl.innerHTML = STIMES.map(function (t, i) { var left = 6 - (C.hash("s" + C.iso(sday) + i) % 7); if (left < 0) left = 0; var people = +$("#s-people").value, full = left < people; return '<button type="button" role="radio" aria-checked="false" class="slot" data-t="' + t + '"' + (full ? " disabled" : "") + ">" + t + "<small>" + (full ? "Full" : left + " places left") + "</small></button>"; }).join("");
    };
    sd.addEventListener("click", function (e) { var b = e.target.closest(".dayb"); if (!b) return; $$(".dayb", sd).forEach(function (x) { x.setAttribute("aria-checked", x === b); }); sday = days[+b.dataset.i]; sdraw(); });
    sl.addEventListener("click", function (e) { var b = e.target.closest(".slot"); if (!b || b.disabled) return; $$(".slot", sl).forEach(function (s) { s.setAttribute("aria-checked", s === b); }); stime = b.dataset.t; $(".slots .err", sf).hidden = true; });
    $("#s-people").addEventListener("change", sdraw);
    window.HBSpa = { check: function () { if (!stime) { var p = $(".slots .err", sf); p.textContent = "Choose a time."; p.hidden = false; return false; } return true; }, text: function () { return "Sauna and plunge for " + $("#s-people").value + " on " + C.fmtDate(sday, true) + " at " + stime + ". We will email a confirmation."; } };
    sdraw();
  }
})();
