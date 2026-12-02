// Living sky: a nebula band, space dust and stars, generated in the browser.
// The same seed draws the same sky every time. It stays still when the
// visitor asks for reduced motion and pauses when the tab is hidden.
const canvas = document.getElementById('sky');
if (canvas && canvas.getContext) {
  const ctx = canvas.getContext('2d');
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dpr = 1, base = null, twinkling = [], raf = 0, last = 0;

  const rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (r) => (r() + r() + r() + r() - 2) / 2;
  const bandY = (u, h) => h * (0.78 - 0.56 * u);
  const blob = (g2, x, y, rad, rgb, a) => {
    const g = g2.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    g2.fillStyle = g;
    g2.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Some embedded or hidden views report a size of 0; never draw into an empty canvas.
    W = Math.max(window.innerWidth || document.documentElement.clientWidth, 320);
    H = Math.max(window.innerHeight || document.documentElement.clientHeight, 480);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const r = rng(1976);

    // Nebula at quarter resolution; scaling it up gives the natural softness.
    const neb = document.createElement('canvas');
    neb.width = Math.ceil(W * 0.25); neb.height = Math.ceil(H * 0.25);
    const n = neb.getContext('2d'), nw = neb.width, nh = neb.height, nM = Math.max(nw, nh);
    n.fillStyle = '#0C1628'; n.fillRect(0, 0, nw, nh);
    n.globalCompositeOperation = 'lighter';
    const cols = ['46,86,150', '40,116,146', '96,74,138', '132,86,84'];
    const wts = [0.44, 0.3, 0.18, 0.08];
    for (let i = 0; i < 80; i++) {
      const u = r(), x = nw * (-0.1 + 1.2 * u), y = bandY(u, nh) + gauss(r) * nh * 0.2;
      let k = r(), ci = 0, acc = 0;
      for (ci = 0; ci < 3; ci++) { acc += wts[ci]; if (k < acc) break; }
      blob(n, x, y, (0.06 + r() * 0.22) * nM, cols[ci], 0.04 + r() * 0.07);
    }
    n.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 46; i++) {
      const u = r();
      blob(n, nw * (-0.1 + 1.2 * u), bandY(u, nh) + gauss(r) * nh * 0.07, (0.025 + r() * 0.07) * nM, '7,13,25', 0.28 + r() * 0.2);
    }

    // Bake nebula, dust and still stars into one image.
    base = document.createElement('canvas');
    base.width = canvas.width; base.height = canvas.height;
    const b = base.getContext('2d');
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
    b.drawImage(neb, 0, 0, base.width, base.height);
    b.scale(dpr, dpr);
    const small = W < 700;
    const dust = Math.round((W * H) / (small ? 1100 : 700));
    for (let i = 0; i < dust; i++) {
      const u = r();
      b.fillStyle = `rgba(220,228,245,${0.03 + r() * 0.09})`;
      b.fillRect(W * u, bandY(u, H) + gauss(r) * H * 0.13, 0.8, 0.8);
    }
    twinkling = [];
    const count = Math.round((W * H) / (small ? 2200 : 1500));
    for (let i = 0; i < count; i++) {
      let x, y;
      if (r() < 0.5) { const u = r(); x = W * u; y = bandY(u, H) + gauss(r) * H * 0.18; }
      else { x = r() * W; y = r() * H; }
      const big = r() < 0.025, size = big ? 1.1 + r() * 1.1 : 0.35 + r() * 0.75, t = r();
      const col = t < 0.7 ? '236,239,245' : t < 0.88 ? '190,210,255' : '242,218,168';
      const a = big ? 0.95 : 0.22 + r() * 0.55;
      const star = { x, y, s: size, c: col, a, ph: r() * 6.283, sp: 0.35 + r() * 0.8 };
      if (big) blob(b, x, y, size * 5, col, 0.18);
      if (r() < 0.16 || big) twinkling.push(star);
      else { b.fillStyle = `rgba(${col},${a})`; b.beginPath(); b.arc(x, y, size, 0, 6.283); b.fill(); }
    }
  }

  function draw(ts) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (ts || 0) / 1000;
    for (const s of twinkling) {
      const f = mq.matches ? 1 : 0.65 + 0.35 * Math.sin(t * s.sp + s.ph);
      ctx.fillStyle = `rgba(${s.c},${s.a * f})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 6.283); ctx.fill();
    }
  }
  function loop(ts) { raf = requestAnimationFrame(loop); if (ts - last < 40) return; last = ts; draw(ts); }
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
