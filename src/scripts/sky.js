// Living sky: nebulae, space dust, stars and three slowly turning planets,
// generated in the browser from one seed, so every visit shows the same sky.
// The chaos follows a few rules: one light source for everything, planet
// sizes in golden ratio, and the planets resting on a single arc.
// It stays still for reduced motion and pauses when the tab is hidden.
const canvas = document.getElementById('sky');
if (canvas && canvas.getContext) {
  const ctx = canvas.getContext('2d');
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const PHI = 1.6180339887, TAU = Math.PI * 2;
  let W = 0, H = 0, dpr = 1, base = null, twinkling = [], planets = [], visitors = null;
  let raf = 0, lastStars = -1e9, lastPlanets = -1e9;

  const rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const gauss = (r) => (r() + r() + r() + r() - 2) / 2;
  const bandY = (u, h) => h * (0.78 - 0.56 * u);
  // The single light of the scene, from the upper left, toward the viewer.
  const L = (() => { const x = -0.5, y = -0.38, z = 0.78, m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; })();

  // Fractal value noise: the same structure gas, clouds and dust form in nature.
  function makeFbm(r) {
    const p = new Uint8Array(512), v = new Float32Array(256);
    for (let i = 0; i < 256; i++) { p[i] = i; v[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const s = p[i]; p[i] = p[j]; p[j] = s; }
    for (let i = 0; i < 256; i++) p[i + 256] = p[i];
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
      const a = v[p[p[X] + Y]], b = v[p[p[X + 1] + Y]], c = v[p[p[X] + Y + 1]], d = v[p[p[X + 1] + Y + 1]];
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    };
    return (x, y, oct) => {
      let s = 0, amp = 0.5, f = 1, tot = 0;
      for (let i = 0; i < oct; i++) { s += amp * noise(x * f, y * f); tot += amp; f *= 2.02; amp *= 0.5; }
      return s / tot;
    };
  }

  // Nebulae: one long band across the sky plus three clouds of other colors,
  // all shaped by the same warped noise so they read as one sky.
  const CLOUDS = [
    [0.84, 0.18, 0.22, 104, 84, 178], // violet, upper right
    [0.08, 0.86, 0.2, 168, 92, 120],  // dusky rose, lower left
    [0.46, 0.5, 0.3, 44, 136, 160],   // teal heart of the band
  ];
  function paintNebula(fbm, nw, nh) {
    const c = document.createElement('canvas'); c.width = nw; c.height = nh;
    const g = c.getContext('2d'), img = g.createImageData(nw, nh), d = img.data;
    const k = 3.2 / nh, aspect = nw / nh;
    let i = 0;
    for (let py = 0; py < nh; py++) {
      const vy = py / nh, y = py * k;
      for (let px = 0; px < nw; px++, i += 4) {
        const u = px / nw, x = px * k;
        const qx = fbm(x * 0.6 + 1.7, y * 0.6 + 9.2, 3), qy = fbm(x * 0.6 + 8.3, y * 0.6 + 2.8, 3);
        const dens = smooth(0.36, 0.84, fbm(x + 2.4 * qx, y + 2.4 * qy, 5));
        const db = (vy - (0.78 - 0.56 * u)) / 0.18, band = Math.exp(-0.5 * db * db);
        const tq = smooth(0.35, 0.7, qy);
        let R = band * (54 - 12 * tq), G = band * (96 + 34 * tq), B = band * (176 - 22 * tq);
        for (let j = 0; j < 3; j++) {
          const cl = CLOUDS[j], dx = (u - cl[0]) * aspect, dy = vy - cl[1];
          const m = Math.exp(-(dx * dx + dy * dy) / (2 * cl[2] * cl[2])) * 0.8;
          R += m * cl[3]; G += m * cl[4]; B += m * cl[5];
        }
        const lane = smooth(0.8, 0.96, 1 - Math.abs(fbm(x * 1.5 + 3.1, y * 1.5 + 5.3, 4) * 2 - 1)) * band;
        const keep = (1 - 0.8 * lane) * dens;
        const core = dens * dens * dens * band * 60;
        const vig = 1 - 0.28 * smooth(0.4, 1.05, Math.hypot(u - 0.55, vy - 0.5) * 1.4);
        d[i] = (12 + (R * 0.85 + core * 0.8) * keep) * vig;
        d[i + 1] = (22 + (G * 0.85 + core * 0.9) * keep) * vig;
        d[i + 2] = (40 + (B * 0.85 + core) * keep) * vig;
        d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Planet surface as a seamless map (longitude wraps around).
  function planetTexture(spec, fbm, tw, th) {
    const tex = new Uint8ClampedArray(tw * th * 3), pal = spec.pal, P = 5;
    const wrap = (s, y, oct, off) => fbm(s * P + off, y, oct) * (1 - s) + fbm((s - 1) * P + off, y, oct) * s;
    for (let v = 0; v < th; v++) {
      const lat = (v / th - 0.5) * Math.PI, y = (v / th) * 6;
      for (let uu = 0; uu < tw; uu++) {
        const s = uu / tw;
        let t;
        if (spec.type === 'gas') {
          const turb = wrap(s, y * 2.4, 4, 3.3);
          t = (0.5 + 0.5 * Math.sin(lat * spec.bands + turb * 5)) * 0.78 + wrap(s, y * 9, 3, 11) * 0.22;
          if (spec.storm) {
            let ds = s - 0.62; ds -= Math.round(ds);
            const e = (ds * TAU / 0.24) ** 2 + ((lat - 0.34) / 0.085) ** 2;
            if (e < 1) t += (1 - e) * (1 - e) * 0.55 * (0.7 + 0.3 * Math.sin(e * 9));
          }
        } else {
          t = smooth(0.22, 0.82, wrap(s, y * 1.4, 5, 7.7));
        }
        const f = clamp(t) * (pal.length - 1), i0 = Math.min(pal.length - 2, f | 0), fr = f - i0;
        const a = pal[i0], b = pal[i0 + 1], o = (v * tw + uu) * 3;
        tex[o] = a[0] + (b[0] - a[0]) * fr;
        tex[o + 1] = a[1] + (b[1] - a[1]) * fr;
        tex[o + 2] = a[2] + (b[2] - a[2]) * fr;
      }
    }
    return tex;
  }

  // Precompute, for every visible pixel of the disk, where it reads the map
  // and how much light it gets. Turning the planet then only shifts the map.
  function makePlanet(spec, fbm) {
    const q = Math.min(dpr, 1.25), rp = spec.r * q, S = Math.ceil(rp * 2) + 2;
    const th = Math.min(384, Math.max(64, Math.ceil(rp * 1.1))), tw = th * 2;
    const tex = planetTexture(spec, fbm, tw, th);
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const pc = cv.getContext('2d'), img = pc.createImageData(S, S);
    const ox = spec.x - S / 2 / q, oy = spec.y - S / 2 / q;
    const ct = Math.cos(spec.tilt), st = Math.sin(spec.tilt);
    const idx = [], uA = [], vA = [], sh = [], ar = [], ag = [], ab = [], al = [];
    for (let j = 0; j < S; j++) {
      const sy = oy + j / q; if (sy < -2 || sy > H + 2) continue;
      for (let i = 0; i < S; i++) {
        const sx = ox + i / q; if (sx < -2 || sx > W + 2) continue;
        const x = (i + 0.5 - S / 2) / rp, y = (j + 0.5 - S / 2) / rp, d2 = x * x + y * y;
        const alpha = clamp(rp - Math.sqrt(d2) * rp + 0.5); if (alpha <= 0) continue;
        const nz = Math.sqrt(Math.max(0, 1 - d2));
        const xr = x * ct + y * st, yr = -x * st + y * ct;
        const lat = Math.asin(clamp(yr, -1, 1)), lon = Math.atan2(xr, nz);
        // Soft terminator: light wraps a little past the edge of day, like a real atmosphere.
        const diff = smooth(-0.12, 0.85, x * L[0] + y * L[1] + nz * L[2]);
        const lit = diff * (0.6 + 0.4 * Math.sqrt(nz));
        const rim = Math.pow(1 - nz, 2.2) * (0.3 + diff) * spec.atmo;
        idx.push((j * S + i) * 4);
        uA.push((lon / TAU + 0.5) * tw);
        vA.push(clamp((lat / Math.PI + 0.5) * (th - 1), 0, th - 1.001));
        sh.push((0.09 + 0.91 * lit) * spec.dim);
        ar.push(9 * (1 - diff) + rim * spec.glow[0]);
        ag.push(16 * (1 - diff) + rim * spec.glow[1]);
        ab.push(32 * (1 - diff) + rim * spec.glow[2]);
        al.push(alpha * 255);
      }
    }
    const p = {
      ...spec, q, S, ox, oy, cv, pc, img, d: img.data, tex, tw, th, n: idx.length,
      idx: Int32Array.from(idx), u: Float32Array.from(uA), v: Float32Array.from(vA), s: Float32Array.from(sh),
      ar: Float32Array.from(ar), ag: Float32Array.from(ag), ab: Float32Array.from(ab), al: Uint8Array.from(al),
    };
    if (spec.ring) { p.back = makeRing(p, true); p.front = makeRing(p, false); }
    return p;
  }

  function renderPlanet(p, t) {
    const { tex, tw, d, n } = p, off = ((t / p.period) % 1) * tw;
    for (let k = 0; k < n; k++) {
      let u = p.u[k] + off; if (u >= tw) u -= tw;
      const u0 = u | 0, fu = u - u0, u1 = u0 + 1 === tw ? 0 : u0 + 1;
      const v = p.v[k], v0 = v | 0, fv = v - v0, r0 = v0 * tw, r1 = r0 + tw;
      const a = (r0 + u0) * 3, b = (r0 + u1) * 3, c = (r1 + u0) * 3, e = (r1 + u1) * 3;
      const s = p.s[k], o = p.idx[k];
      let top = tex[a] + (tex[b] - tex[a]) * fu, bot = tex[c] + (tex[e] - tex[c]) * fu;
      d[o] = (top + (bot - top) * fv) * s + p.ar[k];
      top = tex[a + 1] + (tex[b + 1] - tex[a + 1]) * fu; bot = tex[c + 1] + (tex[e + 1] - tex[c + 1]) * fu;
      d[o + 1] = (top + (bot - top) * fv) * s + p.ag[k];
      top = tex[a + 2] + (tex[b + 2] - tex[a + 2]) * fu; bot = tex[c + 2] + (tex[e + 2] - tex[c + 2]) * fu;
      d[o + 2] = (top + (bot - top) * fv) * s + p.ab[k];
      d[o + 3] = p.al[k];
    }
    p.pc.putImageData(p.img, 0, 0);
  }

  // Thin ring with a gap, split into the half behind the planet and the half in front.
  function makeRing(p, back) {
    const R = p.r * 1.95, inner = p.r * 1.32, q = p.q, S = Math.ceil(R * 2 * q) + 4;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    g.translate(S / 2, S / 2); g.scale(q, q); g.rotate(p.tilt);
    g.beginPath();
    if (back) g.rect(-R - 2, -R - 2, 2 * R + 4, R + 2); else g.rect(-R - 2, 0, 2 * R + 4, R + 2);
    g.clip();
    g.scale(1, 0.24);
    for (let rr = inner; rr < R; rr += 0.7) {
      const f = (rr - inner) / (R - inner);
      let a = (0.08 + 0.26 * Math.sin(f * Math.PI)) * (0.75 + 0.25 * Math.sin(f * 47) * Math.sin(f * 13));
      if (f > 0.6 && f < 0.66) a *= 0.12;
      g.strokeStyle = `rgba(222,204,166,${(back ? 0.75 : 1) * a})`;
      g.lineWidth = 1;
      g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke();
    }
    return { c, x: p.x - S / 2 / q, y: p.y - S / 2 / q, w: S / q };
  }

  // Two small visitors drawn as vectors, lit by the same light as the planets.
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const seg = (g, x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const limb = (g, x1, y1, x2, y2, w, style) => { g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round'; seg(g, x1, y1, x2, y2); };

  // A small astronaut floating in the empty left margin, waving at the reader.
  // The visor is a mirror of space: no face, only reflections.
  function drawAstronaut(g, o, t) {
    g.save();
    g.translate(o.x, o.y + Math.sin(t * 0.6) * o.u * 0.2);
    g.rotate(0.14 + 0.07 * Math.sin(t * 0.37));
    g.scale(o.u, o.u);
    const suit = g.createLinearGradient(-0.7, -1.4, 0.7, 1.1);
    suit.addColorStop(0, '#f2f4f8'); suit.addColorStop(1, '#8c95a7');
    g.fillStyle = '#727b8d'; rrect(g, -0.6, -0.8, 1.2, 1.22, 0.2); g.fill();          // backpack
    limb(g, -0.2, 0.3, -0.34, 1.0, 0.36, suit); limb(g, 0.2, 0.3, 0.4, 0.94, 0.36, suit); // legs
    limb(g, -0.35, 1.02, -0.37, 1.1, 0.4, '#5f6779'); limb(g, 0.41, 0.97, 0.45, 1.05, 0.4, '#5f6779'); // boots
    limb(g, 0.42, -0.36, 0.68, 0.18, 0.27, suit); g.fillStyle = '#c4c9d4'; disc(g, 0.7, 0.24, 0.17); // resting arm
    g.fillStyle = suit; rrect(g, -0.47, -0.6, 0.94, 1.08, 0.28); g.fill();             // torso
    g.fillStyle = 'rgba(34,46,72,0.9)'; rrect(g, -0.21, -0.25, 0.42, 0.3, 0.06); g.fill(); // chest panel
    g.fillStyle = '#E3C16F'; disc(g, -0.1, -0.1, 0.045);
    g.fillStyle = '#86b6e6'; disc(g, 0.02, -0.1, 0.045);
    g.fillStyle = '#e07f6d'; disc(g, 0.13, -0.1, 0.045);
    g.save();                                                                            // waving arm
    g.translate(-0.42, -0.4); g.rotate(-0.55 + 0.4 * Math.sin(t * 3));
    limb(g, 0, 0, 0, -0.62, 0.27, suit); g.fillStyle = '#d4d8e0'; disc(g, 0, -0.72, 0.18);
    g.restore();
    const shell = g.createRadialGradient(-0.2, -1.17, 0.04, 0, -0.95, 0.56);             // helmet
    shell.addColorStop(0, '#ffffff'); shell.addColorStop(1, '#949db0');
    g.fillStyle = shell; disc(g, 0, -0.95, 0.5);
    const visor = g.createLinearGradient(-0.3, -1.2, 0.32, -0.68);
    visor.addColorStop(0, '#2a4c7e'); visor.addColorStop(0.5, '#0a1430'); visor.addColorStop(1, '#6a5126');
    g.fillStyle = visor; g.beginPath(); g.ellipse(0.05, -0.93, 0.35, 0.28, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(227,193,111,0.95)'; g.lineWidth = 0.05; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.05;
    g.beginPath(); g.ellipse(0.05, -0.93, 0.26, 0.2, 0, Math.PI * 1.08, Math.PI * 1.45); g.stroke();
    g.fillStyle = 'rgba(140,200,220,0.35)'; g.beginPath(); g.ellipse(0.16, -0.84, 0.12, 0.06, -0.5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)'; disc(g, 0.22, -1.04, 0.035);
    g.restore();
  }

  // A deep-space probe in the spirit of the Voyagers: big dish, gold-foil body,
  // a very long magnetometer boom, power generators and a science platform.
  function drawProbe(g, o, t) {
    g.save();
    g.translate(o.x + Math.sin(t * 0.031) * o.u * 0.4, o.y + Math.cos(t * 0.027) * o.u * 0.25);
    g.rotate(-0.42 + 0.14 * Math.sin(t * 0.045));
    g.scale(o.u, o.u);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(200,206,218,0.7)'; g.lineWidth = 0.035; seg(g, 0.3, 0.62, 3.5, 1.55); // magnetometer
    for (let k = 1; k < 10; k++) { const x = 0.3 + 3.2 * k / 10, y = 0.62 + 0.93 * k / 10; seg(g, x - 0.03, y + 0.09, x + 0.03, y - 0.09); }
    g.strokeStyle = 'rgba(200,206,218,0.45)'; g.lineWidth = 0.025;                      // plasma antennas
    seg(g, -0.1, 0.72, -1.25, 2.45); seg(g, 0.1, 0.72, 0.85, 2.55);
    g.strokeStyle = '#9aa1ae'; g.lineWidth = 0.06; seg(g, -0.3, 0.6, -1.6, 1.22);        // generator boom
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(-0.98 - i * 0.24, 0.92 + i * 0.115); g.rotate(0.45);
      g.fillStyle = '#4b505d'; g.fillRect(-0.1, -0.08, 0.2, 0.16);
      g.strokeStyle = '#6d7382'; g.lineWidth = 0.025; seg(g, -0.1, -0.13, -0.1, 0.13); seg(g, 0.1, -0.13, 0.1, 0.13);
      g.restore();
    }
    g.strokeStyle = '#9aa1ae'; g.lineWidth = 0.06; seg(g, 0.32, 0.55, 1.45, 0.98);       // science boom
    g.fillStyle = '#8d94a2'; g.fillRect(1.32, 0.86, 0.32, 0.22);
    g.fillStyle = '#2c303a'; g.fillRect(1.56, 0.8, 0.16, 0.09); g.fillRect(1.6, 0.93, 0.12, 0.07);
    const foil = g.createLinearGradient(-0.4, 0.3, 0.4, 0.76);                           // gold-foil body
    foil.addColorStop(0, '#e3bf6a'); foil.addColorStop(0.5, '#a07a34'); foil.addColorStop(1, '#5e461c');
    g.fillStyle = foil; g.beginPath();
    g.moveTo(-0.42, 0.32); g.lineTo(0.42, 0.32); g.lineTo(0.38, 0.74); g.lineTo(-0.38, 0.74); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,44,16,0.6)'; g.lineWidth = 0.02;
    for (const x of [-0.2, 0, 0.2]) seg(g, x, 0.33, x * 0.95, 0.73);
    const dish = g.createRadialGradient(-0.35, -0.08, 0.05, 0, 0.06, 1.05);              // high-gain dish
    dish.addColorStop(0, '#ffffff'); dish.addColorStop(0.6, '#d6dae2'); dish.addColorStop(1, '#8a92a2');
    g.fillStyle = dish; g.beginPath(); g.ellipse(0, 0.08, 1, 0.38, 0, 0, TAU); g.fill();
    g.strokeStyle = '#b7bdc8'; g.lineWidth = 0.04; g.stroke();
    g.strokeStyle = 'rgba(110,118,135,0.45)'; g.lineWidth = 0.02;
    g.beginPath(); g.ellipse(0, 0.08, 0.55, 0.2, 0, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(205,210,220,0.85)'; g.lineWidth = 0.025;                       // feed struts
    seg(g, -0.62, 0.02, 0, -0.5); seg(g, 0.62, 0.02, 0, -0.5); seg(g, 0, 0.3, 0, -0.5);
    g.fillStyle = '#c9ced8'; disc(g, 0, -0.52, 0.06);
    g.restore();
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Some embedded or hidden views report a size of 0; never draw into an empty canvas.
    W = Math.max(window.innerWidth || document.documentElement.clientWidth, 320);
    H = Math.max(window.innerHeight || document.documentElement.clientHeight, 480);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const r = rng(1976), fbm = makeFbm(rng(2027));
    const small = W < 760;

    base = document.createElement('canvas');
    base.width = canvas.width; base.height = canvas.height;
    const b = base.getContext('2d');
    b.fillStyle = '#0C1628'; b.fillRect(0, 0, base.width, base.height);

    // Nebula at a third of the size, then enlarged with a soft blur: no visible pixels.
    const neb = paintNebula(fbm, Math.ceil(W / 3), Math.ceil(H / 3));
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
    b.filter = `blur(${(2.2 * dpr).toFixed(1)}px)`;
    b.drawImage(neb, 0, 0, base.width, base.height);
    b.filter = 'none';

    // A fine grain breaks color banding in the dark gradients.
    const tile = document.createElement('canvas'); tile.width = tile.height = 96;
    const tg = tile.getContext('2d'), ti = tg.createImageData(96, 96);
    for (let i = 0; i < ti.data.length; i += 4) {
      const v = r() < 0.5 ? 0 : 255;
      ti.data[i] = ti.data[i + 1] = ti.data[i + 2] = v; ti.data[i + 3] = r() * 8;
    }
    tg.putImageData(ti, 0, 0);
    b.fillStyle = b.createPattern(tile, 'repeat'); b.fillRect(0, 0, base.width, base.height);

    b.scale(dpr, dpr);
    const dust = Math.round((W * H) / (small ? 1100 : 700));
    for (let i = 0; i < dust; i++) {
      const u = r();
      b.fillStyle = `rgba(220,228,245,${0.03 + r() * 0.08})`;
      b.beginPath(); b.arc(W * u, bandY(u, H) + gauss(r) * H * 0.13, 0.45, 0, TAU); b.fill();
    }
    twinkling = [];
    const blob = (x, y, rad, rgb, a) => {
      const g = b.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
      b.fillStyle = g; b.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    };
    const count = Math.round((W * H) / (small ? 2200 : 1500));
    for (let i = 0; i < count; i++) {
      let x, y;
      if (r() < 0.5) { const u = r(); x = W * u; y = bandY(u, H) + gauss(r) * H * 0.18; }
      else { x = r() * W; y = r() * H; }
      const big = r() < 0.025, size = big ? 1.1 + r() * 1.1 : 0.35 + r() * 0.75, t = r();
      const col = t < 0.7 ? '236,239,245' : t < 0.88 ? '190,210,255' : '242,218,168';
      const a = big ? 0.95 : 0.22 + r() * 0.55;
      const star = { x, y, s: size, c: col, a, ph: r() * TAU, sp: 0.35 + r() * 0.8 };
      if (big) blob(x, y, size * 5, col, 0.18);
      if (r() < 0.16 || big) twinkling.push(star);
      else { b.fillStyle = `rgba(${col},${a})`; b.beginPath(); b.arc(x, y, size, 0, TAU); b.fill(); }
    }

    // Planets: a giant rising from the lower right corner like a horizon, and its
    // two companions on one orbit around it. Sizes step down by the golden ratio.
    const R1 = small ? Math.min(W * 0.55, H * 0.25) : Math.min(H * 0.42, W * 0.3);
    const gx = W + R1 * 0.12, gy = H + R1 * 0.38, orbit = R1 * 2.1;
    const onOrbit = (deg) => [gx + orbit * Math.cos(deg * Math.PI / 180), gy + orbit * Math.sin(deg * Math.PI / 180)];
    const [rx, ry] = onOrbit(small ? -107 : -112), [mx, my] = onOrbit(-138);
    const specs = [
      { x: gx, y: gy, r: R1, tilt: 0.16, period: 520, type: 'gas', bands: 13, storm: true, atmo: 0.9, dim: 0.72,
        pal: [[24, 44, 78], [38, 68, 106], [56, 92, 128], [84, 120, 152], [126, 154, 180]], glow: [96, 156, 216] },
      { x: rx, y: ry, r: R1 / PHI ** (small ? 4 : 3), tilt: -0.4, period: 360, type: 'gas', bands: 7, ring: true, atmo: 0.7, dim: small ? 0.7 : 0.86,
        pal: [[84, 70, 58], [124, 104, 82], [162, 140, 108], [194, 176, 144]], glow: [232, 204, 150] },
    ];
    if (!small) specs.push({ x: mx, y: my, r: R1 / PHI ** 5, tilt: 0, period: 700, type: 'rock', atmo: 0.25, dim: 0.8,
      pal: [[50, 48, 66], [86, 84, 104], [128, 126, 146], [166, 164, 180]], glow: [170, 170, 205] });
    for (const sp of specs) {
      const halo = b.createRadialGradient(sp.x, sp.y, sp.r * 0.96, sp.x, sp.y, sp.r * 1.4);
      halo.addColorStop(0, `rgba(${sp.glow.join(',')},${0.1 * sp.atmo})`);
      halo.addColorStop(1, `rgba(${sp.glow.join(',')},0)`);
      b.fillStyle = halo; b.fillRect(sp.x - sp.r * 1.5, sp.y - sp.r * 1.5, sp.r * 3, sp.r * 3);
    }
    planets = specs.map((sp) => makePlanet(sp, fbm));

    // The astronaut floats in the empty margin left of the text; the probe drifts
    // in the open space between the text and the planets.
    const leftGap = (W - Math.min(W, 1088)) / 2;
    visitors = {
      // On phones the text fills the width, so both move to the free gaps on the right.
      astro: small ? { x: W * 0.84, y: H * 0.79, u: 12 } : { x: leftGap > 120 ? leftGap * 0.5 : W * 0.07, y: H * 0.6, u: 26 },
      probe: small ? { x: W * 0.72, y: H * 0.2, u: 11 } : { x: W * 0.6, y: H * 0.78, u: 24 },
    };
    const now = performance.now() / 1000;
    for (const p of planets) renderPlanet(p, now);
  }

  function draw(ts) {
    const t = (ts || performance.now()) / 1000;
    if (!mq.matches && ts - lastPlanets >= 80) { lastPlanets = ts; for (const p of planets) renderPlanet(p, t); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const s of twinkling) {
      const f = mq.matches ? 1 : 0.65 + 0.35 * Math.sin(t * s.sp + s.ph);
      ctx.fillStyle = `rgba(${s.c},${s.a * f})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, TAU); ctx.fill();
    }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    for (const p of planets) {
      if (p.back) ctx.drawImage(p.back.c, p.back.x, p.back.y, p.back.w, p.back.w);
      ctx.drawImage(p.cv, p.ox, p.oy, p.S / p.q, p.S / p.q);
      if (p.front) ctx.drawImage(p.front.c, p.front.x, p.front.y, p.front.w, p.front.w);
    }
    const vt = mq.matches ? 2 : t;
    drawProbe(ctx, visitors.probe, vt);
    drawAstronaut(ctx, visitors.astro, vt);
  }
  function loop(ts) { raf = requestAnimationFrame(loop); if (ts - lastStars < 40) return; lastStars = ts; draw(ts); }
  function start() {
    cancelAnimationFrame(raf);
    if (mq.matches || document.hidden) draw(0);
    else raf = requestAnimationFrame(loop);
  }

  build(); start();
  let lw = W, lh = H, rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (window.innerWidth !== lw || Math.abs(window.innerHeight - lh) > 140) {
        lw = window.innerWidth; lh = window.innerHeight; build();
      }
      start();
    }, 150);
  });
  document.addEventListener('visibilitychange', start);
  mq.addEventListener?.('change', start);
}
