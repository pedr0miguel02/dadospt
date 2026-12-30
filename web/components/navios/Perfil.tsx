/**
 * O perfil de um navio, desenhado à escala do comprimento: um metro é uma unidade do desenho. A forma é a do tipo de navio (contentores ao alto, convés
 * corrido de um navio-tanque, varandas de um cruzeiro), e não a do próprio navio.
 */
import type { Familia } from "./escalas";

const ALTO: Record<Familia, number> = { cruzeiro: 62, contentores: 48, tanque: 40, graneleiro: 42, roro: 44, vela: 46, militar: 34, rebocador: 20, passageiros: 26, pesca: 20, carga: 34, apoio: 20 };
const r = (v: number) => Math.round(v * 10) / 10;

export function Perfil({ familia, comprimento }: { familia: Familia; comprimento: number }) {
  const L = Math.max(12, comprimento), k = Math.min(1, L / 140), H = Math.max(11, ALTO[familia] * (0.34 + 0.66 * k)), agua = H - 1.2, borda = Math.max(1.8, Math.min(11, L * (familia === "cruzeiro" || familia === "roro" ? 0.055 : 0.05))), D = agua - borda;
  const proa = Math.min(L * 0.09, borda * 1.35), sobe = borda * 0.22;
  const pecas: React.ReactNode[] = [];
  const R = (x: number, y: number, w: number, h: number, c: string, i: number | string) => <rect key={`${c}${i}`} className={c} x={r(x)} y={r(y)} width={r(w)} height={r(h)} rx={r(Math.min(0.8, w / 4, h / 4))} />;
  const ponte = (x: number, w: number, h: number) => { pecas.push(R(x, D - h, w, h, "nau-p-casa", "p"), R(x + w * 0.42, D - h - h * 0.3, w * 0.3, h * 0.32, "nau-p-cor", "f")); for (let y = D - h + 1.6 * k + 0.6; y < D - 2; y += 3) pecas.push(R(x + 0.8, y, w - 1.6, 0.9, "nau-p-vidro", y)); };
  const casa = Math.max(4, L * 0.085), teto = H * 0.62;
  if (familia === "contentores") {
    ponte(L * 0.07, casa, Math.min(D - 3, teto));
    const c = Math.max(3.4, Math.min(12.2, L / 13)), h = 2.6 * (0.55 + 0.45 * k);
    for (let x = L * 0.07 + casa + 2, i = 0; x + c < L - proa * 0.8; x += c + 0.7, i++) { const n = Math.min(Math.floor((D - 4) / h), 2 + Math.round(3.4 * k) - (i % 5 === 3 ? 1 : 0) - (x > L * 0.82 ? 1 : 0)); for (let j = 0; j < n; j++) pecas.push(R(x, D - (j + 1) * h, c, h - 0.35, `nau-p-c${(i * 7 + j * 3) % 4}`, `${i}-${j}`)); }
  } else if (familia === "cruzeiro") {
    const n = Math.max(3, Math.round(9 * k)), h = 3.6 * (0.6 + 0.4 * k);
    for (let j = 0; j < n; j++) { const x0 = L * (0.03 + j * 0.006), x1 = L - proa * 1.1 - j * L * 0.012; pecas.push(R(x0, D - (j + 1) * h, x1 - x0, h + 0.2, "nau-p-casa", `c${j}`), <line key={`v${j}`} className="nau-p-jan" x1={r(x0 + 3)} x2={r(x1 - 5)} y1={r(D - (j + 0.5) * h)} y2={r(D - (j + 0.5) * h)} />); }
    pecas.push(R(L * 0.26, D - n * h - 8 * k, L * 0.05, 8 * k, "nau-p-cor", "ch"), R(L * 0.72, D - n * h - 3 * k, L * 0.06, 3 * k, "nau-p-casa", "po"));
  } else if (familia === "tanque") {
    ponte(L * 0.06, casa, Math.min(D - 3, teto));
    pecas.push(R(L * 0.06 + casa + 2, D - 1.7, L * 0.7, 0.7, "nau-p-ferro", "t"), R(L * 0.5, D - 6 * k - 1, 1.1, 6 * k + 1, "nau-p-ferro", "m"), R(L * 0.5 - 3 * k, D - 6 * k - 1.6, 9 * k, 0.9, "nau-p-ferro", "g"));
    for (let x = L * 0.24; x < L - proa * 1.4; x += Math.max(5, L * 0.07)) pecas.push(R(x, D - 1.7, 0.8, 1.7, "nau-p-ferro", x));
  } else if (familia === "graneleiro" || familia === "carga") {
    ponte(L * 0.05, casa, Math.min(D - 3, teto));
    const a = L * 0.05 + casa + 3, b = L - proa * 1.25, n = familia === "carga" ? 2 : Math.max(3, Math.round(L / 34)), w = (b - a) / n;
    for (let i = 0; i < n; i++) pecas.push(R(a + i * w + w * 0.07, D - 2.6 * k - 0.6, w * 0.86, 2.6 * k + 0.6, "nau-p-cor", `e${i}`));
    if (L < 215) for (let i = 1; i < n; i++) pecas.push(R(a + i * w - 0.8, D - 13 * k, 1.6, 13 * k, "nau-p-ferro", `g${i}`), <line key={`l${i}`} className="nau-p-linha" x1={r(a + i * w)} y1={r(D - 12.5 * k)} x2={r(a + i * w + w * 0.6)} y2={r(D - 6 * k)} />);
  } else if (familia === "roro") { pecas.push(R(L * 0.03, D - H * 0.42, L * 0.86, H * 0.42, "nau-p-casa", "r"), R(L * 0.72, D - H * 0.55, L * 0.12, H * 0.13, "nau-p-casa", "p"), R(L * 0.2, D - H * 0.56, L * 0.05, H * 0.14, "nau-p-cor", "f")); for (let x = L * 0.09; x < L * 0.84; x += L * 0.09) pecas.push(R(x, D - H * 0.3, L * 0.05, 1.3, "nau-p-vidro", x)); }
  else if (familia === "vela") {
    const n = L > 40 ? 3 : L > 18 ? 2 : 1;
    for (let i = 0; i < n; i++) { const x = L * (n === 1 ? 0.52 : 0.22 + (i * 0.52) / (n - 1)), h = D - 1 - (i === 1 || n === 1 ? 0 : H * 0.09); pecas.push(R(x - 0.35, D - h, 0.7, h, "nau-p-ferro", `m${i}`)); if (L > 40) for (const y of [0.35, 0.55, 0.75]) pecas.push(R(x - L * 0.09 * (1.2 - y * 0.6), D - h * y, L * 0.18 * (1.2 - y * 0.6), 0.8, "nau-p-ferro", `v${i}${y}`)); else pecas.push(<path key={`t${i}`} className="nau-p-casa" d={`M${r(x - 0.7)} ${r(D - h * 0.94)}V${r(D - 1.4)}H${r(x - L * 0.3)}Z`} />); }
    pecas.push(<line key="g" className="nau-p-linha" x1={L - 0.6} y1={r(D - sobe)} x2={r(L * 0.6)} y2={r(H * 0.12)} />);
  } else if (familia === "militar") pecas.push(R(L * 0.3, D - H * 0.24, L * 0.34, H * 0.24, "nau-p-casa", "a"), R(L * 0.5, D - H * 0.42, L * 0.11, H * 0.19, "nau-p-casa", "b"), R(L * 0.4, D - H * 0.66, 0.9, H * 0.42, "nau-p-ferro", "m"), R(L * 0.76, D - H * 0.1, L * 0.07, H * 0.1, "nau-p-ferro", "c"));
  else if (familia === "passageiros") { const h = Math.min(D - 2, H * 0.24); for (let j = 0; j < 2; j++) pecas.push(R(L * (0.05 + j * 0.05), D - (j + 1) * h, L * (0.84 - j * 0.14), h, "nau-p-casa", `d${j}`), <line key={`v${j}`} className="nau-p-jan" x1={r(L * 0.12)} x2={r(L * (0.84 - j * 0.12))} y1={r(D - (j + 0.5) * h)} y2={r(D - (j + 0.5) * h)} />); pecas.push(R(L * 0.4, D - 2 * h - h * 0.5, L * 0.08, h * 0.5, "nau-p-cor", "f")); }
  else if (familia === "pesca") pecas.push(R(L * 0.52, D - H * 0.34, L * 0.2, H * 0.34, "nau-p-casa", "c"), R(L * 0.3, D - H * 0.56, 0.7, H * 0.56, "nau-p-ferro", "m"), <line key="l" className="nau-p-linha" x1={r(L * 0.3)} y1={r(D - H * 0.54)} x2={r(L * 0.04)} y2={r(D - 1)} />);
  else if (familia === "rebocador") pecas.push(R(L * 0.42, D - H * 0.3, L * 0.3, H * 0.3, "nau-p-casa", "c"), R(L * 0.48, D - H * 0.5, L * 0.17, H * 0.2, "nau-p-vidro", "v"), R(L * 0.32, D - H * 0.36, L * 0.06, H * 0.36, "nau-p-cor", "f"));
  else pecas.push(R(L * 0.12, D - H * 0.24, L * 0.16, H * 0.24, "nau-p-casa", "c"), R(L * 0.55, D - H * 0.44, 0.9, H * 0.44, "nau-p-ferro", "m"), <line key="l" className="nau-p-linha" x1={r(L * 0.55)} y1={r(D - H * 0.42)} x2={r(L * 0.86)} y2={r(D - H * 0.2)} />);
  const casco = familia === "apoio" ? `M0.500 ${r(D)}H${r(L - 0.5)}L${r(L - 1.5)} ${r(H)}H1.500Z` : `M0.500 ${r(D - 0.4)}H${r(L - proa * 1.3)}L${r(L - 0.3)} ${r(D - sobe)}L${r(L - proa * 0.62)} ${r(H)}H${r(Math.min(3, L * 0.03))}Z`;
  // A faixa vermelha junto à linha de água, cortada pelo casco
  const F = borda * 0.26, tras = familia === "apoio" ? 1 : Math.min(3, L * 0.03), frente = familia === "apoio" ? 1 : proa * 0.62, sob = familia === "apoio" ? 0 : sobe, q = (agua + 1.2 - F - (D - sob)) / (agua + 1.2 - (D - sob));
  const faixa = `M${r(0.5 + (tras - 0.5) * q)} ${r(H - F)}H${r(L - 0.3 - (frente - 0.3) * q)}L${r(L - frente)} ${r(H)}H${r(tras)}Z`;
  return (
    <svg className="nau-perfil" data-familia={familia} viewBox={`0 0 ${r(L)} ${r(H)}`} style={{ "--l": r(L), "--h": r(H) } as React.CSSProperties} aria-hidden="true">
      {pecas}<path className="nau-p-casco" d={casco} /><path className="nau-p-agua" d={faixa} />
    </svg>
  );
}
