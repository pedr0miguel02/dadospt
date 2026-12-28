import { verificadoEm } from "@/lib/verificado";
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
  title: "Jovens e habitação: idade de saída de casa, compra e arrendamento",
  description: "Jovens que vivem com os pais em Portugal e na Europa, idade média de saída de casa e famílias jovens proprietárias ou arrendatárias.",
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
          <h1>Jovens e habitação</h1>
          <p className="tema-resumo">Jovens que vivem com os pais, situação profissional, idade média de saída de casa e percentagem dos que compram ou arrendam casa.</p>
          <p className="jc-fonte">Eurostat, Banco de Portugal, INE e Banco Central Europeu. Verificado a {dataCurta(verificadoEm("jovens_casa", d.verificado).slice(0, 10))}.</p>
        </header>

        <section className="jc-seccao" aria-labelledby="jc-pais">
          <TituloSeccao id="jc-pais">Jovens que vivem com os pais<Info sobre="estes valores"><Ler>Cada prédio tem cem janelas, uma por cada cem jovens dos 25 aos 34 anos. As janelas acesas são os que vivem com os pais. A linha mostra a evolução desde 2005.</Ler>Percentagem das pessoas dos 25 aos 34 anos que vivem no mesmo agregado que o pai, a mãe ou ambos, do inquérito às condições de vida e rendimento (EU-SILC). Inclui todos os jovens desta idade, a trabalhar ou não; os estudos que consideram apenas os que trabalham ou procuram trabalho têm valores diferentes.</Info></TituloSeccao>
          <Janelas d={casa} />
          <p className="jc-fonte">Fonte: Eurostat, ilc_lvps08. <Link href="/indicadores/jovens-em-casa-dos-pais" data-sem-imagem="">Ver o indicador</Link></p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-fazem">
          <TituloSeccao id="jc-fazem">Situação profissional dos jovens que vivem com os pais<Info sobre="o que fazem"><Ler>As figuras representam cem jovens que vivem com os pais e a cor indica a sua situação: a trabalhar, a estudar ou à procura de emprego. Os números à direita comparam com a União Europeia.</Ler>De cada cem jovens dos 25 aos 34 anos que vivem com os pais, em {ano}, a situação que eles próprios indicam. Os desenhos estão arredondados à unidade; os valores são os publicados.</Info></TituloSeccao>
          <OQueFazem ano={ano} pt={d.situacoes.PT[ano]} ue={d.situacoes.EU27_2020[ano]} />
          <p className="jc-fonte">Fonte: Eurostat, ilc_lvps09, {ano}.</p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-analise">
          <TituloSeccao id="jc-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseJovens()} />
        </section>

        <section className="jc-seccao" aria-labelledby="jc-idade">
          <TituloSeccao id="jc-idade">Idade média de saída de casa dos pais<Info sobre="a idade de saída"><Ler>Cada bandeira está na idade média a que os jovens saem de casa: mais à esquerda, mais cedo; mais à direita, mais tarde. A linha a tracejado é a média da União Europeia. As bandeiras empilhadas têm valores próximos.</Ler>Estimativa do Eurostat, com o Inquérito ao Emprego: a idade a partir da qual mais de metade dos jovens já não vive com os pais. Em 2021 o inquérito mudou de método e há uma quebra na série.</Info></TituloSeccao>
          <VistasEuropa i={idade} />
          <p className="jc-fonte">Fonte: Eurostat, yth_demo_030, {idade.periodo}. <Link href="/indicadores/idade-de-saida-de-casa-dos-pais" data-sem-imagem="">Ver o indicador</Link></p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-regime">
          <TituloSeccao id="jc-regime">Ocupação da habitação pelas famílias jovens<Info sobre="as famílias jovens"><Ler>Cada quadro representa cem famílias jovens num ano. A cor indica o regime de ocupação: casa própria com ou sem empréstimo, arrendada ou cedida. Só os quadros da mesma fonte são comparáveis entre si.</Ler>De cada cem famílias em que a pessoa de referência tem menos de 35 anos. São dois conjuntos de dados não comparáveis: os Censos, de dez em dez anos, e o Inquérito à Situação Financeira das Famílias, feito pelo Banco de Portugal e pelo INE. «Casa cedida» é a utilização gratuita. Valores arredondados à unidade pelo Banco de Portugal.</Info></TituloSeccao>
          <CemCasas blocos={REGIMES_JOVENS} />
          <p className="jc-fonte">Fonte: Banco de Portugal, <a href="https://www.bportugal.pt/publicacao/boletim-economico-dezembro-2026" rel="noopener">Boletim Económico de dezembro de 2026</a>, gráfico C4.6, com dados dos Censos (INE) e do ISFF.</p>
        </section>

        <section className="jc-seccao" aria-labelledby="jc-donos">
          <TituloSeccao id="jc-donos">Famílias jovens com casa própria<Info sobre="esta comparação"><Ler>A bandeira indica a percentagem atual de famílias jovens com casa própria e o círculo vazio a de 2010. Uma bandeira à esquerda do círculo indica uma diminuição.</Ler>Percentagem das famílias com pessoa de referência dos 16 aos 34 anos proprietárias da casa onde vivem, com ou sem empréstimo, do inquérito harmonizado dos bancos centrais (HFCS). A vaga de {vagas.at(-1)} refere-se a 2023 na maior parte dos países e a 2024 em Portugal. Em {vagas[0]} o inquérito não foi realizado em todos os países. A definição de pessoa de referência não é igual à dos Censos, e por isso os valores não coincidem com os do gráfico anterior.</Info></TituloSeccao>
          <DonosDaCasa vagas={d.donos.vagas} />
          <p className="jc-fonte">Fonte: <a href="https://www.ecb.europa.eu/stats/ecb_surveys/hfcs/html/index.en.html" rel="noopener">Banco Central Europeu, HFCS</a>, quadro B3.</p>
        </section>

        <p className="jc-fonte fim">Ver também: <Link href="/indicadores/jovens-em-casa-propria">jovens em casa própria</Link>, <Link href="/habitacao">mercado da habitação</Link> e <Link href="/simuladores/credito-habitacao">simulador do crédito à habitação</Link>.</p>
      </div>
    </Pagina>
  );
}
