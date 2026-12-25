/** Círculos encostados uns aos outros, do maior para o menor, à volta do centro: cada um fica no lugar livre mais perto do meio. */
export interface Bolha { x: number; y: number; r: number }
export function arrumar(raios: number[], folga = 1.2): Bolha[] {
  const feitas: Bolha[] = [];
  for (const r of raios) {
    if (!feitas.length) { feitas.push({ x: 0, y: 0, r }); continue; }
    if (feitas.length === 1) { const d = feitas[0].r + r + folga, p = (r * r) / (r * r + feitas[0].r ** 2); feitas[0].x = -d * p; feitas.push({ x: d * (1 - p), y: 0, r }); continue; } // o par maior fica com o centro de gravidade no meio
    let melhor: Bolha | null = null, dist = Infinity;
    for (let i = 0; i < feitas.length; i++) for (let j = 0; j < i; j++) {
      const a = feitas[i], b = feitas[j], ra = a.r + r + folga, rb = b.r + r + folga, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > ra + rb || d < 1e-6) continue;
      const t = (ra * ra - rb * rb + d * d) / (2 * d), h2 = ra * ra - t * t; if (h2 < 0) continue; const h = Math.sqrt(h2);
      for (const s of [1, -1]) { const x = a.x + (dx * t) / d + (s * dy * h) / d, y = a.y + (dy * t) / d - (s * dx * h) / d, q = Math.hypot(x, y) + r * 0.8; if (q >= dist) continue; if (feitas.every((f) => Math.hypot(f.x - x, f.y - y) >= f.r + r + folga - 1e-6)) { dist = q; melhor = { x, y, r }; } }
    }
    feitas.push(melhor ?? { x: 0, y: 0, r });
  }
  // Centra o conjunto pelo peso dos círculos
  const m = feitas.reduce((s, f) => s + f.r * f.r, 0), cx = feitas.reduce((s, f) => s + f.x * f.r * f.r, 0) / m, cy = feitas.reduce((s, f) => s + f.y * f.r * f.r, 0) / m;
  return feitas.map((f) => ({ x: f.x - cx, y: f.y - cy, r: f.r }));
}
