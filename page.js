/* NeuroPlato project page — interactive parts. Plain JavaScript, no library.
   1. the 3-D view of the hero (assets/demo/stage.js)      2. the wall of reconstructions and the decoding explorer (assets/demo/explorer.js)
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
    eeg: 'human · source estimate', meg: 'human · source estimate',
    mua: 'macaque · V1, V4 and IT', lfp: 'macaque · V1, V4 and IT',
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
  var LUT_HOT = ramp([[0, [214, 216, 222]], [0.24, [214, 216, 222]], [0.4, [186, 16, 30]], [0.64, [247, 112, 28]], [1, [255, 226, 96]]]);                 // grey cortex, then red, orange, yellow
  function b64(s, T) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); }
  function i8(s) { var b = atob(s), a = new Int8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }

  /* ============================================================ 1. the 3-D view */
  function Stage(root, data) {
    var cv = $('canvas', root), ctx = cv.getContext('2d');
    var order = data.order, M = data.mods, cur = 0, phase = 0, auto = true, onScreen = false, last = 0, fade = 0, spin = 0;
    var W = 0, H = 0, DPR = 1, drag = null;
    var view = { cortex: { yaw: 0.15, pitch: 0.2 }, cloud: { yaw: 0.5, pitch: 0.3 }, grid: { yaw: -0.25, pitch: 0.98 } };
    var bk = []; for (var i = 0; i < NB; i++) bk.push([]);
    var dim = [], dim2 = [];

    // ---- geometry of every modality
    order.forEach(function (m) {
      var d = M[m]; d.V = i8(d.v); d.lut = d.kind === 'cortex' ? LUT_HOT : d.signed ? LUT_SIGNED : lutFor(COL[m]); d.val = new Float32Array(d.n);
      if (d.kind === 'cortex') { d.val4 = new Float32Array(2 * data.mesh.n4); }
      else if (d.kind === 'grid') { d.XY = new Float32Array(d.xy); }
      else { d.X = new Float32Array(d.xyz); d.Sh = new Float32Array(d.shell); }
    });

    // ---- the cortex: a shaded mesh in WebGL on a second canvas under the first one (which keeps the pointer)
    var GL = null;
    if (data.mesh) (function () {
      var me = data.mesh, glc = document.createElement('canvas'); glc.className = 'st-gl'; root.insertBefore(glc, cv);
      var gl = glc.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
      var P = new Float32Array(b64(me.pos, Int16Array)), nv = me.n, I = b64(me.tri, Uint16Array), S = new Float32Array(new Int8Array(b64(me.sulc, Uint8Array).buffer)), i, k;
      for (i = 0; i < P.length; i++) P[i] /= 32000; for (i = 0; i < nv; i++) S[i] /= 127;
      var Nn = new Float32Array(3 * nv);                                     // vertex normals: sum of the normals of the triangles around a vertex
      for (k = 0; k < I.length; k += 3) {
        var a = 3 * I[k], b = 3 * I[k + 1], c = 3 * I[k + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        Nn[a] += nx; Nn[a + 1] += ny; Nn[a + 2] += nz; Nn[b] += nx; Nn[b + 1] += ny; Nn[b + 2] += nz; Nn[c] += nx; Nn[c + 1] += ny; Nn[c + 2] += nz;
      }
      var sh = function (type, text) { var s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      var pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec3 p,n;attribute float s,v;uniform vec4 rot,vw;uniform vec2 sz;varying vec3 vN;varying float vS,vV;' +
        'vec3 turn(vec3 q){float x1=q.x*rot.x-q.y*rot.y,y1=q.x*rot.y+q.y*rot.x;return vec3(x1,y1*rot.z-q.z*rot.w,y1*rot.w+q.z*rot.z);}' +
        'void main(){vec3 q=turn(p);float f=1.0/(1.0+0.2*q.y);gl_Position=vec4((vw.x+vw.z*q.x*f)/sz.x*2.0-1.0,1.0-(vw.y-vw.z*q.z*f)/sz.y*2.0,q.y*0.45,1.0);vN=turn(n);vS=s;vV=v;}'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 vN;varying float vS,vV;' +
        'void main(){vec3 n=normalize(vN);if(n.y>0.0)n=-n;float lit=0.5+0.45*max(dot(n,normalize(vec3(-0.55,-0.6,0.6))),0.0);' +
        'float g=mix(0.88,0.56,smoothstep(-0.1,0.2,vS));vec3 base=vec3(g*0.975,g*0.98,g)*lit;' +
        'vec3 hot=vV<0.64?mix(vec3(0.73,0.06,0.12),vec3(0.97,0.44,0.11),clamp((vV-0.3)/0.34,0.0,1.0)):mix(vec3(0.97,0.44,0.11),vec3(1.0,0.89,0.38),clamp((vV-0.64)/0.36,0.0,1.0));' +
        'gl_FragColor=vec4(mix(base,hot*(0.72+0.28*lit),smoothstep(0.27,0.43,vV)*0.96),1.0);}'));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
      var buf = function (name, arr, size, usage) { var bf = gl.createBuffer(), loc = gl.getAttribLocation(pr, name); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, arr, usage || gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); return bf; };
      buf('p', P, 3); buf('n', Nn, 3); buf('s', S, 1); var vals = new Float32Array(nv), vb = buf('v', vals, 1, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      var uR = gl.getUniformLocation(pr, 'rot'), uV = gl.getUniformLocation(pr, 'vw'), uS = gl.getUniformLocation(pr, 'sz'), par = b64(me.par, Uint16Array), n4 = me.n4, n5 = nv / 2, rest = n5 - n4;
      GL = {
        canvas: glc,
        size: function () { glc.width = cv.width; glc.height = cv.height; gl.viewport(0, 0, glc.width, glc.height); },
        draw: function (v4, ca, sa, cb, sb, cx, cy, SC) {
          for (var h = 0; h < 2; h++) {                                      // ico-4 values to all vertices: the others are midpoints of two of them
            var o = h * n5, o4 = h * n4, q = 2 * h * rest; for (var i = 0; i < n4; i++) vals[o + i] = v4[o4 + i];
            for (i = 0; i < rest; i++) vals[o + n4 + i] = 0.5 * (v4[par[q + 2 * i]] + v4[par[q + 2 * i + 1]]);
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vals);
          gl.uniform4f(uR, ca, sa, cb, sb); gl.uniform4f(uV, cx, cy, SC, 0); gl.uniform2f(uS, W, H);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
        }
      };
    })();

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
      v.yaw += (e.clientX - drag.x) * 0.008; v.pitch = clamp(v.pitch + (e.clientY - drag.y) * 0.006, v === view.cortex ? -1.2 : -0.2, 1.45); drag.x = e.clientX; drag.y = e.clientY; if (STILL) draw(0);
    });
    var up = function () { drag = null; root.classList.remove('grab'); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    function size() {
      var r = cv.getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); if (GL) GL.size();
    }

    function circles(list, style) { if (!list.length) return; ctx.fillStyle = style; ctx.beginPath(); for (var i = 0; i < list.length; i += 3) { ctx.moveTo(list[i] + list[i + 2], list[i + 1]); ctx.arc(list[i], list[i + 1], list[i + 2], 0, 6.2832); } ctx.fill(); }
    function squares(list, style) { if (!list.length) return; ctx.fillStyle = style; ctx.beginPath(); for (var i = 0; i < list.length; i += 3) ctx.rect(list[i] - list[i + 2], list[i + 1] - list[i + 2], 2 * list[i + 2], 2 * list[i + 2]); ctx.fill(); }

    function draw(now) {
      var m = order[cur], d = M[m], v = view[d.kind];
      var yaw = v.yaw + (STILL || drag ? 0 : (d.kind === 'grid' ? 0.3 : d.kind === 'cortex' ? 0.75 : 0.55) * Math.sin(spin * 0.32)), pitch = v.pitch;
      var ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
      var foot = W < 500 ? 96 : 84, free = H - foot;                    // the tabs and the time bar cover the lower edge
      var cx = W / 2, cy = free * 0.5 + H * (d.kind === 'grid' ? 0.06 : 0.025), SC = Math.min(W, free * 1.22) * (d.kind === 'grid' ? 0.4 : d.kind === 'cortex' ? (W < 500 ? 0.37 : 0.43) : 0.37);
      var px, py, pd, pf;
      function proj(x, y, z) { var x1 = x * ca - y * sa, y1 = x * sa + y * ca, y2 = y1 * cb - z * sb, z2 = y1 * sb + z * cb; pf = 1 / (1 + 0.2 * y2); px = cx + SC * x1 * pf; py = cy - SC * z2 * pf; pd = y2; }

      // values of this frame
      var val = d.kind === 'cortex' ? d.val4 : d.val, n = val.length, V = d.V, i, b;
      if (d.T > 1) { var f = phase * (d.T - 1), f0 = Math.floor(f), f1 = Math.min(f0 + 1, d.T - 1), a = f - f0; for (i = 0; i < n; i++) val[i] = (V[f0 * n + i] * (1 - a) + V[f1 * n + i] * a) / 127; }
      else { var gain = ease(phase * 2.4); for (i = 0; i < n; i++) val[i] = V[i] / 127 * gain; }

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = ease(fade);
      for (b = 0; b < NB; b++) bk[b].length = 0; dim.length = 0; dim2.length = 0;
      if (GL) { GL.canvas.style.opacity = d.kind === 'cortex' ? ease(fade) : 0; }

      if (d.kind === 'cortex') { GL.draw(val, ca, sa, cb, sb, cx, cy, SC); }
      else if (d.kind === 'grid') {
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
  // The data files are scripts that call NP_DATA(name, object): they load from a web server and from a folder on disk alike.
  var waiting = {};
  window.NP_DATA = function (name, d) { if (waiting[name]) waiting[name](d); };
  var get = function (u, name) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script'); waiting[name] = ok; s.src = u; s.onerror = function () { fail(new Error(u + ' could not be loaded')); }; document.head.appendChild(s);
    });
  };
  var stage = $('#stage');
  if (stage) Promise.all([get('assets/demo/stage.js', 'stage'), get('assets/demo/cortex.js', 'cortex').catch(function () { return null; })]).then(function (r) {
    var d = r[0], c = r[1], ok = false;
    try { ok = !!document.createElement('canvas').getContext('webgl'); } catch (e) { ok = false; }
    if (c && ok) { d.mesh = c.mesh; c.order.forEach(function (m) { d.mods[m] = c.mods[m]; }); d.order = c.order.concat(d.order); }   // EEG and MEG on the cortex come first; without WebGL they are left out
    Stage(stage, d); stage.classList.add('ready');
  }).catch(function (e) { stage.classList.add('failed'); console.error(e); });
  var mbox = $('#mousebox'); if (mbox) get('assets/demo/mouse/mouse.js', 'mouse').then(function (d) { Mouse(mbox, d); }).catch(function (e) { console.error(e); });
  get('assets/demo/explorer.js', 'explorer').then(function (d) { var w = $('#wall'), x = $('#explorer'); if (w) Wall(w, d); if (x) { Explorer(x, d); x.classList.add('ready'); } }).catch(function (e) { console.error(e); });
})();
