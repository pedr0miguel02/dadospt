"use client";

/**
 * Repartição de um todo em partes ("Por cada 100 € de despesa pública"), com os valores
 * publicados pela fonte em percentagem do total. Mostra as partes no último ano, Portugal ao
 * lado da União Europeia e de Espanha quando existem, e por baixo a evolução de cada parte em
 * Portugal. Não há contas: cada número é o publicado.
 */
import { Explorador } from "@/components/Explorador";
import type { ComposicaoCliente } from "@/lib/dados";
import { numero } from "@/lib/formato";
import { periodoLongo } from "@/lib/periodos";
import type { GrupoCliente, SerieCliente } from "@/lib/tipos";

function valorEm(s: SerieCliente | undefined, periodo: string): number | null {
  const p = s?.pontos.find((x) => x[0] === periodo);
  return p && p[1] !== null ? p[1] : null;
}

/** A parte (o fim do id da série: "protecao-social") para emparelhar Portugal com os outros. */
function parte(id: string): string {
  return id.slice(id.lastIndexOf(".") + 1);
}

/** O nome do conjunto, sem a parte: "Despesa pública por função (Velhice)" dá "Despesa pública por função". */
function semRotulo(s: SerieCliente): string {
  const fim = ` (${s.rotulo})`;
  return s.nome.endsWith(fim) ? s.nome.slice(0, -fim.length) : s.nome;
}

/** O último período em que todas as partes têm valor. */
function ultimoCompleto(g: GrupoCliente): string | null {
  const periodos = g.series.map((s) => new Set(s.pontos.filter((p) => p[1] !== null).map((p) => p[0])));
  const candidatos = [...periodos[0]].sort().reverse();
  return candidatos.find((p) => periodos.every((c) => c.has(p))) ?? null;
}

export function Composicao({ c }: { c: ComposicaoCliente }) {
  const periodo = ultimoCompleto(c.partes);
  if (!periodo) return null;
  const freq = c.partes.series[0].freq;
  const euros = c.titulo.includes("€");
  const fmt = (v: number | null) => (v === null ? "sem valor" : `${numero(v, 1)}${euros ? " €" : ""}`);
  const linhas = c.partes.series
    .map((s) => ({ s, v: valorEm(s, periodo) as number, outras: c.outras.map((o) => valorEm(o.grupo.series.find((x) => parte(x.id) === parte(s.id)), periodo)) }))
    .sort((a, b) => b.v - a.v);
  const maximo = Math.max(...linhas.flatMap((l) => [l.v, ...l.outras.map((x) => x ?? 0)]));
  const barra = (v: number | null, classe: string) =>
    v === null ? null : (
      <span className="comp-trilho" aria-hidden="true">
        <span className={`comp-barra ${classe}`} style={{ width: `${Math.max(1, (v / maximo) * 100)}%` }} />
      </span>
    );
  const [maior, ...resto] = linhas.map((l) => l.s);

  return (
    <div className="composicao">
      <div className="tabela-caixa comp-tabela">
        <table>
          <caption className="comp-legenda">Valores de {periodoLongo(periodo, freq)}</caption>
          <thead>
            <tr>
              <th scope="col">{/despesa/.test(c.titulo) ? "Função" : /valor acrescentado/.test(c.titulo) ? "Setor" : /impostos/.test(c.titulo) ? "Tipo de receita" : /toneladas/.test(c.titulo) ? "Modo de transporte" : /residentes/.test(c.titulo) ? "Grupo etário" : "Situação"}</th>
              <th scope="col" className="num">Portugal</th>
              {c.outras.map((o) => <th key={o.rotulo} scope="col" className="num">{o.rotulo}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.s.id}>
                <th scope="row">{l.s.rotulo}</th>
                <td className="num"><span className="comp-valor">{barra(l.v, "comp-pt")}<span className="comp-num">{fmt(l.v)}</span></span></td>
                {l.outras.map((v, i) => (
                  <td key={c.outras[i].rotulo} className="num"><span className="comp-valor">{barra(v, "comp-outro")}<span className="comp-num">{fmt(v)}</span></span></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="comp-subtitulo">Evolução em Portugal</h3>
      <Explorador
        vistas={[{ rotulo: "Portugal", serie: maior, grupos: [{ titulo: "Outras partes", series: resto }] }]}
        eventos={[]}
        endereco={false}
        tituloGrupo={`${semRotulo(maior)} em Portugal`}
      />
    </div>
  );
}
