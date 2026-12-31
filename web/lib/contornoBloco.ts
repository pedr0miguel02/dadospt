/** Prepara o contorno de uma região (as formas de lib/mapaNuts.ts) para se tornar um bloco: menos pontos e curvas suaves. */
export type Ponto = [number, number];

/** Os polígonos de um caminho «M…L…z», do maior para o mais pequeno. */
export function poligonos(d: string): Ponto[][] {
  return d.split("M").filter(Boolean).map((p) => p.replace(/z/gi, "").split("L").map((q) => q.split(",").map(Number) as Ponto)).filter((p) => p.length > 3 && p.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
}
export function area(p: Ponto[]): number { let s = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; s += a * d - c * b; } return s / 2; }

/** Douglas-Peucker num contorno fechado. */
export function simplificar(p: Ponto[], tol: number): Ponto[] {
  const n = p.length; let longe = 0, m = 0;
  for (let i = 1; i < n; i++) { const q = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (q > m) { m = q; longe = i; } }
  const linha = (l: Ponto[]): Ponto[] => {
    const [a, b] = [l[0], l[l.length - 1]], c = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let k = 0, d = 0;
    for (let i = 1; i < l.length - 1; i++) { const q = Math.abs((b[0] - a[0]) * (a[1] - l[i][1]) - (a[0] - l[i][0]) * (b[1] - a[1])) / c; if (q > d) { d = q; k = i; } }
    return d <= tol ? [a, b] : [...linha(l.slice(0, k + 1)).slice(0, -1), ...linha(l.slice(k))];
  };
  return [...linha(p.slice(0, longe + 1)).slice(0, -1), ...linha([...p.slice(longe), p[0]]).slice(0, -1)];
}
/** Corta os cantos (Chaikin): duas voltas chegam para uma linha macia. */
export function amaciar(p: Ponto[], voltas = 2): Ponto[] {
  let q = p;
  for (let v = 0; v < voltas; v++) q = q.flatMap(([x, y], i) => { const [a, b] = q[(i + 1) % q.length]; return [[x * 0.75 + a * 0.25, y * 0.75 + b * 0.25], [x * 0.25 + a * 0.75, y * 0.25 + b * 0.75]] as Ponto[]; });
  return q;
}
/** O centro de massa de um polígono. */
export function centro(p: Ponto[]): Ponto {
  let x = 0, y = 0; const a = area(p);
  for (let i = 0; i < p.length; i++) { const [q, r] = p[i], [t, u] = p[(i + 1) % p.length], c = q * u - t * r; x += (q + t) * c; y += (r + u) * c; }
  return [x / (6 * a), y / (6 * a)];
}
