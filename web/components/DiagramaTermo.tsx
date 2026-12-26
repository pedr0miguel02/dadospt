import { curveMonotoneX, line } from "d3-shape";
import type { Diagrama } from "@/lib/glossario";

import { Revelar } from "./Revelar";

/**
 * Esquemas do glossário: ilustram um conceito de leitura dos números, sem dados reais (os
 * únicos números escritos são os do exemplo do próprio texto do termo). Desenham-se quando
 * entram no ecrã: as barras crescem, as linhas traçam-se (pathLength = 1) e as etiquetas
 * aparecem no fim. Com "reduzir movimento" ou sem JavaScript, aparecem logo completos.
 */

const ROTULOS: Record<Diagrama, string> = {
  homologa: "Esquema: oito barras trimestrais de dois anos; uma seta liga o 3.º trimestre do ano anterior ao 3.º trimestre deste ano.",
  cadeia: "Esquema: oito barras trimestrais de dois anos; uma seta liga o 2.º trimestre ao 3.º trimestre deste ano.",
  pp: "Esquema: duas barras, de 6 % e de 6,5 %; a diferença é de 0,5 pontos percentuais, ou cerca de 8 % em termos relativos.",
  quebra: "Esquema: uma linha muda de nível depois de uma linha vertical pontilhada, que marca a mudança de método.",
  provisorio: "Esquema: uma linha contínua termina num troço a tracejado, que corresponde aos valores provisórios.",
  mediana: "Esquema: nove valores ordenados, com o do meio destacado como mediana; um valor muito alto faz com que a média seja superior à mediana.",
  indice: "Esquema: uma linha parte de 100 no período de referência e sobe acima dessa linha.",
  sazonalidade: "Esquema: uma série original sobe e desce todos os anos na mesma época; a série ajustada mostra só a tendência.",
};

const BASE = 112;

// Linhas suaves, como nos gráficos dos indicadores
const gerador = line<[number, number]>().curve(curveMonotoneX);
function linha(pts: [number, number][]): string {
  return gerador(pts) ?? "";
}

function Trimestres({ destaque, arco }: { destaque: [number, number]; arco: string }) {
  const alturas = [34, 46, 58, 40, 40, 52, 66, 46];
  const cx = (i: number) => 22 + i * 26 + 8;
  const [a, b] = destaque;
  const ya = BASE - alturas[a];
  const yb = BASE - alturas[b];
  const topo = Math.min(ya, yb) - (b - a > 1 ? 30 : 20);
  return (
    <>
      <line className="dg-eixo" x1="14" x2="226" y1={BASE} y2={BASE} />
      {alturas.map((h, i) => (
        <rect key={i} className={`dg-barra${i === a || i === b ? " dg-barra-destaque" : ""}`} x={22 + i * 26} y={BASE - h} width="16" height={h} rx="2" style={{ "--k": i } as React.CSSProperties} />
      ))}
      {alturas.map((_, i) => (
        <text key={`t${i}`} className="dg-texto" x={cx(i)} y={BASE + 12} textAnchor="middle">T{(i % 4) + 1}</text>
      ))}
      <text className="dg-texto" x={cx(1.5)} y={BASE + 25} textAnchor="middle">ano anterior</text>
      <text className="dg-texto" x={cx(5.5)} y={BASE + 25} textAnchor="middle">este ano</text>
      <path className="dg-traco dg-seta" pathLength={1} d={`M${cx(a)} ${ya - 5} C${cx(a)} ${topo} ${cx(b)} ${topo} ${cx(b)} ${yb - 7}`} />
      <path className="dg-ponta" d={`M${cx(b) - 4} ${yb - 12} L${cx(b)} ${yb - 6} L${cx(b) + 4} ${yb - 12}`} />
      <text className="dg-texto dg-forte dg-etiqueta" x={(cx(a) + cx(b)) / 2} y={topo + 3} textAnchor="middle">{arco}</text>
    </>
  );
}

function Conteudo({ tipo }: { tipo: Diagrama }) {
  switch (tipo) {
    case "homologa":
      return <Trimestres destaque={[2, 6]} arco="homóloga" />;
    case "cadeia":
      return <Trimestres destaque={[5, 6]} arco="em cadeia" />;
    case "pp": {
      const h1 = 72;
      const h2 = 78;
      return (
        <>
          <line className="dg-eixo" x1="20" x2="150" y1={BASE} y2={BASE} />
          <rect className="dg-barra" x="34" y={BASE - h1} width="40" height={h1} rx="2" style={{ "--k": 0 } as React.CSSProperties} />
          <rect className="dg-barra dg-barra-destaque" x="92" y={BASE - h2} width="40" height={h2} rx="2" style={{ "--k": 1 } as React.CSSProperties} />
          <text className="dg-texto dg-forte" x="54" y={BASE - h1 - 6} textAnchor="middle">6 %</text>
          <text className="dg-texto dg-forte" x="112" y={BASE - h2 - 6} textAnchor="middle">6,5 %</text>
          <text className="dg-texto" x="54" y={BASE + 13} textAnchor="middle">antes</text>
          <text className="dg-texto" x="112" y={BASE + 13} textAnchor="middle">depois</text>
          <line className="dg-guia" x1="74" x2="150" y1={BASE - h1} y2={BASE - h1} />
          <line className="dg-guia" x1="132" x2="150" y1={BASE - h2} y2={BASE - h2} />
          <path className="dg-chaveta" d={`M150 ${BASE - h2} h5 v${h2 - h1} h-5`} />
          <text className="dg-texto dg-grande dg-etiqueta" x="162" y={BASE - h1 + 2}>+0,5 p.p.</text>
          <text className="dg-texto dg-etiqueta" x="162" y={BASE - h1 + 18}>cerca de +8 %</text>
        </>
      );
    }
    case "quebra":
      return (
        <>
          <line className="dg-eixo" x1="10" x2="230" y1={BASE} y2={BASE} />
          <path className="dg-traco" pathLength={1} d={linha([[12, 78], [30, 74], [48, 80], [66, 72], [84, 76], [102, 70], [118, 73]])} />
          <line className="dg-quebra" x1="128" x2="128" y1="22" y2={BASE} />
          <path className="dg-traco dg-traco-2" pathLength={1} d={linha([[138, 50], [156, 46], [174, 52], [192, 44], [210, 48], [228, 42]])} />
          <text className="dg-texto dg-forte dg-etiqueta" x="128" y="15" textAnchor="middle">quebra de série</text>
          <text className="dg-texto" x="64" y={BASE + 14} textAnchor="middle">método antigo</text>
          <text className="dg-texto" x="184" y={BASE + 14} textAnchor="middle">método novo</text>
        </>
      );
    case "provisorio":
      return (
        <>
          <line className="dg-eixo" x1="10" x2="230" y1={BASE} y2={BASE} />
          <path className="dg-traco" pathLength={1} d={linha([[12, 92], [40, 84], [68, 88], [96, 72], [124, 76], [152, 60], [180, 64]])} />
          <path className="dg-traco-provisorio dg-etiqueta" d={linha([[180, 64], [206, 48], [228, 52]])} />
          <circle className="dg-ponto dg-etiqueta" cx="228" cy="52" r="3.2" />
          <text className="dg-texto dg-forte dg-etiqueta" x="204" y="34" textAnchor="middle">provisório</text>
          <text className="dg-texto" x="96" y={BASE + 14} textAnchor="middle">definitivo</text>
        </>
      );
    case "mediana": {
      const v = [18, 24, 28, 32, 36, 40, 46, 52, 96];
      const media = v.reduce((s, x) => s + x, 0) / v.length;
      return (
        <>
          <line className="dg-eixo" x1="10" x2="230" y1={BASE} y2={BASE} />
          {v.map((h, i) => (
            <g key={i} className={`dg-pirulito${i === 4 ? " dg-barra-destaque" : ""}`} style={{ "--k": i } as React.CSSProperties}>
              <line x1={24 + i * 24} x2={24 + i * 24} y1={BASE} y2={BASE - h} />
              <circle cx={24 + i * 24} cy={BASE - h} r={i === 4 ? 4.5 : 3.5} />
            </g>
          ))}
          <line className="dg-guia dg-etiqueta" x1="10" x2="230" y1={BASE - media} y2={BASE - media} />
          <text className="dg-texto dg-etiqueta" x="10" y={BASE - media - 5}>média</text>
          <text className="dg-texto dg-forte dg-etiqueta" x={24 + 4 * 24} y={BASE - 36 - 11} textAnchor="middle">mediana</text>
        </>
      );
    }
    case "indice":
      return (
        <>
          <line className="dg-eixo" x1="26" x2="230" y1={BASE} y2={BASE} />
          <line className="dg-guia" x1="26" x2="230" y1="80" y2="80" />
          <text className="dg-texto dg-forte" x="20" y="84" textAnchor="end">100</text>
          <path className="dg-traco" pathLength={1} d={linha([[30, 80], [62, 74], [94, 66], [126, 70], [158, 56], [190, 48], [226, 38]])} />
          <circle className="dg-ponto" cx="30" cy="80" r="3.6" />
          <text className="dg-texto dg-etiqueta" x="30" y="99">período de referência</text>
        </>
      );
    case "sazonalidade": {
      const sazonal = [8, -6, -12, 10];
      const pts: [number, number][] = [];
      const tendencia: [number, number][] = [];
      for (let k = 0; k <= 18; k++) {
        const x = 12 + k * 12;
        const t = 92 - k * 2.4;
        tendencia.push([x, Math.round(t * 10) / 10]);
        pts.push([x, Math.round((t + sazonal[k % 4]) * 10) / 10]);
      }
      return (
        <>
          <line className="dg-eixo" x1="10" x2="230" y1={BASE} y2={BASE} />
          <path className="dg-traco-fraco" pathLength={1} d={linha(pts)} />
          <path className="dg-traco dg-traco-2" pathLength={1} d={linha(tendencia)} />
          <line className="dg-traco-fraco dg-legenda" x1="12" x2="30" y1="14" y2="14" />
          <text className="dg-texto" x="36" y="18">original</text>
          <line className="dg-traco dg-legenda" x1="96" x2="114" y1="14" y2="14" />
          <text className="dg-texto dg-forte" x="120" y="18">ajustada de sazonalidade</text>
        </>
      );
    }
  }
}

export function DiagramaTermo({ tipo }: { tipo: Diagrama }) {
  return (
    <Revelar como="figure" className="diagrama" limiar={0.45}>
      <svg viewBox="0 0 240 140" role="img" aria-label={ROTULOS[tipo]}>
        <Conteudo tipo={tipo} />
      </svg>
    </Revelar>
  );
}
