/* Draws Otohome's device (the ring, its grains, the trail, the ring record) as SVG strings.
   Same geometry as build_assets.py; the numbers come from device-data.js, which that script writes. */
(function () {
  const O = window.OTOHOME;
  const C = O.tokens.colour;
  const L = O.layout;
  const STROKE = O.tokens.ring.stroke_over_diameter;

  function ringPath(cx, cy, R, open) {
    const s = 2 * R * STROKE, r = R - s;
    if (!open) {
      return `M${cx - R},${cy} A${R},${R} 0 1 1 ${cx + R},${cy} A${R},${R} 0 1 1 ${cx - R},${cy} Z ` +
             `M${cx - r},${cy} A${r},${r} 0 1 0 ${cx + r},${cy} A${r},${r} 0 1 0 ${cx - r},${cy} Z`;
    }
    const g = R * O.tokens.ring.gap_over_diameter;
    const yo = cy - Math.sqrt(R * R - g * g), yi = cy - Math.sqrt(r * r - g * g);
    return `M${cx + g},${yo} A${R},${R} 0 1 1 ${cx - g},${yo} L${cx - g},${yi} A${r},${r} 0 1 0 ${cx + g},${yi} Z`;
  }

  function roundedPoly(pts, rad) {
    const n = pts.length;
    let d = "";
    const toward = (a, b, dist) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy), k = Math.min(dist, m / 2) / m;
      return [a[0] + dx * k, a[1] + dy * k];
    };
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const a = toward(p1, p0, rad), b = toward(p1, p2, rad);
      d += (i ? "L" : "M") + a[0].toFixed(2) + "," + a[1].toFixed(2) +
           " Q" + p1[0].toFixed(2) + "," + p1[1].toFixed(2) + " " + b[0].toFixed(2) + "," + b[1].toFixed(2) + " ";
    }
    return d + "Z";
  }

  function grainPath(cx, cy, len, rotDeg, variant) {
    const a = rotDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const pts = O.grainPolys[variant % O.grainPolys.length].map(([x, y]) =>
      [cx + (x * ca - y * sa) * len, cy + (x * sa + y * ca) * len]);
    return roundedPoly(pts, len * 0.07);
  }

  /* The ring with the first `count` grains of its pile. Returns SVG elements (no <svg> wrapper). */
  function device(cx, cy, R, o) {
    o = Object.assign({ count: 0, open: true, colour: C.calcein, opacity: 1, grainOpacity: 1,
                        gapDeg: O.tokens.ring.gap_deg_from_up }, o || {});
    const rIn = R * L.inner_radius_over_outer;
    const turn = o.open && o.gapDeg ? ` transform="rotate(${o.gapDeg} ${cx} ${cy})"` : "";
    let out = `<path d="${ringPath(cx, cy, R, o.open)}" fill="${o.colour}" fill-rule="evenodd" opacity="${o.opacity}"${turn}/>`;
    L.grains.slice(0, o.count).forEach(g => {
      out += `<path d="${grainPath(cx + g.x * rIn, cy - g.y * rIn, L.grain_length * rIn, g.rot_deg, g.variant)}" ` +
             `fill="${o.colour}" opacity="${o.grainOpacity}"/>`;
    });
    return out;
  }

  /* The way to the ring: n grains of one size, upright, evenly spaced from (x0, y0) toward (x1, y1).
     No ramp in size or brightness: that would read as depth or movement. */
  function trail(x0, y0, x1, y1, n, len, colour) {
    let out = "";
    for (let i = 1; i <= n; i++) {
      const t = (i - 0.35) / n;
      out += `<path d="${grainPath(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, len, 0, 0)}" fill="${colour || C.stone}"/>`;
    }
    return out;
  }

  /* The ring record: one whole ring per session, three a day, growing outward. Each position's quarter sits
     where its ring sat in the room (right ear: 1 lower right, 2 upper right, 3 upper left, 4 lower left). */
  const QUADRANT = { right: { 1: 1, 2: 0, 3: 3, 4: 2 }, left: { 1: 2, 2: 3, 3: 0, 4: 1 } };
  function record(days, size, o) {
    o = Object.assign({ ink: C.stone, dim: C.stone_dim, faint: C.smoke, drift: C.alizarin, side: "right", labels: true }, o || {});
    const cx = size / 2, cy = size / 2, ph1 = 0.9, ph2 = 2.3;
    const rad = (b, t) => b * (1 + 0.055 * Math.cos(t - ph1) + 0.03 * Math.cos(2 * t + ph2));
    const arc = (b, a0, a1, colour, w, dash) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = (a0 + (a1 - a0) * i / 24) * Math.PI / 180, r = rad(b, t);
        pts.push((cx + r * Math.sin(t)).toFixed(2) + "," + (cy - r * Math.cos(t)).toFixed(2));
      }
      return `<polyline points="${pts.join(" ")}" fill="none" stroke="${colour}" stroke-width="${w}" ` +
             `stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
    };
    const total = days.reduce((n, d) => n + d.length, 0);
    let out = "", base = size * 0.085, k = 0;
    days.forEach(day => {
      day.forEach(s => {
        k++;
        const latest = k === total, w = size * (latest ? 0.016 : 0.011), ink = latest ? o.ink : o.dim;
        [1, 2, 3, 4].forEach(pos => {
          const q = QUADRANT[o.side][pos], a0 = q * 90, a1 = (q + 1) * 90;
          if (!s.held[pos - 1]) out += arc(base, a0 + 5, a1 - 5, o.dim, w * 0.9, `${size * 0.002} ${size * 0.026}`);
          else if (s.drift === pos) {
            const mid = (a0 + a1) / 2;
            out += arc(base, a0 + 4, mid - 6, o.drift, w * 1.15) + arc(base, mid + 6, a1 - 4, o.drift, w * 1.15);
          } else out += arc(base, a0, a1, ink, w);
        });
        base += size * 0.034;
      });
      base += size * 0.014;
    });
    if (o.labels) {
      const lr = base + size * 0.02;
      [1, 2, 3, 4].forEach(pos => {
        const t = (QUADRANT[o.side][pos] * 90 + 45) * Math.PI / 180;
        out += `<text x="${(cx + lr * Math.sin(t)).toFixed(1)}" y="${(cy - lr * Math.cos(t) + size * 0.022).toFixed(1)}" ` +
               `text-anchor="middle" font-family="Lexend, sans-serif" font-size="${(size * 0.064).toFixed(1)}" ` +
               `font-weight="400" fill="${o.labelInk || o.dim}">${pos}</text>`;
      });
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Session record">${out}</svg>`;
  }

  window.OtoDraw = { ringPath, grainPath, device, trail, record, colour: C };
})();
