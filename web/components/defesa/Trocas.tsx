/** O material de guerra que saiu e entrou, ano a ano, e o que Portugal declarou ter até 2015. */
import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { Revelar } from "@/components/Revelar";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ARMAS, CFE, FONTES, TROCAS } from "@/lib/defesa";

const PAIS: Record<string, string> = { UA: "Ucrânia", BR: "Brasil", GB: "Reino Unido", US: "Estados Unidos", DE: "Alemanha", TJ: "Tajiquistão", IT: "Itália", FR: "França", ES: "Espanha", GT: "Guatemala", PA: "Panamá", RO: "Roménia", HN: "Honduras", TN: "Tunísia", AF: "Afeganistão", PE: "Peru", BZ: "Belize", PL: "Polónia", NL: "Países Baixos", UY: "Uruguai", AT: "Áustria" };
const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" });

export function Trocas() {
  const Lado = ({ l, para }: { l: [string, number, string][]; para: string }) => <ul>{l.map(([p, q, o], i) => <li key={i}><BandeiraPais pais={p} largura={22} redonda /><span><b>{q} {o}</b><small>{para} {PAIS[p]}</small></span></li>)}</ul>;
  return (
    <section className="df-trocas" aria-labelledby="trocas">
      <TituloSeccao id="trocas">Material de guerra que entrou e saiu do país<Info sobre="as transferências"><Ler>Cada linha é um ano. À esquerda está o que saiu de Portugal e à direita o que entrou. O ano liga à declaração desse ano.</Ler>É o que Portugal declara todos os anos ao Registo de Armas Convencionais das Nações Unidas: carros de combate, viaturas blindadas, artilharia, aviões, helicópteros, navios e mísseis. Inclui exportações autorizadas e doações, como as feitas à Ucrânia desde 2022. A declaração indica o país de origem ou de destino, mas nem sempre o motivo. As armas ligeiras são declaradas à parte e não estão aqui.</Info></TituloSeccao>
      <div className="df-cabeca-trocas" aria-hidden="true"><b>Saiu de Portugal</b><b>Entrou em Portugal</b></div>
      {[TROCAS.slice(0, 6), TROCAS.slice(6)].map((parte, k) => { const lista = <Revelar key={k} como="ol" limiar={0.01} className="df-anos">{parte.map((t, i) => <li key={t.ano} style={{ "--i": Math.min(i, 8) } as React.CSSProperties}><div>{t.sai.length > 0 && <><h4>Saiu</h4><Lado l={t.sai} para="Para:" /></>}</div><a href={`https://www.unroca.org/en/portugal/report/${t.ano}/`}>{t.ano}</a><div>{t.entra.length > 0 && <><h4>Entrou</h4><Lado l={t.entra} para="De:" /></>}</div></li>)}</Revelar>; return k ? <details key={k} className="df-lista"><summary>Ver os anos de {parte.at(-1)!.ano} a {parte[0].ano}</summary>{lista}</details> : lista; })}
      <p className="org-fonte">Fonte: Nações Unidas, <a href={FONTES.onu}>Registo de Armas Convencionais</a>, declarações de Portugal de 2006 a 2025</p>
    </section>
  );
}

export function Declarado() {
  return (
    <section className="df-declarado" aria-labelledby="declarado">
      <TituloSeccao id="declarado">Quantidades declaradas até 2015<Info sobre="as quantidades"><Ler>Cada grupo de colunas é uma categoria e cada coluna é um ano, com a quantidade a 1 de janeiro.</Ler>É a última contagem pública por categoria. Portugal comunicava estes números aos outros países do Tratado sobre as Forças Armadas Convencionais na Europa, e o Ministério da Defesa britânico publicou‑os até 2015. O tratado define cada categoria e inclui material guardado. O valor da artilharia em 2011, muito abaixo dos outros anos, é o que está na publicação. Os números atuais são outros: depois de 2015 saíram, por exemplo, doze F‑16, três Leopard e dezenas de M113.</Info></TituloSeccao>
      <Revelar como="div" limiar={0.3} className="df-quatro">{CFE.series.map(([nome, v]) => <div key={nome}><h3>{nome}</h3><ol>{v.map((q, i) => <li key={i} style={{ "--v": q / Math.max(...v), "--i": i } as React.CSSProperties}><b>{n(q)}</b><i aria-hidden="true" /><span>{CFE.anos[i]}</span></li>)}</ol></div>)}</Revelar>
      <p className="org-fonte">Fonte: Ministério da Defesa do Reino Unido, <a href={FONTES.cfe}>Vehicle &amp; Aircraft Holdings within the scope of the CFE Treaty</a>, 2015</p>
    </section>
  );
}

export function Armas() {
  const maior = Math.max(...ARMAS.map((a) => a.alcance ?? 0)), quais = (a: (typeof ARMAS)[number]) => <span><b>{a.nome}</b><small>{a.tipo && `${a.tipo}, `}{a.calibre.replace(" ", "\u00a0")}, desde {a.desde}</small></span>;
  return (
    <section className="df-armas" aria-labelledby="armas">
      <TituloSeccao id="armas" ler={<>A barra é o alcance máximo de cada arma, em quilómetros. Por baixo estão as armas a que o Exército não indica o alcance. Cada uma tem o calibre e o ano em que entrou ao serviço.</>}>Mísseis, morteiros e armas ligeiras do Exército</TituloSeccao>
      <Revelar como="ul" limiar={0.2} className="df-lista-armas">{ARMAS.filter((a) => a.alcance).map((a, i) => <li key={i} style={{ "--i": i } as React.CSSProperties}>{quais(a)}<i aria-hidden="true"><u style={{ width: `${(a.alcance! / maior) * 100}%` }} /></i><em>{(a.alcance! / 1000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}{"\u00a0"}km</em></li>)}</Revelar>
      <ul className="df-outras-armas">{ARMAS.filter((a) => !a.alcance).map((a) => <li key={a.nome}>{quais(a)}</li>)}</ul>
      <p className="org-fonte">Fonte: Exército, <a href={FONTES.viaturas}>Equipamentos</a></p>
    </section>
  );
}
