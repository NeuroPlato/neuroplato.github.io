/* NeuroPlato project page — interactive parts. Plain JavaScript, no library.
   1. the 3-D view of the hero (assets/demo/stage.json)      2. the wall of reconstructions and the decoding explorer (assets/demo/explorer.json)
   3. result tabs, figure zoom, counters, videos, reveal     The data files are written by _build/make_demo_data.py. */
(function () {
  'use strict';
  var STILL = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var ease = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  document.documentElement.classList.add('js');

  // Colours of the neural modalities (same as the figures).
  var COL = { eeg: '#2a78d6', meg: '#eb6834', mua: '#1baf7a', lfp: '#9460c9', spk: '#c9a012', fmri: '#3a3a38' };
  var WHO = {
    eeg: 'human · scalp potentials', meg: 'human · magnetic fields', mua: 'macaque · V1, V4 and IT', lfp: 'macaque · V1, V4 and IT',
    spk: 'mouse · six Neuropixels probes', fmri: 'human · one response map per image'
  };
  var hex = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
  var mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var rgb = function (c) { return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; };
  var NB = 41, ZERO = [226, 229, 237];
  function ramp(stops) {           // stops: [[position 0..1, [r, g, b]], ...]  ->  NB colours
    var out = [];
    for (var i = 0; i < NB; i++) {
      var x = i / (NB - 1), k = 0;
      while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
      out.push(rgb(mix(stops[k][1], stops[k + 1][1], clamp((x - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), 0, 1))));
    }
    return out;
  }
  var LUT_SIGNED = ramp([[0, [10, 48, 120]], [0.25, [64, 142, 222]], [0.5, ZERO], [0.75, [236, 106, 70]], [1, [150, 14, 30]]]);          // blue, light grey, red
  var lutFor = function (c) { c = hex(c); return ramp([[0, ZERO], [0.6, c], [1, mix(c, [0, 0, 0], 0.5)]]); };
  var bucketS = function (v) { return clamp(Math.round((v * 0.5 + 0.5) * (NB - 1)), 0, NB - 1); };   // v in -1..1
  var bucketU = function (v) { return clamp(Math.round(v * (NB - 1)), 0, NB - 1); };                // v in 0..1
  function i8(s) { var b = atob(s), a = new Int8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }

  /* ============================================================ 1. the 3-D view */
  function Stage(root, data) {
    var cv = $('canvas', root), ctx = cv.getContext('2d');
    var order = data.order, M = data.mods, cur = 0, phase = 0, auto = true, onScreen = false, last = 0, fade = 0, spin = 0;
    var W = 0, H = 0, DPR = 1, drag = null;
    var view = { head: { yaw: 0.45, pitch: 0.32 }, cloud: { yaw: 0.5, pitch: 0.3 }, grid: { yaw: -0.25, pitch: 0.98 } };
    var bk = []; for (var i = 0; i < NB; i++) bk.push([]);
    var dim = [], dim2 = [];

    // ---- geometry of every modality
    order.forEach(function (m) {
      var d = M[m]; d.V = i8(d.v); d.lut = d.signed ? LUT_SIGNED : lutFor(COL[m]); d.val = new Float32Array(d.n);
      if (d.kind === 'head') {
        var S = new Float32Array(d.dirs), n = d.n, P = [], Wi = [], Ww = [], Cv = [], N = 5200, g = Math.PI * (3 - Math.sqrt(5));
        for (var i = 0; i < N; i++) {
          var z = 1 - 2 * (i + 0.5) / N; if (z < -0.62) continue;
          var r = Math.sqrt(1 - z * z), a = i * g, x = r * Math.cos(a), y = r * Math.sin(a);
          var best = [9, 9, 9, 9], bi = [0, 0, 0, 0];
          for (var s = 0; s < n; s++) {
            var dx = x - S[3 * s], dy = y - S[3 * s + 1], dz = z - S[3 * s + 2], q = dx * dx + dy * dy + dz * dz;
            if (q < best[3]) { var k = 3; while (k > 0 && best[k - 1] > q) { best[k] = best[k - 1]; bi[k] = bi[k - 1]; k--; } best[k] = q; bi[k] = s; }
          }
          var w = best.map(function (q) { return 1 / (q + 2e-3); }), ws = w[0] + w[1] + w[2] + w[3];
          // nose and ears as small bumps of the surface
          var rad = 1, an = Math.acos(clamp(y * 0.966 - z * 0.259, -1, 1)); if (an < 0.2) rad += 0.15 * (1 - an * an / 0.04);
          var ae = Math.acos(clamp(Math.abs(x) * 0.985 - z * 0.17, -1, 1)); if (ae < 0.17) rad += 0.06 * (1 - ae * ae / 0.029);
          P.push(x * rad, y * rad, z * rad, x, y, z); Wi.push(bi[0], bi[1], bi[2], bi[3]); Ww.push(w[0] / ws, w[1] / ws, w[2] / ws, w[3] / ws);
          Cv.push(clamp(1 - (Math.sqrt(best[0]) - 0.3) / 0.22, 0, 1));
        }
        d.P = new Float32Array(P); d.Wi = new Uint16Array(Wi); d.Ww = new Float32Array(Ww); d.Cv = new Float32Array(Cv); d.S = S;
      } else if (d.kind === 'grid') { d.XY = new Float32Array(d.xy); }
      else { d.X = new Float32Array(d.xyz); d.Sh = new Float32Array(d.shell); }
    });

    // ---- tabs, time bar and labels
    var tabs = $('.st-tabs', root), rng = $('.st-range', root), tLab = $('.st-time', root), nLab = $('.st-name', root), sLab = $('.st-sub', root);
    var stim = $('.st-stim img', root), stimBox = $('.st-stim', root), stimCap = $('.st-stim span', root), bar = $('.st-bar i', root), barL = $$('.st-bar b', root);
    order.forEach(function (m, k) {
      var b = el('button', '', M[m].name); b.type = 'button'; b.style.setProperty('--c', COL[m]); b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { auto = false; root.classList.add('picked'); go(k); }); tabs.appendChild(b);
    });
    function go(k) {
      cur = (k + order.length) % order.length; phase = 0; fade = 0; var m = order[cur], d = M[m];
      $$('button', tabs).forEach(function (b, j) { b.classList.toggle('on', j === cur); b.setAttribute('aria-selected', j === cur); });
      nLab.textContent = d.name; nLab.style.color = COL[m]; sLab.textContent = d.n.toLocaleString('en-US') + ' ' + d.unit + ' · ' + WHO[m];
      if (d.image) { stim.src = 'assets/demo/pic/' + d.image + '.jpg'; stim.alt = 'Licence-free picture of the concept ' + d.image.replace(/_/g, ' '); stimBox.classList.remove('none'); stimCap.textContent = 'seen image'; }
      else { stimBox.classList.add('none'); stimCap.textContent = 'natural scene, not shown'; }
      bar.style.background = 'linear-gradient(90deg,' + d.lut[0] + ',' + d.lut[(NB - 1) >> 1] + ',' + d.lut[NB - 1] + ')';
      barL[0].textContent = d.signed ? '−' : '0'; barL[1].textContent = d.signed ? '+' : 'max';
      rng.disabled = d.T < 2; root.classList.toggle('no-time', d.T < 2);
      if (STILL) { phase = d.T > 1 ? 0.33 : 1; draw(0); }
    }
    rng.addEventListener('input', function () { auto = false; phase = rng.value / 1000; if (STILL) draw(0); });

    // ---- drag to rotate
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); root.classList.add('grab'); });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) return; var v = view[M[order[cur]].kind];
      v.yaw += (e.clientX - drag.x) * 0.008; v.pitch = clamp(v.pitch + (e.clientY - drag.y) * 0.006, -0.2, 1.45); drag.x = e.clientX; drag.y = e.clientY; if (STILL) draw(0);
    });
    var up = function () { drag = null; root.classList.remove('grab'); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    function size() {
      var r = cv.getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    }

    function circles(list, style) { if (!list.length) return; ctx.fillStyle = style; ctx.beginPath(); for (var i = 0; i < list.length; i += 3) { ctx.moveTo(list[i] + list[i + 2], list[i + 1]); ctx.arc(list[i], list[i + 1], list[i + 2], 0, 6.2832); } ctx.fill(); }
    function squares(list, style) { if (!list.length) return; ctx.fillStyle = style; ctx.beginPath(); for (var i = 0; i < list.length; i += 3) ctx.rect(list[i] - list[i + 2], list[i + 1] - list[i + 2], 2 * list[i + 2], 2 * list[i + 2]); ctx.fill(); }

    function draw(now) {
      var m = order[cur], d = M[m], v = view[d.kind];
      var yaw = v.yaw + (STILL || drag ? 0 : (d.kind === 'grid' ? 0.3 : 0.55) * Math.sin(spin * 0.32)), pitch = v.pitch;
      var ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
      var foot = W < 500 ? 128 : 84, free = H - foot;                    // the tabs and the time bar cover the lower edge
      var cx = W / 2, cy = free * 0.5 + H * (d.kind === 'grid' ? 0.06 : 0.025), SC = Math.min(W, free * 1.22) * (d.kind === 'grid' ? 0.4 : d.kind === 'cloud' ? 0.37 : 0.285);
      var px, py, pd, pf;
      function proj(x, y, z) { var x1 = x * ca - y * sa, y1 = x * sa + y * ca, y2 = y1 * cb - z * sb, z2 = y1 * sb + z * cb; pf = 1 / (1 + 0.2 * y2); px = cx + SC * x1 * pf; py = cy - SC * z2 * pf; pd = y2; }

      // values of this frame
      var val = d.val, n = d.n, V = d.V, i, b;
      if (d.T > 1) { var f = phase * (d.T - 1), f0 = Math.floor(f), f1 = Math.min(f0 + 1, d.T - 1), a = f - f0; for (i = 0; i < n; i++) val[i] = (V[f0 * n + i] * (1 - a) + V[f1 * n + i] * a) / 127; }
      else { var gain = ease(phase * 2.4); for (i = 0; i < n; i++) val[i] = V[i] / 127 * gain; }

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = ease(fade);
      for (b = 0; b < NB; b++) bk[b].length = 0; dim.length = 0; dim2.length = 0;

      if (d.kind === 'head') {
        var P = d.P, Wi = d.Wi, Ww = d.Ww, Cv = d.Cv, np_ = Cv.length, r0 = SC * 0.027;
        for (i = 0; i < np_; i++) {
          var nx = P[6 * i + 3], ny = P[6 * i + 4], nz = P[6 * i + 5];
          var facing = (nx * sa + ny * ca) * cb - nz * sb;           // depth of the outward normal: negative = towards the viewer
          proj(P[6 * i], P[6 * i + 1], P[6 * i + 2]);
          if (facing > 0.05) { dim2.push(px, py, r0 * pf * 0.55); continue; }
          if (Cv[i] <= 0.02) { dim.push(px, py, r0 * pf); continue; }
          var u = (val[Wi[4 * i]] * Ww[4 * i] + val[Wi[4 * i + 1]] * Ww[4 * i + 1] + val[Wi[4 * i + 2]] * Ww[4 * i + 2] + val[Wi[4 * i + 3]] * Ww[4 * i + 3]) * Cv[i];
          bk[bucketS(u)].push(px, py, r0 * pf * (1 + 0.25 * Math.min(1, Math.abs(u))));
        }
        circles(dim2, 'rgba(120,130,165,0.16)'); circles(dim, 'rgba(206,210,222,0.95)');
        for (b = 0; b < NB; b++) circles(bk[b], d.lut[b]);
        // the sensors themselves
        var S = d.S; dim.length = 0;
        for (i = 0; i < n; i++) { var x = S[3 * i], y = S[3 * i + 1], z = S[3 * i + 2]; if ((x * sa + y * ca) * cb - z * sb > -0.02) continue; proj(x * 1.02, y * 1.02, z * 1.02); dim.push(px, py, Math.max(1, SC * 0.006)); }
        circles(dim, 'rgba(20,22,40,0.6)');
      } else if (d.kind === 'grid') {
        var XY = d.XY, hgt = d.signed ? 0.34 : 0.5, rr = SC * (n > 600 ? 0.0085 : 0.011);
        ctx.lineWidth = Math.max(1, rr * 0.9);
        var stems = []; for (b = 0; b < NB; b++) stems.push([]);
        for (i = 0; i < n; i++) {
          var gx = XY[2 * i] * 0.98, gy = XY[2 * i + 1] * 0.98, u2 = val[i];
          proj(gx, gy, 0); var bx = px, by = py; dim.push(px, py, rr * 0.7 * pf);
          if (Math.abs(u2) < 0.04) continue;
          proj(gx, gy, u2 * hgt); b = d.signed ? bucketS(u2) : bucketU(u2);
          stems[b].push(bx, by, px, py); bk[b].push(px, py, rr * pf * (1.1 + 0.9 * Math.abs(u2)));
        }
        squares(dim, 'rgba(120,128,160,0.3)');
        for (b = 0; b < NB; b++) {
          var st = stems[b]; if (!st.length) continue;
          ctx.strokeStyle = d.lut[b]; ctx.globalAlpha = 0.6 * ease(fade); ctx.beginPath(); for (i = 0; i < st.length; i += 4) { ctx.moveTo(st[i], st[i + 1]); ctx.lineTo(st[i + 2], st[i + 3]); } ctx.stroke();
          ctx.globalAlpha = ease(fade); circles(bk[b], d.lut[b]);
        }
        if (d.labels) { ctx.font = '600 12px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(30,32,48,0.8)'; d.labels.forEach(function (L) { proj(L.xy[0] * 0.98, L.xy[1] * 0.98, 0); ctx.fillText(L.t, px, py - 4); }); }
      } else {
        var Sh = d.Sh, X = d.X, r1 = SC * 0.0075;
        for (i = 0; i < Sh.length; i += 3) { proj(Sh[i], Sh[i + 1], Sh[i + 2]); dim.push(px, py, (pd > 0 ? 0.8 : 1.1) * pf); }
        squares(dim, 'rgba(105,115,155,0.3)');
        // voxels from far to near, so that near ones cover far ones
        var q = d.Q || (d.Q = new Float32Array(4 * n)), ord = d.O || (d.O = []), cnt = 0; ord.length = 0;
        for (i = 0; i < n; i++) { var u3 = val[i]; if (Math.abs(u3) < 0.12) continue; proj(X[3 * i], X[3 * i + 1], X[3 * i + 2]); q[4 * cnt] = px; q[4 * cnt + 1] = py; q[4 * cnt + 2] = pd; q[4 * cnt + 3] = r1 * pf * (0.75 + 1.1 * Math.abs(u3)) * 64 + bucketS(u3 * 1.15) / 64; ord.push(cnt++); }
        ord.sort(function (a, c) { return q[4 * c + 2] - q[4 * a + 2]; });
        var lastB = -1;
        for (i = 0; i < cnt; i++) { var k = 4 * ord[i], code = q[k + 3], rr3 = Math.floor(code) / 64; b = Math.round((code - Math.floor(code)) * 64); if (b !== lastB) { ctx.fillStyle = d.lut[b]; lastB = b; } ctx.fillRect(q[k] - rr3, q[k + 1] - rr3, 2 * rr3, 2 * rr3); }
      }
      ctx.globalAlpha = 1;
      if (d.T > 1) { var t = d.t0 + phase * (d.t1 - d.t0); tLab.textContent = (t < 0 ? '−' : '') + Math.abs(Math.round(t)) + ' ms'; if (document.activeElement !== rng) rng.value = Math.round(phase * 1000); }
    }

    function tick(now) {
      if (!onScreen) { last = 0; return; }
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
      var d = M[order[cur]]; spin += dt; fade = Math.min(1, fade + dt / 0.45);
      if (!drag && document.activeElement !== rng) { phase += dt / (d.T > 1 ? 6.5 : 5); if (phase >= 1) { if (auto) go(cur + 1); else phase = 0; } }
      draw(now); requestAnimationFrame(tick);
    }
    size(); go(0);
    window.addEventListener('resize', function () { size(); if (STILL) draw(0); });
    if (STILL) { draw(0); return; }
    new IntersectionObserver(function (es) { var was = onScreen; onScreen = es[0].isIntersecting; if (onScreen && !was) requestAnimationFrame(tick); }, { threshold: 0.05 }).observe(root);
  }

  /* ============================================================ 2. reconstructions: the wall and the explorer */
  function Wall(root, data) {
    var tiles = [];
    data.order.forEach(function (m) { data.mods[m].items.forEach(function (it) { tiles.push({ m: m, it: it }); }); });
    // a fixed mix of the modalities along the rows
    tiles.sort(function (a, b) { var h = function (t) { var s = t.it.recon, x = 7; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 9973; return x; }; return h(a) - h(b); });
    var half = Math.ceil(tiles.length / 2);
    [tiles.slice(0, half), tiles.slice(half)].forEach(function (row, k) {
      var r = el('div', 'wall-row' + (k ? ' rev' : '')), html = row.map(function (t) {
        var c = t.it.seen.replace(/_/g, ' ');
        return '<figure class="tile" style="--c:' + COL[t.m] + '"><img class="r" loading="lazy" width="384" height="384" src="assets/demo/recon/' + t.it.recon + '" alt="Image reconstructed from ' + data.mods[t.m].name + ': ' + c + '">' +
          '<img class="s" loading="lazy" width="240" height="240" src="assets/demo/pic/' + t.it.seen + '.jpg" alt="Licence-free picture of the seen concept: ' + c + '"><figcaption>' + data.mods[t.m].name + '</figcaption></figure>';
      }).join('');
      r.innerHTML = '<div class="wall-run">' + html + '</div><div class="wall-run" aria-hidden="true">' + html + '</div>'; root.appendChild(r);
    });
  }

  function Explorer(root, data) {
    var order = data.order, M = data.mods, mod = 0, idx = 0, auto = !STILL, timer = null, onScreen = false;
    var tabs = $('.ex-tabs', root), strip = $('.ex-strip', root), seen = $('.ex-seen img', root), recon = $('.ex-recon img', root), from = $$('.ex-from', root), gal = $('.ex-gal', root), list = $('.ex-ret ol', root), main = $('.ex-main', root);
    order.forEach(function (m, k) {
      var b = el('button', '', M[m].who); b.type = 'button'; b.style.setProperty('--c', COL[m]);
      b.addEventListener('click', function () { auto = false; show(k, 0); }); tabs.appendChild(b);
    });
    function show(k, j) {
      mod = k; idx = j; var m = order[mod], d = M[m], it = d.items[idx], c = it.seen.replace(/_/g, ' ');
      root.style.setProperty('--c', COL[m]);
      $$('button', tabs).forEach(function (b, q) { b.classList.toggle('on', q === mod); });
      if (strip.dataset.mod !== m) {
        strip.dataset.mod = m; strip.innerHTML = '';
        d.items.forEach(function (x, q) {
          var b = el('button', '', '<img loading="lazy" width="240" height="240" src="assets/demo/pic/' + x.seen + '.jpg" alt="' + x.seen.replace(/_/g, ' ') + '">'); b.type = 'button';
          b.addEventListener('click', function () { auto = false; show(mod, q); }); strip.appendChild(b);
        });
      }
      $$('button', strip).forEach(function (b, q) { b.classList.toggle('on', q === idx); });
      main.classList.remove('go'); void main.offsetWidth;                      // restart the animation of the cards
      seen.src = 'assets/demo/pic/' + it.seen + '.jpg'; seen.alt = 'Licence-free picture of the seen concept: ' + c;
      recon.src = 'assets/demo/recon/' + it.recon; recon.alt = 'Image reconstructed from ' + d.name + ': ' + c;
      from.forEach(function (e) { e.textContent = d.name; }); gal.textContent = d.gallery;
      var top = it.sims[0];
      list.innerHTML = it.top.map(function (p, q) {
        return '<li' + (q === 0 ? ' class="hit"' : '') + ' style="--w:' + Math.round(100 * it.sims[q] / top) + '%;--i:' + q + '"><img loading="lazy" width="240" height="240" src="assets/demo/pic/' + p + '.jpg" alt="' + p.replace(/_/g, ' ') + '">' +
          '<span class="nm">' + p.replace(/_/g, ' ') + (q === 0 ? ' <em>seen image</em>' : '') + '</span><span class="bar"><i></i></span><span class="sim">' + it.sims[q].toFixed(2) + '</span></li>';
      }).join('');
      main.classList.add('go');
    }
    function next() { var n = M[order[mod]].items.length; if (idx + 1 < Math.min(n, 4)) show(mod, idx + 1); else show((mod + 1) % order.length, 0); }
    function run() { clearInterval(timer); timer = setInterval(function () { if (auto && onScreen && !document.hidden) next(); }, 3600); }
    show(0, 0); run();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }, { threshold: 0.3 }).observe(root); else onScreen = true;
  }


  // mouse: image reconstruction examples
  function Mouse(root, data) {
    var items = data.du, idx = 0, auto = !STILL, onScreen = false, strip = $('.mz-strip', root);
    var im = { seen: $('.mz-seen img', root), recon: $('.mz-recon img', root), ridge: $('.mz-ridge img', root) };
    var src = function (it, k) { return 'assets/demo/mouse/du_' + it.id + '_' + k + '.jpg'; };
    items.forEach(function (it, q) {
      var b = el('button', '', '<img loading="lazy" width="528" height="132" src="' + src(it, 'seen') + '" alt="Test image ' + (q + 1) + '">'); b.type = 'button';
      b.addEventListener('click', function () { auto = false; show(q); }); strip.appendChild(b);
    });
    function show(q) {
      idx = q; var it = items[q]; root.classList.remove('go'); void root.offsetWidth;
      im.seen.src = src(it, 'seen'); im.seen.alt = 'Seen image: natural texture ' + (q + 1) + ' (Du et al. 2025)';
      im.recon.src = src(it, 'recon'); im.recon.alt = 'The same image reconstructed by NeuroPlato from calcium imaging';
      im.ridge.src = src(it, 'ridge'); im.ridge.alt = 'The same image reconstructed by ridge regression';
      $$('button', strip).forEach(function (b, k) { b.classList.toggle('on', k === q); }); root.classList.add('go');
    }
    show(0);
    setInterval(function () { if (auto && onScreen && !document.hidden) show((idx + 1) % items.length); }, 3400);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }, { threshold: 0.3 }).observe(root); else onScreen = true;
  }

  /* ============================================================ 3. the rest of the page */
  // result tabs
  $$('[data-tabs]').forEach(function (box) {
    var btns = $$('[data-tab]', box), panels = $$('[data-panel]', box);
    function pick(name) {
      btns.forEach(function (b) { var on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      panels.forEach(function (p) { p.hidden = p.dataset.panel !== name; if (!p.hidden) { p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); } });
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.tab); }); });
    pick(btns[0].dataset.tab);
    // links such as #conversion open the matching tab
    function fromHash() { var h = location.hash.slice(1); if (h && btns.some(function (b) { return b.dataset.tab === h; })) { pick(h); box.scrollIntoView({ block: 'start' }); } }
    window.addEventListener('hashchange', fromHash); fromHash();
  });

  // figures open large
  var lb = el('div', 'lightbox', '<button type="button" aria-label="Close">×</button><div><img alt=""></div>'); lb.hidden = true; document.body.appendChild(lb);
  var closeLb = function () { lb.hidden = true; document.body.classList.remove('locked'); };
  lb.addEventListener('click', function (e) { if (e.target.tagName !== 'IMG') closeLb(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLb(); });
  $$('a.zoom').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); var im = $('img', lb); im.src = a.getAttribute('href'); im.alt = ($('img', a) || {}).alt || a.textContent; lb.hidden = false; document.body.classList.add('locked'); });
  });

  // numbers count up when they are reached; blocks fade in; videos play only on screen
  var IO = 'IntersectionObserver' in window;
  $$('[data-count]').forEach(function (b) {
    var to = parseFloat(b.dataset.count), dec = +(b.dataset.dec || 0), suf = b.dataset.suffix || '';
    if (STILL || !IO) return;
    b.textContent = (0).toFixed(dec) + suf;
    new IntersectionObserver(function (es, o) {
      if (!es[0].isIntersecting) return; o.disconnect(); var t0 = performance.now();
      (function step(t) { var x = clamp((t - t0) / 1100, 0, 1), y = 1 - Math.pow(1 - x, 3); b.textContent = (to * y).toFixed(dec) + suf; if (x < 1) requestAnimationFrame(step); })(t0);
    }, { threshold: 0.6 }).observe(b);
  });
  if (!STILL && IO) {
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(function (e) { ro.observe(e); });
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { var p = e.target.play(); if (p && p.catch) p.catch(function () { e.target.controls = true; }); } else e.target.pause(); });
    }, { threshold: 0.25 });
    $$('video').forEach(function (v) { vo.observe(v); });
  } else { $$('.reveal').forEach(function (e) { e.classList.add('in'); }); $$('video').forEach(function (v) { v.controls = true; }); }

  // copy the BibTeX entry
  $$('.copy').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(document.getElementById(b.dataset.copy).innerText).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); });
    });
  });

  // the data of the interactive parts
  var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); };
  var stage = $('#stage');
  if (stage) get('assets/demo/stage.json').then(function (d) { Stage(stage, d); stage.classList.add('ready'); }).catch(function (e) { stage.classList.add('failed'); console.error(e); });
  var mbox = $('#mousebox'); if (mbox) get('assets/demo/mouse/mouse.json').then(function (d) { Mouse(mbox, d); }).catch(function (e) { console.error(e); });
  get('assets/demo/explorer.json').then(function (d) { var w = $('#wall'), x = $('#explorer'); if (w) Wall(w, d); if (x) { Explorer(x, d); x.classList.add('ready'); } }).catch(function (e) { console.error(e); });
})();
