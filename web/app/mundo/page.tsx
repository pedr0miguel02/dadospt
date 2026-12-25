import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Retrato } from "@/components/europa/Retrato";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Bandeira } from "@/components/mundo/Bandeira";
import { nome, ordenar } from "@/components/mundo/comum";
import { PortugalNoMundo } from "@/components/mundo/PortugalNoMundo";
import { lerSerie } from "@/lib/dados";
import { numero } from "@/lib/formato";
import { dadosMundo, indicadoresLeves, TEMAS_MUNDO } from "@/lib/mundo";
import { analiseMundo, retratoMundo } from "@/lib/retratoMundo";
import { PAISES_UE } from "@/lib/paisesUE";
import { dataHora } from "@/lib/periodos";

import "../europa/europa.css";
import "./mundo.css";

import { cartaoMundo } from "@/lib/cartoes/mundo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Portugal no mundo",
  description: "Portugal entre os países do mundo em dezenas de indicadores do Banco Mundial: nível de vida, emprego, inflação, população, saúde, educação, internet, emissões e floresta, com o lugar de Portugal no mundo, na União Europeia e entre os países de língua portuguesa.",
  alternates: { canonical: "/mundo" },
};

export default function Mundo() {
  const cartao = cartaoMundo();
  const d = dadosMundo();
  if (!d) notFound();
  // A população de Portugal: o Banco Mundial usa estimativas internacionais; o INE tem uma estimativa mais recente
  const pop = lerSerie("pt.populacao.residente");
  const ultPop = pop ? [...pop.observacoes].reverse().find((o) => o.valor !== null) : null;
  const leves = indicadoresLeves(d).map((i) => i.id === "SP.POP.TOTL" && ultPop?.valor
    ? {
      ...i,
      notaPt: {
        fonte: "INE",
        valor: `${numero(ultPop.valor, 2)} milhões`,
        quando: `a 31 de dezembro de ${ultPop.periodo}`,
        explicacao: "O Banco Mundial usa estimativas internacionais (das Nações Unidas e do Eurostat), que podem ainda não incluir a revisão mais recente do INE, feita com os dados da imigração. Aqui fica o valor do Banco Mundial, para que todos os países se comparem com o mesmo método; no resto do site, a população é a do INE.",
        href: "/indicadores/populacao",
      },
    }
    : i);
  const nPaises = new Set(leves.flatMap((i) => i.pontos.map((p) => p[0]))).size;
  const rendimentoElevado = Object.entries(d.paises).filter(([, c]) => c.i === "HIC").map(([p]) => p);
  return (
    <Pagina>
      <div className="pagina-tema pagina-mundo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/europa">Europa</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="mundo" tamanho={72} classe="tema-icone" />
          <h1>Portugal no mundo</h1>
          <p className="tema-resumo">
            Onde fica Portugal entre os {nPaises} países do mundo em {leves.length} indicadores: o nível de vida, o trabalho, as pessoas, a
            saúde, a educação e o ambiente, ao lado da União Europeia, dos países de língua portuguesa e das grandes economias.
          </p>
          <p className="mn-nota">
            Dados do Banco Mundial, verificados a {dataHora(d.atualizado)}.
            <Info sobre="os dados">
              Todos os valores, também os de Portugal, são os do Banco Mundial, para que os países se comparem com o mesmo método; por
              isso podem ser um pouco diferentes dos do INE ou do Eurostat que estão no resto do site. Cada país entra com o seu último
              valor, desde que não tenha mais de quatro anos do que o de Portugal. Os lugares contam só países (a União Europeia e o
              mundo ficam como referência) e os empates partilham o lugar.
            </Info>
          </p>
        </header>

        <PortugalNoMundo indicadores={leves} ue={PAISES_UE.map((p) => p.codigo)} rendimentoElevado={rendimentoElevado} />

        <section className="europa-retrato" aria-labelledby="mundo-retrato">
          <TituloSeccao id="mundo-retrato">
            Onde Portugal se destaca
            <Info sobre="o retrato"><Ler>Cada ponto é um indicador, no lugar que Portugal tem entre todos os países: à direita, a verde, entre os melhores; à esquerda, a vermelho, entre os piores. Toque num para ver qual é.</Ler>Cada ponto é um indicador do Banco Mundial com um lado melhor e o lugar de Portugal entre todos os países com valor, do pior para o melhor. Escolha um ponto para abrir o indicador. Os indicadores sem um lado melhor, como a população ou a floresta, ficam de fora.</Info>
          </TituloSeccao>
          <Retrato pontos={retratoMundo(leves)} temas={TEMAS_MUNDO.map((t) => ({ ...t, icone: { economia: "economia", pessoas: "populacao", estado: "saude", ambiente: "energia-e-ambiente" }[t.id] }))} mundo />
          <Analise itens={analiseMundo(leves)} />
        </section>

        <details className="mn-tabela-detalhes">
          <summary>Todos os indicadores numa tabela</summary>
          <div className="mn-tabela-caixa">
            <table className="mn-tabela">
              <thead>
                <tr>
                  <th scope="col">Indicador</th>
                  <th scope="col" className="mn-num">Portugal</th>
                  <th scope="col" className="mn-num">Lugar</th>
                  <th scope="col" className="mn-num">União Europeia</th>
                  <th scope="col" className="mn-num">Mundo</th>
                  <th scope="col">Primeiro lugar</th>
                </tr>
              </thead>
              {TEMAS_MUNDO.map((t) => (
                <tbody key={t.id}>
                  <tr className="mn-tabela-tema"><th scope="colgroup" colSpan={6}>{t.nome}</th></tr>
                  {leves.filter((i) => i.tema === t.id).map((i) => {
                    const o = ordenar(i, i.pontos);
                    const pt = o.find((x) => x.pais === "PT");
                    return (
                      <tr key={i.id}>
                        <th scope="row">
                          <a href={`/mundo?indicador=${encodeURIComponent(i.id)}`}>{i.nome}</a>
                          <span>{i.unidade}{i.polaridade === "neutra" ? "" : i.polaridade === "mais_melhor" ? ", mais é melhor" : ", menos é melhor"}</span>
                        </th>
                        <td className="mn-num" data-rotulo="Portugal">{pt ? <><strong>{numero(pt.valor, i.casas)}</strong><small>{pt.ano}</small></> : "—"}</td>
                        <td className="mn-num" data-rotulo="Lugar">{pt ? <>{pt.lugar}.º <small>de {o.length}</small></> : "—"}</td>
                        <td className="mn-num" data-rotulo="União Europeia">{i.ue ? numero(i.ue[0], i.casas) : "—"}</td>
                        <td className="mn-num" data-rotulo="Mundo">{i.mundo ? numero(i.mundo[0], i.casas) : "—"}</td>
                        <td data-rotulo="Primeiro lugar">{o[0] ? <span className="mn-tabela-pais"><Bandeira pais={o[0].pais} largura={18} />{nome(o[0].pais)} <small>{numero(o[0].valor, i.casas)}</small></span> : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>
          <p className="mn-nota">
            O lugar vai do melhor para o pior quando há um melhor e um pior, e do valor mais alto para o mais baixo nos outros indicadores.
          </p>
        </details>

        <p className="mn-fonte">
          Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>, licença {d.licenca}. Os valores ficam como o Banco Mundial os publica; um
          indicador cujo último valor de Portugal tenha mais de quatro anos não entra, nem os que o Banco Mundial apresenta como
          estimativas de modelos. Ver também a <Link href="/europa">Europa</Link>.
        </p>
      </div>
    </Pagina>
  );
}
