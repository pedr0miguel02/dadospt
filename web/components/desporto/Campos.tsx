/** O chão de cada modalidade: a cor e as marcações do campo, da piscina, da pista ou do tapete, desenhadas à medida do espaço. */
export const CHAO: Record<string, { cor: string; escuro?: boolean }> = {
  Futebol: { cor: "#2f8a55" }, Natação: { cor: "#1d78bd" }, Voleibol: { cor: "#cf6a30" }, Andebol: { cor: "#3b5fb5" }, Basquetebol: { cor: "#b0712c" }, Ténis: { cor: "#ad4b2a" }, Ginástica: { cor: "#7664b4" }, Atletismo: { cor: "#b83a34" }, Judo: { cor: "#45806a" }, Patinagem: { cor: "#a9bccb", escuro: true },
  Ciclismo: { cor: "#5b616d" }, Karaté: { cor: "#a83a55" }, Golfe: { cor: "#5a9a3f" }, Rugby: { cor: "#33723c" }, Columbofilia: { cor: "#8fc0e4", escuro: true }, Tiro: { cor: "#75624c" }, Automobilismo: { cor: "#3b3f47" }, Vela: { cor: "#2589ae" }, "Ténis de mesa": { cor: "#1c5a86" }, "Pesca desportiva": { cor: "#3a8790" }, Outras: { cor: "#8a8d96" },
};
const linhas = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");

export function Marcas({ m, w, h }: { m: string; w: number; h: number }) {
  if (w < 14 || h < 14) return null;
  const e = Math.min(w, h), p = Math.max(3, e * 0.06), deitado = w >= h, r = (a: number, b: number, c: number, d: number) => `M${a} ${b}h${c}v${d}h${-c}Z`, meio = deitado ? `M${w / 2} ${p}V${h - p}` : `M${p} ${h / 2}H${w - p}`;
  // Desenha como se o campo estivesse deitado: x ao comprido, y ao alto
  const C = deitado ? w : h, A = deitado ? h : w, P = (x: number, y: number) => (deitado ? `${x} ${y}` : `${y} ${x}`), rc = (x: number, y: number, c: number, a: number) => `M${P(x, y)}L${P(x + c, y)}L${P(x + c, y + a)}L${P(x, y + a)}Z`, circ = (x: number, y: number, z: number) => { const [a, b] = deitado ? [x, y] : [y, x]; return `M${a - z} ${b}a${z} ${z} 0 1 0 ${2 * z} 0a${z} ${z} 0 1 0 ${-2 * z} 0`; };
  const area = (c: number, a: number) => rc(p, (A - a) / 2, c, a) + rc(C - p - c, (A - a) / 2, c, a), arco = (z: number) => { const l = Math.min(z, A / 2 - p); return `M${P(p, A / 2 - l)}Q${P(p + z, A / 2 - l)} ${P(p + z, A / 2)}T${P(p, A / 2 + l)}M${P(C - p, A / 2 - l)}Q${P(C - p - z, A / 2 - l)} ${P(C - p - z, A / 2)}T${P(C - p, A / 2 + l)}`; };
  const ondas = (n: number) => linhas(n, (i) => { const y = ((i + 0.6) / n) * h, k = Math.max(2, Math.round(w / 34)), s = w / k; return `M0 ${y}${linhas(k, () => `q${s / 4} ${-s * 0.12} ${s / 2} 0t${s / 2} 0`)}`; });
  let d = "", extra: React.ReactNode = null;
  if (m === "Futebol") { d = r(p, p, w - 2 * p, h - 2 * p) + meio + circ(C / 2, A / 2, A * 0.15) + area(C * 0.14, A * 0.55) + area(C * 0.055, A * 0.27); extra = <path className="faixas" d={linhas(5, (i) => rc((C / 10) * (2 * i + 1), 0, C / 10, A))} />; }
  else if (m === "Rugby") d = r(p, p, w - 2 * p, h - 2 * p) + meio + `M${P(C * 0.27, p)}L${P(C * 0.27, A - p)}M${P(C * 0.73, p)}L${P(C * 0.73, A - p)}`;
  else if (m === "Natação") { const n = Math.max(2, Math.round(A / 26)); d = linhas(n - 1, (i) => `M${P(0, ((i + 1) / n) * A)}L${P(C, ((i + 1) / n) * A)}`); return <><path className="marcas" d={d} strokeDasharray="7 5" /></>; }
  else if (m === "Voleibol") d = r(p, p, w - 2 * p, h - 2 * p) + meio + `M${P(C * 0.36, p)}L${P(C * 0.36, A - p)}M${P(C * 0.64, p)}L${P(C * 0.64, A - p)}`;
  else if (m === "Andebol") d = r(p, p, w - 2 * p, h - 2 * p) + meio + arco(C * 0.18) + arco(C * 0.26);
  else if (m === "Basquetebol") d = r(p, p, w - 2 * p, h - 2 * p) + meio + circ(C / 2, A / 2, A * 0.12) + arco(C * 0.24) + area(C * 0.17, A * 0.28);
  else if (m === "Ténis") d = r(p, p, w - 2 * p, h - 2 * p) + meio + rc(p, A * 0.18, C - 2 * p, A * 0.64) + rc(C * 0.26, A * 0.18, C * 0.48, A * 0.64) + `M${P(C * 0.26, A / 2)}L${P(C * 0.74, A / 2)}`;
  else if (m === "Ténis de mesa") d = r(p, p, w - 2 * p, h - 2 * p) + meio + `M${P(p, A / 2)}L${P(C - p, A / 2)}`;
  else if (m === "Ginástica") d = r(p * 1.6, p * 1.6, w - 3.2 * p, h - 3.2 * p) + `M${p * 1.6} ${p * 1.6}L${w - p * 1.6} ${h - p * 1.6}M${w - p * 1.6} ${p * 1.6}L${p * 1.6} ${h - p * 1.6}`;
  else if (m === "Atletismo") return <>{[0, 1, 2, 3].map((i) => { const q = p + i * e * 0.07; return <rect key={i} className="marcas" x={q} y={q} width={Math.max(1, w - 2 * q)} height={Math.max(1, h - 2 * q)} rx={(e - 2 * q) / 2} />; })}</>;
  else if (m === "Judo" || m === "Karaté") d = r(p, p, w - 2 * p, h - 2 * p) + r(w * 0.2, h * 0.2, w * 0.6, h * 0.6);
  else if (m === "Patinagem") return <><rect className="marcas" x={p} y={p} width={w - 2 * p} height={h - 2 * p} rx={e * 0.24} /><path className="marcas" d={meio + circ(C / 2, A / 2, A * 0.13)} /></>;
  else if (m === "Ciclismo") return <><path className="marcas" d={`M${P(0, A * 0.16)}L${P(C, A * 0.16)}M${P(0, A * 0.84)}L${P(C, A * 0.84)}`} /><path className="marcas" d={`M${P(0, A / 2)}L${P(C, A / 2)}`} strokeDasharray="11 9" /></>;
  else if (m === "Automobilismo") { const q = e / 7; extra = <path className="faixas forte" d={linhas(2 * Math.ceil(C / q), (i) => (i % 2 ? rc(Math.floor(i / 2) * q, Math.floor(i / 2) % 2 ? 0 : q, q, q) : ""))} />; }
  else if (m === "Golfe") { extra = <ellipse className="faixas" cx={w * 0.62} cy={h * 0.6} rx={w * 0.3} ry={h * 0.26} />; d = `M${w * 0.68} ${h * 0.62}V${h * 0.3}l${e * 0.16} ${e * 0.06}l${-e * 0.16} ${e * 0.06}`; }
  else if (m === "Tiro") d = [0.42, 0.29, 0.16, 0.05].map((z) => circ(C / 2, A / 2, e * z)).join("");
  else if (m === "Vela" || m === "Pesca desportiva") d = ondas(Math.max(2, Math.round(h / 17)));
  else if (m === "Columbofilia") d = `M${w * 0.2} ${h * 0.34}q${e * 0.09} ${-e * 0.12} ${e * 0.16} 0q${e * 0.07} ${-e * 0.12} ${e * 0.16} 0M${w * 0.56} ${h * 0.7}q${e * 0.08} ${-e * 0.1} ${e * 0.14} 0q${e * 0.06} ${-e * 0.1} ${e * 0.14} 0`;
  return <>{extra}{d && <path className="marcas" d={d} />}</>;
}
