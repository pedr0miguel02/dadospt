"use client";

/**
 * As contas de uma câmara (ou de todas) em cada ano desde 2003: em cima, a rubrica escolhida, ano a ano; em baixo,
 * todas as rubricas com a sua evolução, o valor e o peso no ano que se está a ver. Passar por um ano no gráfico muda
 * os valores da lista; carregar numa rubrica leva-a para o gráfico.
 */
import { useMemo, useState } from "react";

import { BarrasPeriodos, type PeriodoBarra } from "@/components/GraficosPeriodo";
import { Seletor } from "@/components/Seletor";
import type { HistoricoContas as Dados, LadoHistorico, LinhaHistorico } from "@/lib/contasLongasTipos";
import { euros, percentagem } from "@/lib/euros";

const COR: Record<LadoHistorico["id"], string> = { r: "hc-r", d: "hc-d", i: "hc-i" };

/** As barras de uma rubrica num só desenho (uma por ano), com o ano que se está a ver destacado. */
function Mini({ valores, atual }: { valores: (number | null)[]; atual: number }) {
  const max = Math.max(...valores.map((v) => v ?? 0), 1);
  const barra = (v: number | null, k: number) => {
    const h = v && v > 0 ? Math.max((v / max) * 30, 1) : 0;
    return h ? `M${k * 6} 30h5v${-Math.round(h * 10) / 10}h-5z` : "";
  };
  return (
    <svg className="hc-mini" viewBox={`0 0 ${valores.length * 6 - 1} 30`} preserveAspectRatio="none" aria-hidden="true">
      <path className="hc-mini-barras" d={valores.map(barra).join("")} />
      <path className="hc-mini-ativa" d={barra(valores[atual], atual)} />
    </svg>
  );
}

export function HistoricoContas({ dados, todas = false, inicial = "r" }: { dados: Dados; todas?: boolean; inicial?: LadoHistorico["id"] }) {
  const { anos, lados } = dados;
  const [id, setId] = useState<LadoHistorico["id"]>(inicial);
  const [chave, setChave] = useState<string | null>(null);
  const [k, setK] = useState(anos.length - 1);
  const lado = lados.find((l) => l.id === id) ?? lados[0];
  const linha: LinhaHistorico | null = lado.linhas.find((l) => l.chave === chave) ?? null;
  const pai = linha?.nivel ? [...lado.linhas].slice(0, lado.linhas.indexOf(linha)).reverse().find((l) => !l.nivel) : null;
  const serie = linha?.valores ?? lado.total;
  const nome = linha?.nome ?? lado.nomeTotal;
  const peso = (v: number | null, i: number) => (v !== null && lado.total[i] ? (v / lado.total[i]!) * 100 : null);

  const periodos: PeriodoBarra[] = useMemo(() => anos.map((a, i) => {
    const v = serie[i];
    const p = linha ? peso(v, i) : null;
    return {
      curto: a.slice(2),
      longo: a,
      partes: v === null ? [] : [Math.max(v, 0)],
      linhas: v === null
        ? [{ nome: "Sem dados", valor: "" }]
        : [{ nome, valor: euros(v) }, ...(p !== null ? [{ nome: `Peso ${id === "r" ? "na receita" : id === "d" ? "na despesa" : "no investimento"}`, valor: percentagem(p) }] : [])],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [anos, serie, nome, id]);

  const primeiro = serie.findIndex((v) => v !== null);
  const comDados = (i: number) => lado.total[i] !== null;
  return (
    <div className={`hc ${COR[id]}`}>
      <div className="arv-controlos">
        <Seletor
          legenda="Ver"
          valor={id}
          opcoes={lados.map((l) => ({ valor: l.id, rotulo: l.nome }))}
          onMudar={(v) => { setId(v as LadoHistorico["id"]); setChave(null); }}
        />
      </div>
      <div className="hc-foco">
        <div className="hc-foco-texto">
          <p className="arv-foco-caminho">{linha ? [lado.nomeTotal, pai?.nome].filter(Boolean).join(" › ") : todas ? "Todas as câmaras" : "Total"}</p>
          <p className="arv-foco-nome">{nome}</p>
          <p className="arv-foco-valor" aria-live="polite">
            {serie[k] === null ? <>Sem dados em {anos[k]}</> : (
              <>
                <b>{euros(serie[k]!)}</b> em {anos[k]}
                {linha && peso(serie[k], k) !== null && <>, {percentagem(peso(serie[k], k)!)} do total</>}
              </>
            )}
          </p>
          {linha && <button type="button" className="hc-voltar" data-sem-imagem="" onClick={() => setChave(null)}>Ver o total</button>}
        </div>
        <BarrasPeriodos
          key={`${id}-${chave ?? ""}`}
          periodos={periodos}
          classes={["hc-barra"]}
          rotulo={`${nome}, em cada ano desde ${anos[Math.max(primeiro, 0)]}`}
          altura={150}
          inicial={k}
          classe="hc-anos"
          aoMudar={setK}
        />
      </div>
      <div className="hc-cabeca" aria-hidden="true">
        <span>Rubrica</span><span>De {anos[0]} a {anos[anos.length - 1]}</span><span>{anos[k]}</span><span>Peso</span>{!todas && <span>Todas as câmaras</span>}
      </div>
      <ul className={`hc-linhas${todas ? " hc-sem-todas" : ""}`}>
        {lado.linhas.map((l) => {
          const v = l.valores[k];
          const p = peso(v, k);
          const t = l.todas?.[k];
          return (
            <li key={l.chave} className={l.nivel ? "hc-parte" : undefined}>
              <button type="button" aria-pressed={l.chave === chave} onClick={() => setChave(l.chave === chave ? null : l.chave)}>
                <span className="hc-nome">{l.nome}</span>
                <Mini valores={l.valores} atual={k} />
                <span className="hc-valor">{v === null ? (comDados(k) ? "—" : "sem dados") : euros(v)}</span>
                <span className="hc-peso"><i style={{ width: `${Math.min(p ?? 0, 100)}%` }} /><b>{p === null ? "—" : percentagem(p)}</b></span>
                {!todas && <span className="hc-todas"><span className="hc-todas-rotulo">Todas as câmaras: </span>{t == null ? "—" : percentagem(t / 10)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
