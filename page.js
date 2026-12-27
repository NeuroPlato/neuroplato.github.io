/* NeuroPlato project page — interactive parts. Plain JavaScript, no library.
   1. the 3-D view of the hero (assets/demo/stage.js)      2. the wall of reconstructions and the decoding explorer (assets/demo/explorer.js)
   3. encoding comparisons, result tabs, figure zoom, counters, videos, reveal. */
(function () {
  'use strict';
  var VQ = ((document.currentScript && document.currentScript.src || '').match(/\?v=\w+/) || [''])[0];   // the version written into index.html by _build/stamp.py; passed on to the data files, so that a browser does not keep old copies
  var STILL = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var ease = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  document.documentElement.classList.add('js');

  // Colours of the neural modalities (same as the figures).
  var COL = { eeg: '#2a78d6', meg: '#eb6834', fmri: '#b23e5b', mua: '#1baf7a', lfp: '#b384e6', spk: '#96512a', cal: '#e0b000' };
  var INKC = Object.assign({}, COL, { lfp: '#8a5bc4', cal: '#9a7600' });   // for text and buttons: the two light colours, darker
  var WHO = {
    eeg: 'human · source amplitude (a.u.)', meg: 'human · source amplitude (a.u.)',
    mua: 'macaque · V1, V4 and IT', lfp: 'macaque · V1, V4 and IT',
    spk: 'mouse · six Neuropixels probes', cal: 'mouse · primary visual cortex, two depths', fmri: 'human · one response map per image'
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
  // signed values (fMRI: above or below the voxel's mean). fm = colours that come with the mesh: neg = [colour near zero, colour at the end, opacity],
  // pos = the same, or absent for the hot colours. Without fm: only responses above the mean are coloured.
  var FM0 = { neg: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0] }, GREY = [176, 176, 178], c255 = function (a, o) { return [a[o] * 255, a[o + 1] * 255, a[o + 2] * 255]; };
  function lutSigned(fm) {
    var s = fm.neg[6] > 0 ? [[0, c255(fm.neg, 3)], [0.4, c255(fm.neg, 0)], [0.46, GREY]] : [[0, GREY]];
    s.push([0.499, GREY]); if (fm.pos) s.push([0.6, c255(fm.pos, 0)], [1, c255(fm.pos, 3)]); else s.push([0.5, [0, 0, 0]], [0.6825, [255, 0, 0]], [0.873, [255, 255, 0]], [1, [255, 255, 255]]);
    return ramp(s);
  }
  var lutFor = function (c) { c = hex(c); return ramp([[0, ZERO], [0.6, c], [1, mix(c, [0, 0, 0], 0.5)]]); };
  var bucketS = function (v) { return clamp(Math.round((v * 0.5 + 0.5) * (NB - 1)), 0, NB - 1); };   // v in -1..1
  var bucketU = function (v) { return clamp(Math.round(v * (NB - 1)), 0, NB - 1); };                // v in 0..1
  var LUT_HOT = ramp([[0, [0, 0, 0]], [0.365, [255, 0, 0]], [0.746, [255, 255, 0]], [1, [255, 255, 255]]]);   // black, red, yellow, white (the 'hot' scale of flat maps in the literature)
  // Source maps of EEG and MEG: signed amplitudes, red = positive (out of the cortex), blue = negative, grey below 20 % of the limit (as in the paper)
  var RDBU = [[5, 48, 97], [33, 102, 172], [67, 147, 195], [146, 197, 222], [209, 229, 240], [247, 247, 247], [253, 219, 199], [244, 165, 130], [214, 96, 77], [178, 24, 43], [103, 0, 31]], AMP0 = 0.2, AMPGREY = [179, 184, 189];
  var ampColour = function (v) { if (Math.abs(v) < AMP0) return AMPGREY; var u = 5 + 5 * clamp(v, -1, 1), k = Math.min(9, Math.floor(u)); return mix(RDBU[k], RDBU[k + 1], u - k); };
  var AMPSTOPS = []; for (var ai = 0; ai <= 20; ai++) { var av = -1 + ai / 10; if (ai === 8 || ai === 12) { var ae = [[(1 + av) / 2, ampColour(av * 1.001)], [(1 + av) / 2, AMPGREY]]; if (ai === 12) ae.reverse(); AMPSTOPS.push(ae[0], ae[1]); } else AMPSTOPS.push([(1 + av) / 2, ampColour(av)]); }
  var AMPCSS = 'linear-gradient(90deg,' + AMPSTOPS.map(function (q) { return rgb(q[1]) + ' ' + (100 * q[0]).toFixed(1) + '%'; }).join(',') + ')';
  var AMPGLSL = 'vec3 rdbu(float v){float u=5.0+5.0*clamp(v,-1.0,1.0);vec3 c=' + RDBU.map(function (q) { return 'vec3(' + q.map(function (x) { return (x / 255).toFixed(4); }).join(',') + ')'; }).reduce(function (a, q, k) { return k ? a + 'c=mix(c,' + q + ',clamp(u-' + (k - 1) + '.0,0.0,1.0));' : q + ';'; }, '') + 'return c;}';
  function b64(s, T) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); }
  function i8(s) { var b = atob(s), a = new Int8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }

  /* ============================================================ 1. the 3-D view */
  function Stage(root, data) {
    var cv = $('canvas', root), ctx = cv.getContext('2d');
    var order = data.order, M = data.mods, cur = 0, phase = 0, auto = true, onScreen = false, last = 0, fade = 0, spin = 0;
    var W = 0, H = 0, DPR = 1, drag = null;
    var view = { cortex: { yaw: 0, pitch: 0.16 }, cloud: { yaw: 0.5, pitch: 0.3 }, grid: { yaw: -0.25, pitch: 0.98 } };
    var bk = []; for (var i = 0; i < NB; i++) bk.push([]);
    var dim = [], dim2 = [];

    // ---- geometry of every modality
    order.forEach(function (m) {
      var d = M[m]; d.V = i8(d.v); d.lut = d.amp ? AMPSTOPS.map(function (q) { return rgb(q[1]); }) : d.signed ? lutSigned(((data.mesh || {}).style || {}).fm || FM0) : d.kind === 'cortex' ? LUT_HOT : lutFor(COL[m]); d.val = new Float32Array(d.n);
      if (d.kind === 'cortex') { if (!d.full) d.val4 = new Float32Array(2 * data.mesh.n4); if (d.ok) { var kb = b64(d.ok, Uint8Array); d.OK = new Uint8Array(d.n); for (var ki = 0; ki < d.n; ki++) d.OK[ki] = (kb[ki >> 3] >> (7 - (ki & 7))) & 1; } }   // ok: one bit per source, 0 = left grey
      else if (d.kind === 'grid') { d.XY = new Float32Array(d.xy); }
      else { d.X = new Float32Array(d.xyz); d.Sh = new Float32Array(d.shell); }
    });

    // ---- the cortex: a shaded mesh in WebGL on a second canvas under the first one (which keeps the pointer), with the borders of the atlas areas as lines
    var GL = null;
    if (data.mesh) (function () {
      var me = data.mesh, glc = document.createElement('canvas'); glc.className = 'st-gl'; root.insertBefore(glc, cv);
      var gl = glc.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
      var U32 = gl.getExtension('OES_element_index_uint'), ITYPE = U32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      var sh = function (type, text) { var s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      var prog = function (vs, fs) {
        var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        return { p: p, rot: gl.getUniformLocation(p, 'rot'), vw: gl.getUniformLocation(p, 'vw'), sz: gl.getUniformLocation(p, 'sz') };
      };
      // the same projection as the 2-D drawing; "lift" brings the lines a little in front of the surface
      var PLACE = 'uniform vec4 rot,vw;uniform vec2 sz;vec3 turn(vec3 q){float x1=q.x*rot.x-q.y*rot.y,y1=q.x*rot.y+q.y*rot.x;return vec3(x1,y1*rot.z-q.z*rot.w,y1*rot.w+q.z*rot.z);}' +
        'vec4 place(vec3 q,float lift){float f=1.0/(1.0+0.2*q.y);return vec4((vw.x+vw.z*q.x*f)/sz.x*2.0-1.0,1.0-(vw.y-vw.z*q.z*f)/sz.y*2.0,q.y*0.4-lift,1.0);}';
      // Keep the fractional power defined when a flat surface normal rounds slightly past 1.
      var pr = prog('attribute vec3 p,n;attribute float s,v;varying vec3 vN;varying float vS,vV;' + PLACE + 'void main(){gl_Position=place(turn(p),0.0);vN=turn(n);vS=s;vV=v;}',
        'precision mediump float;varying vec3 vN;varying float vS,vV;uniform float md,fl;uniform vec3 cg,cs,n0,n1,p0,p1;uniform vec4 lt;uniform vec2 ed,fa;' + AMPGLSL +
        'vec3 hot(float k){return vec3(clamp(k/0.365,0.0,1.0),clamp((k-0.365)/0.381,0.0,1.0),clamp((k-0.746)/0.254,0.0,1.0));}' +
        'void main(){vec3 n=normalize(vN);if(n.y>0.0)n=-n;float lit=lt.x+lt.y*max(dot(n,normalize(vec3(-0.45,-0.7,0.55))),0.0);lit*=1.0-lt.z*pow(max(0.,1.0-abs(n.y)),2.5);' +
        'float fold=smoothstep(ed.x,ed.y,vS);vec3 base=mix(cg,cs,fold)*lit;vec3 col;float a;' +
        'if(md>2.5){col=rdbu(vV)*(1.0-0.12*fold);a=0.95*smoothstep(0.19,0.21,abs(vV));}' +   // signed source amplitudes
        'else if(md>1.5){col=hot(clamp((vV-fl)/(1.0-fl),0.0,1.0))*(1.0-0.2*fold);a=0.88*smoothstep(0.0,fl,vV);}' +   // values start at fl; below it: no measurement at this point
        'else if(md<0.5){col=hot(clamp(vV,0.0,1.0))*(1.0-0.2*fold);a=0.88;}' +   // no threshold: every value is coloured; sulci a little darker, so that the folds stay visible
        'else{float m=abs(vV),k=clamp((m-0.1)/0.9,0.0,1.0);col=vV>0.0?(fa.y>0.5?mix(p0,p1,k):hot(clamp(m,0.0,1.0))):mix(n0,n1,k);a=smoothstep(0.07,0.16,m)*(vV>0.0?1.0:fa.x);}' +
        'gl_FragColor=vec4(mix(base,col*(0.72+0.28*min(lit,1.0)),a),1.0);}');
      // a border segment is a thin rectangle: each corner knows the other end (o) and its side (sd), and is moved sideways on the screen by half the line width
      var pl = prog('attribute vec3 p,o;attribute float sd;uniform float wd;' + PLACE + 'void main(){vec4 a=place(turn(p),0.007),b=place(turn(o),0.007);vec2 d=(b.xy-a.xy)*sz;float l=length(d);' +
        'if(l>0.0)a.xy+=vec2(-d.y,d.x)/l*sd*wd*2.0/sz;gl_Position=a;}', 'precision mediump float;uniform vec4 col;void main(){gl_FragColor=col;}');
      var abuf = function (arr, usage) { var bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, arr, usage || gl.STATIC_DRAW); return bf; };
      var ibuf = function (arr) { var bf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, arr, gl.STATIC_DRAW); return bf; };
      var at = function (loc, bf, size) { gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
      var lN = gl.getAttribLocation(pr.p, 'n'), lS = gl.getAttribLocation(pr.p, 's'), lV = gl.getAttribLocation(pr.p, 'v'), uM = gl.getUniformLocation(pr.p, 'md'), uF = gl.getUniformLocation(pr.p, 'fl'), uC = gl.getUniformLocation(pl.p, 'col');
      var lO = gl.getAttribLocation(pl.p, 'o'), lD = gl.getAttribLocation(pl.p, 'sd'), uW = gl.getUniformLocation(pl.p, 'wd'), UL = {};
      ['cg', 'cs', 'lt', 'ed', 'n0', 'n1', 'p0', 'p1', 'fa'].forEach(function (nm) { UL[nm] = gl.getUniformLocation(pr.p, nm); });
      // the buffers of one mesh.  A mesh comes either with its points and triangles, or (grid) as a square lattice laid over a flat map: for each
      // hemisphere the size of the lattice, its corner, the step, and one bit per lattice point; points and triangles are made here
      function geom(me) {
        var P, I, S = new Float32Array(new Int8Array(b64(me.sulc, Uint8Array).buffer)), nv, i, k;
        if (me.grid) {
          if (!U32) throw new Error('mesh too large for this browser');
          var pp = [], ii = [], off = 0;
          me.grid.forEach(function (g) {
            var B = b64(g.m, Uint8Array), w = g.w, h = g.h, id = new Int32Array(w * h), c = 0, x, y, q;
            for (q = 0; q < w * h; q++) id[q] = (B[q >> 3] >> (7 - (q & 7))) & 1 ? off + c++ : -1;
            for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (id[y * w + x] >= 0) pp.push(g.x0 + x * g.s, 0, g.z0 + y * g.s);
            for (y = 0; y < h - 1; y++) for (x = 0; x < w - 1; x++) {
              var a = id[y * w + x], b = id[y * w + x + 1], e = id[(y + 1) * w + x], f = id[(y + 1) * w + x + 1];
              if (a >= 0 && b >= 0 && e >= 0) ii.push(a, b, e);
              if (b >= 0 && f >= 0 && e >= 0) ii.push(b, f, e);
            }
            off += c;
          });
          P = new Float32Array(pp); I = new Uint32Array(ii); nv = off;
        } else {
          P = new Float32Array(b64(me.pos, Int16Array)); nv = me.nf || me.n; I = b64(me.tri, Uint16Array);
          if (U32) { I = new Uint32Array(I); if (me.triN) for (i = 3 * me.triN[0]; i < I.length; i++) I[i] += nv / 2; }   // a finer mesh numbers its triangles within each hemisphere
          else if (nv > 65535) throw new Error('mesh too large for this browser');
          for (i = 0; i < P.length; i++) P[i] /= 32000;
        }
        for (i = 0; i < nv; i++) S[i] /= 127;
        var Nn = new Float32Array(3 * nv);                                   // vertex normals: sum of the normals of the triangles around a vertex
        for (k = 0; k < I.length; k += 3) {
          var a = 3 * I[k], b = 3 * I[k + 1], c = 3 * I[k + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
          var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
          Nn[a] += nx; Nn[a + 1] += ny; Nn[a + 2] += nz; Nn[b] += nx; Nn[b + 1] += ny; Nn[b + 2] += nz; Nn[c] += nx; Nn[c + 1] += ny; Nn[c + 2] += nz;
        }
        // colours of the surface (gyri, sulci, light) and of the lines around regions come with the mesh
        var G = { me: me, pos: P, nv: nv, I: I, vals: new Float32Array(nv), BI: null, ST: me.style || { g: [0.88, 0.885, 0.9], s: [0.59, 0.59, 0.6], edge: [-0.1, 0.2], amb: 0.52, dif: 0.45, rim: 0, line: [0.1, 0.11, 0.18, 0.5] } };
        G.bP = abuf(P); G.bN = abuf(Nn); G.bS = abuf(S); G.bV = abuf(G.vals, gl.DYNAMIC_DRAW); G.iT = ibuf(I);
        if (me.bpos) border(G, me);
        return G;
      }
      function border(G, me) {
        var BP = b64(me.bpos, Int16Array), SG = b64(me.bseg, Uint16Array), ns = SG.length / 2; if (4 * ns > 65535 && !U32) return;
        var A = new Float32Array(12 * ns), O = new Float32Array(12 * ns), D = new Float32Array(4 * ns), X = new (U32 ? Uint32Array : Uint16Array)(6 * ns);
        for (var s = 0; s < ns; s++) {
          var e0 = 3 * SG[2 * s], e1 = 3 * SG[2 * s + 1];
          for (var c = 0; c < 4; c++) { var from = c < 2 ? e0 : e1, to = c < 2 ? e1 : e0; for (var j = 0; j < 3; j++) { A[12 * s + 3 * c + j] = BP[from + j] / 32000; O[12 * s + 3 * c + j] = BP[to + j] / 32000; } }
          D[4 * s] = 1; D[4 * s + 1] = -1; D[4 * s + 2] = -1; D[4 * s + 3] = 1;
          X.set([4 * s, 4 * s + 1, 4 * s + 2, 4 * s + 1, 4 * s + 3, 4 * s + 2], 6 * s);
        }
        G.bA = abuf(A); G.bO = abuf(O); G.bD = abuf(D); G.iB = ibuf(X); G.BI = X;
      }
      var G0 = geom(me), nv = G0.nv; order.forEach(function (m) { if (M[m].mesh) M[m].G = geom(M[m].mesh); });   // a recording type may bring a mesh of its own
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      var par = b64(me.par, Uint16Array), n4 = me.n4, n5 = me.n / 2, rest = n5 - n4, n6 = nv / 2, parf = me.parf ? b64(me.parf, Uint16Array) : null, II = me.ii ? b64(me.ii, Uint16Array) : null, IW = me.iw ? b64(me.iw, Uint8Array) : null, v5 = parf || II ? new Float32Array(me.n) : G0.vals;
      GL = {
        canvas: glc, pos: G0.pos,
        size: function () { glc.width = cv.width; glc.height = cv.height; gl.viewport(0, 0, glc.width, glc.height); },
        draw: function (d, v, ca, sa, cb, sb, cx, cy, SC) {
          var G = d.G || G0, vals = G.vals, ST = G.ST, FM = ST.fm || FM0, h, i, o, q, own = G !== G0 || (d.full && v.length === nv);   // values given at every vertex that is drawn
          if (own) vals.set(v);
          else if (d.full && v.length > me.n) for (h = 0; h < 2; h++) for (i = 0; i < n5; i++) v5[h * n5 + i] = v[h * (v.length / 2) + i];   // given on a finer mesh than this one: its first vertices are these
          else if (d.full) v5.set(v);
          else for (h = 0; h < 2; h++) {                                     // ico-4 values to all vertices: the others are midpoints of two of them
            o = h * n5; var o4 = h * n4; q = 2 * h * rest; for (i = 0; i < n4; i++) v5[o + i] = v[o4 + i];
            for (i = 0; i < rest; i++) v5[o + n4 + i] = 0.5 * (v[par[q + 2 * i]] + v[par[q + 2 * i + 1]]);
          }
          if (parf && !own) for (h = 0; h < 2; h++) {                        // and once more to the finer mesh that is drawn
            o = h * n6; var o5 = h * n5, more = n6 - n5; q = 2 * h * more; for (i = 0; i < n5; i++) vals[o + i] = v5[o5 + i];
            for (i = 0; i < more; i++) vals[o + n5 + i] = 0.5 * (v5[o5 + parf[q + 2 * i]] + v5[o5 + parf[q + 2 * i + 1]]);
          }
          if (II && !own) {                                                  // a lattice: every point lies between three sources (weights in 255ths); sources left grey do not count
            var OK = d.OK, fl = d.floor || 0, a, b, c, w1, w2, w3, k;
            for (i = 0; i < nv; i++) {
              a = II[3 * i]; b = II[3 * i + 1]; c = II[3 * i + 2]; w1 = IW[2 * i] / 255; w2 = IW[2 * i + 1] / 255; w3 = 1 - w1 - w2;
              if (OK) { w1 *= OK[a]; w2 *= OK[b]; w3 *= OK[c]; k = w1 + w2 + w3; vals[i] = k < 0.5 ? 0 : fl + (1 - fl) * (w1 * v5[a] + w2 * v5[b] + w3 * v5[c]) / k; }
              else vals[i] = w1 * v5[a] + w2 * v5[b] + w3 * v5[c];
            }
          }
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.useProgram(pr.p); at(0, G.bP, 3); at(lN, G.bN, 3); at(lS, G.bS, 1); at(lV, G.bV, 1); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vals);
          gl.uniform3fv(UL.cg, ST.g); gl.uniform3fv(UL.cs, ST.s); gl.uniform4f(UL.lt, ST.amb, ST.dif, ST.rim, 0); gl.uniform2fv(UL.ed, ST.edge); var FP = FM.pos || FM.neg;
          gl.uniform3f(UL.n0, FM.neg[0], FM.neg[1], FM.neg[2]); gl.uniform3f(UL.n1, FM.neg[3], FM.neg[4], FM.neg[5]); gl.uniform3f(UL.p0, FP[0], FP[1], FP[2]); gl.uniform3f(UL.p1, FP[3], FP[4], FP[5]); gl.uniform2f(UL.fa, FM.neg[6], FM.pos ? 1 : 0);
          gl.uniform4f(pr.rot, ca, sa, cb, sb); gl.uniform4f(pr.vw, cx, cy, SC, 0); gl.uniform2f(pr.sz, W, H); gl.uniform1f(uM, d.amp ? 3 : d.floor ? 2 : d.signed ? 1 : 0); gl.uniform1f(uF, d.floor || 0.5);
          gl.disable(gl.BLEND); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.iT); gl.drawElements(gl.TRIANGLES, G.I.length, ITYPE, 0);
          if (!G.BI) return;
          gl.useProgram(pl.p); gl.disableVertexAttribArray(lN); gl.disableVertexAttribArray(lS); gl.disableVertexAttribArray(lV); at(0, G.bA, 3); at(lO, G.bO, 3); at(lD, G.bD, 1);
          gl.uniform4f(pl.rot, ca, sa, cb, sb); gl.uniform4f(pl.vw, cx, cy, SC, 0); gl.uniform2f(pl.sz, W, H); gl.uniform4fv(uC, ST.line); gl.uniform1f(uW, ST.lw || 0.5);
          gl.enable(gl.BLEND); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.iB); gl.drawElements(gl.TRIANGLES, G.BI.length, ITYPE, 0);
          gl.disableVertexAttribArray(lO); gl.disableVertexAttribArray(lD);
        }
      };
    })();

    // ---- tabs, time bar and labels
    var tabs = $('.st-tabs', root), rng = $('.st-range', root), tLab = $('.st-time', root), nLab = $('.st-name', root), sLab = $('.st-sub', root);
    var stim = $('.st-stim img', root), stimBox = $('.st-stim', root), stimCap = $('.st-stim span', root), bar = $('.st-bar i', root), barL = $$('.st-bar b', root);
    order.forEach(function (m, k) {
      var b = el('button', '', M[m].name); b.type = 'button'; b.style.setProperty('--c', INKC[m]); b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { auto = false; root.classList.add('picked'); go(k); }); tabs.appendChild(b);
    });
    function go(k) {
      cur = (k + order.length) % order.length; phase = 0; fade = 0; var m = order[cur], d = M[m];
      $$('button', tabs).forEach(function (b, j) { b.classList.toggle('on', j === cur); b.setAttribute('aria-selected', j === cur); });
      nLab.textContent = d.name; nLab.style.color = INKC[m]; sLab.textContent = d.sub || d.n.toLocaleString('en-US') + ' ' + d.unit + ' · ' + WHO[m];
      stimBox.classList.toggle('wide', !!d.wide);
      if (d.image) { stim.src = d.src || 'assets/demo/pic/' + d.image + '.jpg'; stim.alt = d.alt || 'Licence-free picture of the concept ' + d.image.replace(/_/g, ' '); stimBox.classList.remove('none'); stimCap.textContent = 'seen image'; }
      else { stimBox.classList.add('none'); stimCap.textContent = 'natural scene, not shown'; }
      var b0 = d.signed && !((((data.mesh || {}).style || {}).fm || FM0).neg[6] > 0) ? (NB + 1) >> 1 : 0;   // above the mean only: the upper half of the colours
      bar.style.background = d.amp ? AMPCSS : 'linear-gradient(90deg,' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (q) { return d.lut[Math.round(b0 + q * (NB - 1 - b0) / 8)]; }).join(',') + ')';
      barL[0].textContent = d.lo ? d.lo : d.floor ? '≤ mean' : d.signed ? ((((data.mesh || {}).style || {}).fm || FM0).neg[6] > 0 ? '−' : 'mean') : '0'; barL[1].textContent = d.hi ? d.hi : d.signed || d.floor ? '+' : 'max';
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
      var m = order[cur], d = M[m], v = view[d.kind], ME = d.mesh || data.mesh || {};   // ME: the mesh this recording type is drawn on
      var yaw = v.yaw + (STILL || drag ? 0 : (d.kind === 'grid' ? 0.3 : d.kind === 'cortex' ? (ME.swing || 0.42) : 0.55) * Math.sin(spin * 0.32)), pitch = v.pitch;
      var ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
      var foot = W < 500 ? 96 : 84, free = H - foot;                    // the tabs and the time bar cover the lower edge
      var cx = W / 2, cy = free * 0.5 + H * (d.kind === 'grid' ? 0.085 : d.kind === 'cortex' && W < 500 ? 0.075 : d.kind === 'cortex' && ME.layout === 'flat' ? 0.05 : 0.025), SC = Math.min(W, free * 1.22) * (d.kind === 'grid' ? (W < 500 ? 0.37 : 0.345) : d.kind === 'cortex' ? (W < 500 ? 0.37 * (ME.zoomN || 1) : 0.5 * (ME.zoom || 1)) : 0.37);
      var px, py, pd, pf;
      function proj(x, y, z) { var x1 = x * ca - y * sa, y1 = x * sa + y * ca, y2 = y1 * cb - z * sb, z2 = y1 * sb + z * cb; pf = 1 / (1 + 0.2 * y2); px = cx + SC * x1 * pf; py = cy - SC * z2 * pf; pd = y2; }

      // values of this frame
      var val = d.val4 || d.val, n = val.length, V = d.V, i, b;
      if (d.T > 1) { var f = phase * (d.T - 1), f0 = Math.floor(f), f1 = Math.min(f0 + 1, d.T - 1), a = f - f0; for (i = 0; i < n; i++) val[i] = (V[f0 * n + i] * (1 - a) + V[f1 * n + i] * a) / 127; }
      else { var gain = ease(phase * 2.4); for (i = 0; i < n; i++) val[i] = V[i] / 127 * gain; }

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = ease(fade);
      for (b = 0; b < NB; b++) bk[b].length = 0; dim.length = 0; dim2.length = 0;
      if (GL) { GL.canvas.style.opacity = d.kind === 'cortex' ? ease(fade) : 0; }

      if (d.kind === 'cortex') {
        GL.draw(d, val, ca, sa, cb, sb, cx, cy, SC);
        // names of atlas areas, where the surface faces the viewer
        var LB = ME.labels || [], put = [], cand = [], MP = GL.pos, nP = MP.length, FLAT = ME.layout === 'flat';
        var LIGHT = (ME.style || {}).label === 'light';   // white names with a dark edge, for a grey surface
        ctx.font = (LIGHT ? 'italic 700 ' + (W < 500 ? 11 : 13) : '700 ' + (W < 500 ? 10 : 11.5)) + 'px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3;
        for (i = 0; i < LB.length; i++) {
          var L = LB[i], ny1 = L.n[0] * sa + L.n[1] * ca, face = -(ny1 * cb - L.n[2] * sb); if (FLAT) face = Math.abs(face); if (face < 0.3) continue;   // the flat map has no hidden side: names from behind too
          proj(L.p[0], L.p[1], L.p[2]); cand.push({ t: L.t, x: px, y: py, d: pd, a: clamp((face - 0.3) / 0.15, 0, 1), hid: false });
        }
        // a name is left out when another part of the surface lies in front of it 
        for (i = 0; i < nP && cand.length && !FLAT; i += 3) {
          proj(MP[i], MP[i + 1], MP[i + 2]);
          for (b = 0; b < cand.length; b++) { var C = cand[b]; if (pd < C.d - 0.09 && Math.abs(px - C.x) < 6 && Math.abs(py - C.y) < 6) C.hid = true; }
        }
        for (i = 0; i < cand.length; i++) {
          var C2 = cand[i], hit = C2.hid, hw = ctx.measureText(C2.t).width / 2; for (b = 0; b < put.length && !hit; b += 3) if (Math.abs(put[b] - C2.x) < put[b + 2] + hw + 8 && Math.abs(put[b + 1] - C2.y) < 17) hit = true;   // names do not run into each other
          if (hit) continue; put.push(C2.x, C2.y, hw);
          ctx.globalAlpha = ease(fade) * C2.a; ctx.strokeStyle = LIGHT ? 'rgba(24,24,28,0.9)' : 'rgba(255,255,255,0.92)'; ctx.strokeText(C2.t, C2.x, C2.y); ctx.fillStyle = LIGHT ? '#fff' : 'rgba(18,20,32,0.95)'; ctx.fillText(C2.t, C2.x, C2.y);
        }
      }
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
    if (data.start && order.indexOf(data.start) >= 0) { auto = false; go(order.indexOf(data.start)); }   // optional: the modality shown first, without the automatic change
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
        return '<figure class="tile" style="--c:' + INKC[t.m] + '"><img class="r" loading="lazy" width="384" height="384" src="assets/demo/recon/' + t.it.recon + '" alt="Image reconstructed from ' + data.mods[t.m].name + ': ' + c + '">' +
          '<img class="s" loading="lazy" width="240" height="240" src="assets/demo/pic/' + t.it.seen + '.jpg" alt="Licence-free picture of the seen concept: ' + c + '"><figcaption>' + data.mods[t.m].name + '</figcaption></figure>';
      }).join('');
      r.innerHTML = '<div class="wall-run">' + html + '</div><div class="wall-run" aria-hidden="true">' + html + '</div>'; root.appendChild(r);
    });
  }

  function Explorer(root, data) {
    var order = data.order, M = data.mods, mod = 0, idx = 0, auto = !STILL, timer = null, onScreen = false;
    var tabs = $('.ex-tabs', root), strip = $('.ex-strip', root), seen = $('.ex-seen img', root), recon = $('.ex-recon img', root), from = $$('.ex-from', root), gal = $('.ex-gal', root), list = $('.ex-ret ol', root), main = $('.ex-main', root);
    order.forEach(function (m, k) {
      var b = el('button', '', M[m].who); b.type = 'button'; b.style.setProperty('--c', INKC[m]);
      b.addEventListener('click', function () { auto = false; show(k, 0); }); tabs.appendChild(b);
    });
    function show(k, j) {
      mod = k; idx = j; var m = order[mod], d = M[m], it = d.items[idx], c = it.seen.replace(/_/g, ' ');
      root.style.setProperty('--c', INKC[m]);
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
    // every test image is one row: seen image, NeuroPlato, encoder inversion (the comparison method of Fig. 5 b for this data set) (the names stand above the columns; on a narrow screen on each picture)
    var items = data.du, rows = $('.mg-rows', root), box = $('.mg', root), more = $('.mg-more', root), sz = data.size || [528, 132], win = data.win;
    // the part of the screen covered by the recorded neurons, outlined on every picture (the bar under the cases of Fig. 5); outside it the picture is veiled
    var mark = win ? '<span class="mg-win" aria-hidden="true" style="left:' + (100 * win[0]).toFixed(3) + '%;width:' + (100 * (win[1] - win[0])).toFixed(3) + '%"></span>' : '';
    var cols = [['seen', 'Seen image', ''], ['recon', 'NeuroPlato', 'np'], ['invenc', 'Encoder inversion', '']];
    var alt = { seen: 'Seen image: natural texture {n} (Du et al. 2025)', recon: 'Natural texture {n} reconstructed by NeuroPlato from calcium imaging', invenc: 'Natural texture {n} reconstructed by encoder inversion' };
    items.forEach(function (it, q) {
      rows.appendChild(el('div', 'mg-row', cols.map(function (c) {
        return '<figure class="' + c[2] + '"><img loading="lazy" width="' + sz[0] + '" height="' + sz[1] + '" src="assets/demo/mouse/du_' + it.id + '_' + c[0] + '.jpg' + VQ + '" alt="' + alt[c[0]].replace('{n}', q + 1) + '">' + mark + '<figcaption>' + c[1] + '</figcaption></figure>';
      }).join('')));
    });
    function label() { more.textContent = box.classList.contains('all') ? 'Show fewer' : 'Show all ' + items.length + ' test images'; more.setAttribute('aria-expanded', box.classList.contains('all')); }
    more.hidden = false; label(); more.addEventListener('click', function () { box.classList.toggle('all'); label(); });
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
    $$('video:not([data-manual])').forEach(function (v) { vo.observe(v); });  // the launch film has sound: it plays only on request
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
  // One load per name, shared by every caller (the Encoding and Translate sections both ask for the cortex mesh).
  var waiting = {}, loading = {};
  window.NP_DATA = function (name, d) { if (waiting[name]) { waiting[name](d); delete waiting[name]; } };
  var get = function (u, name) {
    if (loading[name]) return loading[name];
    return (loading[name] = new Promise(function (ok, fail) {
      var s = document.createElement('script'); waiting[name] = ok; s.src = u + VQ;
      s.onerror = function () { delete waiting[name]; delete loading[name]; fail(new Error(u + ' could not be loaded')); }; document.head.appendChild(s);
    }));
  };
  // Encoding. Each test example has one pair of aligned maps, or two sequences
  // of sensor values and three paired traces. No measurements are inferred here.
  function Encoding(box) {
    const ui = $('.en-lab', box), q = s => $(s, ui), all = s => $$(s, ui);
    const folder = 'assets/demo/encoding/', cache = {}, loaded = new Set();
    const tabs = all('[data-mod]'), views = all('[data-view]'), maps = q('.en-maps');
    const meas = q('.en-meas img'), pred = q('.en-pred img'), photos = q('.en-examples');
    const wipe = q('.en-wipe'), zoom = q('.en-zoom'), shared = q('.en-match input');
    const sides = all('[data-side]');
    const slider = q('.en-slider'), play = q('.en-play'), chart = q('.en-traces canvas');
    const titles = {nsd:'Human · NSD', tfmri:'Human · THINGS-fMRI', laion:'Human · LAION-fMRI', eeg:'Human · THINGS-EEG2', meg:'Human · THINGS-MEG', mua:'Macaque · TVSD', lfp:'Macaque · TVSD'};
    const accents = {nsd:'#b23e5b', tfmri:'#b23e5b', laion:'#b23e5b', eeg:'#216bc7', meg:'#d15219', mua:'#068c64', lfp:'#8044bb'};
    let current, data, item, index, seek = 0, mode = 'swipe', focus = false, visible = false;
    let started = false, sweep = 0, touched = false, playing = false, timer = 0, tick = 0;
    let paintSpatial, fields, plot, request = 0;
    function pressed(node, yes) { node.setAttribute('aria-pressed', String(yes)); }
    function src(n) { return folder + n + VQ; }
    function imageReady(url) {
      if (loaded.has(url)) return Promise.resolve();
      const img = new Image();
      return new Promise((resolve,reject) => {
        img.onload = () => { loaded.add(url); resolve(); };
        img.onerror = () => reject(new Error('Could not load ' + url));
        img.src = url;
      });
    }
    function split(x) {
      wipe.value = Math.round(x);
      sides.forEach(b => {
        if (!b.disabled) pressed(b, x === +b.dataset.side);
      });
      maps.style.setProperty('--split', x.toFixed(2) + '%');
      maps.classList.toggle('is-full', x===0 || x===100);
      wipe.setAttribute('aria-valuetext', Math.round(x) + '% prediction, ' + (100 - Math.round(x)) + '% measured');
    }
    function stopSweep() { touched = true; cancelAnimationFrame(sweep); }
    wipe.onfocus=stopSweep;
    function introduce() {
      if (touched || STILL || !visible || !item || current !== 'nsd' || mode !== 'swipe') return;
      const begin = performance.now();
      function move(t) {
        if (!visible || touched) return;
        const a = clamp((t-begin)/5000,0,1);
        // Only the dividing line moves. An fMRI response is one pattern, not a time series.
        split(a < .54 ? 100*ease((a-.08)/.46) : 100-50*ease((a-.62)/.38));
        if (a < 1) sweep = requestAnimationFrame(move); else touched = true;
      }
      cancelAnimationFrame(sweep); split(0); sweep = requestAnimationFrame(move);
    }
    function labels() {
      if (!data || data.t) return;
      const w = q('.en-plane').clientWidth, scale = focus ? 1.8 : 1;
      const size = w < 520 ? 10 : 12, chosen = [];
      for (const [text,x,y] of data.labels) {
        const px = x / data.w, py = y / data.h;
        const nx = .5 + (px-.5)*scale, ny = .5 + (py-.5-(focus ? .11 : 0))*scale;
        if (nx < .055 || nx > .945 || ny < .055 || ny > .945) continue;
        if (chosen.some(a => Math.abs(px-a.px)*w*scale < size*(a.text.length+text.length)*.34+4 && Math.abs(py-a.py)*w*scale*data.h/data.w < size+3)) continue;
        chosen.push({text,px,py});
      }
      for (const l of all('.en-roi')) {
        l.replaceChildren(); l.style.setProperty('--label-size',(size/scale)+'px');
        if (w*scale < 400) continue;
        for (const {text,px,py} of chosen) {
          const b = el('b'); b.textContent=text; b.style.left=px*100+'%'; b.style.top=py*100+'%'; l.appendChild(b);
        }
      }
    }
    function describe() {
      const paired = mode === 'pair', nsd = current === 'nsd';
      const note = $('.en-note',box);
      if (data.t) {
        q('.en-help').innerHTML = (data.cortex==='full' ? '<b>Drag a cortex to turn it</b>; ' : '') + '<b>drag along the traces</b> to change the time.' + (data.cortex ? '' : ' Coloured: prediction; grey: recording.') + (data.masked ? ' Grey cortex: weak, or not repeated across presentations.' : '');
        q('.en-help').innerHTML = q('.en-help').innerHTML.replace(/^<b>d/, '<b>D');
      } else {
        const action = paired ? '' : '<b>Drag across the map</b> to compare, or tap a label for the full view. ';
        q('.en-help').innerHTML = action + 'Grey: missing or unreliable data.';
      }
      const fig = $('figcaption a.zoom',box); if (fig) fig.hidden = current === 'laion';
      if (current === 'laion') { note.textContent = 'One participant of LAION-fMRI, beyond the published benchmark. Pictures: the stimuli themselves, THINGSplus images released under CC0.'; return; }
      note.textContent = nsd ? 'One participant of the Natural Scenes Dataset. Picture: a licence-free example of the labelled object, not the scene.' + (item && !item.matched ? ' Both maps show the visual-cortex voxels of the benchmark.' : '') :
        'Selected test examples. Pictures are licence-free pictures of the same concepts, not the stimuli.';
    }
    function setMode(view) {
      mode = view; ui.classList.toggle('is-pair',mode==='pair' && !data.t);
      views.forEach(b=>pressed(b,b.dataset.view===mode));
      ui.classList.toggle('is-zoom',focus && !data.t); pressed(zoom,focus);
      sides.forEach(b=>{
        b.disabled = !!data.t || mode==='pair';
        if (b.disabled) {
          b.removeAttribute('aria-pressed');
          b.removeAttribute('title');
        } else {
          b.title = 'Show the full ' + (+b.dataset.side ? 'prediction' : 'recording');
          pressed(b, +wipe.value === +b.dataset.side);
        }
      });
      describe(); labels();
    }
    function stopPlayback() {
      playing = false; cancelAnimationFrame(timer);
      play.setAttribute('aria-label','Play response');
      play.innerHTML='<svg viewBox="0 0 20 20"><path d="M5 3l12 7-12 7z"/></svg>';
    }
    function run() {
      if (!visible || !data || !data.t || !playing || document.hidden) return;
      cancelAnimationFrame(timer); tick=performance.now();
      function frame(now) {
        if (!visible || !playing || document.hidden) return;
        if (now-tick > (data.cortex && seek===data.start ? 1800 : 5400/Math.max(data.t.length,40))) {   // EEG and MEG: each pass stops at the early visual response
          tick=now; draw((seek+1)%data.t.length); }
        timer=requestAnimationFrame(frame);
      }
      timer=requestAnimationFrame(frame);
    }
    function startPlayback() {
      playing=true; play.setAttribute('aria-label','Pause response');
      play.innerHTML='<svg viewBox="0 0 20 20"><path d="M5 3h3v14H5zm7 0h3v14h-3z"/></svg>';
      run();
    }
    function draw(k) {
      seek = k; slider.value = k;
      const text = data.t[k]+' ms'; q('.en-clock').textContent=text; slider.setAttribute('aria-valuetext',text);
      paintSpatial(fields,k);
      drawTrace();
    }
    function drawTrace() {
      const w=chart.clientWidth, h=chart.clientHeight;
      if (!w || !h) return;
      const dp=Math.min(window.devicePixelRatio||1,2), ctx=chart.getContext('2d');
      if (chart.width!==Math.round(w*dp) || chart.height!==Math.round(h*dp)) {
        chart.width=Math.round(w*dp);chart.height=Math.round(h*dp);
      }
      ctx.setTransform(dp,0,0,dp,0,0);ctx.clearRect(0,0,w,h);
      const x0=55, span=w-x0-7, x=i=>x0+i*span/(data.t.length-1), rh=h/3;
      plot={x0,span};
      ctx.font='600 11px Arial'; ctx.textBaseline='middle';
      ctx.lineCap='round';ctx.lineJoin='round';
      data.traces.forEach((nm,row)=>{
        const mid=(row+.5)*rh, m=item.measTrace[row], p=item.predTrace[row];
        const unit=.42*rh/Math.max(...m.map(Math.abs),...p.map(Math.abs),1e-9);
        ctx.fillStyle='#494c5b';ctx.fillText(nm,2,mid);
        ctx.beginPath();ctx.moveTo(x0,mid);ctx.lineTo(x(data.t.length-1),mid);ctx.strokeStyle='#dedfe7';ctx.lineWidth=1;ctx.stroke();
        [m,p].forEach((values,j)=>{
          ctx.beginPath(); values.forEach((y,i)=>ctx.lineTo(x(i),mid-y*unit));
          ctx.strokeStyle=j?accents[current]:'#858997';ctx.lineWidth=2;ctx.stroke();
          ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(x(seek),mid-values[seek]*unit,3.8,0,2*Math.PI);ctx.fill();
          ctx.strokeStyle='white';ctx.lineWidth=1;ctx.stroke();
        });
      });
      ctx.strokeStyle=accents[current];ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(seek),2);ctx.lineTo(x(seek),h-2);ctx.stroke();
    }
    // EEG and MEG: source estimates on the half-inflated template cortex, seen from the left and the right (built by _build/make_enc_source.py).
    // A colour layer at a quarter of the resolution (three sources and weights per pixel) is enlarged, cut to the outline and shaded by the picture of the cortex.
    const AMP=Array.from({length:256},(_,i)=>ampColour((i-128)/127).map(Math.round));   // bytes centred on 128
    function picture(url) { return new Promise((ok,fail)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=()=>fail(new Error('Could not load '+url)); im.src=url; }); }
    function lateral() {
      if (!cache.lateral) cache.lateral=Promise.all([get(folder+'lateral.js','enc-lateral'),picture(src('lateral_shade.png')),picture(src('lateral_lines.png'))]);
      return cache.lateral;
    }
    function cortexRenderer([g,shade,lines]) {
      const cv=all('.en-space canvas'), n=g.nv, pix=b64(g.pix,Uint32Array), idx=b64(g.idx,Uint16Array), wt=b64(g.wt,Uint8Array);
      const off=el('canvas'); off.width=g.cw; off.height=g.ch;
      const o=off.getContext('2d'), im=o.createImageData(g.cw,g.ch), p=im.data;
      cv.forEach(c=>{ c.width=g.w; c.height=g.h; });
      return (signals,k) => {
        cv.forEach((c,j)=>{
          const val=signals[j], s=k*n;
          for (let q=0,a=0;q<pix.length;q++,a+=3) {
            const v=(val[s+idx[a]]*wt[a]+val[s+idx[a+1]]*wt[a+1]+val[s+idx[a+2]]*wt[a+2])/255, col=AMP[Math.round(v)], at=4*pix[q];
            p[at]=col[0];p[at+1]=col[1];p[at+2]=col[2];p[at+3]=255;
          }
          o.putImageData(im,0,0);
          const ctx=c.getContext('2d');
          ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,c.width,c.height);
          ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(off,0,0,c.width,c.height);
          ctx.globalCompositeOperation='destination-in';ctx.drawImage(shade,0,0,c.width,c.height);
          ctx.globalCompositeOperation='multiply';ctx.drawImage(shade,0,0,c.width,c.height);
          ctx.globalCompositeOperation='source-over';ctx.drawImage(lines,0,0,c.width,c.height);
        });
      };
    }
    // EEG and MEG, full responses (12-14): a 3-D cortex in WebGL that can be turned, one view for both maps.  Each hemisphere in its own half of
    // the canvas, LH above RH; at the start each is seen from its own side (lateral); a turn is mirrored for the right hemisphere, so that
    // "medial" shows the inner face of both.  Values at the ico-4 vertices; the other ico-5 vertices take the mean of their two parents.
    const VIEWS={lateral:[0,0],medial:[Math.PI,0],back:[Math.PI/2,0],below:[0,-Math.PI/2]};
    const view3={yaw:0,pitch:0,zoom:1};
    function cortex3d() {
      if (!cache.c3) cache.c3=get(folder+'cortex3d.js','enc-cortex3d');
      return cache.c3;
    }
    function hasGL() {
      try { const c=el('canvas'); return !!(c.getContext('webgl')); } catch(e) { return false; }
    }
    function rotation(h) {
      const B=h?[[0,1,0],[0,0,1],[1,0,0]]:[[0,-1,0],[0,0,1],[-1,0,0]];   // RAS -> screen right, up, towards the viewer: lateral view of the hemisphere
      const t=h?-view3.yaw:view3.yaw, p=view3.pitch, ct=Math.cos(t), st=Math.sin(t), cp=Math.cos(p), sp=Math.sin(p);
      const Y=[[ct,0,-st],[0,1,0],[st,0,ct]], X=[[1,0,0],[0,cp,-sp],[0,sp,cp]];
      const mul=(A,C)=>A.map(r=>[0,1,2].map(j=>r[0]*C[0][j]+r[1]*C[1][j]+r[2]*C[2][j]));
      return mul(X,mul(Y,B));
    }
    function brainRenderer(me) {
      const cv=all('.en-space canvas'), W=600, H=800;
      const glc=el('canvas'); glc.width=W; glc.height=H;
      const gl=glc.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
      const sh=(type,text)=>{const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
      const prog=(vs,fs)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;};
      const PLACE='uniform mat3 R;uniform vec4 tf;vec4 place(vec3 q,float lift){vec3 c=R*q;return vec4(c.x*tf.x+tf.z,c.y*tf.y+tf.w,-c.z*0.45-lift,1.0);}';
      const surf=prog('attribute vec3 p,n;attribute float s,v;varying vec3 vN;varying float vS,vV;'+PLACE+'void main(){gl_Position=place(p,0.0);vN=R*n;vS=s;vV=v;}',
        'precision mediump float;varying vec3 vN;varying float vS,vV;uniform float lo;'+
        AMPGLSL+
        'void main(){vec3 n=normalize(vN);if(n.z<0.0)n=-n;float lit=0.56+0.5*max(dot(n,normalize(vec3(-0.3,0.45,1.0))),0.0);'+
        'vec3 base=mix(vec3(0.87,0.875,0.89),vec3(0.62,0.625,0.65),smoothstep(-0.12,0.22,vS))*lit;'+
        'float a=smoothstep(lo-0.01,lo+0.01,abs(vV));vec3 col=rdbu(vV)*(0.78+0.22*min(lit,1.0));'+
        'gl_FragColor=vec4(mix(base,col,a),1.0);}');
      const line=prog('attribute vec3 p,o;attribute float sd;uniform vec2 px;'+PLACE+'void main(){vec4 a=place(p,0.004),b=place(o,0.004);vec2 d=(b.xy-a.xy)/px;float l=length(d);'+
        'if(l>0.0)a.xy+=vec2(-d.y,d.x)/l*sd*1.25*px;gl_Position=a;}','precision mediump float;void main(){gl_FragColor=vec4(1.0,1.0,1.0,0.92);}');
      const U=(p,n)=>gl.getUniformLocation(p,n), A=(p,n)=>gl.getAttribLocation(p,n);
      const buf=(arr,usage)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,usage||gl.STATIC_DRAW);return b;};
      const N4=me.n4, N5=me.n5;
      const hemis=me.hemis.map(hm=>{
        const P=Float32Array.from(b64(hm.pos,Int16Array),x=>x/32000), T=b64(hm.tri,Uint16Array), S=Float32Array.from(new Int8Array(b64(hm.sulc,Uint8Array).buffer),x=>x/127);
        const Nn=new Float32Array(P.length);
        for (let k=0;k<T.length;k+=3) {
          const a=3*T[k],b=3*T[k+1],c=3*T[k+2],ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2];
          const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;
          for (const q of [a,b,c]) {Nn[q]+=nx;Nn[q+1]+=ny;Nn[q+2]+=nz;}
        }
        const BP=Float32Array.from(b64(hm.bpos,Int16Array),x=>x/32000), SG=b64(hm.bseg,Uint16Array), ns=SG.length/2;
        const lp=new Float32Array(12*ns), lo=new Float32Array(12*ns), ld=new Float32Array(4*ns), li=new Uint16Array(6*ns);
        for (let s=0;s<ns;s++) {
          const a=SG[2*s],b=SG[2*s+1],ends=[[a,b,1],[a,b,-1],[b,a,-1],[b,a,1]];
          ends.forEach(([u,w,sd],j)=>{for(let x=0;x<3;x++){lp[12*s+3*j+x]=BP[3*u+x];lo[12*s+3*j+x]=BP[3*w+x];}ld[4*s+j]=sd;});
          li.set([4*s,4*s+1,4*s+2,4*s,4*s+2,4*s+3],6*s);
        }
        const sample=[]; for (let i=0;i<N5;i+=3) sample.push(i);
        const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,T,gl.STATIC_DRAW);
        const lib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,li,gl.STATIC_DRAW);
        return {P,par:b64(hm.par,Uint16Array),labels:hm.labels,nt:T.length,nl:li.length,sample,v:new Float32Array(N5),
          bP:buf(P),bN:buf(Nn),bS:buf(S),bV:buf(new Float32Array(N5),gl.DYNAMIC_DRAW),ib,lP:buf(lp),lO:buf(lo),lD:buf(ld),lib};
      });
      const aN=A(surf,'n'),aS=A(surf,'s'),aV=A(surf,'v'),uR=U(surf,'R'),uT=U(surf,'tf'),uLo=U(surf,'lo');
      const aO=A(line,'o'),aD=A(line,'sd'),lR=U(line,'R'),lT=U(line,'tf'),lPx=U(line,'px');
      const at=(loc,b,size)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);};
      // one scale for both hemispheres and both maps: the turned meshes fit their halves of the canvas
      function frame() {
        const Rs=[0,1].map(rotation); let ext=0;
        const box=hemis.map((hm,h)=>{
          const R=Rs[h]; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
          for (const i of hm.sample) {const p=hm.P.subarray(3*i,3*i+3),x=R[0][0]*p[0]+R[0][1]*p[1]+R[0][2]*p[2],y=R[1][0]*p[0]+R[1][1]*p[1]+R[1][2]*p[2];
            if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
          ext=Math.max(ext,(x1-x0)/(W*0.94),(y1-y0)/(H*0.5*0.86));
          return [(x0+x1)/2,(y0+y1)/2];
        });
        const k=view3.zoom/ext;   // pixels per unit of the mesh
        return Rs.map((R,h)=>({R,k,cx:W/2-box[h][0]*k,cy:H*(0.25+0.5*h)+0.012*H+box[h][1]*k}));
      }
      return (signals,k) => {
        cv.forEach(c=>{ if (c.width!==W||c.height!==H) { c.width=W; c.height=H; } });
        const F=frame();
        cv.forEach((c,j)=>{
          const val=signals[j], s=k*2*N4;
          gl.viewport(0,0,W,H); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
          hemis.forEach((hm,h)=>{
            const f=F[h], v=hm.v, o=s+h*N4;
            for (let i=0;i<N4;i++) v[i]=(val[o+i]-128)/127;
            for (let i=N4,q=0;i<N5;i++,q+=2) v[i]=(v[hm.par[q]]+v[hm.par[q+1]])/2;
            const m=new Float32Array([f.R[0][0],f.R[1][0],f.R[2][0],f.R[0][1],f.R[1][1],f.R[2][1],f.R[0][2],f.R[1][2],f.R[2][2]]);
            const tf=[2*f.k/W,2*f.k/H,2*f.cx/W-1,1-2*f.cy/H];
            gl.useProgram(surf); gl.uniformMatrix3fv(uR,false,m); gl.uniform4fv(uT,tf); gl.uniform1f(uLo,0.2);
            at(0,hm.bP,3);at(aN,hm.bN,3);at(aS,hm.bS,1);gl.bindBuffer(gl.ARRAY_BUFFER,hm.bV);gl.bufferSubData(gl.ARRAY_BUFFER,0,v);at(aV,hm.bV,1);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,hm.ib);gl.drawElements(gl.TRIANGLES,hm.nt,gl.UNSIGNED_SHORT,0);
            [aN,aS,aV].forEach(a=>gl.disableVertexAttribArray(a));
            gl.useProgram(line); gl.uniformMatrix3fv(lR,false,m); gl.uniform4fv(lT,tf); gl.uniform2f(lPx,2/W,2/H);
            gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
            at(0,hm.lP,3);at(aO,hm.lO,3);at(aD,hm.lD,1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,hm.lib);gl.drawElements(gl.TRIANGLES,hm.nl,gl.UNSIGNED_SHORT,0);
            [aO,aD].forEach(a=>gl.disableVertexAttribArray(a)); gl.disable(gl.BLEND);
          });
          const ctx=c.getContext('2d'); ctx.clearRect(0,0,W,H); ctx.drawImage(glc,0,0);
          ctx.font='bold 22px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
          hemis.forEach((hm,h)=>{
            const f=F[h], R=f.R;
            for (const l of hm.labels) {
              const nz=R[2][0]*l.n[0]+R[2][1]*l.n[1]+R[2][2]*l.n[2]; if (nz<0.3) continue;
              const x=f.cx+f.k*(R[0][0]*l.p[0]+R[0][1]*l.p[1]+R[0][2]*l.p[2]), y=f.cy-f.k*(R[1][0]*l.p[0]+R[1][1]*l.p[1]+R[1][2]*l.p[2]);
              ctx.globalAlpha=clamp((nz-0.3)/0.25,0,1); ctx.lineWidth=5; ctx.strokeStyle='rgba(30,32,48,.8)'; ctx.strokeText(l.t,x,y); ctx.fillStyle='#fff'; ctx.fillText(l.t,x,y);
            }
            ctx.globalAlpha=1; ctx.textAlign='left'; ctx.textBaseline='top'; ctx.font='21px Arial'; ctx.fillStyle='#494c5b';
            ctx.fillText(h?'Right hemisphere':'Left hemisphere',16,H*0.5*h+10); ctx.font='bold 22px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle';
          });
        });
      };
    }
    // without WebGL: the earlier pictures from the side, with the values of the vertices they use
    function lateralFromIco4(g) {
      const draw=cortexRenderer(g), u4=b64(g[0].u4,Uint16Array), n=u4.length;
      return (signals,k)=>draw(signals.map(a=>{const o=new Uint8Array((k+1)*n).fill(128),s=k*2562*2;for(let i=0;i<n;i++)o[k*n+i]=a[s+u4[i]];return o;}),k);
    }
    // turning: drag on a map (both maps and hemispheres follow), the buttons below, the arrow keys on a focused map; ctrl + wheel or a pinch zooms
    let turning=null, glide=0;
    function setupTurning() {
      const space=q('.en-space'); if (space.dataset.turn) return; space.dataset.turn='1';
      const bar=el('div','en-turn'); bar.setAttribute('role','group'); bar.setAttribute('aria-label','Cortex view'); bar.hidden=true;
      for (const [nm,txt] of [['lateral','Side'],['medial','Inside'],['back','Back'],['below','Below']]) {
        const b=el('button'); b.type='button'; b.dataset.turn=nm; b.textContent=txt; b.setAttribute('aria-pressed',String(nm==='lateral'));
        b.onclick=()=>goTo(nm); bar.appendChild(b);
      }
      space.after(bar);
      const key=el('div','en-amp','<b>−</b><i></i><b>+</b><span>Source amplitude (a.u.)</span>'); $('i',key).style.background=AMPCSS; bar.after(key);
      const redraw=()=>{ if (data && data.cortex==='full' && paintSpatial) paintSpatial(fields,seek); };
      const mark=()=>bar.querySelectorAll('button').forEach(b=>{const [y,p]=VIEWS[b.dataset.turn];b.setAttribute('aria-pressed',String(Math.abs(view3.yaw-y)<0.05&&Math.abs(view3.pitch-p)<0.05));});
      function goTo(nm) {
        const [y1,p1]=VIEWS[nm], y0=view3.yaw, p0=view3.pitch, z0=view3.zoom, t0=performance.now();
        let dy=((y1-y0)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;
        cancelAnimationFrame(glide);
        const step=now=>{const a=STILL?1:ease((now-t0)/520);view3.yaw=y0+dy*a;view3.pitch=p0+(p1-p0)*a;view3.zoom=z0+(1-z0)*a;redraw();if(a<1)glide=requestAnimationFrame(step);else{view3.yaw=y1;mark();}};
        glide=requestAnimationFrame(step);
      }
      all('.en-space canvas').forEach(c=>{
        c.tabIndex=0;
        c.addEventListener('pointerdown',e=>{if(!data||data.cortex!=='full'||!e.isPrimary)return;cancelAnimationFrame(glide);turning={x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId);c.classList.add('is-turning');});
        c.addEventListener('pointermove',e=>{if(!turning||!c.hasPointerCapture(e.pointerId))return;
          view3.yaw+=(e.clientX-turning.x)*0.012; if(e.pointerType==='mouse') view3.pitch=clamp(view3.pitch+(e.clientY-turning.y)*0.01,-1.57,1.57);
          turning={x:e.clientX,y:e.clientY}; mark(); redraw();});
        const end=()=>{turning=null;c.classList.remove('is-turning');};
        c.addEventListener('pointerup',end); c.addEventListener('pointercancel',end);
        c.addEventListener('dblclick',()=>goTo('lateral'));
        c.addEventListener('wheel',e=>{if(!data||data.cortex!=='full'||!e.ctrlKey)return;e.preventDefault();view3.zoom=clamp(view3.zoom*Math.exp(-e.deltaY*0.01),0.7,2.6);redraw();},{passive:false});
        c.addEventListener('keydown',e=>{if(!data||data.cortex!=='full')return;const d={ArrowLeft:[-0.2,0],ArrowRight:[0.2,0],ArrowUp:[0,-0.2],ArrowDown:[0,0.2]}[e.key];if(!d)return;
          e.preventDefault();view3.yaw+=d[0];view3.pitch=clamp(view3.pitch+d[1],-1.57,1.57);mark();redraw();});
      });
      return bar;
    }
    // Project the complete set of measured and predicted channel values into the same geometry.
    function spaceRenderer(d) {
      all('.en-space canvas').forEach(c=>{ c.width=c.height=460; });
      const cv=all('.en-space canvas'), n=d.xy.length;
      const stops=[[19,55,124],[46,126,187],[143,202,225],[247,247,246],[249,166,126],[200,48,53],[109,4,36]];
      const lut=Array.from({length:255},(_,i)=>{
        const f=i/254*6, l=Math.min(5,Math.floor(f));
        return mix(stops[l],stops[l+1],f-l).map(Math.round);
      });
      const css=lut.map(rgb), sz=94, buf=el('canvas'); buf.width=buf.height=sz;
      const b=buf.getContext('2d'), im=b.createImageData(sz,sz), pix=im.data;
      const weights=[];
      if (!d.array) {
        // Same azimuthal projection and Gaussian interpolation as the manuscript's maps.
        for (let y=0;y<sz;y++) for (let x=0;x<sz;x++) {
          const u=x/(sz-1),v=y/(sz-1); if ((u-.5)**2+(v-.5)**2>.265) continue;
          const a=[], off=4*(y*sz+x); let sum=0;
          for (let i=0;i<n;i++) {
            const dist=(d.xy[i][0]-u)**2+(d.xy[i][1]-v)**2;
            const w=Math.exp(-dist*62.72); if (w<1e-5) continue;
            a.push(i,w);sum+=w;
          }
          weights.push([off,a,sum]);
        }
      }
      return (signals,k) => {
        cv.forEach((c,j)=>{
          const ctx=c.getContext('2d'), val=signals[j], s=k*n;
          ctx.clearRect(0,0,460,460);
          if (d.array) {
            d.xy.forEach(([x,y],i)=>{
              ctx.fillStyle=css[127+val[i+s]];ctx.fillRect(12+x*424,12+y*424,11.8,11.8);
            });
          } else {
            for (const [off,a,sum] of weights) {
              let v=0;
              for (let t=0;t<a.length;t+=2) v+=val[a[t]+s]*a[t+1];
              const col=lut[127+Math.round(v/sum)];
              pix[off]=col[0];pix[off+1]=col[1];pix[off+2]=col[2];pix[off+3]=255;
            }
            b.putImageData(im,0,0);
            ctx.strokeStyle='#535563';ctx.lineWidth=3.5;ctx.lineJoin='round';
            ctx.beginPath();ctx.moveTo(202,42);ctx.lineTo(230,14);ctx.lineTo(258,42);ctx.stroke();
            for(const side of [-1,1]) {
              ctx.beginPath();ctx.ellipse(230+side*198,240,19,44,0,0,Math.PI*2);ctx.stroke();
            }
            ctx.beginPath();ctx.arc(230,240,201,0,Math.PI*2);
            ctx.save();ctx.clip();ctx.drawImage(buf,29,39,402,402);
            d.xy.forEach(([x,y],i)=>{
              const hot=d.channels.includes(i);
              ctx.beginPath();ctx.arc(29+402*x,39+402*y,hot?6:2.3,0,2*Math.PI);
              ctx.fillStyle=hot?'#161722':'#16172260';ctx.fill();
              if(hot){ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();}
            });
            ctx.restore();ctx.beginPath();ctx.arc(230,240,201,0,Math.PI*2);ctx.stroke();
          }
        });
      };
    }
    async function choose(key, num) {
      const id=++request, keepSplit=key==='nsd' && key===current;
      try {
        if (!cache[key]) cache[key]=get(folder+key+'.js','enc-'+key);
        const d=await cache[key], it=d.items[num], gl3=d.cortex==='full'&&hasGL(), geo=d.cortex&&!gl3?await lateral():null, geo3=gl3?await cortex3d():null;
        // every picture is a licence-free example of the concept (THINGSplus, CC0); for NSD, of the scene's labelled object
        const hide=!it.pic, urls=[hide?'':src(it.pic)];
        if (!d.t) urls.push(src(it.pred),src(shared.checked&&it.matched?it.matched:it.meas));
        await Promise.all(urls.filter(Boolean).map(imageReady));
        if (request!==id) return;
        stopPlayback();
        const changed=key!==current;
        current=key;data=d;item=it;index=num;
        ui.hidden=false;$('.en-fallback',box).hidden=true;box.classList.add('en-ready');
        ui.classList.toggle('is-time',!!d.t);ui.style.setProperty('--accent',accents[key]);
        tabs.forEach(b=>pressed(b,b.dataset.mod===key));
        q('.en-stim').classList.toggle('none',hide);
        if (hide) {q('.en-stim img').removeAttribute('src');q('.en-stim img').alt='';} else {q('.en-stim img').src=urls[0];q('.en-stim img').alt=it.name+' · concept example';}
        q('.en-input').textContent=key==='laion'?'Seen image':'Concept';
        q('.en-name').textContent=it.name;q('.en-set').textContent=titles[key];
        q('.en-score b').textContent='r = '+it.r.toFixed(3);
        if (changed) {
          photos.replaceChildren();photos.hidden=d.items.length<2;
          d.items.forEach((x,i)=>{
            const b=el('button'),p=el('img');b.type='button';if(x.pic)p.src=src(x.pic);p.alt=x.name;p.width=p.height=80;
            b.title=x.name;b.appendChild(p);photos.appendChild(b);b.onclick=()=>choose(key,i);
          });
        }
        all('.en-examples button').forEach((b,i)=>pressed(b,i===index));
        q('.en-compare').hidden=!!d.t; q('.en-view').hidden=!!d.t;
        q('.en-time').hidden=!d.t;q('.en-match').hidden=!it.matched;
        if (d.t) {
          if (changed) {
            if (gl3) { cache.brain=cache.brain||brainRenderer(geo3); paintSpatial=cache.brain; }
            else paintSpatial=d.cortex==='full'?lateralFromIco4(geo):d.cortex?cortexRenderer(geo):spaceRenderer(d);
          }
          fields=d.cortex?[b64(it.srcPred,Uint8Array),b64(it.srcMeas,Uint8Array)]:[i8(it.pred),i8(it.meas)];
          q('.en-space').classList.toggle('is-cortex',!!d.cortex);
          q('.en-space').classList.toggle('is-3d',gl3);
          const bar=setupTurning()||q('.en-turn'); bar.hidden=!gl3; q('.en-amp').hidden=!d.cortex;
          slider.max=d.t.length-1;
          q('.en-end').textContent=d.t[d.t.length-1]+' ms';
          draw(d.start);if(!STILL)startPlayback();
        } else {
          pred.src=urls[1];meas.src=urls[2];if(!keepSplit)split(50);
          pred.alt=titles[key]+' · predicted response to '+it.name;
          meas.alt=titles[key]+' · measured response to '+it.name;
          introduce();
        }
        setMode(mode);
        if(!STILL && ui.animate && !keepSplit) q('.en-display').animate([{opacity:.4},{opacity:1}],{duration:270});
      } catch(err) {
        console.error(err);delete cache[key];
        if (key==='nsd' && id===request) shared.checked=meas.src.includes('_matched');
        if (!current) box.classList.add('en-failed');  // first example failed: show the paper's figure instead
        if (!current || id!==request) return;
        q('.en-help').textContent='This example could not load. Select it again to retry.';
      }
    }
    tabs.forEach(b=>b.onclick=()=>{stopSweep();choose(b.dataset.mod,0);});
    views.forEach(b=>b.onclick=()=>{stopSweep();split(50);setMode(b.dataset.view);});
    zoom.onclick=()=>{stopSweep();focus=!focus;setMode(mode);};
    shared.onchange=()=>{stopSweep();choose('nsd',index);};
    wipe.oninput=()=>{stopSweep();split(+wipe.value);};
    sides.forEach(b=>b.onclick=()=>{
      stopSweep();
      split(+wipe.value===+b.dataset.side ? 50 : +b.dataset.side);
    });
    function slide(e) {
      const bounds=maps.getBoundingClientRect();
      split(100 * clamp((e.clientX-bounds.left)/bounds.width,0,1));
    }
    wipe.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0) return;
      e.preventDefault();stopSweep();wipe.focus({preventScroll:true});
      wipe.setPointerCapture(e.pointerId);slide(e);
    };
    wipe.onpointermove=e=>{if(wipe.hasPointerCapture(e.pointerId))slide(e);};
    play.onclick=()=>playing?stopPlayback():startPlayback();
    slider.oninput=()=>{stopPlayback();draw(+slider.value);};
    function scrub(e) {
      const x=e.clientX-chart.getBoundingClientRect().left;
      stopPlayback();draw(Math.round(clamp((x-plot.x0)/plot.span,0,1)*(data.t.length-1)));
    }
    chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);scrub(e);};
    chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))scrub(e);};
    function resize() { if (data) data.t?drawTrace():labels(); }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(q('.en-display'));
    else window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',run);
    function load() { if (!started) {started=true;choose('nsd',0);} }
    if ('IntersectionObserver' in window) {
      const lazy=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){load();lazy.disconnect();}},{rootMargin:'1500px 0px'});
      lazy.observe(box);
      new IntersectionObserver(entries=>{
        visible=entries[0].isIntersecting;
        if (visible) { load();run();introduce(); }
        else {cancelAnimationFrame(timer);cancelAnimationFrame(sweep);}
      },{threshold:.2}).observe(box);
    } else {visible=true;load();}
  }
  if ($('#encoding-demo')) Encoding($('#encoding-demo'));

  /* ============================================================ 0. one form, seven shadows (first screen)
     The logo's solid, x^2 + y^2 <= 1, |z| <= 1, |y| <= (1 - z) / 2, turns in the middle: along z its shadow is a circle, along y a square,
     along x a triangle. Around it, measured responses in seven recording types (assets/demo/shadows.js): a light from the form falls on one
     after another; a pointer on a recording holds the light there, a click opens it in the 3-D view. */
  function Forms(root, data) {
    var cv = $('canvas', root), ctx = cv.getContext('2d'), hot = $('.forms-hot', root), W = 0, H = 0, DPR = 1, L = {}, t0 = performance.now(), onScreen = true, held = -1, BTN = [];
    var SPECIES = ['human', 'macaque', 'mouse'], NAME = { human: 'Human', macaque: 'Macaque', mouse: 'Mouse' };
    var b64 = function (s, T) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
    var rgba = function (c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')'; };
    var F = data.F, fields = data.fields.map(function (f) {
      var xy = b64(f.xy, Int16Array), n = f.n, P = new Float32Array(2 * n); for (var i = 0; i < 2 * n; i++) P[i] = xy[i] / 32000;
      return { name: f.name, sub: f.sub, what: f.what, key: f.key, n: n, xy: P, v: b64(f.v, Uint8Array), rgb: hex(COL[f.key]), ink: hex(INKC[f.key]) };
    });
    // the solid of the logo (x^2+y^2 <= 1, |z| <= 1, |y| <= (1-z)/2): seen along z a circle, along y a square, along x a triangle
    var FORM = [], EDGE, HULL = [], i, th, z, x, y;
    for (i = 0; i < 1400; i++) { th = Math.random() * 6.2832; x = Math.cos(th); y = Math.sin(th); var zm = 1 - 2 * Math.abs(y); if (zm < -1) { i--; continue; } FORM.push([x, y, -1 + Math.random() * (zm + 1)]); }
    for (i = 0; i < 420; i++) { var k0 = Math.sqrt(Math.random()); th = Math.random() * 6.2832; FORM.push([k0 * Math.cos(th), k0 * Math.sin(th), -1]); }
    for (i = 0; i < 1100; i++) { z = -1 + 2 * Math.random(); y = (1 - z) / 2 * (Math.random() < 0.5 ? 1 : -1); var xm = Math.sqrt(Math.max(0, 1 - y * y)); FORM.push([(2 * Math.random() - 1) * xm, y, z]); }
    var base = [], rim = [], ridge = []; for (i = 0; i <= 96; i++) { th = i / 96 * 6.2832; base.push([Math.cos(th), Math.sin(th), -1]); rim.push([Math.cos(th), Math.sin(th), 1 - 2 * Math.abs(Math.sin(th))]); }
    for (i = 0; i <= 16; i++) ridge.push([-1 + i / 8, 0, 1]); EDGE = [base, rim, ridge];
    for (i = 0; i < 120; i++) { th = i / 120 * 6.2832; HULL.push([Math.cos(th), Math.sin(th), -1], [Math.cos(th), Math.sin(th), 1 - 2 * Math.abs(Math.sin(th))]); }   // every extreme point of the solid is on these two curves
    // each recording is the shadow the solid casts in its own direction: a turn and a tilt of its own
    var VIEW = fields.map(function (f, k) { var a = 0.35 + k * 1.05, b = k % 2 ? -0.5 : 0.4; return [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]; });
    function hull(p) {                                                     // convex hull, monotone chain
      p = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [], i;
      for (i = 0; i < p.length; i++) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
      for (i = p.length - 1; i >= 0; i--) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p[i]) <= 0) up.pop(); up.push(p[i]); }
      lo.pop(); up.pop(); return lo.concat(up);
    }
    var trace = function (h) { ctx.beginPath(); ctx.moveTo(h[0][0], h[0][1]); for (var j = 1; j < h.length; j++) ctx.lineTo(h[j][0], h[j][1]); ctx.closePath(); };

    function layout() {
      var r = root.getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      var wide = W >= 720, cx = W / 2; L.wide = wide; L.P = [];
      if (wide) {
        L.form = [cx, H * 0.46]; L.rF = Math.min(H * 0.23, W * 0.115);
        var dx = Math.min(W * 0.34, 420), yl = [0.155, 0.4675, 0.78], yr = [0.1, 0.345, 0.59, 0.835]; L.ps = Math.min(H * 0.082, W * 0.07, 74);   // human recordings left, macaque and mouse right
        fields.forEach(function (f, k) { var right = SPECIES.indexOf(f.sub) > 0, row = right ? k - 3 : k; L.P[k] = [cx + (right ? dx : -dx), H * (right ? yr : yl)[row]]; });
      } else {
        L.form = [cx, H * 0.115]; L.rF = Math.min(W * 0.16, 64); L.ps = Math.min(W * 0.125, 46);
        fields.forEach(function (f, k) { var right = SPECIES.indexOf(f.sub) > 0, row = right ? k - 3 : k; L.P[k] = [cx + (right ? 1 : -1) * W * 0.25, H * (0.325 + row * (right ? 0.18 : 0.27))]; });
      }
      // the cells of each shadow: a fixed grid; each cell shows the recorded unit nearest to it, so the layout of the recording survives inside the shape
      var g = L.wide ? 6.4 : 5.6; L.g = g;
      fields.forEach(function (f, k) {
        var C = [], ext = L.ps * 1.2, sc = L.ps * 1.05;
        for (var gy = -ext; gy <= ext; gy += g) for (var gx = -ext + ((Math.round(gy / g) & 1) && f.key !== 'fmri' ? g / 2 : 0); gx <= ext; gx += g) {
          var ux = gx / sc, uy = gy / sc, best = 1e9, bi = 0;
          for (var m = 0; m < f.n; m++) { var ddx = f.xy[2 * m] - ux, ddy = f.xy[2 * m + 1] - uy, d = ddx * ddx + ddy * ddy; if (d < best) { best = d; bi = m; } }
          C.push(gx, gy, bi);
        }
        f.cells = C;
      });
      BTN.forEach(function (b, k) { var P = L.P[k], s = L.ps * 1.25; b.style.left = (P[0] - s) + 'px'; b.style.top = (P[1] - s) + 'px'; b.style.width = 2 * s + 'px'; b.style.height = (2 * s + 26) + 'px'; });
    }

    function rot(t) {                                                      // the slow turn of the solid
      var a = t * 0.3, b = 0.42 + 0.14 * Math.sin(t * 0.19), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      return function (p) { var X = ca * p[0] + sa * p[2], Z = -sa * p[0] + ca * p[2], Y = p[1]; return [X, cb * Y - sb * Z, sb * Y + cb * Z]; };
    }

    var PER = 3.2, LV = fields.map(function () { return 0; }), SLATE = [126, 130, 152], INK = [22, 24, 44];
    function frame(now) {
      if (!onScreen) return requestAnimationFrame(frame);
      var t = STILL ? 4 : Math.max(0, (now - t0) / 1000), act = held >= 0 ? held : Math.floor(t / PER) % fields.length, k, j, f, P;
      for (k = 0; k < fields.length; k++) LV[k] = STILL ? (k === act ? 1 : 0) : LV[k] + ((k === act ? 1 : 0) - LV[k]) * 0.08;
      ctx.clearRect(0, 0, W, H);
      var F0 = L.form, rf = L.rF, R = rot(t), ps = L.ps;
      var proj = function (q) { var pf = 1 / (1 - 0.16 * q[2]); return [F0[0] + rf * q[0] * pf, F0[1] - rf * q[1] * pf]; };
      var RH = HULL.map(R), SOL = hull(RH.map(proj));
      // the shadows: the turning solid seen along each recording's own direction
      var SH = fields.map(function (f, k) {
        var V = VIEW[k], P = L.P[k], s = ps / 1.18;
        return hull(RH.map(function (q) { var x1 = V[0] * q[0] + V[1] * q[2], z1 = -V[1] * q[0] + V[0] * q[2], y1 = V[2] * q[1] - V[3] * z1; return [P[0] + s * x1, P[1] - s * y1]; }));
      });
      // the light: from the solid out to each shadow, the beam of the one in the light brightest
      for (k = 0; k < fields.length; k++) {
        f = fields[k]; P = L.P[k]; var lv = LV[k]; if (!L.wide && lv < 0.02) continue;
        var a = L.wide ? 0.035 + 0.2 * lv : 0.18 * lv, gr = ctx.createLinearGradient(F0[0], F0[1], P[0], P[1]);
        gr.addColorStop(0, rgba(f.rgb, 0)); gr.addColorStop(0.35, rgba(f.rgb, a * 0.5)); gr.addColorStop(1, rgba(f.rgb, a));
        trace(hull(SOL.concat(SH[k]))); ctx.fillStyle = gr; ctx.fill();
      }
      // each shadow: a dark shape in the colour of its recording, made of the recorded units, alive with the measured response
      fields.forEach(function (f, k) {
        var P = L.P[k], lv = LV[k], h = SH[k], fr = ((t / 3.6 + k * 0.17) % 1) * (F - 1), f0 = fr | 0, w = fr - f0, f1 = Math.min(F - 1, f0 + 1), b0 = f0 * f.n, b1 = f1 * f.n;
        var body = mix(f.rgb, [255, 255, 255], 0.6 - 0.55 * lv), dim = 0.6 + 0.4 * lv, deep = mix(f.rgb, INK, 0.5), C = f.cells, g = L.g;
        // the shadow cast in coloured light: the shape in the colour of its recording, its units inside it, darker where they respond
        ctx.save(); trace(h); var bg = ctx.createLinearGradient(P[0], P[1] - ps, P[0], P[1] + ps); bg.addColorStop(0, rgb(mix(body, [255, 255, 255], 0.18))); bg.addColorStop(1, rgb(body));
        ctx.fillStyle = bg; ctx.fill(); ctx.clip();
        for (var i = 0; i < C.length; i += 3) {
          var x = P[0] + C[i], y = P[1] + C[i + 1], m = C[i + 2], v = (f.v[b0 + m] * (1 - w) + f.v[b1 + m] * w) / 255;
          v = Math.sqrt(v);                                                                                                 // colour scale only
          var c = v < 0.3 ? [255, 255, 255] : mix(f.rgb, deep, (v - 0.3) / 0.7), al = (v < 0.3 ? 0.42 : 0.35 + 0.65 * v) * dim;
          ctx.fillStyle = rgba(c, al);
          if (f.key === 'fmri') { var e = g * (0.45 + 0.45 * v); ctx.fillRect(x - e / 2, y - e / 2, e, e); }                       // voxels
          else if (f.key === 'spk') { var hh = g * (0.45 + 0.5 * v); ctx.fillRect(x - 0.8, y - hh / 2, 1.6, hh); }               // spikes, as ticks of a raster
          else { ctx.beginPath(); ctx.arc(x, y, v < 0.3 ? 1 : 1 + 1.9 * v, 0, 6.2832); ctx.fill(); }                        // sources and electrodes
        }
        ctx.restore();
        trace(h); ctx.strokeStyle = rgba(f.rgb, 0.3 + 0.55 * lv); ctx.lineWidth = 1 + 0.6 * lv; ctx.lineJoin = 'round'; ctx.stroke();
        // its name, and what its units are
        var ly = P[1] + ps * 1.3 + 12, big = L.wide ? 15 : 13.5, sm = L.wide ? 12.5 : 11.5;
        ctx.textBaseline = 'alphabetic'; ctx.font = '600 ' + big + 'px Outfit, Arial, sans-serif'; var w1 = ctx.measureText(f.name).width;
        var sub = '  ' + (L.wide ? f.what : f.sub); ctx.font = sm + 'px Arial, sans-serif'; var w2 = ctx.measureText(sub).width, x0 = P[0] - (w1 + w2) / 2;
        ctx.textAlign = 'left'; ctx.font = '600 ' + big + 'px Outfit, Arial, sans-serif'; ctx.fillStyle = rgba(f.ink, 0.72 + 0.28 * lv); ctx.fillText(f.name, x0, ly);
        ctx.font = sm + 'px Arial, sans-serif'; ctx.fillStyle = 'rgba(122,126,141,' + (0.8 + 0.2 * lv) + ')'; ctx.fillText(sub, x0 + w1, ly);
      });
      // the species, a bracket beside each group (wide screens)
      if (L.wide) SPECIES.forEach(function (sp) {
        var ks = []; fields.forEach(function (f, k) { if (f.sub === sp) ks.push(k); }); if (!ks.length) return;
        var right = L.P[ks[0]][0] > F0[0], xb = L.P[ks[0]][0] + (right ? 1 : -1) * ps * 1.75, ya = L.P[ks[0]][1] - ps * 1.15, yb = L.P[ks[ks.length - 1]][1] + ps * 1.15, d = right ? -6 : 6;
        ctx.strokeStyle = 'rgba(22,24,44,0.26)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(xb + d, ya); ctx.lineTo(xb, ya); ctx.lineTo(xb, yb); ctx.lineTo(xb + d, yb); ctx.stroke();
        ctx.save(); ctx.translate(xb + (right ? 14 : -14), (ya + yb) / 2); ctx.rotate(right ? Math.PI / 2 : -Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '600 12px Outfit, Arial, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0.16em'; ctx.fillStyle = '#474a58'; ctx.fillText(NAME[sp].toUpperCase(), 0, 0); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
      });
      // the solid, over its beams: each side in the colour of the shadow it faces, the side in the light reaching further
      var U = fields.map(function (f, k) { var dx = L.P[k][0] - F0[0], dy = L.P[k][1] - F0[1], n = Math.hypot(dx, dy) || 1; return [dx / n, dy / n]; }), KAP = L.wide ? 14 : 30;
      var tint = function (sx, sy) {
        var dx = sx - F0[0], dy = sy - F0[1], r = Math.hypot(dx, dy); if (r < 1e-3) return SLATE;
        dx /= r; dy /= r; var S = 0, c0 = 0, c1 = 0, c2 = 0;
        for (var m = 0; m < fields.length; m++) { var w = Math.exp(KAP * (dx * U[m][0] + dy * U[m][1] - 1)) * (1 + (L.wide ? 2.4 : 8) * LV[m]), c = fields[m].rgb; S += w; c0 += w * c[0]; c1 += w * c[1]; c2 += w * c[2]; }
        return mix(SLATE, [c0 / S, c1 / S, c2 / S], clamp(S * 1.4, 0, 1) * clamp(r / (rf * 0.3), 0, 1));
      };
      var sh = ctx.createRadialGradient(F0[0], F0[1] + rf * 1.32, 0, F0[0], F0[1] + rf * 1.32, rf * 1.1); sh.addColorStop(0, 'rgba(40,40,80,0.13)'); sh.addColorStop(1, 'rgba(40,40,80,0)');
      ctx.save(); ctx.translate(F0[0], F0[1] + rf * 1.32); ctx.scale(1, 0.22); ctx.translate(-F0[0], -(F0[1] + rf * 1.32)); ctx.fillStyle = sh; ctx.fillRect(F0[0] - rf * 1.2, F0[1] + rf * 0.2, rf * 2.4, rf * 2.3); ctx.restore();
      trace(SOL); ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fill();                  // the solid is lit: its body hides the beams behind it
      for (i = 0; i < FORM.length; i++) {
        var q = R(FORM[i]), pq = proj(q), lit = 0.45 + 0.55 * (q[2] * 0.5 + 0.5);
        ctx.fillStyle = rgba(tint(pq[0], pq[1]), 0.5 * lit); ctx.fillRect(pq[0] - 0.85, pq[1] - 0.85, 1.7, 1.7);
      }
      ctx.lineCap = 'round';
      EDGE.forEach(function (E) {
        for (var j = 1; j < E.length; j++) {
          var A = R(E[j - 1]), B = R(E[j]), pa = proj(A), pb = proj(B), zz = (A[2] + B[2]) / 2;
          ctx.strokeStyle = rgba(tint((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2), 0.35 + 0.6 * (zz * 0.5 + 0.5)); ctx.lineWidth = 1.2 + 1.3 * (zz * 0.5 + 0.5);
          ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
        }
      });
      if (!STILL) requestAnimationFrame(frame);
    }

    // a button over each shadow: pointer and keyboard hold the light, a click opens the recording in the 3-D view
    BTN = fields.map(function (f, k) {
      var b = el('button'); b.type = 'button'; b.setAttribute('aria-label', f.name + ', ' + f.sub + ': open in the 3-D view');
      var hold = function () { held = k; if (STILL) requestAnimationFrame(frame); }, free = function () { held = -1; if (STILL) requestAnimationFrame(frame); };
      b.addEventListener('pointerenter', hold); b.addEventListener('pointerleave', free); b.addEventListener('focus', hold); b.addEventListener('blur', free);
      b.addEventListener('click', function () {
        var box = $('#closeup'); if (box) box.scrollIntoView({ behavior: STILL ? 'auto' : 'smooth', block: 'start' });
        var tab = $$('#stage .st-tabs button').filter(function (x) { return x.textContent.trim() === f.name; })[0]; if (tab) tab.click();
      });
      hot.appendChild(b); return b;
    });
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { layout(); if (STILL) requestAnimationFrame(frame); }, 120); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; }).observe(root);
    layout(); requestAnimationFrame(frame); root.classList.add('ready');
  }
  // Brain Translate. One recording in, another recording out: the conversions of the paper (Fig. 4), per test image.
  // Data: assets/demo/translate.js (stored predictions and recordings; nothing is computed here), split so that
  // only what is shown loads: lane metadata in translate.js, each lane's arrays in translate/lane_<lane>.js, the source estimates of each
  // image in translate/src_<lane>_<image>.js.
  function Translate(root, D) {
    const q = s => $(s, root), all = s => $$(s, root);
    const ACC = { eeg: '#2a78d6', meg: '#eb6834', fmri: COL.fmri, mua: '#1baf7a', lfp: INKC.lfp };
    const NAME = { eeg: 'EEG', meg: 'MEG', fmri: 'fMRI', mua: 'MUA', lfp: 'LFP' };
    const SPEC = { eeg: 'human', meg: 'human', fmri: 'human', mua: 'macaque', lfp: 'macaque' };
    const ORDER = ['eeg', 'meg', 'fmri', 'mua', 'lfp'];
    const LANE = {};                       // 'src>tgt' -> lane key
    Object.keys(D.lanes).forEach(k => { const L = D.lanes[k]; LANE[L.src + '>' + L.tgt] = k; });
    const REV = { eeg2eeg: 'eeg2eeg', meg2meg: 'meg2meg', mua2mua: 'mua2mua', meg2fmri: 'fmri2meg', fmri2meg: 'meg2fmri', mua2lfp: 'lfp2mua', lfp2mua: 'mua2lfp' };
    // who is on each side (the model and the people are those of the stored data)
    const WHO_IN = {
      eeg2eeg: n => 'mean of ' + n + ' other people', meg2meg: n => 'mean of ' + n + ' other people', mua2mua: () => 'another monkey',
      meg2fmri: n => 'mean of ' + n + ' people', fmri2meg: n => 'one of the ' + n + ' source people', mua2lfp: () => 'first half of the repeats', lfp2mua: () => 'first half of the repeats'
    };
    const WHO_OUT = {
      eeg2eeg: 'a person absent from pretraining', meg2meg: 'a person absent from pretraining', mua2mua: 'a monkey absent from pretraining',
      meg2fmri: 'another person', fmri2meg: 'another person', mua2lfp: 'same monkey, other half of the repeats', lfp2mua: 'same monkey, other half of the repeats'
    };
    const NOTE = {
      eeg2eeg: 'The EEG of eight people, averaged, becomes the EEG of a ninth person whom the model never saw in pretraining. A linear read-out to that person’s 63 sensors is fitted on their training images; the test images are new to it.',
      meg2meg: 'The MEG of three people, averaged, becomes the MEG of a fourth person whom the model never saw in pretraining. A linear read-out to that person’s 271 sensors is fitted on their training images; the test images are new to it.',
      mua2mua: 'The MUA of one monkey becomes the MUA of another monkey that the model never saw in pretraining, neither its MUA nor its LFP. A linear read-out to its 1,024 electrodes is fitted on its training images; the test images are new to it.',
      meg2fmri: 'The MEG of four people, a time course, becomes one fMRI response pattern of another person: from milliseconds to the slow blood signal, from sensors outside the head to voxels in visual cortex.',
      fmri2meg: 'The fMRI of three people becomes the MEG time course of another person. fMRI holds one pattern per image, so the whole millisecond time course comes out of the model; the source map shows one of the three people.',
      mua2lfp: 'Spiking activity (MUA) becomes the local field potential (LFP) of the same electrodes. Source and recording come from separate halves of the repeats of each image, so the recording on the right never went in.',
      lfp2mua: 'The local field potential (LFP) becomes the spiking activity (MUA) of the same electrodes. Source and recording come from separate halves of the repeats of each image, so the recording on the right never went in.'
    };
    // decoded data
    const bits = (s, n) => { const b = b64(s, Uint8Array), o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = (b[i >> 3] >> (7 - (i & 7))) & 1; return o; };
    const f32 = s => b64(s, Float32Array);
    const LAY = { arr: f32(D.layout.arr), arrN: f32(D.layout.arrN) };
    const lanes = {};
    function need(k) {                     // load a lane's arrays (translate/lane_<k>.js) once
      const L = D.lanes[k]; if (L.pred) return Promise.resolve();
      return get('assets/demo/translate/lane_' + k + '.js', 'tr-lane-' + k).then(a => { Object.assign(L, a); });
    }
    function lane(k) {
      if (lanes[k]) return lanes[k];
      const L = D.lanes[k], nt = L.tshape.reduce((a, b) => a * b, 1);
      const o = Object.assign({ key: k }, L, { P: i8(L.pred), M: i8(L.meas), S: i8(L.srcv), REL: bits(L.rel, nt) });
      o.nt = nt; o.ns = L.sshape.reduce((a, b) => a * b, 1); o.n = L.r.length;
      o.tT = L.tshape.length > 1 ? L.tshape[1] : 0; o.sT = L.sshape.length > 1 ? L.sshape[1] : 0;
      o.tC = L.tshape[0]; o.sC = L.sshape[0];
      // per image: the target time bin where the RECORDED pattern is strongest, and the two reliable channels with the largest positive and negative value there
      o.pick = [];
      for (let i = 0; i < o.n; i++) {
        if (!o.tT) { o.pick.push(null); continue; }
        let best = -1, tb = 0;
        for (let t = 0; t < o.tT; t++) { let s = 0, c = 0; for (let ch = 0; ch < o.tC; ch++) if (o.REL[ch * o.tT + t]) { const v = o.M[(i * o.tC + ch) * o.tT + t]; s += v * v; c++; } s = c ? s / c : 0; if (s > best) { best = s; tb = t; } }
        let hi = -1e9, lo = 1e9, ch1 = 0, ch2 = 0;
        for (let ch = 0; ch < o.tC; ch++) if (o.REL[ch * o.tT + tb]) { const v = o.M[(i * o.tC + ch) * o.tT + tb]; if (v > hi) { hi = v; ch1 = ch; } if (v < lo) { lo = v; ch2 = ch; } }
        o.pick.push({ tb: tb, ch: [ch1, ch2] });
      }
      return (lanes[k] = o);
    }
    // ------------------------------------------------------------------ colours
    const DIVS = [[0, [33, 92, 168]], [0.25, [103, 160, 207]], [0.5, [244, 244, 241]], [0.75, [235, 128, 96]], [1, [174, 28, 42]]];
    const LUT = []; for (let i = 0; i < 256; i++) { const x = i / 255; let k = 0; while (k < DIVS.length - 2 && x > DIVS[k + 1][0]) k++; LUT.push(mix(DIVS[k][1], DIVS[k + 1][1], clamp((x - DIVS[k][0]) / (DIVS[k + 1][0] - DIVS[k][0]), 0, 1))); }
    const colOf = v => LUT[clamp(Math.round((v * 0.5 + 0.5) * 255), 0, 255)];       // v in -1..1
    const NA = [214, 216, 222];
    // ------------------------------------------------------------------ state
    let cur = 'meg2fmri', img = 0, tms = 0, playing = !STILL, visible = false, last = 0, born = 0, raf = 0, dragging = false, face = 'inside', land = true, held = 0, hold0 = 0;
    const cvIn = q('.tr-in canvas'), cvOut = q('.tr-out canvas'), range = q('.tr-time'), clock = q('.tr-clock'), play = q('.tr-play');
    const pillsIn = q('.tr-lang[data-side=src] .tr-pills'), pillsOut = q('.tr-lang[data-side=tgt] .tr-pills'), strip = q('.tr-imgs');
    const W = () => { const L = lane(cur); return Math.max(L.tT ? L.wt : 0, L.sT ? L.ws : 0); };
    // ------------------------------------------------------------------ the language bar
    function pill(m, side) {
      const b = el('button', 'tr-pill'); b.type = 'button'; b.dataset.m = m; b.style.setProperty('--a', ACC[m]);
      b.innerHTML = '<b>' + NAME[m] + '</b><small>' + SPEC[m] + '</small>';
      b.addEventListener('click', () => side === 'src' ? pickSrc(m) : pickTgt(m));
      return b;
    }
    ORDER.forEach(m => { pillsIn.appendChild(pill(m, 'src')); pillsOut.appendChild(pill(m, 'tgt')); });
    function targets(s) { return ORDER.filter(m => LANE[s + '>' + m]); }
    function pickSrc(m) {
      const L = lane(cur); if (m === L.src) return;
      const t = LANE[m + '>' + L.tgt] ? L.tgt : targets(m)[0]; if (!t) return;
      go(LANE[m + '>' + t]);
    }
    function pickTgt(m) { const k = LANE[lane(cur).src + '>' + m]; if (k && k !== cur) go(k); }
    q('.tr-swap').addEventListener('click', function () { this.classList.toggle('turned'); go(REV[cur]); });
    function bar() {
      const L = lane(cur), ok = targets(L.src);
      all('.tr-lang[data-side=src] .tr-pill').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.m === L.src)); b.disabled = !targets(b.dataset.m).length; });
      all('.tr-lang[data-side=tgt] .tr-pill').forEach(b => {
        const on = ok.indexOf(b.dataset.m) >= 0; b.disabled = !on; b.setAttribute('aria-pressed', String(b.dataset.m === L.tgt));
        b.title = on ? '' : 'No ' + NAME[L.src] + ' → ' + NAME[b.dataset.m] + ' examples on this page yet';
      });
      root.style.setProperty('--ain', ACC[L.src]); root.style.setProperty('--aout', ACC[L.tgt]);
    }
    // ------------------------------------------------------------------ images
    function thumbs() {
      const L = lane(cur); strip.replaceChildren();
      L.pic.forEach((p, i) => {
        const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', L.concept[i].replace(/_/g, ' ') + ', r = ' + L.r[i].toFixed(2));
        b.setAttribute('aria-pressed', String(i === img));
        const im = el('img'); im.src = 'assets/demo/pic/' + p; im.alt = ''; im.loading = 'lazy'; b.appendChild(im);
        b.addEventListener('click', () => { if (i !== img) { img = i; fresh(); } });
        strip.appendChild(b);
      });
    }
    const FIRST = { meg2meg: 'guacamole' };          // the image a lane opens with, where it is not the first
    let goal = cur;
    function go(k) {
      goal = k; root.classList.add('busy');
      need(k).then(() => {
        if (goal !== k) return; root.classList.remove('busy');
        const old = lane(cur).concept[img]; cur = k; const L = lane(cur), j = L.concept.indexOf(old);
        img = j >= 0 ? j : Math.max(0, L.concept.indexOf(FIRST[k])); bar(); thumbs(); fresh();
      }).catch(e => { root.classList.remove('busy'); console.error(e); });
    }
    function fresh() {
      const L = lane(cur), w = W(); want(L);
      all('.tr-imgs button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === img)));
      q('.tr-in .tr-who').innerHTML = '<b>' + NAME[L.src] + '</b> · ' + SPEC[L.src] + ', ' + WHO_IN[cur](L.n_src);
      q('.tr-out .tr-who').innerHTML = '<b>' + NAME[L.tgt] + '</b> · ' + SPEC[L.tgt] + ', ' + WHO_OUT[cur];
      q('.tr-stim img').src = 'assets/demo/pic/' + L.pic[img]; q('.tr-stim span').textContent = L.concept[img].replace(/_/g, ' ');
      const rk = L.rank[img], nm = L.n_test;
      q('.tr-score').innerHTML = '<b>r = ' + L.r[img].toFixed(2) + '</b><span>' + (rk === 1 ? 'the best' : 'number ' + rk) + ' of ' + nm + ' test images · median ' + L.r_median.toFixed(2) + '</span>';
      q('.tr-note').textContent = NOTE[cur];
      const tl = q('.tr-timeline'); tl.hidden = !w;
      range.max = String(w || 1);
      const cx = isCtx(L.src) || isCtx(L.tgt); q('.tr-face').hidden = !cx; land = cx; held = 0;
      if (w) q('.tr-slow').textContent = 'played ' + Math.round(4200 / w) + '\u00d7 slower than real time' + (cx ? ', with a stop at the strongest response' : '');
      if (w && (STILL || !playing)) { const p = L.pick[img]; tms = cx && peakMs() >= 0 ? peakMs() : p ? (p.tb + 0.5) * L.wt / L.tT : w * 0.3; }
      if (!w) tms = 0;
      born = performance.now(); layout(); draw(); kick();
    }
    // ------------------------------------------------------------------ geometry and drawing
    // value of channel c of image i at time ms (linear between bins); arr int8 [n, C, T]
    function at(arr, i, C, T, win, c, ms) {
      const f = clamp(ms / win * T - 0.5, 0, T - 1), t0 = Math.floor(f), t1 = Math.min(T - 1, t0 + 1), a = f - t0, o = (i * C + c) * T;
      return (arr[o + t0] * (1 - a) + arr[o + t1] * a) / 127;
    }
    function frameVals(arr, i, C, T, win, ms, rel) {   // one pattern (Float32Array C), NaN where unreliable
      const v = new Float32Array(C);
      for (let c = 0; c < C; c++) {
        if (!T) { v[c] = rel && !rel[c] ? NaN : arr[i * C + c] / 127; continue; }
        const f = clamp(ms / win * T - 0.5, 0, T - 1), t0 = Math.round(f);
        v[c] = rel && !rel[c * T + t0] ? NaN : at(arr, i, C, T, win, c, ms);
      }
      return v;
    }
    const FONT = getComputedStyle(document.documentElement).getPropertyValue('--display') || 'Arial';
    const redraw = () => { if (!raf) draw(); };
    // What a lane draws arrives on demand: EEG and MEG source estimates (assets/demo/translate/src_<lane>.js) on the cortex of the Encoding
    // section (assets/demo/encoding/cortex3d.js), fMRI maps drawn beforehand on the flat cortex of the Encoding section's THINGS-fMRI map.
    const SRC = {}, FLAT = {}; let C3 = null, GLR = null, glFail = false;
    const isCtx = m => m === 'eeg' || m === 'meg';
    function want(L) {
      if (isCtx(L.src) || isCtx(L.tgt)) {
        if (!C3) C3 = get('assets/demo/encoding/cortex3d.js', 'enc-cortex3d').then(me => { try { GLR = cortexGL(me); } catch (e) { glFail = true; console.error(e); } redraw(); }).catch(e => { glFail = true; console.error(e); redraw(); });
        const S = SRC[L.key] || (SRC[L.key] = { ms: 20, items: [], asked: [] });
        const one = i => {
          if (S.asked[i]) return S.asked[i];
          return (S.asked[i] = get('assets/demo/translate/src_' + L.key + '_' + i + '.js', 'tr-src-' + L.key + '-' + i).then(d => {
            const it = d.item; ['S', 'P', 'M'].forEach(r => { if (it[r]) it[r] = b64(it[r], Uint8Array); }); S.ms = d.ms; S.items[i] = it; if (i === img && L.key === cur && land && !playing) { land = false; tms = peakMs(); } redraw();
          }).catch(e => { S.asked[i] = null; console.error(e); }));
        };
        one(img).then(() => { if (S.rest) return; S.rest = true; let i = 0; const next = () => { while (i < L.n && S.asked[i]) i++; if (i < L.n) one(i).then(next); }; next(); });
      }
      if (L.src === 'fmri' || L.tgt === 'fmri') {   // flat maps: the shown image first, the others once those are in
        const roles = L.tgt === 'fmri' ? ['pred', 'meas'] : ['src'];
        const pull = (i, done) => roles.forEach(r => {
          const nm = L.key + '_' + i + '_' + r; if (FLAT[nm]) { if (done) done(); return; }
          const im = new Image(); im.onload = () => { redraw(); if (done) done(); }; im.onerror = done || null; im.src = 'assets/demo/translate/flat_' + nm + '.webp' + VQ; FLAT[nm] = im;
        });
        let left = roles.length; pull(img, () => { if (--left) return; for (let i = 0; i < L.n; i++) pull(i); });
      }
    }
    // the half-inflated template cortex in WebGL, as in the Encoding section (same mesh, shading, colours, threshold and region borders),
    // left hemisphere on the left, right hemisphere on the right, both seen from the inside (V1-V3 and the ventral areas) or from the side
    function cortexGL(me) {
      const GW = 960, GH = 400, glc = el('canvas'); glc.width = GW; glc.height = GH;
      const gl = glc.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('no WebGL');
      const sh = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
      const PLACE = 'uniform mat3 R;uniform vec4 tf;vec4 place(vec3 q,float lift){vec3 c=R*q;return vec4(c.x*tf.x+tf.z,c.y*tf.y+tf.w,-c.z*0.45-lift,1.0);}';
      const surf = prog('attribute vec3 p,n;attribute float s,v;varying vec3 vN;varying float vS,vV;' + PLACE + 'void main(){gl_Position=place(p,0.0);vN=R*n;vS=s;vV=v;}',
        'precision mediump float;varying vec3 vN;varying float vS,vV;uniform float lo;' +
        AMPGLSL +
        'void main(){vec3 n=normalize(vN);if(n.z<0.0)n=-n;float lit=0.56+0.5*max(dot(n,normalize(vec3(-0.3,0.45,1.0))),0.0);' +
        'vec3 base=mix(vec3(0.87,0.875,0.89),vec3(0.62,0.625,0.65),smoothstep(-0.12,0.22,vS))*lit;' +
        'float a=smoothstep(lo-0.01,lo+0.01,abs(vV));vec3 col=rdbu(vV)*(0.78+0.22*min(lit,1.0));' +
        'gl_FragColor=vec4(mix(base,col,a),1.0);}');
      const line = prog('attribute vec3 p,o;attribute float sd;uniform vec2 px;' + PLACE + 'void main(){vec4 a=place(p,0.004),b=place(o,0.004);vec2 d=(b.xy-a.xy)/px;float l=length(d);' +
        'if(l>0.0)a.xy+=vec2(-d.y,d.x)/l*sd*1.0*px;gl_Position=a;}', 'precision mediump float;void main(){gl_FragColor=vec4(1.0,1.0,1.0,0.92);}');
      const U = (p, n) => gl.getUniformLocation(p, n), A = (p, n) => gl.getAttribLocation(p, n);
      const buf = (arr, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, usage || gl.STATIC_DRAW); return b; };
      const N4 = me.n4, N5 = me.n5;
      const hemis = me.hemis.map(hm => {
        const P = Float32Array.from(b64(hm.pos, Int16Array), x => x / 32000), T = b64(hm.tri, Uint16Array), S = Float32Array.from(new Int8Array(b64(hm.sulc, Uint8Array).buffer), x => x / 127);
        const Nn = new Float32Array(P.length);
        for (let k = 0; k < T.length; k += 3) {
          const a = 3 * T[k], b = 3 * T[k + 1], c = 3 * T[k + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
          const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
          for (const q_ of [a, b, c]) { Nn[q_] += nx; Nn[q_ + 1] += ny; Nn[q_ + 2] += nz; }
        }
        const BP = Float32Array.from(b64(hm.bpos, Int16Array), x => x / 32000), SG = b64(hm.bseg, Uint16Array), ns = SG.length / 2;
        const lp = new Float32Array(12 * ns), lo = new Float32Array(12 * ns), ld = new Float32Array(4 * ns), li = new Uint16Array(6 * ns);
        for (let s = 0; s < ns; s++) {
          const a = SG[2 * s], b = SG[2 * s + 1], ends = [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]];
          ends.forEach(([u, w, sd], j) => { for (let x = 0; x < 3; x++) { lp[12 * s + 3 * j + x] = BP[3 * u + x]; lo[12 * s + 3 * j + x] = BP[3 * w + x]; } ld[4 * s + j] = sd; });
          li.set([4 * s, 4 * s + 1, 4 * s + 2, 4 * s, 4 * s + 2, 4 * s + 3], 6 * s);
        }
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, T, gl.STATIC_DRAW);
        const lib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, li, gl.STATIC_DRAW);
        return { P, par: b64(hm.par, Uint16Array), labels: hm.labels, nt: T.length, nl: li.length, v: new Float32Array(N5),
          bP: buf(P), bN: buf(Nn), bS: buf(S), bV: buf(new Float32Array(N5), gl.DYNAMIC_DRAW), ib, lP: buf(lp), lO: buf(lo), lD: buf(ld), lib };
      });
      const aN = A(surf, 'n'), aS = A(surf, 's'), aV = A(surf, 'v'), uR = U(surf, 'R'), uT = U(surf, 'tf'), uLo = U(surf, 'lo');
      const aO = A(line, 'o'), aD = A(line, 'sd'), lR = U(line, 'R'), lT = U(line, 'tf'), lPx = U(line, 'px');
      const att = (loc, b, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
      // RAS -> screen right, up, towards the viewer
      const RV = { inside: [[[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [-1, 0, 0]]], side: [[[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]]] };
      const frames = Rs => { let ext = 0; const box = hemis.map((hm, h) => {
        const R = Rs[h]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let i = 0; i < N5; i += 3) { const p = hm.P.subarray(3 * i, 3 * i + 3), x = R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], y = R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        ext = Math.max(ext, (x1 - x0) / (GW * 0.5 * 0.95), (y1 - y0) / (GH * 0.92)); return [(x0 + x1) / 2, (y0 + y1) / 2];
      });
      return Rs.map((R, h) => ({ R, k: 1 / ext, cx: GW * (0.25 + 0.5 * h) - box[h][0] / ext, cy: GH / 2 + box[h][1] / ext })); };
      const FV = { inside: frames(RV.inside), side: frames(RV.side) };
      return (ctx, x, y, w, h, val) => {          // val: Float32Array of the 2 x 2,562 ico-4 vertices, -1..1 of the limit
        const F = FV[face];
        gl.viewport(0, 0, GW, GH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
        hemis.forEach((hm, hh) => {
          const f = F[hh], v = hm.v, o = hh * N4;
          for (let i = 0; i < N4; i++) v[i] = val[o + i];
          for (let i = N4, q_ = 0; i < N5; i++, q_ += 2) v[i] = (v[hm.par[q_]] + v[hm.par[q_ + 1]]) / 2;
          const m = new Float32Array([f.R[0][0], f.R[1][0], f.R[2][0], f.R[0][1], f.R[1][1], f.R[2][1], f.R[0][2], f.R[1][2], f.R[2][2]]);
          const tf = [2 * f.k / GW, 2 * f.k / GH, 2 * f.cx / GW - 1, 1 - 2 * f.cy / GH];
          gl.useProgram(surf); gl.uniformMatrix3fv(uR, false, m); gl.uniform4fv(uT, tf); gl.uniform1f(uLo, 0.2);
          att(0, hm.bP, 3); att(aN, hm.bN, 3); att(aS, hm.bS, 1); gl.bindBuffer(gl.ARRAY_BUFFER, hm.bV); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); att(aV, hm.bV, 1);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hm.ib); gl.drawElements(gl.TRIANGLES, hm.nt, gl.UNSIGNED_SHORT, 0);
          [aN, aS, aV].forEach(a => gl.disableVertexAttribArray(a));
          gl.useProgram(line); gl.uniformMatrix3fv(lR, false, m); gl.uniform4fv(lT, tf); gl.uniform2f(lPx, 2 / GW, 2 / GH);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          att(0, hm.lP, 3); att(aO, hm.lO, 3); att(aD, hm.lD, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hm.lib); gl.drawElements(gl.TRIANGLES, hm.nl, gl.UNSIGNED_SHORT, 0);
          [aO, aD].forEach(a => gl.disableVertexAttribArray(a)); gl.disable(gl.BLEND);
        });
        const s = Math.min(w / GW, h / GH), dw = GW * s, dh = GH * s, dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(glc, dx, dy, dw, dh);
        const fs = Math.round(clamp(20 * s * 1.2, 8.5, 13));
        const ga = ctx.globalAlpha; ctx.save(); ctx.font = 'bold ' + fs + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        if (dw > 230) hemis.forEach((hm, hh) => {
          const f = F[hh], R = f.R;
          for (const l of hm.labels) {
            const nz = R[2][0] * l.n[0] + R[2][1] * l.n[1] + R[2][2] * l.n[2]; if (nz < 0.3) continue;
            const px = dx + s * (f.cx + f.k * (R[0][0] * l.p[0] + R[0][1] * l.p[1] + R[0][2] * l.p[2])), py = dy + s * (f.cy - f.k * (R[1][0] * l.p[0] + R[1][1] * l.p[1] + R[1][2] * l.p[2]));
            ctx.globalAlpha = clamp((nz - 0.3) / 0.25, 0, 1) * ga; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,32,48,.8)'; ctx.strokeText(l.t, px, py); ctx.fillStyle = '#fff'; ctx.fillText(l.t, px, py);
          }
        });
        ctx.restore();
        ctx.fillStyle = '#7a7e8d'; ctx.font = '10.5px Arial'; ctx.textAlign = 'center'; ctx.fillText('left', dx + dw * 0.25, dy + dh + 10); ctx.fillText('right', dx + dw * 0.75, dy + dh + 10); ctx.textAlign = 'left';
      };
    }
    const VBUF = { S: new Float32Array(5124), P: new Float32Array(5124), M: new Float32Array(5124) };
    function srcVals(r, ms) {                 // source estimates of the image at time ms (linear between the 20 ms bins), -1..1 of the limit
      const d = SRC[cur], it = d && d.items ? d.items[img] : null; if (!it || !it[r]) return null;
      const a = it[r], n = 5124, T = a.length / n, f = clamp(ms / d.ms - 0.5, 0, T - 1), t0 = Math.floor(f), t1 = Math.min(T - 1, t0 + 1), u = f - t0, v = VBUF[r];
      for (let i = 0; i < n; i++) v[i] = (a[t0 * n + i] * (1 - u) + a[t1 * n + i] * u - 128) / 127;
      return v;
    }
    function peakMs() {                       // the 20 ms bin of the first 400 ms with the strongest source estimates (the source, or the translation of an fMRI pattern)
      const d = SRC[cur], it = d && d.items ? d.items[img] : null; if (!it) return -1; if (it.pk !== undefined) return it.pk;
      const a = it.S || it.P, n = 5124; let b = 0, top = -1;
      for (let t = 0; t < 400 / d.ms; t++) { let e = 0; for (let i = t * n; i < (t + 1) * n; i++) e += (a[i] - 128) * (a[i] - 128); if (e > top) { top = e; b = t; } }
      return (it.pk = (b + 0.5) * d.ms);
    }
    function hold(c, x, y, w, h, text) {
      c.fillStyle = '#eef0f4'; c.fillRect(x, y, w, h); c.fillStyle = '#7a7e8d'; c.font = '12px Arial'; c.textAlign = 'center'; c.fillText(text, x + w / 2, y + h / 2); c.textAlign = 'left';
    }
    const FR = D.flat;                          // frame of the flat maps and the names of the regions on it
    function flatMap(c, x, y, w, h, nm) {
      const im = FLAT[nm]; if (!im || !im.complete || !im.naturalWidth) { hold(c, x, y, w, h, 'loading the map'); return; }
      const s = Math.min(w / FR.w, h / FR.h), dw = FR.w * s, dh = FR.h * s, dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
      c.drawImage(im, dx, dy, dw, dh);
      if (dw < 200) return;
      const fs = Math.round(clamp(dw / 34, 8.5, 12.5));
      c.save(); c.font = 'bold ' + fs + 'px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(30,32,48,.8)'; c.fillStyle = '#fff';
      const few = dw < 420;                    // small maps: the early areas are too close for all their names
      FR.labels.forEach(([t, u, v]) => { if (few && (t === 'V2' || t === 'V3')) return; c.strokeText(t, dx + u * dw, dy + v * dh); c.fillText(t, dx + u * dw, dy + v * dh); }); c.restore();
    }
    function arrays(cx, grid, kind, x, y, w, h, vals, marks, acc) {   // the 8 x 8 electrode arrays of V1, V4 and IT, two rows per area
      const P = LAY[grid], K = D.layout[grid === 'arr' ? 'arr_kind' : 'arrN_kind'], areas = [['2', 'V1'], ['3', 'V4'], ['4', 'IT']];
      const cols = areas.map(a => Math.ceil(K.filter(k => k === a[0]).length / 128)), tc = cols.reduce((a, b) => a + b, 0), gA = 14, gT = 3, lab = 16;
      const tile = Math.min((w - gA * 2 - gT * (tc - 3)) / tc, (h - lab - gT) / 2), cell = tile / 8;
      let x0 = x + (w - (tc * tile + gT * (tc - 3) + gA * 2)) / 2; const by = y + (h - lab - 2 * tile - gT) / 2, pos = {};
      areas.forEach((a, j) => {
        const first = K.indexOf(a[0]), bw = cols[j] * tile + gT * (cols[j] - 1);
        for (let s = first; s < K.length && K[s] === a[0]; s++) {
          const ai = Math.floor((s - first) / 64), px = x0 + (ai % cols[j]) * (tile + gT) + Math.round(P[2 * s] * 7) * cell, py = by + Math.floor(ai / cols[j]) * (tile + gT) + (7 - Math.round(P[2 * s + 1] * 7)) * cell;
          const v = vals[s]; cx.fillStyle = rgb(v === v ? colOf(v) : NA); cx.fillRect(px, py, Math.max(1, cell * 0.86), Math.max(1, cell * 0.86)); pos[s] = [px + cell * 0.43, py + cell * 0.43];
        }
        cx.fillStyle = '#7a7e8d'; cx.font = '600 10.5px ' + FONT; cx.textAlign = 'center'; cx.fillText(a[1], x0 + bw / 2, by + 2 * tile + gT + 13); cx.textAlign = 'left';
        x0 += bw + gA;
      });
      (marks || []).forEach((s, k) => { const p = pos[s]; if (!p) return; cx.strokeStyle = acc; cx.lineWidth = 2; cx.beginPath(); cx.arc(p[0], p[1], 5, 0, 7); cx.stroke(); cx.fillStyle = acc; cx.font = '600 10px ' + FONT; cx.fillText(k ? 'b' : 'a', p[0] + 6, p[1] - 5); });
    }
    function paint(c, L, m, r, x, y, w, h, marks, acc) {   // one map: r = 'S' (source), 'P' (translation) or 'M' (recording)
      if (isCtx(m)) {
        if (glFail) { hold(c, x, y, w, h, 'source maps need WebGL'); return; }
        const v = GLR && srcVals(r, tms); if (!v) { hold(c, x, y, w, h, 'loading the source estimates'); return; }
        GLR(c, x, y, w, h - 12, v);
      } else if (m === 'fmri') flatMap(c, x, y, w, h, L.key + '_' + img + '_' + { S: 'src', P: 'pred', M: 'meas' }[r]);
      else {
        const vals = r === 'S' ? frameVals(L.S, img, L.sC, L.sT, L.ws, tms, null) : frameVals(r === 'P' ? L.P : L.M, img, L.tC, L.tT, L.wt, tms, L.REL);
        arrays(c, r === 'S' && L.key === 'mua2mua' ? 'arrN' : 'arr', null, x, y, w, h, vals, marks, acc);
      }
    }
    function legend(c, m, x, y) {               // the colour scale of the map, at the top right
      if (!(isCtx(m) || m === 'fmri')) return;
      const amp = isCtx(m), w = 54, lo = amp ? 'Source amplitude (a.u.)  −' : '≤ mean', hi = amp ? '+' : 'high';
      c.font = '10px Arial'; c.fillStyle = '#7a7e8d'; c.textAlign = 'right'; c.fillText(hi, x, y + 8); const tw = c.measureText(hi).width, g = c.createLinearGradient(x - tw - 6 - w, 0, x - tw - 6, 0);
      (amp ? AMPSTOPS.map(q => [q[0], rgb(q[1])]) : [[0, '#000'], [0.365, '#f00'], [0.746, '#ff0'], [1, '#fff']]).forEach(([o, col]) => g.addColorStop(o, col));
      c.fillStyle = g; c.fillRect(x - tw - 6 - w, y + 2, w, 7); c.strokeStyle = 'rgba(21,22,28,.25)'; c.lineWidth = 0.6; c.strokeRect(x - tw - 6 - w, y + 2, w, 7);
      c.fillStyle = '#7a7e8d'; c.fillText(lo, x - tw - 12 - w, y + 8); c.textAlign = 'left';
    }
    function fit(cv) {
      const r = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
      const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); return [c, w, h];
    }
    function axis(cx, x, y, w, h, win, ms) {
      cx.strokeStyle = 'rgba(21,22,28,.18)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x, y + h / 2); cx.lineTo(x + w, y + h / 2); cx.stroke();
      cx.fillStyle = '#7a7e8d'; cx.font = '10px Arial'; cx.fillText('0', x, y + h + 11); cx.textAlign = 'right'; cx.fillText(win + ' ms', x + w, y + h + 11); cx.textAlign = 'left';
      if (ms <= win) { const px = x + ms / win * w; cx.strokeStyle = 'rgba(21,22,28,.55)'; cx.beginPath(); cx.moveTo(px, y - 2); cx.lineTo(px, y + h + 2); cx.stroke(); }
    }
    function line(cx, f, n, x, y, w, h, col, lw, dash) {
      cx.strokeStyle = col; cx.lineWidth = lw; cx.setLineDash(dash || []); cx.beginPath();
      for (let k = 0; k <= n; k++) { const t = k / n, v = clamp(f(t), -1.25, 1.25); const px = x + t * w, py = y + h / 2 - v * h / 2.6; k ? cx.lineTo(px, py) : cx.moveTo(px, py); }
      cx.stroke(); cx.setLineDash([]);
    }
    // heights: a map keeps its shape (cortex 2.4 : 1, flat map 680 : 530, arrays two rows); translation above recording; the source pane is as tall as the target pane on a wide screen
    const TR = 104, CXR = 1 / 2.4;
    function heights() {
      const L = lane(cur), narrow = root.clientWidth < 760, wi = cvIn.clientWidth - 16, wo = cvOut.clientWidth - 16;
      const one = (m, w) => isCtx(m) ? w * CXR + 12 : m === 'fmri' ? Math.min(w * 530 / 680, narrow ? 300 : 320) : (narrow ? 150 : 220);
      const tm = L.tgt === 'fmri' ? 2 * Math.min(wo * 530 / 680, narrow ? 250 : 232) + 18 : isCtx(L.tgt) ? 2 * one(L.tgt, wo) + 18 : (narrow ? 210 : 240);
      const ho = 22 + tm + (L.tT ? TR + 14 : 4), hi0 = 20 + one(L.src, wi) + (L.sT ? 108 : 6);
      return { ho: Math.round(ho), hi: Math.round(hi0), tm: tm, sm: one(L.src, wi) };
    }
    function layout() {
      root.classList.toggle('narrow', root.clientWidth < 760);
      const H = heights(); cvOut.style.height = H.ho + 'px'; cvIn.style.height = H.hi + 'px';
    }
    const NAMES = D.layout.names;
    function chName(L, ch) {
      if (isCtx(L.tgt)) return NAMES[L.tgt][ch].replace(/-\d+$/, '');
      const K = D.layout.arr_kind[ch]; return ({ 2: 'V1', 3: 'V4', 4: 'IT' })[K] + ' · ' + (L.pick[img].ch[0] === ch ? 'a' : 'b');
    }
    function draw() {
      const L = lane(cur), p = L.pick[img], k = performance.now() - born, grow = STILL ? 1 : ease(k / 450);
      // source
      let [c, w, h] = fit(cvIn); const th = L.sT ? 80 : 0, mh = heights().sm;     // the map at the top, its time courses right below
      legend(c, L.src, w - 8, 2);
      paint(c, L, L.src, 'S', 8, 18, w - 16, mh, null, ACC[L.src]);
      if (L.sT) {
        const y0 = 18 + mh + 22, nC = L.sC, stepC = Math.max(1, Math.floor(nC / 48));
        axis(c, 8, y0, w - 16, th - 8, L.ws, tms);
        for (let ch = 0; ch < nC; ch += stepC) line(c, t => at(L.S, img, nC, L.sT, L.ws, ch, t * L.ws), Math.min(L.sT * 2, 120), 8, y0, w - 16, th - 8, 'rgba(' + hex(ACC[L.src]).join(',') + ',.22)', 1);
        c.fillStyle = '#7a7e8d'; c.font = '10px Arial'; c.fillText('every channel', 8, y0 - 6);
      }
      // target: the translation and the recording, then the time courses of two channels
      [c, w, h] = fit(cvOut); const H = heights(), tm = H.tm, gap = 14, half = (w - 16 - gap) / 2, marks = p ? p.ch : null;
      const side = false, rh = (tm - 18) / 2;
      const R1 = side ? [8, 22, half, tm] : [8, 22, w - 16, rh], R2 = side ? [8 + half + gap, 22, half, tm] : [8, 22 + rh + 18, w - 16, rh];
      legend(c, L.tgt, w - 8, 2);
      c.save(); c.globalAlpha = grow; paint(c, L, L.tgt, 'P', R1[0], R1[1], R1[2], R1[3], marks, ACC[L.tgt]); c.restore();
      paint(c, L, L.tgt, 'M', R2[0], R2[1], R2[2], R2[3], marks, '#15161c');
      c.font = '700 12px ' + FONT;
      if (!side) { c.fillStyle = ACC[L.tgt]; c.fillText('NeuroPlato', 8, R1[1] - 6); c.fillStyle = '#474a58'; c.fillText('Recorded', 8, R2[1] - 6); }
      else { c.textAlign = 'center'; c.fillStyle = ACC[L.tgt]; c.fillText('NeuroPlato', R1[0] + half / 2, 14); c.fillStyle = '#474a58'; c.fillText('Recorded', R2[0] + half / 2, 14); c.textAlign = 'left'; }
      if (L.tT && p) {
        const y0 = 22 + tm + 14, hh = (TR - 30) / 2, x0 = isCtx(L.tgt) ? 46 : 40;
        p.ch.forEach((ch, j) => {
          const yy = y0 + j * (hh + 14);
          axis(c, x0, yy, w - x0 - 8, hh, L.wt, tms); c.fillStyle = '#474a58'; c.font = '600 10.5px ' + FONT; c.fillText(chName(L, ch), 8, yy + hh / 2 + 4);
          line(c, t => at(L.M, img, L.tC, L.tT, L.wt, ch, t * L.wt), L.tT * 3, x0, yy, w - x0 - 8, hh, 'rgba(21,22,28,.45)', 1.6);
          c.save(); c.beginPath(); c.rect(x0, yy - 10, (w - x0 - 8) * grow, hh + 20); c.clip();
          line(c, t => at(L.P, img, L.tC, L.tT, L.wt, ch, t * L.wt), L.tT * 3, x0, yy, w - x0 - 8, hh, ACC[L.tgt], 2.2); c.restore();
        });
      }
      const wmax = W(); if (wmax) { const tv = Math.round(Math.min(tms, wmax)); range.value = String(tv); clock.textContent = tv + ' ms'; range.setAttribute('aria-valuetext', tv + ' ms after image onset'); }
    }
    // ------------------------------------------------------------------ time
    function loop(now) {
      raf = 0; if (!visible || document.hidden) { last = 0; return; }
      const w = W(), dt = last ? Math.min(now - last, 60) : 0; last = now;
      const pk = isCtx(lane(cur).src) || isCtx(lane(cur).tgt) ? peakMs() : -1;
      if (land && pk >= 0) { land = false; if (playing) { tms = pk; held = 1; hold0 = 1800; } }    // a new image starts at its strongest response
      if (playing && w && !dragging) {
        if (hold0 > 0) hold0 -= dt;
        else { const old = tms; tms += dt * w / 4200; if (tms > w * 1.12) { tms = 0; held = 0; } else if (!held && pk >= 0 && old <= pk && tms >= pk) { tms = pk; held = 1; hold0 = 1400; } }
      }
      draw();
      if ((playing && w) || now - born < 500) raf = requestAnimationFrame(loop); else last = 0;
    }
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };
    function setPlay(on) {
      playing = on; play.setAttribute('aria-label', on ? 'Pause' : 'Play'); play.setAttribute('aria-pressed', String(on));
      play.innerHTML = on ? '<svg viewBox="0 0 20 20"><path d="M6 4v12M14 4v12"/></svg>' : '<svg viewBox="0 0 20 20"><path d="M6 4l10 6-10 6z"/></svg>';
      kick();
    }
    all('.tr-face button').forEach(b => b.addEventListener('click', () => { face = b.dataset.face; all('.tr-face button').forEach(o => o.setAttribute('aria-pressed', String(o === b))); draw(); }));
    play.addEventListener('click', () => { hold0 = 0; setPlay(!playing); });
    range.addEventListener('input', () => { land = false; hold0 = 0; tms = +range.value; setPlay(false); draw(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(en => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(root); else visible = true;
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); draw(); }, 120); });
    bar(); thumbs(); setPlay(!STILL); fresh(); root.classList.add('ready');
  }
  // the top bar marks the section in view
  (function () {
    var links = $$('.top nav a'), map = {}; links.forEach(function (x) { map[x.getAttribute('href').slice(1)] = x; });
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { var cur = map[e.target.id] || null; links.forEach(function (x) { x.classList.toggle('on', x === cur); }); } });   // a section without a link (first screen, close-up) marks none
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach(function (sec) { io.observe(sec); });
  })();
  var forms = $('#forms');
  if (forms) get('assets/demo/shadows.js', 'shadows').then(function (d) { Forms(forms, d); }).catch(function (e) { forms.classList.add('failed'); console.error(e); });

  var stage = $('#stage');
  if (stage) Promise.all([get('assets/demo/stage.js', 'stage'), get('assets/demo/cortex.js', 'cortex').catch(function () { return null; })]).then(function (r) {
    var d = r[0], c = r[1], ok = false;
    try { var g0 = document.createElement('canvas').getContext('webgl'); ok = !!g0 && (!(c && (c.mesh.nf > 65535 || c.mesh.grid)) || !!g0.getExtension('OES_element_index_uint')); } catch (e) { ok = false; }
    if (c && ok) { d.mesh = c.mesh; c.order.forEach(function (m) { d.mods[m] = c.mods[m]; }); d.order = c.order.concat(d.order.filter(function (m) { return c.order.indexOf(m) < 0; })); }   // human recordings on the cortex come first; without WebGL, EEG and MEG are left out and fMRI is drawn as voxels
    Stage(stage, d); stage.classList.add('ready');
  }).catch(function (e) { stage.classList.add('failed'); console.error(e); });
  var tbox = $('#translate');
  if (tbox) {
    var tload = function () {   // the first lane (MEG -> fMRI), the cortex mesh and the first image's source estimates load alongside
      var k0 = 'meg2fmri', mesh = get('assets/demo/encoding/cortex3d.js', 'enc-cortex3d'), src0 = get('assets/demo/translate/src_' + k0 + '_0.js', 'tr-src-' + k0 + '-0');
      mesh.catch(function () {}); src0.catch(function () {});
      Promise.all([get('assets/demo/translate.js', 'translate'), get('assets/demo/translate/lane_' + k0 + '.js', 'tr-lane-' + k0)]).then(function (r) {
        Object.assign(r[0].lanes[k0], r[1]); Translate(tbox, r[0]);
      }).catch(function (e) { tbox.classList.add('failed'); console.error(e); });
    };
    if ('IntersectionObserver' in window) { var tio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { tio.disconnect(); tload(); } }, { rootMargin: '900px 0px' }); tio.observe(tbox); } else tload();
  }
  var mbox = $('#mousebox'); if (mbox) get('assets/demo/mouse/mouse.js', 'mouse').then(function (d) { Mouse(mbox, d); }).catch(function (e) { console.error(e); });
  get('assets/demo/explorer.js', 'explorer').then(function (d) { var w = $('#wall'), x = $('#explorer'); if (w) Wall(w, d); if (x) { Explorer(x, d); x.classList.add('ready'); } }).catch(function (e) { console.error(e); });
})();
