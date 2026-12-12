/**
 * Valores que a fonte alterou depois de os publicar, tal como o pipeline os registou em cada
 * recolha (data/series/<id>.json, campo "revisoes"). Mostra os valores antes e depois, sem
 * calcular diferenças. Só entram as revisões da própria fonte: quando a diferença vem de uma
 * mudança no catálogo, o pipeline não a regista (ver pipeline/armazenamento.py).
 */
import { numero, unidadeCurta } from "@/lib/formato";
import { dataCurta, periodoCurto } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

import { Info } from "./Info";

export type Revisao = { periodo: string; valor_anterior: number | null; valor_novo: number | null; detetada_em: string };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function Revisoes({ revisoes, unidade, casas, freq }: { revisoes: Revisao[]; unidade: string; casas: number; freq: Frequencia }) {
  const lista = [...revisoes].sort((a, b) =>
    a.detetada_em !== b.detetada_em ? (a.detetada_em < b.detetada_em ? 1 : -1) : a.periodo < b.periodo ? 1 : -1,
  );
  const primeira = new Date(revisoes.reduce((m, r) => (r.detetada_em < m ? r.detetada_em : m), revisoes[0].detetada_em));
  const desde = `${MESES[primeira.getUTCMonth()]} de ${primeira.getUTCFullYear()}`;
  // Na unidade guardada, sem mudar de escala, para a diferença nunca se perder no arredondamento.
  const valor = (v: number | null, c: number) => (v === null ? "sem valor" : numero(v, c));
  const u = unidadeCurta(unidade);
  // Com as casas decimais habituais, uma revisão pequena pode parecer igual ("4,47 → 4,47"):
  // a tabela usa as casas necessárias para todas as diferenças se verem (no máximo 6).
  const casasDe = (r: Revisao) => {
    let c = casas;
    if (r.valor_anterior === null || r.valor_novo === null) return c;
    while (c < 6 && r.valor_anterior.toFixed(c) === r.valor_novo.toFixed(c)) c++;
    return c;
  };
  const casasTabela = Math.max(casas, ...revisoes.map(casasDe));

  return (
    <>
      <p className="seccao-nota">
        {revisoes.length === 1 ? "1 valor revisto" : `${revisoes.length} valores revistos`} pela fonte desde {desde}.
        <Info sobre="uma revisão">
          Valores que a fonte alterou depois de os publicar. As fontes revêem os números quando recebem informação mais completa;
          o gráfico mostra sempre o valor mais recente.
        </Info>
      </p>
      <div className="tabela-caixa tabela-revisoes" tabIndex={0} role="region" aria-label="Tabela das revisões da fonte">
        <table>
          <caption className="sr-only">Revisões da fonte, da mais recente para a mais antiga</caption>
          <thead>
            <tr>
              <th scope="col">Detetada a</th>
              <th scope="col">Período</th>
              <th scope="col" className="num">Antes{u ? ` (${u})` : ""}</th>
              <th scope="col" className="num">Depois{u ? ` (${u})` : ""}</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((r) => {
              const c = casasTabela;
              return (
                <tr key={`${r.detetada_em}-${r.periodo}`}>
                  <td>{dataCurta(r.detetada_em)}</td>
                  <th scope="row">{periodoCurto(r.periodo, freq)}</th>
                  <td className="num">{valor(r.valor_anterior, c)}</td>
                  <td className="num">{valor(r.valor_novo, c)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
