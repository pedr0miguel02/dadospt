import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { linhasDasCopias, totalIndicadores } from "@/lib/contagem";
import { FONTES_OFICIAIS, NOME_GRUPO, type GrupoFonte } from "@/lib/fontesOficiais";
import { FOTOS } from "@/lib/fotos";
import { paginas, ultimaRecolha } from "@/lib/dados";
import { votacoesOnu } from "@/lib/onuVotos";
import { dataCurta, dataHora, dataLonga, fimDe, NOMES_FREQ, periodoCurto } from "@/lib/periodos";
import { NOME_TEMA, TEMAS } from "@/lib/temas";
import { IndiceMetodo } from "@/components/IndiceMetodo";
import { Pagina } from "@/components/Pagina";
import { TabelaFontes, type LinhaFonte } from "@/components/TabelaFontes";

import { cartaoFontes } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Fontes e metodologia",
  description: "Fontes, critérios de inclusão, recolha, validação, tratamento dos dados e licenças dos indicadores oficiais sobre Portugal publicados no site.",
  alternates: { canonical: "/fontes" },
};

const ESTADOS: Record<string, string> = {
  ok: "Atualizado",
  atrasado: "Valor seguinte por publicar",
  fonte_indisponivel: "Fonte indisponível",
  validacao_falhou: "Em verificação",
  sem_dados: "Sem dados",
};

const INDICE = [
  { id: "ambito", rotulo: "Âmbito" },
  { id: "fontes", rotulo: "Fontes" },
  { id: "criterios", rotulo: "Critérios de inclusão" },
  { id: "recolha", rotulo: "Recolha e atualização" },
  { id: "validacao", rotulo: "Validação" },
  { id: "tratamento", rotulo: "Tratamento dos dados" },
  { id: "leitura", rotulo: "Leitura dos valores" },
  { id: "europa", rotulo: "Comparações europeias" },
  { id: "licencas", rotulo: "Licenças e reutilização" },
  { id: "estado", rotulo: "Estado de atualização" },
];

export default function Fontes() {
  const cartao = cartaoFontes();
  const lista = paginas();
  const total = totalIndicadores();
  const votos = votacoesOnu();
  const ano = new Date().getFullYear();
  const recolha = ultimaRecolha();
  const ordemTema = new Map(TEMAS.map((t, k) => [t.id, k]));
  const ORDEM_FREQ_TABELA = ["diaria", "semanal", "mensal", "trimestral", "semestral", "anual", "letivo"];
  // Todos os indicadores: os de página própria (estado da recolha) e os outros (estado da cópia guardada)
  const linhasTabela: LinhaFonte[] = [
    ...lista.map(({ slug, ficheiro: f }) => ({
      href: `/indicadores/${slug}`,
      nome: f.nome,
      tema: NOME_TEMA[f.tema] ?? f.tema,
      ordemTema: ordemTema.get(f.tema) ?? 99,
      fonte: f.fonte.entidade,
      url: f.fonte.url ?? null,
      periodicidade: NOMES_FREQ[f.frequencia],
      ordemPeriodicidade: ORDEM_FREQ_TABELA.indexOf(f.frequencia),
      ultimoPeriodo: f.datas.ultimo_periodo ? periodoCurto(f.datas.ultimo_periodo, f.frequencia) : "sem data",
      chavePeriodo: f.datas.ultimo_periodo ? new Date(fimDe(f.datas.ultimo_periodo, f.frequencia)).toISOString() : "",
      publicado: f.datas.publicado_pela_fonte ? dataCurta(f.datas.publicado_pela_fonte) : "não indicado",
      chavePublicado: f.datas.publicado_pela_fonte ? new Date(f.datas.publicado_pela_fonte).toISOString() : "",
      verificado: f.datas.ultima_verificacao ? dataCurta(f.datas.ultima_verificacao) : "por verificar",
      chaveVerificado: f.datas.ultima_verificacao ? new Date(f.datas.ultima_verificacao).toISOString() : "",
      estado: f.estado,
      rotuloEstado: ESTADOS[f.estado] ?? f.estado,
    })),
    ...linhasDasCopias().map((l) => ({
      href: l.href,
      nome: l.nome,
      tema: NOME_TEMA[l.tema] ?? l.tema,
      ordemTema: ordemTema.get(l.tema) ?? 99,
      fonte: l.fonte,
      url: l.url,
      periodicidade: l.periodicidade || "Não periódica",
      ordemPeriodicidade: l.freq ? ORDEM_FREQ_TABELA.indexOf(l.freq) : 99,
      ultimoPeriodo: l.ultimoPeriodo,
      chavePeriodo: l.chavePeriodo,
      publicado: l.publicado ? dataCurta(l.publicado) : "não indicado",
      chavePublicado: l.publicado ? new Date(l.publicado).toISOString() : "",
      verificado: l.verificado ? dataCurta(l.verificado) : "ao abrir a página",
      chaveVerificado: l.verificado ? new Date(l.verificado).toISOString() : "",
      estado: l.estado,
      rotuloEstado: ESTADOS[l.estado] ?? l.estado,
    })),
  ].sort((a, b) => a.ordemTema - b.ordemTema || a.nome.localeCompare(b.nome, "pt-PT"));
  const emDia = linhasTabela.filter((x) => x.estado === "ok").length;
  const aEspera = linhasTabela.filter((x) => x.estado === "atrasado").length;
  const outros = linhasTabela.length - emDia - aEspera;

  return (
    <Pagina>
      <div className="pagina-metodo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="fontes" tamanho={72} classe="tema-icone" />
          <h1>Fontes e metodologia</h1>
          <p className="tema-resumo">
            Origem dos dados, critérios de inclusão, procedimentos de recolha e validação, tratamento dos dados e condições de
            reutilização.
          </p>
        </header>

        <div className="metodo-grelha">
          <IndiceMetodo capitulos={INDICE} />

          <div className="metodo-texto">
            <section id="ambito">
              <h2><span className="metodo-num" aria-hidden="true">1</span>Âmbito</h2>
              <p>
                O site reúne {total.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0")} indicadores oficiais sobre Portugal, organizados em {TEMAS.length} temas.
                Cada indicador mostra o valor mais recente, a comparação com o período anterior e com o mesmo período do ano
                anterior, a série histórica disponível na fonte, a ficha técnica e, quando há dados comparáveis, a posição de
                Portugal na União Europeia.
              </p>
              <p>
                Além dos indicadores, o site tem páginas feitas com outros dados públicos (eleições, Parlamento, Orçamento do
                Estado, contratos públicos, fundos europeus, finanças das câmaras, serviços públicos, transportes, tempo e
                ambiente) e simuladores. Cada página indica a fonte dos seus dados.
              </p>
            </section>

            <section id="fontes">
              <h2><span className="metodo-num" aria-hidden="true">2</span>Fontes</h2>
              <p>
                Todos os valores provêm de {FONTES_OFICIAIS.length} entidades públicas, organismos oficiais de
                estatística e, na geologia e na história, instituições científicas, por área. Os dados que o INE difunde em nome de outras entidades (por exemplo, a Direção-Geral da Política de
                Justiça ou o ICNF) contam como INE.
              </p>
              {(Object.keys(NOME_GRUPO) as GrupoFonte[]).map((g) => (
                <div key={g} className="metodo-fontes-grupo">
                  <h3>{NOME_GRUPO[g]}</h3>
                  <ul className="metodo-lista">
                    {FONTES_OFICIAIS.filter((f) => f.grupo === g).map((f) => (
                      <li key={f.id}><strong>{f.url ? <a href={f.url} rel="noopener">{f.nome}</a> : f.nome}</strong>: {/^(Registo Nacional|Sol e Lua|Lojas e Espaços)/.test(f.texto) ? f.texto : f.texto.charAt(0).toLowerCase() + f.texto.slice(1)}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <p>
                Todos os valores provêm de fontes oficiais. De outras origens são usados apenas elementos gráficos: os contornos dos países nos mapas da Europa e
                do mundo e nos mapas de pontos (tempo, combustíveis, praias e outros) são da Natural Earth, tal como a profundidade
                do mar no mapa dos sismos; as fotografias dos Presidentes da República e dos
                primeiros-{"⁠"}ministros, da Wikimedia Commons; os desenhos das bandeiras, de dois projetos abertos; e o símbolo de
                alguns partidos, da página oficial do próprio partido. As condições de cada um estão em{" "}
                <a href="#licencas">Licenças e reutilização</a>.
              </p>
              <p>
                Cada indicador aparece uma só vez nas listas: um indicador do INE que já tem página própria abre essa página e,
                quando o INE e o Eurostat publicam o mesmo indicador e nenhum tem página própria, usa-{"⁠"}se a série do
                Eurostat, que permite comparar Portugal com os outros países. A ficha técnica de cada indicador indica a fonte e
                o código da série.
              </p>
            </section>

            <section id="criterios">
              <h2><span className="metodo-num" aria-hidden="true">3</span>Critérios de inclusão</h2>
              <p>
                São publicados apenas valores divulgados pela fonte como estatística oficial. Os valores que a fonte assinala como
                estimativa, previsão ou valor imputado e as estimativas rápidas não são incluídos: o período é acrescentado quando a fonte
                divulga o valor definitivo ou provisório. Os valores provisórios são incluídos e assinalados. As séries que o
                INE apura regularmente sob a designação de estimativas, como a população residente ou o emprego mensal, são
                estatística oficial e são incluídas.
              </p>
              <p>
                Do catálogo do INE são incluídas as séries mensais, trimestrais, semestrais e anuais sobre os temas do site. Não são incluídas as projeções, as séries da União Europeia e da área do euro (que o site mostra a partir do Eurostat), os
                assuntos fora do âmbito do site, as séries de detalhe técnico ou que repetem informação de outra página, e as
                que deixaram de ser atualizadas: aquelas cujo último período terminou há mais de 12 meses, nas mensais, 15,
                nas trimestrais, 18, nas semestrais, ou 36, nas anuais.
              </p>
              <p>
                Cada indicador tem de ter pelo menos cinco valores oficiais. A exceção são alguns indicadores relevantes que o
                INE recomeçou há pouco, com uma nova divisão do território, e cuja série anterior deixou de ser atualizada: são incluídos com pelo menos dois valores. Nas séries do Eurostat, do Banco de Portugal e das outras fontes
                internacionais, o último valor tem também de ser recente: de {ano - 3} ou posterior, nas séries anuais, e de{" "}
                {ano - 1} ou posterior, nas restantes.
              </p>
            </section>

            <section id="recolha">
              <h2><span className="metodo-num" aria-hidden="true">4</span>Recolha e atualização</h2>
              <p>
                A recolha é automática. O site guarda uma cópia de cada série, atualizada quatro vezes por dia, todos os dias,
                que é apresentada de imediato quando a página abre. Nos indicadores do INE, do Eurostat e do Banco de Portugal, a página
                consulta também a fonte no momento em que é aberta: se houver um valor mais recente do que o guardado, esse valor é apresentado, com as mesmas regras de inclusão. Nas restantes fontes, um valor novo aparece na recolha seguinte.
                Cada série é também lida de novo na fonte pelo menos uma vez por semana, mesmo sem valor novo, para incluir as revisões.
              </p>
              <p>
                Os valores por concelho, por distrito e por região são do INE e só são lidos na recolha, sem consulta no momento
                em que a página abre. São atualizados, em geral, no dia seguinte à atualização do indicador no INE, que o
                catálogo do INE indica.
              </p>
              <p>
                As outras recolhas (Parlamento, Orçamento do Estado, contratos públicos, fundos europeus, finanças das câmaras,
                tempo, combustíveis, serviços públicos, transportes e as restantes) são feitas às mesmas quatro horas e só leem de novo os dados alterados pela fonte. As medições das estações do IPMA são lidas também quando a página abre, para mostrar a
                última hora publicada. Algumas fontes são consultadas com menos frequência, ao ritmo a que publicam: as taxas
                do IMI, no máximo uma vez por dia, e as fichas dos países da União Europeia, uma vez por semana.
              </p>
            </section>

            <section id="validacao">
              <h2><span className="metodo-num" aria-hidden="true">5</span>Validação</h2>
              <p>Antes de serem guardadas, as séries dos indicadores passam pelas seguintes verificações:</p>
              <ul className="metodo-lista">
                <li>os valores são números e estão num intervalo plausível para o indicador;</li>
                <li>a série não perdeu mais de 10 % dos períodos já guardados;</li>
                <li>a ordem de grandeza não mudou, o que indicaria uma alteração de unidade ou de escala;</li>
                <li>os períodos e a frequência estão corretos e não há períodos repetidos;</li>
                <li>não faltam períodos entre o último valor guardado e os novos. Nas séries anuais, um único ano sem valor na fonte, seguido de um ano com valor, é aceite e fica registado, porque a falta é da própria fonte.</li>
              </ul>
              <p>
                Se uma verificação falha ou a fonte não responde, mantém-{"⁠"}se o último valor validado. As revisões de valores já
                publicados são aceites; as revisões grandes e as variações invulgares no último período ficam registadas para
                verificação. Se a fonte deixar de publicar um valor recente durante três dias, esse valor sai do site. As outras recolhas têm verificações próprias e, se falharem, também mantêm a versão anterior.
              </p>
            </section>

            <section id="tratamento">
              <h2><span className="metodo-num" aria-hidden="true">6</span>Tratamento dos dados</h2>
              <p>
                Os valores são apresentados tal como a fonte os publica. O site não calcula indicadores próprios, como taxas por
                habitante, rácios ou valores deflacionados. São feitas apenas as seguintes operações:
              </p>
              <ul className="metodo-lista">
                <li><strong>Totais do SNS.</strong> O Portal da Transparência do SNS publica a maior parte dos dados por unidade de saúde, sem total nacional. Nesses indicadores, o total é a soma dos valores publicados para todas as unidades e está assinalado na página do indicador.</li>
                <li><strong>Séries encadeadas.</strong> Quando a fonte publica o mesmo indicador em versões sucessivas, as versões são unidas depois de confirmada a coincidência dos valores nos períodos comuns. Nenhum valor é alterado.</li>
                <li><strong>Distritos.</strong> O INE publica poucos indicadores por distrito. Nas contagens anuais publicadas por concelho (pessoas, empresas, hectares), o valor de cada distrito é a soma dos seus concelhos, apresentada só nos anos em que o total coincide com o valor nacional publicado pelo INE (diferença até 0,5 %), e assinalada no mapa.</li>
                <li><strong>Indicadores sem total.</strong> O INE publica alguns indicadores só por categoria (por exemplo, por quartil ou por especialidade médica), sem um total. A página abre na mediana, quando os valores estão divididos em quartis, ou na primeira categoria, e escreve o nome dela junto ao valor. Esses indicadores não entram nas páginas dos concelhos, dos distritos e das regiões.</li>
                <li><strong>Unidades.</strong> Alguns valores mudam apenas de unidade: por exemplo, os preços dos combustíveis, publicados em euros por 1000 litros, são apresentados em euros por litro.</li>
                <li><strong>Contagens e somas de registos.</strong> Quando a fonte publica registos individuais (contratos públicos, projetos dos fundos europeus, estabelecimentos de alojamento local, postos de combustível e outros), as contagens, os totais e as ordenações são feitos pelo site a partir desses registos, sem os alterar. Nos fundos do PRR, o valor de cada concelho reparte cada projeto pelas percentagens publicadas; no desemprego registado, o total do continente é a soma dos concelhos, igual ao valor publicado.</li>
                <li><strong>Medianas e quartis.</strong> Nos gráficos de distribuição, a mediana e os limites da metade central são calculados pelo site a partir dos valores publicados. No Atlas dos concelhos, a frase sobre a relação entre dois indicadores usa a correlação de Spearman. Estes cálculos servem para interpretar o gráfico e não são indicadores novos.</li>
                <li><strong>Simuladores.</strong> Aplicam as regras e as taxas oficiais aos valores que o utilizador escreve. O método e as fontes estão em cada simulador.</li>
                <li><strong>Frequências nos gráficos.</strong> Ao escolher uma frequência mais baixa do que a publicada, usa-se a série oficial dessa frequência sempre que existe. Caso contrário, só é calculada quando o resultado é exato por definição (a soma dos meses num fluxo, o valor no fim do período num stock ou a média num índice). Os períodos incompletos não são apresentados e o gráfico indica sempre a origem dos valores.</li>
              </ul>
            </section>

            <section id="leitura">
              <h2><span className="metodo-num" aria-hidden="true">7</span>Leitura dos valores</h2>
              <p>
                A evolução é classificada como favorável ou desfavorável quando o sentido desejável é claro: uma subida do
                emprego ou da esperança de vida é favorável; uma subida do desemprego, da dívida pública ou da inflação é
                desfavorável. Os restantes indicadores, como as importações ou o crédito concedido, são apresentados sem
                classificação. Nas séries sem ajustamento sazonal, a classificação usa a comparação com o mesmo período do ano
                anterior, para que a época do ano não condicione a leitura.
              </p>
              <p>
                Quando a fonte muda o método de apuramento, há uma quebra de série: os valores anteriores e posteriores não são diretamente comparáveis. A quebra é assinalada nos gráficos com uma linha vertical pontilhada e a evolução entre
                esses valores não é classificada. Os valores provisórios são desenhados a tracejado.
              </p>
              <p>
                A data do valor seguinte é indicativa: resulta do intervalo habitual entre o fim do período de referência e a
                publicação, e não substitui o calendário oficial de cada entidade. Nenhum valor em falta é estimado.
              </p>
              <p>
                Junto ao último valor aparece a data em que a fonte o publicou. No Eurostat, essa data é a da última
                atualização da tabela, que muda também quando chegam valores de outros países ou revisões dos agregados da
                União Europeia. Quando a tabela é atualizada sem valores novos para Portugal, é apresentado o dia em que os valores de
                Portugal mudaram no site. As atualizações recentes da página inicial, a página Hoje e a ordem por atualização
                mais recente seguem a mesma regra.
              </p>
            </section>

            <section id="europa">
              <h2><span className="metodo-num" aria-hidden="true">8</span>Comparações europeias</h2>
              <p>
                As comparações com outros países usam séries harmonizadas, calculadas com o mesmo método em todos os
                Estados-{"\u2060"}membros, sobretudo do Eurostat. Cada comparação inclui só os países que a fonte publica, e a
                ordenação usa o período mais recente com valores de pelo menos 85 % dos países. O valor de Portugal na
                comparação é o da série harmonizada, que pode diferir ligeiramente do valor nacional. A média da União Europeia
                é a publicada pelo Eurostat e aparece assinalada quando a fonte a indica como estimativa.
              </p>
              <p>
                As regiões europeias usam as séries regionais do Eurostat (NUTS 2). Em Portugal no mundo, os valores são do Banco Mundial: é usado o valor mais recente de cada país, desde que não seja mais de quatro anos anterior ao
                de Portugal.
              </p>
            </section>

            <section id="licencas">
              <h2><span className="metodo-num" aria-hidden="true">9</span>Licenças e reutilização</h2>
              <p>
                Os dados são reutilizados nas condições indicadas por cada fonte:
              </p>
              <ul className="metodo-lista">
                <li><strong>INE</strong>: licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0), com indicação da fonte. Abrange também os dados de outras entidades que o INE difunde.</li>
                <li><strong>Eurostat</strong>: reutilização livre, para fins comerciais ou não comerciais, com indicação da fonte e das alterações feitas, nos termos do <a href="https://ec.europa.eu/eurostat/help/copyright-notice">aviso de direitos de autor do Eurostat</a> (CC BY 4.0).</li>
                <li><strong>Comissão Europeia</strong> (Weekly Oil Bulletin): reutilização livre, com indicação da fonte e das alterações feitas, nos termos da <a href="https://eur-lex.europa.eu/eli/dec/2011/833/oj">Decisão 2011/833/UE</a>. A conversão de euros por 1000 litros em euros por litro é a única alteração.</li>
                <li><strong>Banco Central Europeu e Banco de Portugal</strong>: reutilização livre das estatísticas do Sistema Europeu de Bancos Centrais, com indicação da fonte e sem alteração dos dados, nos termos da <a href="https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html">política de reutilização do SEBC</a>. Esta autorização não abrange os dados de terceiros que estas entidades voltam a publicar, que seguem as condições de quem os produz. Na página da taxa de juro do BCE, a alteração já decidida e ainda por entrar em vigor é obtida no quadro oficial das taxas diretoras e no canal de comunicados do BCE, e deixa de aparecer quando o valor novo chega à série diária.</li>
                <li><strong>Euribor</strong>: Euribor® é uma marca registada do European Money Markets Institute (EMMI). Apresentam-{"\u2060"}se as médias mensais publicadas pelo BCE, com dados fornecidos pela LSEG, apenas para fins informativos e não comerciais, nas condições do <a href="https://www.emmi-benchmarks.eu/benchmarks/euribor/">EMMI</a>; qualquer uso comercial exige licença do EMMI.</li>
                <li><strong>OCDE</strong>: licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0), nos termos da política de acesso aberto da OCDE.</li>
                <li><strong>Banco Mundial</strong>: licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0), nos termos das <a href="https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets">condições de uso dos dados do Banco Mundial</a>.</li>
                <li><strong>Portal da Transparência do SNS</strong>: dados abertos do Ministério da Saúde; os conjuntos não indicam uma licença própria e são reutilizados com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do setor público (Lei n.º 26/2016). Os totais nacionais somados pelo site estão assinalados como tal.</li>
                <li><strong>Inspeção-Geral de Finanças</strong> (subvenções e benefícios públicos): as listas anuais estão em <a href="https://dados.gov.pt/pt/organizations/inspecao-geral-de-financas/">dados.gov.pt</a>, com licença aberta e indicação da fonte.</li>
                <li><strong>Comissão Europeia, Registo da União</strong> (emissões do comércio europeu de licenças): conteúdo reutilizável com indicação da fonte, ao abrigo da <a href="https://eur-lex.europa.eu/eli/dec/2011/833/oj">Decisão 2011/833/UE</a>.</li>
                <li><strong>Autoridade Tributária e Aduaneira</strong> (benefícios fiscais das pessoas coletivas e taxas de IMI, de IMT e do imposto do selo dos simuladores): o Portal das Finanças permite a reprodução da informação desde que a fonte seja mencionada, se destine a fins não comerciais e tenha sido obtida de forma lícita, nos termos das <a href="https://info.portaldasfinancas.gov.pt/pt/quem_somos/privacidade/">condições do Portal das Finanças</a>. As taxas apresentam-{"\u2060"}se tal como publicadas, apenas para fins informativos e não comerciais.</li>
                <li><strong>DGAL</strong> (Portal Autárquico): o aviso legal permite copiar e usar a informação para uso pessoal ou público, sem finalidades lucrativas ou ofensivas, mencionando a fonte. Os quadros da dívida e do prazo médio de pagamentos são lidos dos PDF publicados; as contas de gerência (com a classificação económica completa), os trabalhadores e o Fundo de Financiamento da Descentralização, dos ficheiros Excel. Os brasões dos municípios vêm da página de cada concelho no mesmo portal.</li>
                <li><strong>DGEG</strong> (Preços dos Combustíveis Online): os preços reproduzem-{"\u2060"}se tal como cada posto os comunica, com a DGEG indicada como fonte e a data e a hora da última atualização de cada preço, como pedem as condições do portal.</li>
                <li><strong>Diário da República</strong>: o site mostra apenas o tipo, o número, a data e o sumário oficial de cada ato da 1.ª série, lidos do canal RSS do próprio Diário da República, com a ligação para o texto na página oficial, que é o que faz fé; e, da 2.ª série, o valor do coeficiente de atualização das rendas fixado em cada ano. Os textos oficiais não estão protegidos por direitos de autor.</li>
                <li><strong>Assembleia da República</strong> (deputados, iniciativas, votações e agenda): dados abertos que a Assembleia publica para reutilização, usados com indicação da fonte.</li>
                <li><strong>Presidência da República</strong> (promulgações e vetos): o aviso legal da Presidência permite usar os conteúdos sem fins lucrativos, indicando a fonte. O site guarda só a data, a decisão e a descrição de cada diploma, com a ligação para o anúncio.</li>
                <li><strong>Portal do Governo</strong> (composição do Governo): o aviso legal permite copiar e usar gratuitamente a informação do portal, para uso pessoal ou público, sem fins lucrativos nem ofensivos e com indicação da fonte. O site guarda os nomes, os cargos, as datas e a fotografia oficial (ver abaixo) e liga para o portal para o resto.</li>
                <li><strong>Resultados eleitorais</strong> (Ministério da Administração Interna): os do escrutínio provisório, divulgados pela Secretaria-{"⁠"}Geral do MAI (Administração Eleitoral) e apresentados como tal; os resultados oficiais são os do apuramento geral. São informação pública, reutilizada com indicação da fonte.</li>
                <li><strong>Símbolos dos partidos</strong>: do registo de partidos do Tribunal Constitucional e, quando o partido já usa outro símbolo, da página oficial do próprio partido. Aparecem em tamanho reduzido, só para identificar cada partido, e pertencem aos respetivos partidos.</li>
                <li><strong>Logótipos das empresas do Estado</strong>: das páginas oficiais de cada empresa e, em alguns casos, da Wikimedia Commons, da Wikipédia ou de uma publicação oficial, com o fundo tornado transparente. Aparecem em tamanho reduzido, só para identificar cada empresa, e são marcas dos respetivos titulares. O Lusómetro não tem ligação a nenhuma delas.</li>
                <li><strong>Entidade Orçamental</strong> (Orçamento do Estado, em dados.gov.pt): licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0).</li>
                <li><strong>IMPIC</strong> (contratos públicos do Portal BASE, em dados.gov.pt): publicados como domínio público. O site guarda só totais por ano e os maiores contratos; as pessoas singulares não são identificadas pelo nome.</li>
                <li><strong>Turismo de Portugal</strong> (Registo Nacional de Alojamento Local e praias com Bandeira Azul): licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0), nos dados abertos do Turismo de Portugal. No alojamento local, o site mostra só contagens e somas, sem nomes, moradas ou localizações dos estabelecimentos; nas praias, o nome, o tipo e a localização de cada praia galardoada, só do continente.</li>
                <li><strong>Em movimento</strong>: as posições, os avisos e os horários da Carris Metropolitana, do Metropolitano de Lisboa, da Fertagus, da Transtejo Soflusa, da MobiCascais, da UNIR e das empresas da Madeira e do Alto Tâmega vêm da <a href="https://go.tmlmobilidade.pt/">plataforma GO</a> da Transportes Metropolitanos de Lisboa (CC BY 4.0). As da Carris são as que a empresa publica nos formatos GTFS e GTFS-{"\u2060"}Realtime, reutilizadas com indicação da fonte, ao abrigo da Lei n.º 26/2016. As da STCP estão no <a href="https://dadosabertos.cm-porto.pt/dataset/horarios-paragens-e-rotas-stcp">portal de dados do Porto</a> (domínio público, CC0). A CP e o Metro do Porto não publicam a posição dos comboios, que é calculada pelo horário. O itinerário mais rápido é calculado no navegador com esses horários. As freguesias são da Direção-{"\u2060"}Geral do Território. O fundo do mapa, as ruas, os prédios e os nomes dos sítios são do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (licença ODbL), um mapa feito por voluntários, que não é uma fonte oficial, através do OpenMapTiles e do OpenFreeMap.</li>
                <li><strong>Navios</strong>: as posições das embarcações não são de uma fonte oficial. São as que as próprias embarcações emitem por rádio (AIS), captadas por recetores de voluntários e reunidas pela <a href="https://openwaters.io/ais/">Open Waters AIS</a> (licença <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>). As posições de outras origens que essa rede mostra não são usadas. As escalas são da <a href="https://www.portodelisboa.pt/">Administração do Porto de Lisboa</a> e da <a href="https://apram.pt/movimento-navios">Administração dos Portos da Região Autónoma da Madeira</a>. O mapa das rotas é da <a href="https://emodnet.ec.europa.eu/geonetwork/srv/api/records/74eef9c6-13fe-4630-b935-f26871c8b661">Agência Europeia da Segurança Marítima</a>, através da EMODnet (CC BY 4.0). A fotografia de cada navio é a que o <a href="https://www.wikidata.org/">Wikidata</a> indica para o número IMO, guardada no Wikimedia Commons com uma licença livre. O nome dos portos de destino vem dos códigos UN/LOCODE das Nações Unidas.</li>
                <li><strong>Espaço aéreo</strong>: as posições dos aviões não são de uma fonte oficial. São as que os próprios aviões emitem por rádio (ADS-{"\u2060"}B), captadas por recetores de voluntários e reunidas pelo <a href="https://adsb.fi/">adsb.fi</a> e pelo <a href="https://www.adsb.lol/">adsb.lol</a> (licença <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>). A partida e a chegada de cada voo são as das viagens anteriores com o mesmo número, tiradas do arquivo diário do adsb.lol (a lista que daí resulta está no ramo «rotas-voos» do repositório, com a mesma licença ODbL 1.0). Quando só foi captada uma das pontas da viagem, a outra é a da lista do <a href="https://github.com/vradarserver/standing-data">Virtual Radar Server</a> (CC0). As fotografias são do <a href="https://www.planespotters.net/">Planespotters.net</a> e pertencem aos autores indicados ao lado de cada uma. O país de registo resulta do bloco de endereços que a Organização da Aviação Civil Internacional atribui a cada país. O número de voos por dia é do <a href="https://ansperformance.eu/data/">EUROCONTROL</a>, que autoriza a reprodução com indicação da fonte e sem fins comerciais. Os limites das regiões de informação de voo são os do manual de informação aeronáutica da <a href="https://ais.nav.pt/">NAV Portugal</a>.</li>
                <li><strong>Metros da União Europeia</strong>: os números vêm da empresa de metro ou de uma entidade pública de cada cidade, com a ligação de cada um no fim da página dos <Link href="/metros-da-europa#fontes-redes">metros</Link>. O traçado das linhas é do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, com a licença ODbL, que não é uma fonte oficial e serve apenas para o desenho.</li>
                <li><strong>Mapa dos transportes</strong>: as <a href="https://dados.gov.pt/pt/datasets/rede-rodoviaria-nacional/">estradas</a> e as <a href="https://dados.gov.pt/pt/datasets/rede-ferroviaria-nacional/">linhas de comboio</a> são da Infraestruturas de Portugal, com a licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0). As estradas dos Açores e da Madeira, os últimos quilómetros da Linha da Beira Baixa e a Variante de Alcácer vêm das cartas da Direção-{"\u2060"}Geral do Território (CC BY 4.0). Os troços com portagem e as taxas são da tabela do Instituto da Mobilidade e dos Transportes e da Infraestruturas de Portugal; o tráfego e a extensão da rede, do anuário do mesmo instituto. Os horários são os que a CP, a <a href="https://www.fertagus.pt/">Fertagus</a>, o <a href="https://dados.gov.pt/pt/datasets/gtfs-do-metropolitano-de-lisboa/">Metropolitano de Lisboa</a> (CC BY 4.0) e o <a href="https://www.metrodoporto.pt/pages/337">Metro do Porto</a> publicam em GTFS; os da CP, da Fertagus e do Metro do Porto não indicam uma licença própria e são reutilizados com indicação da fonte, ao abrigo da Lei n.º 26/2016. A posição dos comboios é calculada por esses horários. Os passageiros, os voos e a carga dos aeroportos são do Eurostat. O fundo do mapa junta os limites da CAOP 2025 (Direção-{"\u2060"}Geral do Território, CC BY 4.0), as <a href="https://dados.gov.pt/pt/datasets/massas-de-agua-superficiais-de-transicao-de-portugal-continental-conjunto-de-dados-geografico-sniamb-2">massas de água de transição</a> da Agência Portuguesa do Ambiente (CC BY 4.0) e os países vizinhos do <a href="https://ec.europa.eu/eurostat/web/gisco">GISCO</a> (© EuroGeographics). Os traçados são simplificados para o mapa.</li>
                <li><strong>DGAEP</strong> (emprego público): a <a href="https://www.dgaep.gov.pt/index.cfm?OBJID=ECA5D4CB-42B8-4692-A96C-8AAD63010A54">Síntese Estatística do Emprego Público</a> da Direção-{"\u2060"}Geral da Administração e do Emprego Público não indica uma licença própria e é reutilizada com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do setor público (Lei n.º 26/2016). As carreiras juntam-{"\u2060"}se em seis famílias apenas para as organizar.</li>
                <li><strong>Comércio internacional de bens</strong> (Eurostat, Comext, e INE por concelho): nas condições do Eurostat e do INE, acima. Os capítulos e algumas posições da nomenclatura combinada juntam-{"\u2060"}se em produtos com nomes correntes; a soma dá sempre o total publicado.</li>
                <li><strong>Voos</strong> (Eurostat, avia_par e avia_paocc, com os dados da ANAC): nas condições do Eurostat, acima. Quando uma rota falta na tabela portuguesa, usa-{"\u2060"}se a do outro país. A posição dos aeroportos é do <a href="https://ourairports.com/data/">OurAirports</a>, em domínio público.</li>
                <li><strong>OCDE, PISA</strong>: os quadros do <a href="https://stat.link/mrq53f">PISA 2025</a>, com licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a>. As notas aparecem arredondadas às unidades.</li>
                <li><strong>Países de língua portuguesa</strong>: capital, língua e moeda da <a href="https://www.cplp.org/">CPLP</a>; residentes, comércio e voos do Eurostat; o resto do Banco Mundial e da ONU. Os hinos são gravações da Banda da Marinha dos Estados Unidos, em <a href="https://archive.org/details/us-navy-band-national-anthems-public-domain">domínio público</a>.</li>
                <li><strong>ERSE</strong> (fatura da eletricidade): o ficheiro das ofertas em vigor do <a href="https://www.erse.pt/simuladores/precos-de-energia/">simulador de preços de energia</a> e os quadros das <a href="https://www.erse.pt/atividade/regulacao/tarifas-e-precos-eletricidade/">tarifas de eletricidade</a>, reutilizados com indicação da fonte. As contas do Lusómetro seguem o manual do simulador e são comparadas com centenas de resultados dele.</li>
                <li><strong>Carta Social</strong> (creches e lares): os valores são os do <a href="https://www.cartasocial.pt/dashboard">painel público</a> do Ministério do Trabalho, Solidariedade e Segurança Social, sem licença própria, reutilizados com indicação da fonte ao abrigo da Lei n.º 26/2016. A taxa de cobertura dos lares por concelho de 2023 não é apresentada, porque no painel não é coerente com a do continente.</li>
                <li><strong>REN</strong> (eletricidade): a <a href="https://datahub.ren.pt/pt/instrucoes-api/">API pública do Data Hub</a>, com os preços do mercado diário, a produção, o consumo e as trocas com Espanha em cada quarto de hora, reutilizados com indicação da fonte. Até setembro de 2025 os preços eram fixados por hora, no fuso horário de Espanha: o Lusómetro converte{"\u2011"}os para a hora de Portugal continental.</li>
                <li><strong>E{"\u2011"}REDES</strong> (eletricidade em cada concelho): o <a href="https://e-redes.opendatasoft.com/pages/homepage/">Portal de Dados Abertos</a> da empresa que explora a rede de distribuição do continente por concessão pública (CC BY 4.0). O consumo é o faturado em baixa tensão. O das outras tensões não se mostra por concelho, porque uma parte é publicada sem o concelho, por proteção de dados. Para comparar meses, o Lusómetro divide o consumo pelo número de dias e faz a média de cada mês em cinco anos. As instalações de autoconsumo dividem{"\u2011"}se pelos contratos ativos no mesmo mês, e os pontos de ligação dos postos de carregamento pela população média anual do INE. A média do continente das interrupções é calculada com os valores dos concelhos e o número de contratos de cada um: em 2025 dá 87,9 minutos, e o relatório da qualidade de serviço da empresa indica cerca de 87,8.</li>
                <li><strong>RASFF Window</strong> (alertas alimentares): o <a href="https://webgate.ec.europa.eu/rasff-window/screen/search">portal público</a> da rede europeia de alerta rápido, reutilizado com indicação da fonte ao abrigo da Decisão 2011/833/UE da Comissão Europeia. O Lusómetro traduz e agrupa as categorias de produtos e de perigos. A descrição de cada notificação mantém{"\u2011"}se no texto original.</li>
                <li><strong>ERC</strong> (sondagens, publicidade do Estado, proprietários dos media e partidos nos noticiários): a informação é a que a <a href="https://www.erc.pt">Entidade Reguladora para a Comunicação Social</a> publica por obrigação legal (Leis n.º 10/2000, 78/2015 e 95/2015), reutilizada com indicação da fonte ao abrigo da Lei n.º 26/2016. As pessoas singulares que detêm participações não são identificadas pelo nome. As percentagens das sondagens são as dos documentos depositados por cada empresa.</li>
                <li><strong>Conselho das Finanças Públicas</strong> (empresas do Estado): os ficheiros Excel dos <a href="https://www.cfp.pt/pt/publicacoes/sectores-das-administracoes-publicas">relatórios do setor empresarial do Estado</a>, reutilizados com indicação da fonte ao abrigo da Lei n.º 26/2016. Quando um relatório mais recente corrige um valor, usa{"\u2011"}se o mais recente. Os valores de uma empresa que na fonte são a cópia dos de outra não são apresentados, e a ficha da empresa diz quais. Os totais de cada setor no último ano são do relatório intercalar, passados à mão. A <a href="https://dados.gov.pt/pt/datasets/carteira-de-participacoes-do-estado/">carteira de participações</a> é da Entidade do Tesouro e Finanças, em dados.gov.pt.</li>
                <li><strong>Entidade das Contas e Financiamentos Políticos</strong> (contas dos partidos): as <a href="https://www.tribunalconstitucional.pt/tc/contas_eleicoes-partidos-2025.html">contas anuais</a> que cada partido entrega, publicadas em PDF junto do Tribunal Constitucional por obrigação legal (Lei n.º 19/2003) e reutilizadas com indicação da fonte ao abrigo da Lei n.º 26/2016. Os valores passam{"\u2011"}se de cada documento e confirma{"\u2011"}se que as parcelas somam o resultado e que o ativo é igual à soma do passivo e dos fundos. Quando um partido corrige um valor nas contas do ano seguinte, a página indica os dois.</li>
                <li><strong>Carta de Uso e Ocupação do Solo</strong> (Direção{"\u2011"}Geral do Território): as duas séries da carta em <a href="https://dados.gov.pt/datasets/carta-de-uso-e-ocupacao-do-solo-cos-serie-2-2018v4-2025v1">dados.gov.pt</a>, com licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a>. As áreas por concelho e as mudanças entre anos são calculadas pelo Lusómetro em quadrados de 20 metros. As duas séries têm regras diferentes e não são comparadas entre si.</li>
                <li><strong>DGERT</strong> (greves): os <a href="https://www.dgert.gov.pt">relatórios mensais, trimestrais e anuais</a> da Direção{"\u2011"}Geral do Emprego e das Relações de Trabalho, em PDF, reutilizados com indicação da fonte ao abrigo da Lei n.º 26/2016. O valor de cada mês é a diferença entre os totais acumulados de dois relatórios seguidos.</li>
                <li><strong>Livros editados</strong> (Biblioteca Nacional de Portugal, pelo INE), <strong>bombeiros</strong>, <strong>museus e espetáculos</strong>, <strong>casamentos</strong>, <strong>rendimentos</strong> e <strong>hábitos de saúde</strong> (INE): nas condições do INE, acima. As percentagens dos hábitos de saúde são calculadas pelo Lusómetro com o número de pessoas que o INE publica em cada resposta.</li>
                <li><strong>SRIJ</strong> (jogo online): os <a href="https://www.srij.turismodeportugal.pt/pt/estatisticas">relatórios trimestrais</a> do regulador, reutilizados com indicação da fonte ao abrigo da Lei n.º 26/2016. Os valores passam{"\u2011"}se manualmente de cada relatório e são conferidos com as variações indicadas no relatório.</li>
                <li><strong>IEFP</strong> (desemprego registado): os ficheiros mensais do Instituto do Emprego e Formação Profissional não indicam uma licença própria e são reutilizados com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do setor público (Lei n.º 26/2016). O total do país é o da Informação Mensal do Mercado de Emprego; os valores de cada concelho do continente, das Estatísticas Mensais por Concelhos. Os totais do continente são a soma dos concelhos e são iguais aos publicados.</li>
                <li><strong>Agência Portuguesa do Ambiente</strong> (boletim semanal de albufeiras, com os dados do SNIRH): os boletins não indicam uma licença própria e são reutilizados com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do setor público (Lei n.º 26/2016).</li>
                <li><strong>Qualidade do ar</strong> (Agência Europeia do Ambiente e Agência Portuguesa do Ambiente): as medições horárias são do serviço de descarga da AEA, cujos dados seguem a <a href="https://www.eea.europa.eu/en/datahub/eea-data-policy">política de dados da AEA</a> (licença aberta ODC-By, com indicação da fonte); as medições e a lista das estações da APA são conjuntos de dados de elevado valor (Regulamento de Execução (UE) 2023/138), de reutilização livre com indicação da fonte. Os valores mostram-{"\u2060"}se tal como publicados, por validar, sem médias nem índices calculados pelo site.</li>
                <li><strong>ECMWF</strong>: dados abertos com licença CC BY 4.0. O mapa do tempo usa os campos da previsão, recortados e guardados com menos algarismos.</li>
                <li><strong>EUMETSAT</strong>: as imagens do Meteosat são mostradas a partir do serviço de visualização da EUMETSAT, com indicação da origem.</li>
                <li><strong>Open-Meteo</strong>: a previsão horária de um ponto do mapa do tempo junta os modelos dos serviços meteorológicos nacionais e do ECMWF, com licença CC BY 4.0.</li>
                <li><strong>IPMA</strong>: o aviso legal do IPMA permite usar a informação para uso pessoal ou público sem fins lucrativos, referindo sempre a fonte.</li>
                <li><strong>Recuperar Portugal e Agência para o Desenvolvimento e Coesão</strong> (fundos europeus, em dados.gov.pt): os conjuntos não indicam uma licença própria; os <a href="https://dados.gov.pt/pt/docs/terms/">termos do dados.gov.pt</a> dão aos dados publicados por organismos do Estado a licença CC BY 4.0, salvo indicação em contrário, e são reutilizados com indicação da fonte. Os valores por concelho do PRR repartem cada projeto pelas percentagens publicadas.</li>
                <li><strong>Agência para a Reforma Tecnológica do Estado</strong> (Lojas e Espaços Cidadão, em dados.gov.pt): licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0).</li>
                <li><strong>Observatório Naval dos Estados Unidos</strong> (o Sol e a Lua): o aviso do sítio indica que a informação é pública e pode ser copiada e distribuída, pedindo que se indique a fonte.</li>
                <li><strong>União Europeia</strong> (ficha de cada país, em european-{"⁠"}union.europa.eu): licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0), nos termos do <a href="https://european-union.europa.eu/legal-notice_pt">aviso legal</a> do sítio.</li>
                <li><strong>Parlamento Europeu</strong> (eurodeputados, sessões plenárias, votações nominais, perguntas e relatórios, no <a href="https://data.europarl.europa.eu/pt/home">portal de dados abertos</a>): licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">Creative Commons Atribuição 4.0</a> (CC BY 4.0).</li>
                <li><strong>NATO</strong> (despesa em defesa de cada aliado, militares, datas de adesão e secretários-{"\u2060"}gerais, em <a href="https://www.nato.int/">nato.int</a>): os números de 1971 a 2013 foram transcritos dos comunicados anuais. A fotografia de Mark Rutte é da NATO, que permite usar as suas imagens com essa indicação, para fins informativos e não comerciais.</li>
                <li><strong>Defesa</strong>: relatórios de atividades do Exército e da Força Aérea, Anuário Estatístico da Marinha, Estado‑Maior‑General das Forças Armadas (forças no estrangeiro), Lei de Programação Militar, Registo de Armas Convencionais das Nações Unidas e Ministério da Defesa do Reino Unido (quantidades declaradas até 2015, com a licença Open Government Licence). Os desenhos dos meios foram feitos pelo Lusómetro, com as dimensões que cada ramo publica.</li>
                <li><strong>Nações Unidas</strong> (Conselho de Segurança, resoluções, vetos e missões de paz, nos <a href="https://psdata.un.org/">dados abertos do Peace and Security Data Hub</a>; quotas, na <a href="https://www.un.org/en/ga/contributions/">Comissão de Quotas</a>).</li>
                <li><strong>Votos da Assembleia Geral</strong>: UN Dag Hammarskjöld Library, <a href="https://digitallibrary.un.org/record/4060887">General Assembly Voting Data</a>, Nova Iorque, Nações Unidas, {votos.edicao.slice(0, 4)}, edição de {dataLonga(votos.edicao)}. Os títulos em português são do Lusómetro; o oficial, em inglês, está em cada votação.</li>
                <li><strong>Sedes da NATO e da ONU</strong>: maquetes feitas pelo Lusómetro a partir do modelo de Bruxelas (Paradigm, UrbIS, CC0) e do modelo em três dimensões e das fotografias aéreas da cidade e do estado de Nova Iorque. As bandeiras das duas organizações servem apenas para as identificar: o Lusómetro não tem ligação a nenhuma delas.</li>
                <li><strong>Maquetes dos edifícios da União Europeia</strong>: feitas pelo Lusómetro a partir dos modelos oficiais em três dimensões e das fotografias aéreas da região de Bruxelas (Paradigm, UrbIS, CC0), da Ville et Eurométropole de Strasbourg (Maquette 3D 2022, <a href="https://www.etalab.gouv.fr/wp-content/uploads/2014/05/Licence_Ouverte.pdf">Licence Ouverte</a>), da Administration du cadastre et de la topographie do Luxemburgo (edifícios 3D 2023, CC0) e da Hessische Verwaltung für Bodenmanagement und Geoinformation (LoD2 e DOP20, <a href="https://www.govdata.de/dl-de/zero-2-0">Datenlizenz Deutschland Zero 2.0</a>). A página indica que fachadas são fotografadas e quais são desenhadas.</li>
                <li><strong>Hinos nacionais e hino da União Europeia</strong>: o português é a gravação que a <a href="https://www.presidencia.pt/presidente-da-republica/a-presidencia/simbolos-nacionais/hino-nacional/">Presidência da República</a> disponibiliza. Os outros são gravações da Banda da Marinha dos Estados Unidos, em domínio público, guardadas no <a href="https://archive.org/details/us-navy-band-national-anthems-public-domain">Internet Archive</a>. O volume foi ajustado para ser semelhante em todos.</li>
                <li><strong>Feriados municipais</strong>: fixados por deliberação de cada assembleia municipal; os feriados nacionais, pela lei. São factos públicos, sem direitos de autor.</li>
                <li><strong>Símbolo do site, mapa da página inicial e mapas por distrito, por concelho e por região</strong>: desenhados a partir dos limites da CAOP 2025, da Direção-{"\u2060"}Geral do Território (licença CC BY 4.0).</li>
                <li><strong>Mapa da Europa</strong>: fronteiras da Natural Earth (domínio público), simplificadas.</li>
                <li><strong>Mapa dos sismos</strong>: terra, fronteiras e profundidade do mar da Natural Earth (domínio público), simplificadas.</li>
                <li><strong>Mapas dos países de língua portuguesa</strong>: limites do <a href="https://ec.europa.eu/eurostat/web/gisco">GISCO</a>, do Eurostat (© EuroGeographics e FAO das Nações Unidas); relevo feito com o Copernicus WorldDEM-{"\u2060"}90, © DLR e.V. 2010-{"\u2060"}2014 e © Airbus Defence and Space GmbH 2014-{"\u2060"}2018, disponibilizado no âmbito do COPERNICUS pela União Europeia e pela ESA; rios, lagos e lugar das cidades da Natural Earth (domínio público).</li>
                <li><strong>Bandeiras dos países</strong>: nas páginas da Europa, desenhos do projeto <a href="https://github.com/hampusborgos/country-flags">country-flags</a>, tirados da Wikimedia Commons e acertados pela lei de cada país, nas proporções oficiais; em Portugal no mundo, as do projeto <a href="https://github.com/lipis/flag-icons">flag-icons</a> (licença MIT), todas no mesmo formato. As bandeiras nacionais são do domínio público.</li>
                <li>
                  <strong>Fotografias dos deputados, dos eurodeputados e dos membros do Governo</strong>: as fotografias oficiais publicadas pela
                  Assembleia da República, pelo Parlamento Europeu (© União Europeia, fonte: Parlamento Europeu, para os eurodeputados)
                  e pelo Portal do Governo, recortadas, reduzidas e servidas pelo próprio site, sem outras alterações. As pessoas sem fotografia são identificadas pelas iniciais.
                </li>
                <li id="fotografias">
                  <strong>Fotografias dos Presidentes da República e dos primeiros-ministros</strong>: da{" "}
                  <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, só com licenças livres, recortadas em quadrado à volta
                  do rosto e reduzidas (as únicas alterações). As pessoas sem fotografia com licença livre são identificadas pelas iniciais.
                  <ul className="fontes-fotos">
                    {Object.entries(FOTOS).sort(([a], [b]) => a.localeCompare(b, "pt")).map(([nome, f]) => (
                      <li key={nome}>
                        {nome}: <a href={f.origem}>{f.autor}, {f.ano}</a>, <a href={f.urlLicenca}>{f.licenca}</a>
                      </li>
                    ))}
                  </ul>
                </li>
                <li><strong>Autoridade Nacional de Segurança Rodoviária, Entidade Reguladora da Saúde e Instituto dos Registos e do Notariado</strong> (acidentes na estrada, listas de espera e nomes): informação pública sem licença própria, reutilizada com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do setor público (Lei n.º 26/2016). Nos acidentes são apresentadas apenas contagens, sem dados de pessoas; nos nomes, apenas os publicados pela própria fonte.</li>
                <li><strong>Retratos, moedas e notas da História de Portugal</strong>: da <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, em domínio público ou com licença livre, recortados do fundo e reduzidos (as únicas alterações). O autor e a licença de cada moeda e de cada nota estão ao lado da imagem. Os retratos dos reis e dos primeiros presidentes são pinturas em domínio público, e a de D. António é uma gravura; o autor e, quando existe, a licença da fotografia estão ao lado de cada retrato. As imagens das <a href="https://www.ecb.europa.eu/euro/coins/html/index.pt.html">moedas</a> e das <a href="https://www.ecb.europa.eu/euro/banknotes/images/html/index.pt.html">notas de euro</a> são do Banco Central Europeu: as notas em circulação mostram-se com a palavra «specimen» e a baixa resolução, como exigem as regras de reprodução, e as da próxima série são <a href="https://www.ecb.europa.eu/euro/banknotes/future_banknotes/selected-design/html/index.pt.html">propostas de desenho</a>, usadas para fins informativos. As bandeiras históricas foram desenhadas para o site.</li>
                <li><strong>Tipo de letra</strong>: Google Sans Flex, do projeto <a href="https://fonts.google.com/specimen/Google+Sans+Flex">Google Fonts</a>, com a licença SIL Open Font License 1.1.</li>
              </ul>
              <p>
                Quem reutilizar valores apresentados neste site deve indicar a fonte original, que consta da ficha técnica de
                cada indicador, e respeitar as condições dessa fonte: por exemplo, a Euribor e as taxas de IMI só podem ser usadas
                para fins não comerciais.
              </p>
            </section>

            <section id="estado" className="metodo-estado">
              <h2><span className="metodo-num" aria-hidden="true">10</span>Estado de atualização</h2>
              <p>Situação de cada um dos {total.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0")} indicadores. Os títulos das colunas ordenam a tabela.</p>
              <ul className="fontes-contagens">
                <li><strong>{emDia}</strong> atualizados</li>
                <li><strong>{aEspera}</strong> com o valor seguinte por publicar</li>
                {outros > 0 && <li><strong>{outros}</strong> em verificação</li>}
              </ul>
              {recolha && <p className="fontes-ultima">Última verificação das fontes: {dataHora(recolha)}.</p>}
            </section>
          </div>
        </div>

        <div className="tabela-caixa tabela-estado">
          <TabelaFontes linhas={linhasTabela} />
        </div>
      </div>
    </Pagina>
  );
}
