"use client";

/**
 * Gráficos de barras por período (anos, trimestres, dias) em que se lê o valor de cada período:
 * ao passar o rato ou o dedo por cima, o quadro por cima do gráfico mostra o período e os valores.
 * Um toque (ou um clique) deixa esse período escolhido; com o teclado, as setas mudam de período.
 *
 * Os valores chegam já escritos (o servidor formata-os), para o mesmo gráfico servir euros, dias,
 * milímetros ou contratos.
 */
import { useEffect, useRef, useState } from "react";

export interface LinhaLeitura {
  nome: string;
  valor: string;
  /** Classe da amostra de cor (ex.: "gp-cor-forte"); sem ela, a linha não leva amostra. */
  cor?: string;
}

export interface PeriodoBarra {
  /** No eixo: "16", "2024". */
  curto: string;
  /** No quadro: "2016", "março de 2024", "terça-feira, 8 de dezembro". */
  longo: string;
  /** Valores empilhados, de baixo para cima (vazio = sem dados). */
  partes: number[];
  /** Uma linha horizontal na barra (ex.: o limite da dívida). */
  marca?: number | null;
  /** Classe extra da coluna (ex.: "acima-60"). */
  tom?: string;
  linhas: LinhaLeitura[];
}

/** Escolha de um período: o ponteiro mostra, o toque fixa, as setas andam. */
export function usePeriodo(n: number, inicial: number) {
  const [fixo, setFixo] = useState(inicial);
  const [sobre, setSobre] = useState<number | null>(null);
  const atual = Math.max(0, Math.min(n - 1, sobre ?? fixo));
  const teclas = (e: React.KeyboardEvent) => {
    const passo = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (passo) { e.preventDefault(); setSobre(null); setFixo((k) => Math.max(0, Math.min(n - 1, k + passo))); }
    if (e.key === "Home") { e.preventDefault(); setSobre(null); setFixo(0); }
    if (e.key === "End") { e.preventDefault(); setSobre(null); setFixo(n - 1); }
  };
  return { atual, fixo, setFixo, sobre, setSobre, teclas };
}

/** Índice do período debaixo do ponteiro, numa fila de n colunas iguais. */
export function indicePonteiro(e: React.PointerEvent, el: HTMLElement | null, n: number): number | null {
  const r = el?.getBoundingClientRect();
  if (!r || r.width <= 0) return null;
  return Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)));
}

export function Leitura({ periodo, linhas, classe = "" }: { periodo: string; linhas: LinhaLeitura[]; classe?: string }) {
  return (
    <div className={`gp-leitura ${classe}`} aria-hidden="true">
      <span className="gp-leitura-periodo">{periodo}</span>
      <ul>
        {linhas.map((l) => (
          <li key={l.nome}>
            {l.cor && <i className={`gp-cor ${l.cor}`} />}
            <span>{l.nome}</span>
            <b>{l.valor}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarrasPeriodos({ periodos, classes, rotulo, altura = 140, eixo = "todos", inicial, classe = "", aoMudar }: {
  periodos: PeriodoBarra[];
  /** Classe de cada parte empilhada, de baixo para cima. */
  classes: string[];
  /** O que o gráfico mostra (para leitores de ecrã). */
  rotulo: string;
  altura?: number;
  /** "todos": um rótulo por coluna; "pontas": só o primeiro e o último período. */
  eixo?: "todos" | "pontas";
  inicial?: number;
  classe?: string;
  /** Avisa do período que se está a ver (para o resto da página o seguir). */
  aoMudar?: (indice: number) => void;
}) {
  const n = periodos.length;
  const ultimoComDados = (() => { for (let k = n - 1; k >= 0; k--) if (periodos[k].partes.length) return k; return n - 1; })();
  const { atual, setFixo, setSobre, teclas } = usePeriodo(n, inicial ?? ultimoComDados);
  useEffect(() => { aoMudar?.(atual); }, [atual]); // eslint-disable-line react-hooks/exhaustive-deps
  const fila = useRef<HTMLOListElement>(null);
  const max = Math.max(...periodos.map((p) => Math.max(p.partes.reduce((t, v) => t + v, 0), p.marca ?? 0)), 1e-9);
  const p = periodos[atual];
  const texto = (q: PeriodoBarra) => `${q.longo}: ${q.linhas.map((l) => `${l.nome} ${l.valor}`).join("; ")}`;
  return (
    <div className={`gper ${classe}`}>
      <Leitura periodo={p.longo} linhas={p.linhas} />
      <div
        className="gp-area"
        role="slider"
        tabIndex={0}
        aria-label={`${rotulo}. Use as setas para mudar de período.`}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={atual}
        aria-valuetext={texto(p)}
        onKeyDown={teclas}
        onPointerMove={(e) => setSobre(indicePonteiro(e, fila.current, n))}
        onPointerDown={(e) => { const k = indicePonteiro(e, fila.current, n); if (k !== null) setFixo(k); }}
        onPointerLeave={() => setSobre(null)}
      >
        <ol ref={fila} className="gp-barras" style={{ height: altura }}>
          {periodos.map((q, k) => {
            const total = q.partes.reduce((t, v) => t + v, 0);
            return (
              <li key={q.longo} className={`${k === atual ? "ativo" : ""} ${q.tom ?? ""}`}>
                <span className="gp-coluna" style={{ height: `${(total / max) * 100}%`, minHeight: total > 0 ? 2 : 0 }}>
                  {/* Cada parte ocupa a sua fração da coluna (somam 1: com valores abaixo de 1, o flex deixaria a coluna meio vazia) */}
                  {q.partes.map((v, j) => (
                    <span key={j} className={classes[j] ?? ""} style={{ flexGrow: total > 0 ? v / total : 0, flexBasis: 0 }} />
                  )).reverse()}
                </span>
                {q.marca != null && <span className="gp-marca" style={{ bottom: `${(q.marca / max) * 100}%` }} />}
              </li>
            );
          })}
        </ol>
        {eixo === "todos" ? (
          <ol className="gp-eixo" aria-hidden="true">
            {periodos.map((q, k) => <li key={q.longo} className={k === atual ? "ativo" : ""}>{q.curto}</li>)}
          </ol>
        ) : (
          <p className="gp-eixo-pontas" aria-hidden="true"><span>{periodos[0].curto}</span><span>{periodos[n - 1].curto}</span></p>
        )}
      </div>
    </div>
  );
}
