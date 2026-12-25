import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { VistasEuropa } from "@/components/europa/VistasEuropa";
import { CemCasas, DonosDaCasa, OQueFazem } from "@/components/habitacao/Casas";
import { Janelas } from "@/components/habitacao/Janelas";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoJovensCasa } from "@/lib/cartoes/mundo";
import { analiseJovens, dadosJovensCasa, emCasaDosPais, idadeDeSaida, REGIMES_JOVENS } from "@/lib/jovensCasa";
import { dataCurta } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "../../europa/europa.css";
import "./jovens.css";

export const metadata: Metadata = {
  title: "Os jovens e a casa: com os pais, arrendada ou própria",
  description: "Quantos jovens vivem em casa dos pais em Portugal e na Europa, o que fazem, com que idade saem e quantas famílias jovens são donas ou arrendam a casa, com dados do Eurostat, do Banco de Portugal, do INE e do BCE.",
  alternates: { canonical: "/habitacao/jovens" },
};

export default function JovensECasa() {
  const d = dadosJovensCasa(), casa = emCasaDosPais(), idade = idadeDeSaida();
  if (!d || !casa || !idade) notFound();
  const cartao = cartaoJovensCasa();
  const ano = Object.keys(d.situacoes.PT).at(-1)!;
  const vagas = Object.keys(d.donos.vagas);
  return (
    <Pagina>
      <div className="pagina-tema pagina-jovens-casa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/habitacao">Mercado da habitação</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="jovens-casa" tamanho={72} classe="tema-icone" />
          <h1>Os jovens e a casa</h1>
          <p className="tema-resumo">Quantos ainda vivem com os pais, o que fazem, com que idade saem e, quando saem, se compram ou arrendam.</p>
          <p className="jc-fonte">Eurostat, Banco de Portugal, INE e Banco Central Europeu. Verificado a {dataCurta(d.verificado.slice(0, 10))}.</p>
        </header>

        <section className="jc-seccao" aria-labelledby="jc-pais">
          <TituloSeccao id="jc-pais">Quem ainda vive com os pais<Info sobre="estes valores"><Ler>Cada prédio tem cem janelas, uma por cada cem jovens dos 25 aos 34 anos. As acesas são os que ainda vivem com os pais. A linha mostra como o número mudou desde 2005.</Ler>Parte das pessoas dos 25 aos 34 anos que vivem no mesmo agregado que o pai, a mãe ou ambos, do inquérito às condições de vida e rendimento (EU-SILC). Conta todos os jovens desta idade, estejam ou não a trabalhar; estudos que contam só os que trabalham ou procuram trabalho chegam a valores diferentes. Cada prédio tem cem janelas e acendem-se tantas quantos os jovens em cada cem.</Info></TituloSeccao>
          <Janelas d={casa} />
          <p className="jc-fonte">Fonte: Eurostat, ilc_lvps08. <Link href="/indicadores/jovens-em-casa-dos-pais" data-sem-imagem="">Ver o indicador</Link></p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-fazem">
          <TituloSeccao id="jc-fazem">O que fazem os que lá vivem<Info sobre="o que fazem"><Ler>São cem jovens que vivem com os pais. A cor é o que fazem: trabalhar, estudar ou procurar emprego. Os números da direita comparam com a União Europeia.</Ler>De cada cem jovens dos 25 aos 34 anos que vivem com os pais, em {ano}, a situação que eles próprios indicam. Os desenhos estão arredondados à unidade; os valores são os publicados.</Info></TituloSeccao>
          <OQueFazem ano={ano} pt={d.situacoes.PT[ano]} ue={d.situacoes.EU27_2020[ano]} />
          <p className="jc-fonte">Fonte: Eurostat, ilc_lvps09, {ano}.</p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-analise">
          <TituloSeccao id="jc-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseJovens()} />
        </section>

        <section className="jc-seccao" aria-labelledby="jc-idade">
          <TituloSeccao id="jc-idade">Com que idade se sai<Info sobre="a idade de saída"><Ler>Cada bandeira está na idade média a que os jovens saem de casa: mais à esquerda, mais cedo; mais à direita, mais tarde. A linha a tracejado é a média da União Europeia. As bandeiras empilhadas têm quase a mesma idade.</Ler>Estimativa do Eurostat, com o Inquérito ao Emprego: a idade a partir da qual mais de metade dos jovens já não vive com os pais. Em 2021 o inquérito mudou de método e há uma quebra na série.</Info></TituloSeccao>
          <VistasEuropa i={idade} />
          <p className="jc-fonte">Fonte: Eurostat, yth_demo_030, {idade.periodo}. <Link href="/indicadores/idade-de-saida-de-casa-dos-pais" data-sem-imagem="">Ver o indicador</Link></p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-regime">
          <TituloSeccao id="jc-regime">Quando saem, compram ou arrendam?<Info sobre="as famílias jovens"><Ler>Cada quadro são cem famílias jovens num ano. A cor é a forma como têm a casa: comprada com ou sem empréstimo, arrendada ou cedida. Compare os quadros da mesma fonte entre si, e não os de uma com os da outra.</Ler>De cada cem famílias em que a pessoa de referência tem menos de 35 anos. São dois conjuntos de dados que não se misturam: os Censos, de dez em dez anos, e o Inquérito à Situação Financeira das Famílias, feito pelo Banco de Portugal e pelo INE. «Casa cedida» é a utilização gratuita. Valores arredondados à unidade pelo Banco de Portugal.</Info></TituloSeccao>
          <CemCasas blocos={REGIMES_JOVENS} />
          <p className="jc-fonte">Fonte: Banco de Portugal, <a href="https://www.bportugal.pt/publicacao/boletim-economico-dezembro-2026" rel="noopener">Boletim Económico de dezembro de 2026</a>, gráfico C4.6, com dados dos Censos (INE) e do ISFF.</p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-donos">
          <TituloSeccao id="jc-donos">Famílias jovens donas da casa<Info sobre="esta comparação"><Ler>A bandeira está na parte das famílias jovens que têm casa sua agora e a bolinha vazia onde estava em 2010. Se a bandeira ficou à esquerda da bolinha, há menos famílias donas de casa.</Ler>Parte das famílias com pessoa de referência dos 16 aos 34 anos que são donas da casa onde vivem, com ou sem empréstimo, do inquérito harmonizado dos bancos centrais (HFCS). A vaga de {vagas.at(-1)} refere-se a 2023 na maior parte dos países e a 2024 em Portugal. Em {vagas[0]} o inquérito não se fez em todos. A definição de pessoa de referência não é igual à dos Censos, e por isso os valores não coincidem com os de cima.</Info></TituloSeccao>
          <DonosDaCasa vagas={d.donos.vagas} />
          <p className="jc-fonte">Fonte: <a href="https://www.ecb.europa.eu/stats/ecb_surveys/hfcs/html/index.en.html" rel="noopener">Banco Central Europeu, HFCS</a>, quadro B3.</p>
        </section>

        <p className="jc-fonte fim">Ver também: <Link href="/indicadores/jovens-em-casa-propria">jovens em casa própria</Link>, <Link href="/habitacao">mercado da habitação</Link> e <Link href="/simuladores/credito-habitacao">simulador do crédito à habitação</Link>.</p>
      </div>
    </Pagina>
  );
}
