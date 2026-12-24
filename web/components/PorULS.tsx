"use client";

/**
 * Os valores de cada Unidade Local de Saúde (ULS) ou hospital, tal como o Portal da Transparência
 * do SNS os publica. Escolhe-se uma unidade para ver a sua evolução; por baixo, todas as unidades
 * do último período, da que tem o valor mais alto para a que tem o mais baixo. As unidades ficam
 * fora do gráfico do total porque, na mesma escala, as linhas de cada uma ficariam coladas ao zero.
 */
import { useMemo, useRef, useState } from "react";

import { Explorador } from "@/components/Explorador";
import { codigoEntidade } from "@/lib/cores";
import { numero } from "@/lib/formato";
import { emPeriodo } from "@/lib/periodos";
import type { GrupoCliente, Ponto, SerieCliente } from "@/lib/tipos";
import { REGIAO_ULS, REGIOES_SNS } from "@/lib/uls";
import { variacaoSerie } from "@/lib/variacao";
import { Variacao } from "./Variacao";

function ultimo(s: SerieCliente): Ponto | null {
  return [...s.pontos].reverse().find((p) => p[1] !== null) ?? null;
}

/** Com que período se compara cada valor na tabela. */
function textoComparacao(s: SerieCliente): string {
  if (s.freq === "anual") return "Face ao ano anterior";
  if (s.comparacao === "ano_anterior") return "Face a um ano antes";
  return "Face ao mês anterior";
}

export function PorULS({ grupo, nome, unidade }: { grupo: GrupoCliente; nome: string; unidade: string }) {
  const series = grupo.series;
  const hospitais = grupo.titulo === "Hospital";
  // O mês mais recente com valores (o de todas as ULS, em condições normais)
  const mes = series.map((s) => ultimo(s)?.[0] ?? "").reduce((a, b) => (b > a ? b : a), "");
  const ordenadas = useMemo(
    () =>
      series
        .map((s) => ({ s, u: ultimo(s), v: variacaoSerie(s) }))
        .filter((x): x is { s: SerieCliente; u: Ponto; v: ReturnType<typeof variacaoSerie> } => x.u !== null && x.u[0] === mes)
        .sort((a, b) => (b.u[1] as number) - (a.u[1] as number)),
    [series, mes],
  );
  const [escolhida, setEscolhida] = useState<string>(() => ordenadas[0]?.s.id ?? series[0].id);
  const grafico = useRef<HTMLDivElement>(null);
  const s = series.find((x) => x.id === escolhida) ?? series[0];
  if (!ordenadas.length) return null;
  const maximo = ordenadas[0].u[1] as number;
  const freq = s.freq;

  const escolher = (id: string, rolar = false) => {
    setEscolhida(id);
    if (rolar) grafico.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="por-uls">
      <div className="por-uls-escolha" ref={grafico}>
        <label htmlFor="escolher-uls" className="por-uls-rotulo">{hospitais ? "Hospital ou ULS" : "Unidade Local de Saúde"}</label>
        <select id="escolher-uls" className="por-uls-lista" value={escolhida} onChange={(e) => escolher(e.target.value)}>
          {REGIOES_SNS.map((r) => {
            const daRegiao = series.filter((x) => REGIAO_ULS[codigoEntidade(x.id)] === r).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"));
            return daRegiao.length ? (
              <optgroup key={r} label={r}>
                {daRegiao.map((x) => <option key={x.id} value={x.id}>{x.rotulo}</option>)}
              </optgroup>
            ) : null;
          })}
        </select>
      </div>

      <Explorador
        key={s.id}
        vistas={[{ rotulo: unidade.charAt(0).toUpperCase() + unidade.slice(1), serie: s, grupos: [] }]}
        eventos={[]}
        endereco={false}
        tituloGrupo={`${nome}, ${hospitais ? "por hospital ou ULS" : "por Unidade Local de Saúde"}`}
      />

      <div className="por-uls-tabela">
        <h3 className="por-uls-titulo">{hospitais ? "Todos os hospitais" : "Todas as ULS"} {emPeriodo(mes, freq)}</h3>
        <div className="tabela-caixa">
          <table>
            <thead>
              <tr>
                <th scope="col">{hospitais ? "Hospital" : "ULS"}</th>
                <th scope="col">Região</th>
                <th scope="col" className="num">{nome}</th>
                <th scope="col">{textoComparacao(s)}</th>
              </tr>
            </thead>
            <tbody>
              {ordenadas.map(({ s: x, u, v }) => (
                <tr key={x.id} aria-current={x.id === escolhida || undefined}>
                  <th scope="row">
                    <button type="button" className="por-uls-nome" onClick={() => escolher(x.id, true)}>{x.rotulo}</button>
                  </th>
                  <td>{REGIAO_ULS[codigoEntidade(x.id)] ?? ""}</td>
                  <td className="num">
                    <span className="por-uls-valor">
                      <span className="por-uls-trilho" aria-hidden="true">
                        <span className="por-uls-barra" style={{ width: `${Math.max(1.5, ((u[1] as number) / maximo) * 100)}%` }} />
                      </span>
                      <span className="por-uls-num">{numero(u[1] as number, x.casas)}</span>
                    </span>
                  </td>
                  <td>{v ? <Variacao v={v} freq={freq} curta /> : "sem valor anterior"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
