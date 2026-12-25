import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Analise } from "@/components/Analise";
import { Retrato } from "@/components/europa/Retrato";
import { Info, Ler } from "@/components/Info";
import { MapaEuropa } from "@/components/MapaEuropa";
import { Hinos } from "@/components/uniao/Hinos";
import { Uniao } from "@/components/uniao/Uniao";
import { Pagina } from "@/components/Pagina";
import { RankingEuropa } from "@/components/RankingEuropa";
import { RiquezaDesigualdade } from "@/components/RiquezaDesigualdade";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { dispersaoRiquezaDesigualdade, indicadoresEuropeus } from "@/lib/dados";
import { edificio } from "@/lib/edificios";
import { hojeLisboa } from "@/lib/calendario";
import { PAISES_UE } from "@/lib/paisesUE";
import { fichaPais } from "@/lib/paises";
import { analiseRetrato, retratoEuropa } from "@/lib/retratoEuropa";
import { TEMAS } from "@/lib/temas";

import { cartaoEuropa } from "@/lib/cartoes/mundo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";

import "../historias/historias.css";
import "./europa.css";
import "./uniao.css";
import "./hinos.css";

export const metadata: Metadata = {
  title: "Portugal na Europa",
  description: "Portugal comparado com os outros Estados-membros da União Europeia, a média da UE e a Zona Euro, em indicadores harmonizados pelo Eurostat.",
  alternates: { canonical: "/europa" },
};

export default function Europa() {
  const cartao = cartaoEuropa();
  // Pela ordem em que a lista os mostra (temas e, em cada tema, ordem alfabética), para que o
  // indicador aberto por omissão seja o primeiro da lista.
  const ordemTema = new Map<string, number>(TEMAS.map((t, k) => [t.id, k]));
  const lista = [...indicadoresEuropeus()].sort((a, b) => (ordemTema.get(a.tema) ?? 99) - (ordemTema.get(b.tema) ?? 99));
  const dispersao = dispersaoRiquezaDesigualdade();
  const retrato = retratoEuropa();
  // Os nomes vêm da página dos edifícios: mudam num sítio só. A alta representante, que não tem edifício, fica escrita aqui.
  const preside = (id: Parameters<typeof edificio>[0], pais: string, cargo: string) => ({ cargo, pais, nome: edificio(id).preside.nome, url: edificio(id).preside.url });
  const presidentes = [
    preside("berlaymont", "DE", "Comissão Europeia"),
    { cargo: "Política externa e vice‑presidência da Comissão", pais: "EE", nome: "Kaja Kallas", url: "https://commission.europa.eu/about/organisation/college-commissioners/kaja-kallas_en" },
    preside("europa", "PT", "Conselho Europeu"),
    preside("weiss", "MT", "Parlamento Europeu"),
  ];
  return (
    <Pagina>
      <div className="pagina-europa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="europa-abertura">
          <header className="tema-cabeca">
            <IconeTema tema="europa" tamanho={72} classe="tema-icone" />
            <h1>Portugal na Europa</h1>
            <p className="tema-resumo">
              {lista.length} indicadores medidos com o mesmo método em todos os Estados-{"\u2060"}membros, sobretudo pelo Eurostat. Para cada
              indicador mostra-se o período mais recente com valores de quase todos os países; os que ainda não publicaram são
              indicados por baixo da ordenação.
            </p>
          </header>
          <MapaEuropa />
        </div>
        <Uniao presidentes={presidentes} doEuro={PAISES_UE.filter((p) => fichaPais(p.codigo)?.euro).length} hoje={hojeLisboa()} />
        <Hinos nomes={Object.fromEntries(PAISES_UE.map((p) => [p.codigo === "EL" ? "GR" : p.codigo, { nome: p.nome, de: p.de }]))} />
        <section className="europa-paises" aria-labelledby="europa-paises-titulo">
          <TituloSeccao id="europa-paises-titulo">Os 27 Estados-{"\u2060"}membros</TituloSeccao>
          <ul>
            {PAISES_UE.map((p, k) => (
              <li key={p.codigo} className={p.codigo === "PT" ? "europa-paises-pt" : undefined}>
                <Link href={`/europa/${p.slug}`}>
                  <img src={ficheiroBandeira(p.codigo)!} width={larguraBandeira(p.codigo, 34)} height={34} alt="" loading="lazy" style={{ "--k": k } as React.CSSProperties} />
                  <span>{p.nome}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {retrato.length > 10 && (
          <section className="europa-retrato" aria-labelledby="europa-retrato-titulo">
            <TituloSeccao id="europa-retrato-titulo">
              O retrato de Portugal
              <Info sobre="o retrato"><Ler>Cada ponto é um indicador e cada linha um assunto. À direita, a verde, os indicadores em que Portugal está entre os melhores; à esquerda, a vermelho, aqueles em que está entre os piores. Toque num ponto para ver qual é.</Ler>Cada ponto é um dos {retrato.length} indicadores que têm um lado melhor (menos desemprego, mais emprego) e valor em pelo menos 18 países. O lugar conta do melhor para o pior, com os valores arredondados como se mostram no site. Ficam de fora os indicadores sem um lado melhor, como a idade média da população. «Há dez anos» compara o mesmo período de há dez anos; os indicadores sem valor nessa altura aparecem a tracejado. Escolha um ponto para abrir o indicador.</Info>
            </TituloSeccao>
            <Retrato pontos={retrato} />
            <Analise itens={analiseRetrato(retrato)} />
          </section>
        )}
        {lista.length > 0 && <RankingEuropa indicadores={lista} />}
        {dispersao && <RiquezaDesigualdade dados={dispersao} />}
      </div>
    </Pagina>
  );
}
