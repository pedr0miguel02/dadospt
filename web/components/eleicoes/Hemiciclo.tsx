/**
 * O hemiciclo: um ponto por mandato, em filas de semicírculo, com as forças políticas da esquerda
 * para a direita (a ordem do ESPETRO) e, dentro de cada partido, as candidaturas pela ordem dos
 * votos. Uma coligação fica com a cor do partido que a lidera. Sem estado: serve no servidor e no
 * navegador.
 */
import { ordemEspetro } from "@/lib/partidos";
import { type Candidatura } from "@/lib/eleicoesCalc";

interface Lugar { x: number; y: number; ang: number }

function lugares(n: number): { pontos: Lugar[]; raio: number } {
  const filas = Math.max(1, Math.min(12, Math.round(Math.sqrt(n / 3.6))));
  const r0 = filas === 1 ? 1 : 0.42;
  const raios = Array.from({ length: filas }, (_, i) => (filas === 1 ? 1 : r0 + ((1 - r0) * i) / (filas - 1)));
  const soma = raios.reduce((s, r) => s + r, 0);
  // Lugares por fila, proporcionais ao comprimento do arco; o arredondamento acerta-se na fila de fora
  const porFila = raios.map((r) => Math.max(1, Math.round((n * r) / soma)));
  let dif = n - porFila.reduce((s, k) => s + k, 0);
  for (let i = filas - 1; dif !== 0; i = (i - 1 + filas) % filas) {
    if (dif > 0) { porFila[i] += 1; dif -= 1; } else if (porFila[i] > 1) { porFila[i] -= 1; dif += 1; }
  }
  const pontos: Lugar[] = [];
  raios.forEach((r, i) => {
    const k = porFila[i];
    for (let j = 0; j < k; j++) {
      const ang = k === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (k - 1);
      pontos.push({ x: r * Math.cos(ang), y: -r * Math.sin(ang), ang });
    }
  });
  // Da esquerda para a direita; no mesmo ângulo, de dentro para fora
  pontos.sort((a, b) => b.ang - a.ang || Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const passo = filas === 1 ? Math.PI / Math.max(1, n) : (1 - r0) / (filas - 1);
  const raio = Math.min(passo * 0.42, (Math.PI * r0) / Math.max(1, porFila[0]) * 0.42, 0.09);
  return { pontos, raio };
}

export function Hemiciclo({ cands, rotulo, classe = "", total = true, escolhidos }: {
  cands: Candidatura[];
  rotulo: string;
  classe?: string;
  /** Mostra o número de mandatos ao centro. */
  total?: boolean;
  /** Simulador de maioria: as candidaturas escolhidas (as outras ficam esbatidas). */
  escolhidos?: Set<string>;
}) {
  const comLugar = cands
    .filter((c) => c.mandatos > 0)
    .sort((a, b) => ordemEspetro(a.id) - ordemEspetro(b.id) || b.votos - a.votos);
  const n = comLugar.reduce((s, c) => s + c.mandatos, 0);
  if (!n) return null;
  const { pontos, raio } = lugares(n);
  const cores: string[] = [];
  const apagado: boolean[] = [];
  const vazio = !escolhidos || escolhidos.size === 0;
  for (const c of comLugar) for (let i = 0; i < c.mandatos; i++) { cores.push(c.cor); apagado.push(!vazio && !escolhidos!.has(c.sigla)); }
  const m = raio + 0.02;
  return (
    <svg
      className={`hemiciclo ${classe}`}
      viewBox={`${-1 - m} ${-1 - m} ${2 + 2 * m} ${1 + 2 * m}`}
      {...(rotulo ? { role: "img", "aria-label": rotulo } : { "aria-hidden": true })}
    >
      {pontos.map((p, i) => (
        // Coordenadas com 4 casas: o servidor e o navegador podem diferir na última casa dos senos e cossenos
        <circle key={i} cx={Number(p.x.toFixed(4))} cy={Number(p.y.toFixed(4))} r={Number(raio.toFixed(4))} style={{ fill: cores[i], opacity: apagado[i] ? 0.16 : 1, "--k": i } as React.CSSProperties} />
      ))}
      {total && <text x="0" y={-0.03} className="hemiciclo-total" textAnchor="middle">{n}</text>}
    </svg>
  );
}
