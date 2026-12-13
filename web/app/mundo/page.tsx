import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PortugalNoMundo, type IndicadorLeve } from "@/components/mundo/PortugalNoMundo";
import { numero } from "@/lib/formato";
import { dadosMundo, ordenar, ultimos } from "@/lib/mundo";
import { nomePais } from "@/lib/paisesMundo";
import { dataHora } from "@/lib/periodos";

import "./mundo.css";

export const metadata: Metadata = {
  title: "Portugal no mundo",
  description: "Portugal ao lado do Brasil, de Angola, dos Estados Unidos, do Japão, da China e de outros países de fora da Europa: PIB por habitante, desemprego, inflação, esperança de vida, população, internet e emissões, com os dados do Banco Mundial.",
  alternates: { canonical: "/mundo" },
};

const nome = (iso: string) => (iso === "EU" ? "União Europeia" : nomePais(iso));

export default function Mundo() {
  const d = dadosMundo();
  if (!d || !d.indicadores.length) notFound();
  const leves: IndicadorLeve[] = d.indicadores.map((i) => ({
    id: i.id, nome: i.nome, unidade: i.unidade, casas: i.casas, polaridade: i.polaridade, descricao: i.descricao, url: i.url, ultimos: ultimos(i),
  }));
  const paises = Object.keys(d.paises).filter((p) => p !== "PT" && p !== "EU");
  return (
    <Pagina>
      <div className="pagina-tema pagina-mundo">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          <span aria-hidden="true">/</span>
          <Link href="/europa">Europa</Link>
        </nav>
        <header className="tema-cabeca">
          <IconeTema tema="europa" tamanho={56} classe="tema-icone" />
          <h1>Portugal no mundo</h1>
          <p className="tema-resumo">
            Portugal ao lado dos países de língua portuguesa, das grandes economias e de alguns vizinhos de fora da União Europeia, com
            os mesmos indicadores para todos.
          </p>
          <p className="mn-nota">
            Dados do Banco Mundial, verificados a {dataHora(d.atualizado)}.
            <Info sobre="os dados">
              Todos os valores, também os de Portugal, são os do Banco Mundial, para que os países se comparem com o mesmo método. Por
              isso podem ser um pouco diferentes dos do INE ou do Eurostat que estão no resto do site. Para os países da União Europeia,
              veja a página da Europa.
            </Info>
          </p>
        </header>

        <PortugalNoMundo indicadores={leves} />

        <section className="mn-seccao" aria-labelledby="mn-resumo">
          <h2 id="mn-resumo" className="titulo-seccao">Portugal em resumo</h2>
          <div className="mn-tabela-caixa">
            <table className="mn-tabela">
              <thead>
                <tr>
                  <th scope="col">Indicador</th>
                  <th scope="col" className="mn-num">Portugal</th>
                  <th scope="col" className="mn-num">Lugar</th>
                  <th scope="col" className="mn-num">União Europeia</th>
                  <th scope="col">Primeiro lugar</th>
                </tr>
              </thead>
              <tbody>
                {d.indicadores.map((i) => {
                  const u = ultimos(i);
                  const o = ordenar(i, u);
                  const pt = u.find((x) => x.pais === "PT");
                  const ue = u.find((x) => x.pais === "EU");
                  const lugar = pt ? o.findIndex((x) => x.pais === "PT") + 1 : null;
                  return (
                    <tr key={i.id}>
                      <th scope="row">
                        <a href={`/mundo?indicador=${encodeURIComponent(i.id)}`}>{i.nome}</a>
                        <span>{i.unidade}{i.polaridade === "neutra" ? "" : i.polaridade === "mais_melhor" ? ", mais é melhor" : ", menos é melhor"}</span>
                      </th>
                      <td className="mn-num" data-rotulo="Portugal">{pt ? <><strong>{numero(pt.valor, i.casas)}</strong><small>{pt.ano}</small></> : "—"}</td>
                      <td className="mn-num" data-rotulo="Lugar">{lugar ? <>{lugar}.º <small>de {o.length}</small></> : "—"}</td>
                      <td className="mn-num" data-rotulo="União Europeia">{ue ? numero(ue.valor, i.casas) : "—"}</td>
                      <td data-rotulo="Primeiro lugar">{o[0] ? <>{nome(o[0].pais)} <small>{numero(o[0].valor, i.casas)}</small></> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mn-nota">
            O lugar conta os {paises.length + 1} países (sem a média da União Europeia), do melhor para o pior quando há um melhor e um
            pior, e do valor mais alto para o mais baixo nos outros. Os países: {paises.map(nome).sort((a, b) => a.localeCompare(b, "pt")).join(", ")}.
          </p>
        </section>

        <p className="mn-fonte">
          Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>, licença {d.licenca}. Os valores ficam como o Banco Mundial os publica; um
          indicador cujo último valor de Portugal tenha mais de quatro anos não entra. Ver também a <Link href="/europa">Europa</Link>.
        </p>
      </div>
    </Pagina>
  );
}
