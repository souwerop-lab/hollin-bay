/* Hollin Bay: price and availability engine + calendar widget. All data is an example. */
(function () {
  "use strict";
  var HB = window.HB;
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var iso = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var parse = function (s) { var p = s.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var addDays = function (d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };
  var today = function () { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
  var diffDays = function (a, b) { return Math.round((b - a) / 864e5); };
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DOW = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
  var money = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
  var MAXN = 14;

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var SEASON = [0.85, 0.85, 0.95, 1, 1.05, 1.2, 1.4, 1.4, 1.2, 1.05, 0.9, 1.0];
  function factor(d) {
    var f = SEASON[d.getMonth()];
    if (d.getMonth() === 11 && d.getDate() >= 20) f = 1.25;
    if (d.getMonth() === 0 && d.getDate() <= 2) f = 1.25;
    return f;
  }
  function roomById(id) { return HB.rooms.filter(function (r) { return r.id === id; })[0]; }
  function isClosed(d) { return d.getMonth() === 0 && d.getDate() >= 6 && d.getDate() <= 19; }
  function price(room, d) {
    var dow = d.getDay(), wk = (dow === 5 || dow === 6) ? 1.2 : 1;
    return Math.round(room.base * factor(d) * wk / 5) * 5;
  }
  function unitsLeft(room, d) {
    if (isClosed(d)) return 0;
    var dow = d.getDay(), wk = (dow === 5 || dow === 6) ? 0.28 : 0;
    var p = Math.min(0.93, 0.2 + (factor(d) - 0.85) * 0.45 + wk);
    var key = room.id + iso(d), booked = 0;
    for (var u = 0; u < room.units; u++) if ((hash(key + u) % 1000) < p * 1000) booked++;
    return room.units - booked;
  }
  function roomsFree(d) { return HB.rooms.filter(function (r) { return unitsLeft(r, d) > 0; }); }
  function nightAvailable(d, roomId) {
    if (d < today() || d > addDays(today(), 364)) return false;
    return roomId && roomId !== "any" ? unitsLeft(roomById(roomId), d) > 0 : roomsFree(d).length > 0;
  }
  function minPrice(d, roomId) {
    if (roomId && roomId !== "any") return price(roomById(roomId), d);
    var f = roomsFree(d); return f.length ? Math.min.apply(null, f.map(function (r) { return price(r, d); })) : 0;
  }
  /* minimum stay rule for a range of nights */
  function required(start, nights) {
    var req = 1;
    for (var i = 0; i < nights; i++) {
      var d = addDays(start, i), m = d.getMonth(), day = d.getDate();
      if (d.getDay() === 6) req = Math.max(req, 2);
      if (m === 6 || m === 7) req = Math.max(req, 3);
      if ((m === 11 && day >= 26) || (m === 0 && day <= 1)) req = Math.max(req, 4);
    }
    return req;
  }
  function minFrom(start) { for (var n = 1; n <= MAXN; n++) if (n >= required(start, n)) return n; return MAXN; }
  /* rooms free for every night of [start, end) */
  function roomsForStay(start, end, guests) {
    var n = diffDays(start, end);
    return HB.rooms.filter(function (r) {
      if (guests && r.sleeps < guests) return false;
      for (var i = 0; i < n; i++) { var d = addDays(start, i); if (d < today() || unitsLeft(r, d) < 1) return false; }
      return true;
    });
  }
  function validate(start, end, roomId, guests) {
    var n = diffDays(start, end);
    if (n < 1) return "Choose a check-out date after check-in.";
    if (n > MAXN) return "The longest stay we take online is " + MAXN + " nights. Please call us for longer.";
    var req = required(start, n);
    if (n < req) return "This stay needs at least " + req + " nights" + (req === 2 ? " because it includes a Saturday." : req === 3 ? " in July and August." : " over the holidays.");
    var rooms = roomsForStay(start, end, guests || 0);
    if (roomId && roomId !== "any") { if (!rooms.some(function (r) { return r.id === roomId; })) return "That room is not available for all of these nights."; }
    else if (!rooms.length) return "No room is available for all of these nights. Try different dates.";
    return "";
  }
  function quote(room, start, end, guests, extras) {
    var n = diffDays(start, end), nights = [], sub = 0, i;
    for (i = 0; i < n; i++) { var d = addDays(start, i), p = price(room, d); nights.push({ date: d, price: p }); sub += p; }
    var ex = [], exTotal = 0;
    (extras || []).forEach(function (id) {
      var e = HB.extras.filter(function (x) { return x.id === id; })[0]; if (!e) return;
      var qty = id === "breakfast" ? guests * n : id === "transfer" ? 2 : 1;
      ex.push({ id: id, name: e.name, qty: qty, total: e.price * qty }); exTotal += e.price * qty;
    });
    var tax = (sub + exTotal) * HB.tax;
    return { nights: nights, n: n, sub: sub, extras: ex, exTotal: exTotal, tax: tax, total: sub + exTotal + tax, deposit: nights[0] ? nights[0].price * (1 + HB.tax) : 0 };
  }
  function fmtDate(d, long) {
    var w = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    return (long ? w + ", " : "") + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + (long ? ", " + d.getFullYear() : "");
  }

  /* ---------------- calendar widget ---------------- */
  function Calendar(el, opts) {
    this.el = el; this.opts = opts || {}; this.room = this.opts.room || "any";
    this.start = null; this.end = null; this.hover = null;
    var t = today(); this.view = new Date(t.getFullYear(), t.getMonth(), 1);
    this.minView = new Date(t.getFullYear(), t.getMonth(), 1);
    this.maxView = new Date(t.getFullYear(), t.getMonth() + 11, 1);
    this.build();
  }
  Calendar.prototype.months = function () { return window.matchMedia("(min-width: 860px)").matches && !this.opts.single ? 2 : 1; };
  Calendar.prototype.build = function () {
    var self = this;
    this.el.classList.add("cal");
    this.el.innerHTML = '<div class="cal__bar"><button type="button" class="cal__nav" data-d="-1" aria-label="Previous month"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><div class="cal__title" aria-live="polite"></div><button type="button" class="cal__nav" data-d="1" aria-label="Next month"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button></div><div class="cal__months"></div><div class="cal__key" aria-hidden="true"><span><i class="k-free"></i>Available: price per night, bar height shows how busy</span><span><s>12</s> Full</span><span>Closed for the season</span></div><button type="button" class="cal__clear sumbtn">Clear dates</button><p class="cal__hint" role="status" aria-live="polite"></p>';
    this.titleEl = this.el.querySelector(".cal__title"); this.monthsEl = this.el.querySelector(".cal__months"); this.hintEl = this.el.querySelector(".cal__hint");
    this.el.querySelectorAll(".cal__nav").forEach(function (b) { b.addEventListener("click", function () { self.shift(+b.dataset.d); }); });
    this.monthsEl.addEventListener("click", function (e) { var b = e.target.closest("button[data-date]"); if (b && !b.disabled) self.pick(parse(b.dataset.date)); });
    this.el.querySelector(".cal__clear").addEventListener("click", function () { self.clear(); });
    this.monthsEl.addEventListener("keydown", function (e) {
      var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], b = e.target.closest("button[data-date]");
      if (!b || d === undefined) return;
      e.preventDefault();
      var all = Array.prototype.slice.call(self.monthsEl.querySelectorAll("button[data-date]:not(:disabled)")), i = all.indexOf(b), n = all[i + d];
      if (n) n.focus();
    });
    this.monthsEl.addEventListener("mouseover", function (e) { var b = e.target.closest("button[data-date]"); if (b && self.start && !self.end) { self.hover = parse(b.dataset.date); self.paintRange(); } });
    this.monthsEl.addEventListener("mouseleave", function () { self.hover = null; self.paintRange(); });
    window.addEventListener("resize", function () { if (self._mm !== self.months()) self.render(); });
    this.render();
  };
  Calendar.prototype.shift = function (d) {
    var n = new Date(this.view.getFullYear(), this.view.getMonth() + d, 1);
    if (n < this.minView || n > this.maxView) return;
    this.view = n; this.render();
  };
  Calendar.prototype.render = function () {
    var self = this, mm = this.months(); this._mm = mm;
    var last = new Date(this.view.getFullYear(), this.view.getMonth() + mm - 1, 1);
    this.titleEl.textContent = mm === 2 ? MONTHS[this.view.getMonth()] + " – " + MONTHS[last.getMonth()] + " " + last.getFullYear() : MONTHS[this.view.getMonth()] + " " + this.view.getFullYear();
    this.el.querySelector('[data-d="-1"]').disabled = this.view <= this.minView;
    this.el.querySelector('[data-d="1"]').disabled = new Date(this.view.getFullYear(), this.view.getMonth() + mm - 1, 1) >= this.maxView;
    var html = "", i;
    for (i = 0; i < mm; i++) html += this.monthHTML(new Date(this.view.getFullYear(), this.view.getMonth() + i, 1), mm === 2);
    this.monthsEl.innerHTML = html;
    this.monthsEl.classList.toggle("two", mm === 2);
    this.paintRange();
  };
  Calendar.prototype.monthHTML = function (first, showName) {
    var y = first.getFullYear(), m = first.getMonth(), days = new Date(y, m + 1, 0).getDate();
    var lead = (first.getDay() + 6) % 7, h = '<div class="cal__m" role="group" aria-label="' + MONTHS[m] + " " + y + '">';
    if (showName) h += '<h3 class="cal__mn">' + MONTHS[m] + "</h3>";
    h += '<div class="cal__g">' + DOW.map(function (d) { return '<span class="cal__dow" aria-hidden="true">' + d + "</span>"; }).join("");
    for (var i = 0; i < lead; i++) h += "<span></span>";
    var lo = this.room === "any" ? 175 : roomById(this.room).base * 0.85, hi = this.room === "any" ? 330 : roomById(this.room).base * 1.4 * 1.2;
    for (var d = 1; d <= days; d++) {
      var date = new Date(y, m, d), id = iso(date), past = date < today() || date > addDays(today(), 364), closed = isClosed(date);
      var avail = !past && !closed && nightAvailable(date, this.room), p = avail ? minPrice(date, this.room) : 0;
      var cls = "cal__d" + (past ? " is-past" : closed ? " is-closed" : !avail ? " is-booked" : "");
      var bar = avail ? '<i class="cal__bar-p" style="height:' + Math.max(3, Math.round((p - lo) / (hi - lo) * 16) + 8) + 'px"></i>' : "";
      var label = d + (avail ? " " + money(p) : "") + ", " + fmtDate(date, true) + (avail ? ", per night" : closed ? ", closed" : past ? ", past" : ", booked");
      h += '<button type="button" class="' + cls + '" data-date="' + id + '" aria-label="' + label + '"' + ((past || closed) ? " disabled" : "") + ' aria-pressed="false"><b>' + d + "</b>" + (avail ? "<em>" + money(p) + "</em>" : closed ? "<em>closed</em>" : past ? "<em></em>" : "<em>full</em>") + bar + "</button>";
    }
    return h + "</div></div>";
  };
  Calendar.prototype.paintRange = function () {
    var self = this, s = this.start, e = this.end || (this.hover && this.start && this.hover > this.start ? this.hover : null);
    this.monthsEl.querySelectorAll("button[data-date]").forEach(function (b) {
      var d = parse(b.dataset.date), on = (s && +d === +s) || (self.end && +d === +self.end);
      b.classList.toggle("is-sel", !!on);
      b.classList.toggle("is-in", !!(s && e && d > s && d < e));
      b.classList.toggle("is-hover", !!(s && !self.end && e && +d === +e));
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (s && !self.end) {
        var okOut = d > s && diffDays(s, d) <= MAXN && !b.classList.contains("is-past");
        b.classList.toggle("is-dim", !okOut && !b.classList.contains("is-booked") && !b.classList.contains("is-past") && !b.classList.contains("is-closed") && +d !== +s);
      } else b.classList.remove("is-dim");
    });
    var msg = "";
    if (s && !this.end) msg = "Check-in " + fmtDate(s, true) + ". Now choose check-out (minimum " + minFrom(s) + " night" + (minFrom(s) > 1 ? "s" : "") + ").";
    else if (s && this.end) msg = fmtDate(s, true) + " to " + fmtDate(this.end, true) + ": " + diffDays(s, this.end) + " night" + (diffDays(s, this.end) > 1 ? "s" : "") + ".";
    else msg = "Choose your check-in date.";
    this.hintEl.textContent = this.error || msg;
    this.hintEl.classList.toggle("is-err", !!this.error);
  };
  Calendar.prototype.pick = function (d) {
    this.error = "";
    if (!this.start || this.end) { this.start = d; this.end = null; }
    else if (d <= this.start) { this.start = d; }
    else {
      var err = validate(this.start, d, this.room, this.opts.guests ? this.opts.guests() : 0);
      if (err) {
        this.error = err; this.paintRange();
        if (this.opts.onChange) this.opts.onChange(this.start, null, err);
        return;
      }
      this.end = d;
    }
    this.paintRange();
    if (this.opts.onChange) this.opts.onChange(this.start, this.end, "");
  };
  Calendar.prototype.set = function (s, e) {
    this.start = s; this.end = e; this.error = "";
    if (s) { this.view = new Date(s.getFullYear(), s.getMonth(), 1); if (this.view < this.minView) this.view = new Date(this.minView); }
    this.render();
  };
  Calendar.prototype.clear = function () { this.start = this.end = null; this.error = ""; this.paintRange(); if (this.opts.onChange) this.opts.onChange(null, null, ""); };

  window.HBC = { iso: iso, parse: parse, addDays: addDays, today: today, diffDays: diffDays, money: money, price: price, unitsLeft: unitsLeft, roomById: roomById, roomsForStay: roomsForStay, validate: validate, quote: quote, fmtDate: fmtDate, minFrom: minFrom, required: required, hash: hash, Calendar: Calendar, MONTHS: MONTHS, MAXN: MAXN, isClosed: isClosed };
})();
