/**
 * O total das albufeiras desenhado como uma albufeira em corte: o vale, a barragem e a água à altura
 * da percentagem armazenada, com uma linha tracejada no nível de há um ano. A altura é só uma
 * metáfora do volume (numa albufeira real, o volume não cresce a direito com a altura).
 */
import { numero } from "@/lib/formato";

const L = 720;
const A = 300;
const CHEIO = 44; // y dos 100 %
const VAZIO = 262; // y dos 0 %
const PAREDE = 560; // x da face de montante da barragem
const TERRENO = `M0 34 C 90 52, 170 150, 260 214 S 470 262, ${PAREDE} 266`;

const y = (p: number) => VAZIO - (Math.max(0, Math.min(100, p)) / 100) * (VAZIO - CHEIO);

// As duas curvas do terreno (as mesmas de TERRENO), para saber onde a água toca a margem
const CURVAS: [number, number][][] = [
  [[0, 34], [90, 52], [170, 150], [260, 214]],
  [[260, 214], [350, 278], [470, 262], [PAREDE, 266]],
];

function margem(nivel: number): number {
  for (const c of CURVAS) {
    for (let k = 0; k <= 60; k++) {
      const t = k / 60, u = 1 - t;
      const px = u * u * u * c[0][0] + 3 * u * u * t * c[1][0] + 3 * u * t * t * c[2][0] + t * t * t * c[3][0];
      const py = u * u * u * c[0][1] + 3 * u * u * t * c[1][1] + 3 * u * t * t * c[2][1] + t * t * t * c[3][1];
      if (py >= nivel) return px;
    }
  }
  return PAREDE;
}

/** Onde pôr o número: em cima da linha de água, logo depois da margem (em % da figura). */
export function posicaoDoNumero(percentagem: number): { esquerda: string; topo: string } {
  const nivel = y(percentagem);
  return { esquerda: `${((Math.min(margem(nivel), PAREDE - 260) + 18) / L) * 100}%`, topo: `${(nivel / A) * 100}%` };
}

function onda(nivel: number): string {
  // Uma ondulação larga, mais comprida do que o vale, para deslizar sem se ver o fim
  const comprimento = 48;
  let d = `M-${comprimento * 2} ${nivel}`;
  for (let x = -comprimento * 2; x < PAREDE + comprimento * 2; x += comprimento) {
    d += ` q ${comprimento / 4} -3 ${comprimento / 2} 0 t ${comprimento / 2} 0`;
  }
  return `${d} V ${A} H -${comprimento * 2} Z`;
}

export function Barragem({ percentagem, haUmAno }: { percentagem: number; haUmAno: { percentagem: number; data: string } | null }) {
  const nivel = y(percentagem);
  return (
    <svg className="ab-barragem" viewBox={`0 0 ${L} ${A}`} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
      <defs>
        <clipPath id="ab-vale">
          <path d={`${TERRENO} L ${PAREDE} 0 L 0 0 Z`} />
        </clipPath>
        <linearGradient id="ab-agua" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--ab-agua-1)" />
          <stop offset="1" stopColor="var(--ab-agua-2)" />
        </linearGradient>
      </defs>
      {/* Linhas de 25 em 25 % no fundo do vale */}
      {[25, 50, 75, 100].map((p) => (
        <line key={p} x1="0" x2={PAREDE} y1={y(p)} y2={y(p)} className="ab-guia" />
      ))}
      <g clipPath="url(#ab-vale)">
        <rect x="0" y={nivel} width={PAREDE} height={A - nivel} fill="url(#ab-agua)" />
        <path className="ab-onda" d={onda(nivel)} />
        <line className="ab-superficie" x1="0" x2={PAREDE} y1={nivel} y2={nivel} />
      </g>
      {/* Terreno: o vale e, a jusante, o leito do rio */}
      <path className="ab-terreno" d={`${TERRENO} L ${PAREDE} ${A} L 0 ${A} Z`} />
      <path className="ab-terreno" d={`M ${PAREDE + 90} 276 C 650 280, 690 286, ${L} 288 V ${A} H ${PAREDE} Z`} />
      <path className="ab-rio" d={`M ${PAREDE + 96} 282 C 660 285, 696 289, ${L} 291`} />
      {/* A barragem: face de montante a direito, de jusante inclinada */}
      <path className="ab-muro" d={`M ${PAREDE} 26 H ${PAREDE + 26} L ${PAREDE + 104} 284 H ${PAREDE} Z`} />
      <path className="ab-coroamento" d={`M ${PAREDE - 4} 26 H ${PAREDE + 30}`} />
      {[0, 25, 50, 75, 100].map((p) => (
        <g key={p} className="ab-escala">
          <line x1={PAREDE} x2={PAREDE + 9} y1={y(p)} y2={y(p)} />
          <text className="halo" x={PAREDE + 13} y={y(p) + 4}>{p}{" "}%</text>
        </g>
      ))}
      {haUmAno && (
        <g className="ab-ano" data-na-agua={haUmAno.percentagem < percentagem - 4 ? "" : undefined}>
          {/* Só à volta do seu nome, para não atravessar o número grande */}
          <line x1={PAREDE - 176} x2={PAREDE} y1={y(haUmAno.percentagem)} y2={y(haUmAno.percentagem)} clipPath="url(#ab-vale)" />
          <text x={PAREDE - 8} y={y(haUmAno.percentagem) - 7} textAnchor="end">
            Há um ano: {numero(haUmAno.percentagem, 0)}{" "}%
          </text>
        </g>
      )}
    </svg>
  );
}
