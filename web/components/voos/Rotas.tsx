/** As ligações que mais ganharam e mais perderam passageiros desde 2019, em duas placas de aeroporto. */
import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Mudanca } from "@/lib/voosTipos";

const mil = (v: number) => Math.round(v / 1000).toLocaleString("pt-PT", { useGrouping: "always" }), dif = (x: Mudanca) => `${x.agora >= x.antes ? "+" : "−"}${mil(Math.abs(x.agora - x.antes))} mil`;
const Placa = ({ l, nome, sobe }: { l: Mudanca[]; nome: string; sobe: boolean }) => (
  <div data-placa={sobe ? "sobe" : "desce"}><h3><svg viewBox="-13 -11 26 22" aria-hidden="true"><path transform={`rotate(${sobe ? -32 : 32})`} d="M12 0c0-1-1.6-1.6-3-1.6H3.4L-2.4-10h-2.7l2.7 8.4h-5.2L-10-4.4h-2L-10.4 0-12 4.4h2l2.4-2.8h5.2L-5.1 10h2.7l5.8-8.4H9C10.4 1.6 12 1 12 0z" /></svg>{nome}</h3>
    <ol>{l.map((x) => <li key={x.de + x.para}><BandeiraPais pais={x.pais} largura={24} /><span>{x.de} <i aria-hidden="true">–</i> {x.para}<small>{mil(x.antes)} mil → {mil(x.agora)} mil</small></span><b>{dif(x)}</b></li>)}</ol></div>);

export function Rotas({ subiram, desceram, ano, fonte }: { subiram: Mudanca[]; desceram: Mudanca[]; ano: number; fonte: React.ReactNode }) {
  return (
    <section className="vo-rotas" aria-labelledby="vo-rotas">
      <TituloSeccao id="vo-rotas" ler={<>Cada linha é uma rota. À esquerda estão as que têm mais passageiros do que em 2019 e à direita as que têm menos. Por baixo do nome estão os valores dos dois anos.</>}>Variação de passageiros por rota desde 2019</TituloSeccao>
      <p className="vo-abre">A diferença de passageiros entre 2019, o último ano antes da pandemia, e {ano}.<Info sobre="as ligações">Uma ligação reúne todos os aeroportos da mesma cidade. São incluídas apenas as que têm dados publicados nos dois anos: uma ligação ausente pode ter terminado ou ser demasiado pequena para constar da tabela do Eurostat.</Info></p>
      <div className="vo-duas"><Placa l={subiram} nome="Mais passageiros" sobe /><Placa l={desceram} nome="Menos passageiros" sobe={false} /></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
