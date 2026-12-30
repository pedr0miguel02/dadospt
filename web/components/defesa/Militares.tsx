/** Quantos militares há em cada ramo e a série da NATO desde 2014. */
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Revelar } from "@/components/Revelar";
import { TituloSeccao } from "@/components/TituloSeccao";
import { RAMOS, type Ramo } from "@/lib/defesa";

const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c });
export function Militares({ anos, milhares, estimados, edicao }: { anos: number[]; milhares: number[]; estimados: number[]; edicao: number }) {
  const maior = Math.max(...milhares);
  return (
    <section className="df-militares" aria-labelledby="militares">
      <TituloSeccao id="militares">Militares<Info sobre="o número de militares"><Ler>Em cima, o número de militares de cada ramo no fim de 2025. Em baixo, cada coluna é o total de um ano, em milhares. As colunas claras são estimativas.</Ler>Cada ramo conta à sua maneira e, por isso, a soma dos três não é o total do país. A Força Aérea não inclui aqui quem está em formação (1 247 militares). A série anual é da NATO, que usa a mesma definição todos os anos e inclui forças que não pertencem aos três ramos.</Info></TituloSeccao>
      <dl className="df-ramos">{(["terra", "mar", "ar"] as Ramo[]).map((r) => { const x = RAMOS[r]; return <div key={r} data-ramo={r}><dt>{x.nome}</dt><dd><b>{n(x.militares)}</b><span>{x.oque}</span><a href={x.fonte}>{x.onde}</a></dd></div>; })}</dl>
      <Revelar como="ol" limiar={0.3} className="df-colunas">{anos.map((a, i) => <li key={a} style={{ "--v": milhares[i] / maior, "--i": i } as React.CSSProperties} data-estimativa={estimados.includes(a) ? "" : undefined}><b>{n(milhares[i], 1)}</b><i aria-hidden="true" /><span>{a}</span></li>)}</Revelar>
      <p className="org-fonte">Fonte da série anual, em milhares: NATO, <a href={`https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-${edicao}-en.xlsx`}>Defence Expenditure of NATO Countries</a>, edição de {edicao}. A despesa em defesa está em <Link href="/nato">Portugal na NATO</Link>.</p>
    </section>
  );
}
