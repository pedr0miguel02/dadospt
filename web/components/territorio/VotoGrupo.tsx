"use client";

/**
 * Como um distrito ou uma região votou em todas as legislativas desde 1975: cada camada é um partido, da esquerda para a
 * direita do espetro (a esquerda em baixo), e a altura é a percentagem de votantes. Passar por uma eleição mostra os
 * resultados e, nos círculos eleitorais, um ponto por deputado eleito.
 */
import { useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";

import "./territorio.css";

export interface PartidoVoto { id: string; sigla: string; nome: string; cor: string; simbolo: [string, number, number] | null; pct: (number | null)[]; mandatos: number[] }
export interface DadosVoto { eleicoes: { id: string; data: string; participacao: number | null }[]; partidos: PartidoVoto[]; restantes: (number | null)[]; brancos: (number | null)[]; comMandatos: boolean }

const pc = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

export function VotoGrupo({ dados, nome }: { dados: DadosVoto; nome: string }) {
  const { eleicoes, partidos, restantes, brancos, comMandatos } = dados;
  const [k, setK] = useState(eleicoes.length - 1);
  const [so, setSo] = useState<string | null>(null);
  const camadas: Camada[] = [
    ...partidos.map((p) => ({ chave: p.id, nome: p.sigla, cor: 1, fundo: p.cor, valores: p.pct })),
    { chave: "outros", nome: "Outros", cor: 0, valores: restantes },
    { chave: "brancos", nome: "Brancos e nulos", cor: 0, fundo: "var(--linha)", valores: brancos },
  ];
  const e = eleicoes[k];
  const lista = partidos.filter((p) => p.pct[k]).sort((a, b) => b.pct[k]! - a.pct[k]!);
  const total = lista.reduce((t, p) => t + p.mandatos[k], 0);
  return (
    <div className="vg">
      <AreasEmpilhadas anos={eleicoes.map((x) => x.id)} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} peso formatar={pc} rotulo={`Votos em cada eleição legislativa, ${nome}`} altura={380} passo={3} />
      <div className="vg-lado" aria-live="polite">
        <p className="vg-ano"><b>{e.id}</b><span>{e.data}{e.participacao !== null && <><br />{pc(e.participacao)} de participação</>}</span></p>
        <ol className="vg-lista">
          {lista.map((p) => (
            <li key={p.id} className={so && so !== p.id ? "apagada" : undefined}>
              <button type="button" aria-pressed={so === p.id} onClick={() => setSo(so === p.id ? null : p.id)}>
                <i style={{ background: p.cor }} />
                <span className="vg-simbolo">{p.simbolo && <img src={p.simbolo[0]} width={p.simbolo[1]} height={p.simbolo[2]} alt="" loading="lazy" />}</span>
                <span className="vg-nome" title={p.nome}>{p.sigla}</span>
                <span className="vg-pct">{pc(p.pct[k]!)}</span>
              </button>
              {comMandatos && p.mandatos[k] > 0 && <span className="vg-deputados" role="img" aria-label={`${p.mandatos[k]} ${p.mandatos[k] === 1 ? "deputado" : "deputados"}`}>{Array.from({ length: p.mandatos[k] }, (_, i) => <i key={i} style={{ background: p.cor }} />)}</span>}
            </li>
          ))}
        </ol>
        {comMandatos && total > 0 && <p className="vg-nota">Cada ponto é um deputado: {total} eleitos por este círculo em {e.id}.</p>}
      </div>
    </div>
  );
}
