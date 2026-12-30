/**
 * As silhuetas dos meios das Forças Armadas, em metros: o comprimento e a envergadura são os publicados por cada ramo; a forma é uma simplificação.
 * Aeronaves vistas de cima, com o nariz para cima; navios e viaturas vistos de lado, com a frente para a direita e o zero na linha de água ou no chão.
 */
export type Tom = "c" | "e" | "l" | "r" | "v";
/** «c» corpo, «e» pormenor escuro, «l» pormenor claro, «r» o círculo de um rotor, «v» velas. */
export interface Silhueta { x: number; y: number; w: number; h: number; p: [Tom, string][] }

const n = (v: number) => String(Math.round(v * 100) / 100);
type P = [number, number];
/** Todos os contornos no mesmo sentido, para os que se sobrepõem não abrirem buracos. */
const poli = (l: P[]) => { const area = l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y; }, 0); return `M${(area < 0 ? l.toReversed() : l).map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`; };
/** O mesmo contorno dos dois lados do eixo. */
const dobra = (l: P[]) => poli([...l, ...l.toReversed().map(([x, y]): P => [-x, y])]);
const lados = (l: P[]) => poli(l) + poli(l.map(([x, y]) => [-x, y]));
const caixa = (x: number, y: number, w: number, h: number, r = 0) => (r ? `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${n(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`);
const roda = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;
const risco = (x1: number, y1: number, x2: number, y2: number, g: number) => { const c = Math.hypot(x2 - x1, y2 - y1), a = ((y2 - y1) / c) * g * 0.5, b = ((x2 - x1) / c) * g * 0.5; return poli([[x1 - a, y1 + b], [x2 - a, y2 + b], [x2 + a, y2 - b], [x1 + a, y1 - b]]); };

/** Um avião: fuselagem, asa e cauda, com motores e hélices. */
function aviao(a: { L: number; S: number; f: number; asa: { y: number; c: number; p: number; r: number }; cauda: { y: number; s: number; c: number; p: number; r: number }; nariz?: number; fim?: number; motores?: { x: number; y: number; w: number; l: number; h?: number }[]; helice?: number; vidro?: [number, number]; ferrao?: number }): Silhueta {
  const { L, S, asa, cauda } = a, m = a.f / 2, nz = a.nariz ?? a.f * 1.5, fc = a.fim ?? L * 0.3, F = L - (a.ferrao ?? 0);
  const fus = `M0 0C${n(m * 0.7)} ${n(nz * 0.12)} ${n(m)} ${n(nz * 0.55)} ${n(m)} ${n(nz)}L${n(m)} ${n(F - fc)}C${n(m)} ${n(F - fc * 0.5)} ${n(m * 0.45)} ${n(F - fc * 0.12)} ${n(m * 0.22)} ${n(F)}L${n(-m * 0.22)} ${n(F)}C${n(-m * 0.45)} ${n(F - fc * 0.12)} ${n(-m)} ${n(F - fc * 0.5)} ${n(-m)} ${n(F - fc)}L${n(-m)} ${n(nz)}C${n(-m)} ${n(nz * 0.55)} ${n(-m * 0.7)} ${n(nz * 0.12)} 0 0Z`;
  const p: [Tom, string][] = [];
  for (const k of a.motores ?? []) if (k.h) p.push(["r", roda(k.x, k.y, k.h) + roda(-k.x, k.y, k.h)]);
  p.push(["c", lados([[0, asa.y], [S / 2 - asa.p * 0.12, asa.y + asa.r], [S / 2, asa.y + asa.r + asa.p * 0.35], [S / 2, asa.y + asa.r + asa.p], [0, asa.y + asa.c]])], ["c", lados([[0, cauda.y], [cauda.s / 2, cauda.y + cauda.r], [cauda.s / 2, cauda.y + cauda.r + cauda.p], [0, cauda.y + cauda.c]])]);
  for (const k of a.motores ?? []) p.push(["e", caixa(k.x - k.w / 2, k.y, k.w, k.l, k.w * 0.42) + caixa(-k.x - k.w / 2, k.y, k.w, k.l, k.w * 0.42)]);
  p.push(["c", fus]); if (a.ferrao) p.push(["e", risco(0, F - 0.6, 0, L, 0.42)]);
  p.push(["e", risco(0, cauda.y - cauda.c * 0.6, 0, Math.min(F, cauda.y + cauda.c * 1.15), Math.max(0.16, a.f * 0.1))]);
  if (a.vidro) p.push(["l", `M0 ${n(a.vidro[0])}C${n(m * 0.8)} ${n(a.vidro[0] + 0.1)} ${n(m * 0.72)} ${n(a.vidro[1])} 0 ${n(a.vidro[1])}C${n(-m * 0.72)} ${n(a.vidro[1])} ${n(-m * 0.8)} ${n(a.vidro[0] + 0.1)} 0 ${n(a.vidro[0])}Z`]);
  if (a.helice) p.unshift(["r", `M${n(-a.helice)} 0.12a${n(a.helice)} 0.16 0 1 0 ${n(2 * a.helice)} 0a${n(a.helice)} 0.16 0 1 0 ${n(-2 * a.helice)} 0Z`]);
  return { x: -S / 2, y: 0, w: S, h: L, p };
}
/** Um helicóptero: o círculo do rotor por cima da fuselagem e da cauda. */
function heli(a: { L: number; D: number; f: number; r: number; pas: number; corpo: number; caudaS: number; ini: number }): Silhueta {
  const m = a.f / 2, R = a.D / 2, topo = Math.min(0, a.r - R), y0 = a.ini, b = y0 + a.corpo, giro = 0.35;
  const corpo = `M0 ${n(y0)}C${n(m * 1.1)} ${n(y0 + 0.1)} ${n(m)} ${n(y0 + a.f * 0.9)} ${n(m)} ${n(y0 + a.f * 1.2)}L${n(m)} ${n(b - a.f * 0.8)}C${n(m)} ${n(b)} ${n(m * 0.4)} ${n(b + 0.4)} ${n(m * 0.3)} ${n(b + 1.2)}L${n(m * 0.16)} ${n(a.L - 0.3)}L${n(-m * 0.16)} ${n(a.L - 0.3)}L${n(-m * 0.3)} ${n(b + 1.2)}C${n(-m * 0.4)} ${n(b + 0.4)} ${n(-m)} ${n(b)} ${n(-m)} ${n(b - a.f * 0.8)}L${n(-m)} ${n(y0 + a.f * 1.2)}C${n(-m)} ${n(y0 + a.f * 0.9)} ${n(-m * 1.1)} ${n(y0 + 0.1)} 0 ${n(y0)}Z`;
  const pas = Array.from({ length: a.pas }, (_, i) => { const t = giro + (i * 2 * Math.PI) / a.pas; return risco(0, a.r, Math.sin(t) * R, a.r - Math.cos(t) * R, Math.max(0.26, R * 0.05)); }).join("");
  return { x: -R, y: topo, w: a.D, h: Math.max(a.L, a.r + R) - topo, p: [["r", roda(0, a.r, R)], ["c", corpo], ["c", lados([[0, a.L - 2.1], [a.caudaS / 2, a.L - 1.9], [a.caudaS / 2, a.L - 1.1], [0, a.L - 0.9]])], ["l", `M0 ${n(y0 + 0.3)}C${n(m * 0.85)} ${n(y0 + 0.5)} ${n(m * 0.85)} ${n(y0 + a.f * 0.75)} ${n(m * 0.8)} ${n(y0 + a.f * 0.9)}L${n(-m * 0.8)} ${n(y0 + a.f * 0.9)}C${n(-m * 0.85)} ${n(y0 + a.f * 0.75)} ${n(-m * 0.85)} ${n(y0 + 0.5)} 0 ${n(y0 + 0.3)}Z`], ["e", pas], ["e", roda(0, a.r, a.f * 0.2)], ["e", risco(m * 0.35, a.L - 1.5, m * 0.35, a.L, 0.2)]] };
}

/** Um navio: casco, blocos por cima do convés, mastros e armas. Os blocos são [de, a, altura do pé, altura do topo, recuo do topo atrás, recuo à frente]. */
function navio(a: { L: number; popa: number; proa: number; meio?: number; rampa?: number; blocos: [number, number, number, number, number?, number?][]; mastros?: [number, number, number, number?][]; pecas?: [number, number, number][]; escuro?: [number, number, number, number, number?, number?][]; vidros?: [number, number, number][]; boca?: number }): Silhueta {
  const { L } = a;
  const casco = `M${n(L * 0.012)} ${n(-a.popa)}L${n(L * 0.55)} ${n(-a.popa)}C${n(L * 0.78)} ${n(-a.popa)} ${n(L * 0.9)} ${n(-a.proa * 0.93)} ${n(L)} ${n(-a.proa)}L${n(L - a.proa * 0.95)} 0L${n(L * 0.02)} 0Z`;
  const bloco = ([x1, x2, y1, y2, r1 = 0, r2 = 0]: [number, number, number, number, number?, number?]) => poli([[x1, -y1], [x1 + r1, -y2], [x2 - r2, -y2], [x2, -y1]]);
  const topo = Math.max(...a.blocos.map((b) => b[3]), ...(a.mastros ?? []).map((m) => m[2]), a.proa);
  const p: [Tom, string][] = [["c", casco + a.blocos.map(bloco).join("")]];
  if (a.mastros) p.push(["e", a.mastros.map(([x, y1, y2, g = 0.5]) => risco(x, -y1, x, -y2, g) + risco(x - (y2 - y1) * 0.22, -(y1 + (y2 - y1) * 0.62), x + (y2 - y1) * 0.22, -(y1 + (y2 - y1) * 0.62), g * 0.7)).join("")]);
  if (a.escuro) p.push(["e", a.escuro.map(bloco).join("")]);
  if (a.pecas) p.push(["e", a.pecas.map(([x, y, t]) => poli([[x - t * 0.55, -y], [x - t * 0.4, -y - t * 0.62], [x + t * 0.35, -y - t * 0.62], [x + t * 0.6, -y]]) + risco(x + t * 0.2, -y - t * 0.38, x + t * 1.7, -y - t * 0.6, t * 0.12)).join("")]);
  if (a.vidros) p.push(["l", a.vidros.map(([x1, x2, y]) => caixa(x1, -y, x2 - x1, Math.min(0.9, L * 0.012))).join("")]);
  return { x: 0, y: -topo, w: L, h: topo, p };
}
/** Um veleiro: casco baixo, gurupés, mastros e velas. */
function veleiro(a: { L: number; casco: number; bordo: number; mastros: { x: number; h: number; q: "redonda" | "latina"; w: number }[]; proa: number }): Silhueta {
  const x0 = 0, x1 = a.casco, b = a.bordo, topo = Math.max(...a.mastros.map((m) => m.h)), p: [Tom, string][] = [];
  const velas = a.mastros.map((m) => {
    if (m.q === "latina") return `M${n(m.x - 0.3)} ${n(-m.h * 0.96)}L${n(m.x - 0.3)} ${n(-b * 1.5)}L${n(m.x - m.w)} ${n(-b * 1.55)}C${n(m.x - m.w * 0.75)} ${n(-m.h * 0.4)} ${n(m.x - m.w * 0.4)} ${n(-m.h * 0.72)} ${n(m.x - 0.3)} ${n(-m.h * 0.96)}Z`;
    const k = 5, d = m.h - b * 2; return Array.from({ length: k }, (_, j) => { const y2 = b * 1.7 + (d * j) / k, y1 = y2 + (d / k) * 0.86, w1 = m.w * (1 - j * 0.14), w2 = m.w * (1 - (j + 1) * 0.14); return `M${n(m.x - w2 / 2)} ${n(-y1)}L${n(m.x + w2 / 2)} ${n(-y1)}C${n(m.x + w1 * 0.62)} ${n(-(y1 + y2) / 2)} ${n(m.x + w1 * 0.55)} ${n(-y2)} ${n(m.x + w1 / 2)} ${n(-y2)}L${n(m.x - w1 / 2)} ${n(-y2)}Z`; }).join("");
  }).join("");
  const f = a.mastros.at(-1)!, bujarronas = Array.from({ length: a.L > 40 ? 3 : 2 }, (_, i) => { const t = 0.72 + i * 0.14, bx = x1 + (a.L - x1) * (0.2 + i * 0.4); return `M${n(f.x + 0.6)} ${n(-f.h * t)}L${n(bx)} ${n(-b * 1.35 - (bx - x1) * 0.25)}L${n(f.x + (bx - f.x) * 0.42)} ${n(-b * 1.8)}Z`; }).join("");
  p.push(["e", a.mastros.map((m) => risco(m.x, -b * 0.6, m.x, -m.h, Math.max(0.28, a.L * 0.005))).join("") + risco(x1 - 1, -b * 0.95, a.L, -b * 1.35 - (a.L - x1) * 0.25, Math.max(0.25, a.L * 0.005))], ["v", velas + bujarronas]);
  p.push(["c", `M${x0} ${n(-b * 1.12)}C${n(x1 * 0.3)} ${n(-b * 0.82)} ${n(x1 * 0.7)} ${n(-b * 0.82)} ${n(x1)} ${n(-b * 1.2)}C${n(x1 - a.proa)} ${n(-b * 0.5)} ${n(x1 - a.proa * 1.6)} ${n(-b * 0.1)} ${n(x1 - a.proa * 2)} 0L${n(x1 * 0.06)} 0Z`]);
  return { x: 0, y: -topo, w: a.L, h: topo, p };
}
/** Uma viatura: contorno da carroçaria, rodas ou lagartas e a arma. */
function viatura(a: { L: number; H: number; corpo: P[]; rodas: P[]; r: number; lagarta?: [number, number, number]; arma?: [number, number, number, number, number][]; torre?: P[]; vidros?: P[][] }): Silhueta {
  const p: [Tom, string][] = [];
  if (a.arma) p.push(["e", a.arma.map(([x1, y1, x2, y2, g]) => risco(x1, -y1, x2, -y2, g)).join("")]);
  p.push(["c", poli(a.corpo.map(([x, y]) => [x, -y])) + (a.torre ? poli(a.torre.map(([x, y]) => [x, -y])) : "")]);
  if (a.lagarta) { const [x1, x2, h] = a.lagarta, r = h / 2; p.push(["e", `M${n(x1 + r)} ${n(-h)}L${n(x2 - r)} ${n(-h)}A${n(r)} ${n(r)} 0 0 1 ${n(x2 - r)} 0L${n(x1 + r)} 0A${n(r)} ${n(r)} 0 0 1 ${n(x1 + r)} ${n(-h)}Z`]); }
  p.push([a.lagarta ? "c" : "e", a.rodas.map(([x, y]) => roda(x, -y, a.r)).join("")]); if (!a.lagarta) p.push(["c", a.rodas.map(([x, y]) => roda(x, -y, a.r * 0.45)).join("")]);
  if (a.vidros) p.push(["l", a.vidros.map((v) => poli(v.map(([x, y]) => [x, -y]))).join("")]);
  return { x: 0, y: -a.H, w: a.L, h: a.H, p };
}
const fila = (x: number, passo: number, q: number, y: number): P[] => Array.from({ length: q }, (_, i) => [x + i * passo, y]);

export const SILHUETAS: Record<string, Silhueta> = {
  f16: { x: -4.725, y: 0, w: 9.45, h: 15.03, p: [
    ["c", dobra([[0, 0], [0.12, 1.1], [0.42, 2.2], [0.62, 3.6], [0.78, 5], [1.3, 6.9], [1.5, 7.1], [4.5, 9.75], [4.5, 11], [1.35, 11], [1.35, 12.1], [2.85, 13.75], [2.85, 14.65], [1.15, 14.45], [0.6, 15.03], [0, 15.03]])], ["e", lados([[4.5, 8.9], [4.725, 8.9], [4.725, 11.5], [4.5, 11.5]]) + risco(0, 10.4, 0, 14.6, 0.2)], ["l", `M0 2.7C0.5 2.9 0.5 4.7 0.25 5.4L-0.25 5.4C-0.5 4.7 -0.5 2.9 0 2.7Z`]] },
  kc390: aviao({ L: 35.2, S: 35.05, f: 3.6, asa: { y: 11.2, c: 6.6, p: 2.1, r: 5.4 }, cauda: { y: 30.2, s: 12.4, c: 3.8, p: 1.8, r: 2.6 }, fim: 12, motores: [{ x: 5.6, y: 10.2, w: 2.1, l: 4.2 }], vidro: [1.4, 3.2] }),
  c130: aviao({ L: 29.79, S: 40.41, f: 4.3, asa: { y: 10.4, c: 5, p: 2.6, r: 0.6 }, cauda: { y: 24.2, s: 16, c: 4, p: 1.9, r: 0.9 }, fim: 12, motores: [{ x: 4.95, y: 8.1, w: 1.1, l: 6.4, h: 2.05 }, { x: 10.3, y: 8.1, w: 1.1, l: 6.2, h: 2.05 }], vidro: [1.6, 3.2] }),
  c295: aviao({ L: 24.45, S: 25.81, f: 2.8, asa: { y: 8.9, c: 3, p: 1.5, r: 0.4 }, cauda: { y: 20.2, s: 10.6, c: 2.8, p: 1.4, r: 0.8 }, fim: 9.5, motores: [{ x: 3.4, y: 7.1, w: 1, l: 4.6, h: 1.95 }], vidro: [1.3, 2.8] }),
  p3c: aviao({ L: 35.6, S: 30.4, f: 3.45, asa: { y: 11.6, c: 5.8, p: 2.3, r: 1.3 }, cauda: { y: 26.4, s: 13, c: 3.4, p: 1.6, r: 1 }, fim: 11, ferrao: 3.6, motores: [{ x: 4.5, y: 9, w: 1.2, l: 6.6, h: 2.05 }, { x: 9.3, y: 9.4, w: 1.2, l: 6.2, h: 2.05 }], vidro: [1.5, 3.1] }),
  falcon50: aviao({ L: 18.52, S: 18.86, f: 2, asa: { y: 6.6, c: 4.8, p: 1.3, r: 4 }, cauda: { y: 15.4, s: 7.7, c: 2, p: 0.9, r: 1.5 }, fim: 7, motores: [{ x: 1.65, y: 11.4, w: 1, l: 3 }], vidro: [1.6, 2.8] }),
  falcon900: aviao({ L: 20.21, S: 19.33, f: 2.5, asa: { y: 7.2, c: 5.2, p: 1.4, r: 4.2 }, cauda: { y: 17, s: 8, c: 2.1, p: 0.9, r: 1.5 }, fim: 7.5, motores: [{ x: 1.95, y: 12.7, w: 1.1, l: 3.1 }], vidro: [1.7, 3] }),
  a29: aviao({ L: 11.35, S: 11.09, f: 1.15, asa: { y: 3.7, c: 2.4, p: 1.25, r: 0.4 }, cauda: { y: 9.5, s: 4.7, c: 1.35, p: 0.8, r: 0.35 }, nariz: 2, fim: 5.5, helice: 1.2, vidro: [3.3, 6.2] }),
  tb30: aviao({ L: 7.59, S: 7.92, f: 1.05, asa: { y: 2.3, c: 1.5, p: 1, r: 0.12 }, cauda: { y: 6.2, s: 3.2, c: 0.95, p: 0.65, r: 0.15 }, nariz: 1.2, fim: 3.6, helice: 0.95, vidro: [2.3, 4.3] }),
  dhc1: aviao({ L: 7.75, S: 10.46, f: 0.9, asa: { y: 1.9, c: 2, p: 1.2, r: 0.35 }, cauda: { y: 6.3, s: 3.6, c: 1.05, p: 0.75, r: 0.2 }, nariz: 1.2, fim: 3.8, helice: 1, vidro: [2.6, 4.6] }),
  ask21: aviao({ L: 8.35, S: 17, f: 0.8, asa: { y: 2.7, c: 1.3, p: 0.55, r: 0.35 }, cauda: { y: 7.3, s: 3.1, c: 0.7, p: 0.45, r: 0.12 }, nariz: 1.8, fim: 5, vidro: [0.7, 2.6] }),
  ogs42: { x: -2.1, y: 0, w: 4.2, h: 2.75, p: [["r", `M-0.42 1.72a0.42 0.05 0 1 0 0.84 0a0.42 0.05 0 1 0 -0.84 0Z`], ["c", lados([[0, 0.72], [2.1, 0.86], [2.1, 1.08], [0, 1.16]]) + lados([[0.5, 0.6], [0.58, 0.6], [0.58, 2.7], [0.5, 2.7]]) + caixa(-0.58, 2.42, 1.16, 0.22) + "M0 0C0.17 0.05 0.19 0.35 0.19 0.55L0.14 1.62L-0.14 1.62L-0.19 0.55C-0.19 0.35 -0.17 0.05 0 0Z"], ["e", roda(0, 0.24, 0.09)]] },
  eh101: heli({ L: 19.3, D: 18.6, f: 3.1, r: 7.2, pas: 5, corpo: 11.6, caudaS: 4.4, ini: 0 }),
  uh60: heli({ L: 19.5, D: 16.15, f: 2.4, r: 8.08, pas: 4, corpo: 9.4, caudaS: 4.4, ini: 2.7 }),
  aw119: heli({ L: 12.98, D: 10.83, f: 1.65, r: 5.42, pas: 4, corpo: 5.4, caudaS: 2.4, ini: 1.7 }),

  vascodagama: navio({ L: 115.9, popa: 5.2, proa: 9.2, blocos: [[17, 36, 5.2, 11.6, 0.6, 0.4], [36, 67, 5.2, 10.6], [67, 87, 5.2, 14.6, 1, 3.4], [41, 50, 10.6, 16.4, 2.2, 0.4]], escuro: [[24, 29, 11.6, 15.4, 0.8, 0.8], [70, 76, 14.6, 17.4, 1, 1]], mastros: [[63, 10.6, 26, 0.8], [73, 14.6, 30, 0.8]], pecas: [[97, 6.4, 5.4]], vidros: [[77, 83, 13.6]] }),
  bartolomeudias: navio({ L: 122.25, popa: 5.4, proa: 9.6, blocos: [[21, 45, 5.4, 12.4, 0.6, 0.4], [45, 72, 5.4, 10.2], [72, 93, 5.4, 15, 1, 4], [50, 59, 10.2, 16.6, 1, 1.6]], escuro: [[25, 30, 12.4, 16, 0.8, 0.8], [37, 43, 12.4, 19, 1.6, 1.6]], mastros: [[40, 19, 25, 0.8], [77, 15, 31, 1.1]], pecas: [[103, 6.8, 4.8]], vidros: [[82, 88, 14]] }),
  tridente: { x: 0, y: -13, w: 67.9, h: 13, p: [["c", "M1.2 -3.6C6 -6.2 14 -7 24 -7L55 -7C62.6 -7 67.9 -5.6 67.9 -3.6C67.9 -1.4 62.6 0 55 0L24 0C14 0 6 -1 1.2 -3.6Z" + poli([[36.5, -6.8], [37.6, -12], [47.4, -12], [49.8, -6.8]])], ["e", poli([[2.4, -3.6], [0, -7.2], [3.2, -7.2], [6.2, -4.6]]) + poli([[2.4, -3.6], [0, 0], [3.2, 0], [6.2, -2.6]]) + risco(42, -12, 42, -13, 0.7) + risco(44.4, -12, 44.4, -12.7, 0.5) + caixa(40.4, -10.2, 6, 0.7)]] },
  vianadocastelo: navio({ L: 83.1, popa: 4.6, proa: 8.8, blocos: [[27, 62, 4.6, 9.8, 0.4, 0.6], [35, 60, 9.8, 13, 1, 3.2], [30, 36, 9.8, 13.8, 0.6, 0.6]], escuro: [[44, 48, 13, 15.2, 0.6, 0.6]], mastros: [[46, 15, 24, 0.8]], pecas: [[68, 5.6, 3]], vidros: [[52, 57.4, 12.2]] }),
  zaire: navio({ L: 48.1, popa: 2.6, proa: 4.9, blocos: [[17, 32, 2.6, 5.2, 0.3, 0.4], [22.5, 31, 5.2, 7.6, 0.4, 1.2]], escuro: [[17.5, 20.5, 5.2, 7, 0.3, 0.6]], mastros: [[23.6, 7.6, 14, 0.4]], pecas: [[37.5, 3.1, 2.6], [10, 2.6, 1.8]], vidros: [[27, 30, 7]] }),
  tejo: navio({ L: 54, popa: 3.6, proa: 6.2, blocos: [[21, 38, 3.6, 6.8, 0.4, 0.6], [26, 37, 6.8, 9.6, 0.5, 2.2]], escuro: [[22, 25.4, 6.8, 9, 0.4, 0.6]], mastros: [[29, 9.6, 19, 0.5]], pecas: [[43, 4.4, 2.4]], vidros: [[31.4, 34.8, 8.9]] }),
  argos: navio({ L: 27, popa: 1.5, proa: 2.9, blocos: [[8, 19, 1.5, 3.3, 0.4, 1.6], [10, 16.4, 3.3, 5, 0.5, 1.2]], mastros: [[11.6, 5, 8.6, 0.24]], pecas: [[20.6, 1.9, 1.1]], vidros: [[12.6, 15.2, 4.6]] }),
  centauro: navio({ L: 27, popa: 1.5, proa: 3, blocos: [[7, 18.6, 1.5, 3.3, 0.5, 1.4], [9.6, 16.6, 3.3, 5.2, 0.7, 1.7]], mastros: [[11, 5.2, 9, 0.24]], pecas: [[20.4, 1.9, 1.4]], vidros: [[12.4, 15, 4.8]] }),
  riominho: navio({ L: 22.4, popa: 1.2, proa: 2.1, blocos: [[6, 15.4, 1.2, 3.2, 0.3, 0.8], [8.6, 14, 3.2, 4.9, 0.3, 0.8]], mastros: [[10, 4.9, 7.8, 0.2]], vidros: [[10.4, 13, 4.5]] }),
  dcarlos: navio({ L: 68.3, popa: 3.4, proa: 9, blocos: [[25, 57, 3.4, 9.4, 0.4, 1], [31, 55, 9.4, 12.4, 0.6, 1.6], [42, 53, 12.4, 15, 0.6, 1.4], [32, 37, 12.4, 17, 0.6, 0.8]], mastros: [[45, 15, 25, 0.6]], escuro: [[2, 4, 3.4, 9.6, 0.9, 0.2], [15, 17.4, 3.4, 7.2, 0.4, 0.4]], vidros: [[47, 51.4, 14.2]] }),
  andromeda: navio({ L: 31.4, popa: 1.9, proa: 4, blocos: [[11, 24, 1.9, 4.6, 0.3, 0.6], [15, 23, 4.6, 7, 0.4, 1]], mastros: [[17, 7, 13, 0.3]], escuro: [[1.4, 2.4, 1.9, 5.2, 0.5, 0.1]], vidros: [[18.6, 21.8, 6.5]] }),
  sagres: veleiro({ L: 89.5, casco: 73, bordo: 4.6, proa: 3, mastros: [{ x: 14, h: 40, q: "latina", w: 13 }, { x: 34, h: 45, q: "redonda", w: 19 }, { x: 56, h: 45, q: "redonda", w: 19 }] }),
  creoula: veleiro({ L: 67.4, casco: 60, bordo: 3.6, proa: 2.6, mastros: [{ x: 12, h: 34, q: "latina", w: 11 }, { x: 24.5, h: 36, q: "latina", w: 11.4 }, { x: 37, h: 36, q: "latina", w: 11.4 }, { x: 49, h: 35, q: "latina", w: 11 }] }),
  polar: veleiro({ L: 29.9, casco: 26, bordo: 1.7, proa: 1.8, mastros: [{ x: 9.4, h: 17.5, q: "latina", w: 8 }, { x: 17.4, h: 20.25, q: "latina", w: 7.4 }] }),
  zarco: veleiro({ L: 23, casco: 21, bordo: 1.7, proa: 1.6, mastros: [{ x: 5.6, h: 15, q: "latina", w: 5 }, { x: 13, h: 21, q: "latina", w: 7 }] }),

  leopard: viatura({ L: 10.97, H: 3.03, r: 0.34, lagarta: [0.1, 7.6, 1.02], rodas: fila(1.05, 0.88, 7, 0.46), corpo: [[0.15, 0.75], [0.1, 1.62], [6.1, 1.62], [7.72, 1.05], [7.5, 0.7]], torre: [[0.95, 1.62], [0.7, 2.35], [1.5, 2.5], [4.3, 2.5], [5.75, 2.05], [4.9, 1.62]], arma: [[4.9, 2.08, 10.97, 2.16, 0.17], [6.7, 2.1, 7.5, 2.12, 0.27], [2.6, 2.5, 2.6, 3.03, 0.1], [2.2, 2.78, 3.4, 2.82, 0.09]] }),
  m109: viatura({ L: 9, H: 3.28, r: 0.3, lagarta: [0.1, 6.2, 0.96], rodas: fila(0.85, 0.79, 7, 0.4), corpo: [[0.15, 0.7], [0.15, 1.85], [3.7, 1.85], [5.9, 1.35], [6.25, 0.85]], torre: [[0.1, 1.85], [0.25, 2.8], [2.9, 2.85], [3.75, 1.85]], arma: [[3, 2.35, 9, 2.75, 0.16], [8.6, 2.72, 9, 2.75, 0.3], [1.6, 2.8, 1.6, 3.28, 0.09]] }),
  m113: viatura({ L: 5.295, H: 2.5, r: 0.29, lagarta: [0.1, 5.1, 0.92], rodas: fila(0.85, 0.82, 5, 0.38), corpo: [[0.12, 0.65], [0.08, 1.9], [3.9, 1.9], [5.295, 1.1], [5, 0.65]], torre: [[2.4, 1.9], [2.5, 2.16], [3.3, 2.16], [3.4, 1.9]], arma: [[2.6, 2.36, 4.3, 2.42, 0.07], [3, 2.1, 3, 2.5, 0.1]] }),
  pandur: viatura({ L: 7.617, H: 2.95, r: 0.56, rodas: [[1.15, 0.56], [2.5, 0.56], [4.25, 0.56], [5.6, 0.56]], corpo: [[0.1, 0.75], [0, 1.6], [0.2, 2.1], [5.1, 2.1], [6.6, 1.75], [7.617, 1.2], [7.1, 0.75]], torre: [[2.6, 2.1], [2.7, 2.35], [3.6, 2.35], [3.75, 2.1]], arma: [[2.9, 2.62, 4.6, 2.68, 0.08], [3.1, 2.3, 3.1, 2.95, 0.16]] }),
  vamtac: viatura({ L: 5.262, H: 2.776, r: 0.52, rodas: [[1.05, 0.52], [4.1, 0.52]], corpo: [[0, 0.75], [0.05, 2.1], [0.4, 2.35], [2.9, 2.35], [3.6, 1.62], [5.1, 1.45], [5.262, 0.75]], arma: [[1.7, 2.35, 1.7, 2.776, 0.12], [1.5, 2.66, 2.7, 2.7, 0.07]], vidros: [[[1.9, 1.65], [1.9, 2.15], [2.75, 2.15], [3.2, 1.65]], [[0.7, 1.65], [0.7, 2.15], [1.65, 2.15], [1.65, 1.65]]] }),
  hmmwv: viatura({ L: 4.84, H: 1.99, r: 0.46, rodas: [[0.95, 0.46], [4, 0.46]], corpo: [[0, 0.7], [0.05, 1.25], [0.55, 1.83], [2.4, 1.83], [2.95, 1.25], [4.7, 1.12], [4.84, 0.7]], vidros: [[[1.65, 1.28], [1.65, 1.7], [2.3, 1.7], [2.7, 1.28]], [[0.75, 1.28], [0.9, 1.7], [1.5, 1.7], [1.5, 1.28]]] }),
  panhard: viatura({ L: 3.957, H: 2.14, r: 0.42, rodas: [[0.75, 0.42], [3.15, 0.42]], corpo: [[0, 0.6], [0.1, 1.45], [1, 1.7], [1.9, 1.7], [2.55, 1.25], [3.75, 1.05], [3.957, 0.6]], arma: [[1.35, 1.7, 1.35, 2.14, 0.1], [1.1, 1.98, 2.3, 2.02, 0.07]], vidros: [[[1.35, 1.3], [1.35, 1.58], [1.85, 1.58], [2.2, 1.3]]] }),
  v150: viatura({ L: 6.15, H: 2.54, r: 0.6, rodas: [[1.45, 0.6], [4.35, 0.6]], corpo: [[0, 1.1], [0.35, 1.95], [4.4, 1.95], [6.15, 1.25], [5.3, 0.65], [0.4, 0.65]], torre: [[2.2, 1.95], [2.4, 2.54], [3.4, 2.54], [3.7, 1.95]], arma: [[3.4, 2.24, 5.2, 2.28, 0.11]] }),
  m114: { x: 0, y: -1.9, w: 7.315, h: 1.9, p: [["e", risco(2.6, -1.35, 7.315, -1.9, 0.2) + risco(2.4, -1.2, 4.7, -1.62, 0.36)], ["c", poli([[0, -0.1], [0, -0.32], [2.7, -0.95], [3.9, -0.95], [3.7, -0.6], [2.7, -0.55]]) + poli([[3.5, -0.75], [3.7, -1.85], [3.86, -1.85], [3.75, -0.75]])], ["e", roda(3.2, -0.62, 0.62)], ["c", roda(3.2, -0.62, 0.3)]] },
  m119: { x: 0, y: -1.6, w: 6.134, h: 1.6, p: [["e", risco(2.4, -1.02, 6.134, -1.5, 0.15) + caixa(5.75, -1.6, 0.38, 0.26)], ["c", poli([[0, -0.1], [0, -0.26], [2.4, -0.8], [3.2, -0.8], [3, -0.5], [2.2, -0.5]])], ["e", roda(2.75, -0.45, 0.45)], ["c", roda(2.75, -0.45, 0.22)]] },
  raven: { x: -0.7, y: 0, w: 1.4, h: 0.98, p: [["c", lados([[0, 0.2], [0.44, 0.2], [0.7, 0.27], [0.7, 0.36], [0, 0.4]]) + caixa(-0.06, 0, 0.12, 0.55, 0.05) + caixa(-0.015, 0.5, 0.03, 0.46) + caixa(-0.23, 0.82, 0.46, 0.13)], ["e", risco(-0.12, 0.46, 0.12, 0.46, 0.02)]] },
  pessoa: { x: 0, y: -1.75, w: 0.5, h: 1.75, p: [["c", roda(0.25, -1.62, 0.13) + "M0.05 -1.42L0.45 -1.42L0.5 -0.8L0.42 -0.8L0.38 -1.1L0.38 0L0.27 0L0.25 -0.75L0.23 0L0.12 0L0.12 -1.1L0.08 -0.8L0 -0.8Z"]] },
};
