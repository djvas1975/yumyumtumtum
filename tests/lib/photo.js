// Made-up "photos" for the picture tests: a plate of colored food on a dark table, different for every seed, and easy to tell apart by color.
const COLORS = module.exports.COLORS = { red: [200, 52, 38], green: [70, 150, 48], yellow: [224, 176, 44], purple: [134, 64, 150], orange: [230, 120, 30], teal: [30, 140, 140] };
module.exports.photo = function (color, w, h, seed) { // raw RGB
  const c = COLORS[color], o = Buffer.alloc(w * h * 3); let s = (seed || 7) * 7919; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const B = Array.from({ length: 26 }, () => [rnd() * w, rnd() * h, (0.05 + rnd() * 0.12) * Math.min(w, h), 0.55 + rnd() * 0.75]), cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - cx, y - cy); let k = 0.78 + 0.22 * Math.sin(x / w * 9 + y / h * 5), p = d < R ? c.map(v => v * k) : [58 + 30 * Math.sin(y / 5), 40 + 18 * Math.sin(y / 5), 28]; // the food; the table
    for (const b of B) if (d < R && Math.hypot(x - b[0], y - b[1]) < b[2]) p = c.map((v, i) => v * b[3] + (i === 1 ? 12 : 0)); const n = (rnd() - 0.5) * 22, i = (y * w + x) * 3; for (let j = 0; j < 3; j++) o[i + j] = Math.max(0, Math.min(255, p[j] + n)); }
  return { w, h, data: o };
};
// which of the colors a picture is mostly made of, from its average color inside the plate: [r, g, b]
module.exports.nameOf = a => Object.keys(COLORS).map(k => { const c = COLORS[k], s = Math.hypot(...c), t = Math.hypot(...a) || 1; return [k, c.reduce((d, v, i) => d + Math.abs(v / s - a[i] / t), 0)]; }).sort((x, y) => x[1] - y[1])[0][0];
