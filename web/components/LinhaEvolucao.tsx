/**
 * A evolução de um valor numa linha pequena (sem eixos), com o primeiro e o último período por baixo.
 * Desenhada na compilação: a linha estica com a coluna e o ponto final fica no sítio certo em
 * qualquer largura (é um elemento à parte, não um círculo do SVG, que se deformaria).
 */
import { compactar } from "@/lib/caminho";
import { valorComUnidade } from "@/lib/formato";
import { periodoCurto } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

const ALTURA = 28;
const MARGEM = 3;

export function LinhaEvolucao({ pontos, frequencia, unidade, casas }: {
  pontos: [number, string, number][];
  frequencia: Frequencia;
  unidade: string;
  casas: number;
}) {
  if (pontos.length < 4) return null;
  const i0 = pontos[0][0];
  const i1 = pontos[pontos.length - 1][0];
  const vs = pontos.map((p) => p[2]);
  const min = Math.min(...vs);
  const max = Math.max(...vs);
  const x = (i: number) => ((i - i0) / Math.max(1, i1 - i0)) * 100;
  const y = (v: number) => (max === min ? ALTURA / 2 : MARGEM + (1 - (v - min) / (max - min)) * (ALTURA - 2 * MARGEM));
  // Coordenadas com uma casa decimal, depois relativas (lib/caminho.ts): a linha vai em cada linha das
  // tabelas dos concelhos e distritos, por isso o desenho mais curto conta.
  const n = (v: number) => String(Math.round(v * 10) / 10);
  const d = compactar("M" + pontos.map((p) => `${n(x(p[0]))},${n(y(p[2]))}`).join("L"));
  const [, pa, va] = pontos[0];
  const [, pb, vb] = pontos[pontos.length - 1];
  const descricao = `${periodoCurto(pa, frequencia)}: ${valorComUnidade(va, unidade, casas)}. ${periodoCurto(pb, frequencia)}: ${valorComUnidade(vb, unidade, casas)}.`;
  return (
    <span className="linha-evolucao" role="img" aria-label={`Evolução. ${descricao}`} data-dica={descricao.slice(0, -1).replace(". ", "\n")}>
      <span className="linha-evolucao-traco">
        <svg viewBox={`0 0 100 ${ALTURA}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d={d} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="linha-evolucao-ponto" style={{ top: `${Math.round((y(vb) / ALTURA) * 1000) / 10}%` }} />
      </span>
      <span className="linha-evolucao-periodos" aria-hidden="true">
        <span>{periodoCurto(pa, frequencia)}</span>
        <span>{periodoCurto(pb, frequencia)}</span>
      </span>
    </span>
  );
}
