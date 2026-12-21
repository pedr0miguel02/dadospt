/**
 * Termos do glossário. As definições seguem as explicações dos próprios indicadores (e das fontes):
 * quando um termo corresponde a um indicador do site, o texto tem de dizer o mesmo que a página dele.
 *
 * - tambem: outros nomes e siglas, só para a procura;
 * - ver: termos relacionados (ids deste ficheiro);
 * - indicadores: páginas do site onde o termo se aplica (slugs; os que não existirem são ignorados);
 * - diagrama: um pequeno esquema que ilustra o conceito (components/DiagramaTermo.tsx).
 */

export type AreaGlossario = "leitura" | "economia" | "trabalho" | "financas" | "banca" | "sociedade" | "ambiente";

export const AREAS_GLOSSARIO: { id: AreaGlossario; nome: string }[] = [
  { id: "leitura", nome: "Como ler os números" },
  { id: "economia", nome: "Economia e preços" },
  { id: "trabalho", nome: "Trabalho e rendimentos" },
  { id: "financas", nome: "Finanças públicas" },
  { id: "banca", nome: "Juros, crédito e habitação" },
  { id: "sociedade", nome: "População, saúde e educação" },
  { id: "ambiente", nome: "Energia e ambiente" },
];

export type Diagrama = "homologa" | "cadeia" | "pp" | "quebra" | "provisorio" | "mediana" | "indice" | "sazonalidade";

export interface Termo {
  id: string;
  termo: string;
  area: AreaGlossario;
  texto: string;
  tambem?: string[];
  ver?: string[];
  indicadores?: string[];
  diagrama?: Diagrama;
}

export const TERMOS: Termo[] = [
  // --- Como ler os números ------------------------------------------------------------------------
  {
    id: "ajustado-de-sazonalidade", termo: "Ajustado de sazonalidade", area: "leitura", diagrama: "sazonalidade",
    texto: "Série corrigida dos movimentos que se repetem todos os anos na mesma época, como as vendas do Natal ou o emprego no turismo de verão, para se ver melhor a tendência. Muitas séries são também corrigidas dos efeitos de calendário, como o número de dias úteis de cada mês. Quando um indicador não está ajustado, o site compara cada período com o mesmo período do ano anterior.",
    tambem: ["dessazonalizado", "sazonalidade", "efeitos de calendário"],
    ver: ["variacao-homologa", "variacao-em-cadeia"],
    indicadores: ["desemprego", "crescimento-do-pib", "investimento"],
  },
  {
    id: "adulto-equivalente", termo: "Adulto equivalente", area: "leitura",
    texto: "Forma de comparar o rendimento de famílias de tamanhos diferentes. O rendimento do agregado divide-se pelo número de adultos equivalentes, segundo a escala modificada da OCDE: o primeiro adulto conta 1, cada outra pessoa com 14 ou mais anos conta 0,5 e cada criança com menos de 14 anos conta 0,3. Um casal com dois filhos pequenos conta, assim, como 2,1 adultos equivalentes.",
    tambem: ["escala da OCDE", "rendimento equivalente"],
    ver: ["risco-de-pobreza", "coeficiente-de-gini", "mediana"],
    indicadores: ["rendimento-tipico", "risco-de-pobreza", "desigualdade"],
  },
  {
    id: "estimativa-rapida", termo: "Estimativa rápida", area: "leitura",
    texto: "Primeira estimativa que algumas fontes divulgam semanas antes do valor completo, por exemplo do PIB ou da inflação, e que é a que costuma aparecer nas notícias. O site não as inclui: o período aparece quando sai a publicação completa, cujo valor pode ser ligeiramente diferente.",
    tambem: ["flash", "estimativa preliminar"],
    ver: ["valor-provisorio", "revisao"],
    indicadores: ["crescimento-do-pib", "inflacao"],
  },
  {
    id: "indice-base-100", termo: "Índice (base 100)", area: "leitura", diagrama: "indice",
    texto: "Número que mostra a evolução de uma grandeza face a um período de referência, a que se atribui o valor 100. Um índice de 110 quer dizer 10 % acima do período de referência. Serve para ver a evolução, não o nível: dois índices iguais a 110 não querem dizer preços iguais. O mesmo método compara países, com a média da União Europeia igual a 100.",
    tambem: ["número índice", "base 100", "2015 = 100"],
    ver: ["nivel-de-precos"],
    indicadores: ["precos-das-casas-face-ao-rendimento", "nivel-de-precos"],
  },
  {
    id: "mediana", termo: "Mediana", area: "leitura", diagrama: "mediana",
    texto: "O valor do meio: metade das pessoas ou dos casos fica abaixo e metade fica acima. É menos afetada por valores extremos do que a média. Num grupo em que quatro pessoas ganham 1000 euros e uma ganha 10 000, a média é 2800 euros e a mediana é 1000.",
    tambem: ["média", "valor mediano"],
    ver: ["risco-de-pobreza", "avaliacao-bancaria"],
    indicadores: ["rendimento-tipico", "salario-mediano-por-hora", "idade-mediana", "avaliacao-bancaria"],
  },
  {
    id: "nominal-e-real", termo: "Nominal e real", area: "leitura",
    texto: "Um valor nominal, ou a preços correntes, inclui o efeito da subida dos preços. Um valor real, ou em volume, desconta-o: mostra quanto mudou a quantidade produzida, consumida ou comprada. Se um salário sobe 5 % e os preços sobem 3 %, o salário real sobe cerca de 2 %.",
    tambem: ["preços correntes", "preços constantes", "em volume", "deflacionado", "real"],
    ver: ["pib", "inflacao"],
    indicadores: ["pib-real", "pib-nominal", "salario-real", "rendimento-disponivel-das-familias"],
  },
  {
    id: "paridades-de-poder-de-compra", termo: "Paridades de poder de compra (PPC)", area: "leitura",
    texto: "Taxas de conversão que eliminam as diferenças de preços entre países, para comparar o que o dinheiro realmente compra em cada um. Um valor em PPC responde à pergunta: quanto valeria este rendimento se os preços fossem iguais em toda a União Europeia?",
    tambem: ["PPC", "PPS", "padrão de poder de compra"],
    ver: ["nivel-de-precos", "pib-per-capita"],
    indicadores: ["pib-per-capita", "nivel-de-vida", "produtividade", "rendimento-tipico"],
  },
  {
    id: "percentagem-do-pib", termo: "Percentagem do PIB", area: "leitura",
    texto: "Forma de medir uma grandeza, como a dívida, o défice ou o investimento, face à dimensão da economia. Permite comparar anos e países de tamanhos muito diferentes. Uma percentagem do PIB pode descer mesmo que o valor em euros suba, se o PIB crescer mais depressa.",
    tambem: ["% do PIB", "rácio"],
    ver: ["pib", "divida-publica"],
    indicadores: ["divida-publica", "saldo-orcamental", "investimento-em-percentagem-do-pib"],
  },
  {
    id: "por-habitante", termo: "Por habitante", area: "leitura",
    texto: "Valor dividido pela população, por exemplo por cada 1000 ou 100 000 habitantes, para comparar países ou anos com populações diferentes. O site mostra estas taxas quando a fonte as publica; não faz as divisões por conta própria.",
    tambem: ["per capita", "por 100 mil habitantes", "por mil habitantes"],
    ver: ["pib-per-capita"],
    indicadores: ["mortes-evitaveis", "automoveis-por-habitante", "emissoes-de-gases-com-efeito-de-estufa"],
  },
  {
    id: "pontos-percentuais", termo: "Pontos percentuais", area: "leitura", diagrama: "pp",
    texto: "A diferença entre duas percentagens. Se o desemprego passa de 6 % para 6,5 %, sobe 0,5 pontos percentuais; em termos relativos, sobe cerca de 8 %. O site mostra a variação das taxas em pontos percentuais (p.p.).",
    tambem: ["p.p.", "pp"],
    ver: ["variacao-homologa"],
    indicadores: ["desemprego", "taxa-de-juro-do-bce"],
  },
  {
    id: "quebra-de-serie", termo: "Quebra de série", area: "leitura", diagrama: "quebra",
    texto: "Mudança no método da fonte: um novo inquérito, uma nova definição, uma nova base. Os valores de antes e de depois não se comparam diretamente. Nos gráficos, a quebra aparece como uma linha vertical pontilhada, e, em regra, o site não avalia a evolução entre dois valores separados por ela.",
    tambem: ["mudança de método", "série nova"],
    ver: ["revisao"],
    indicadores: ["risco-de-pobreza", "abandono-escolar-precoce", "esperanca-de-vida"],
  },
  {
    id: "revisao", termo: "Revisão", area: "leitura",
    texto: "Alteração de um valor já publicado, quando a fonte recebe informação mais completa ou corrige um cálculo. O gráfico usa sempre o valor mais recente, e a tabela Revisões da fonte, na página de cada indicador, mostra o valor antes e depois.",
    tambem: ["valor revisto", "correção"],
    ver: ["valor-provisorio", "estimativa-rapida"],
  },
  {
    id: "saldo-de-respostas", termo: "Saldo de respostas", area: "leitura",
    texto: "Nos inquéritos de conjuntura, a diferença entre a percentagem de quem responde que a situação melhorou ou vai melhorar e a de quem responde que piorou ou vai piorar. Um saldo negativo quer dizer mais respostas pessimistas do que otimistas; mais do que o nível, conta a evolução.",
    tambem: ["inquérito de conjuntura", "confiança", "pontos"],
    indicadores: ["confianca-dos-consumidores", "clima-economico", "confianca-na-industria"],
  },
  {
    id: "variacao-em-cadeia", termo: "Taxa de variação em cadeia", area: "leitura", diagrama: "cadeia",
    texto: "Compara um período com o imediatamente anterior, por exemplo o 2.º trimestre com o 1.º trimestre do mesmo ano. Mostra as mudanças mais recentes, mas só se lê bem em séries ajustadas de sazonalidade.",
    tambem: ["face ao período anterior", "trimestre anterior", "mês anterior"],
    ver: ["variacao-homologa", "ajustado-de-sazonalidade"],
  },
  {
    id: "variacao-homologa", termo: "Taxa de variação homóloga", area: "leitura", diagrama: "homologa",
    texto: "Compara um período com o mesmo período do ano anterior, por exemplo março deste ano com março do ano passado. Retira o efeito da época do ano, mas reage mais devagar às mudanças recentes.",
    tambem: ["homóloga", "face ao mesmo período do ano anterior", "variação anual"],
    ver: ["variacao-em-cadeia", "variacao-media-anual"],
    indicadores: ["inflacao", "crescimento-do-pib"],
  },
  {
    id: "variacao-media-anual", termo: "Taxa de variação média anual", area: "leitura",
    texto: "Na inflação, compara a média dos preços dos últimos 12 meses com a média dos 12 meses anteriores. Muda mais devagar do que a taxa homóloga, e é a que o site mostra quando se escolhe ver a inflação em valores anuais.",
    tambem: ["média dos últimos 12 meses", "inflação média"],
    ver: ["variacao-homologa", "inflacao"],
    indicadores: ["inflacao"],
  },
  {
    id: "valor-provisorio", termo: "Valor provisório", area: "leitura", diagrama: "provisorio",
    texto: "Valor que a fonte ainda pode rever, porque ainda não recebeu toda a informação. Nos gráficos aparece a tracejado; quando a fonte o torna definitivo, o traço passa a contínuo.",
    tambem: ["provisório", "preliminar", "tracejado"],
    ver: ["revisao", "estimativa-rapida"],
  },

  // --- Economia e preços --------------------------------------------------------------------------
  {
    id: "balanca-corrente", termo: "Balança corrente", area: "economia",
    texto: "Registo do que Portugal recebe do estrangeiro e do que lhe paga, pelas exportações e importações de bens e serviços (incluindo o turismo), por rendimentos e por transferências, como as remessas dos emigrantes. O saldo, em percentagem do PIB, diz se o país gasta mais ou menos do que recebe do exterior.",
    tambem: ["contas com o exterior", "saldo externo", "défice externo"],
    ver: ["posicao-de-investimento-internacional"],
    indicadores: ["contas-com-o-exterior", "saldo-comercial-de-bens", "remessas-dos-emigrantes"],
  },
  {
    id: "balanca-de-pagamentos", termo: "Balança de pagamentos", area: "economia",
    texto: "Registo, feito pelo Banco de Portugal, de todas as transações entre residentes e não residentes: bens, serviços, rendimentos, transferências e operações financeiras. É daí que vêm os valores das exportações e importações de serviços, como os transportes, as viagens e turismo ou os serviços informáticos, porque os serviços não passam pela alfândega.",
    tambem: ["BoP", "comércio de serviços"],
    ver: ["balanca-corrente", "comercio-intra-e-extra-ue"],
    indicadores: ["exportacoes-de-servicos", "importacoes-de-servicos", "contas-com-o-exterior"],
  },
  {
    id: "comercio-intra-e-extra-ue", termo: "Comércio intra-UE e extra-UE", area: "economia",
    texto: "O INE separa o comércio de bens com os outros países da União Europeia (intra-UE) do comércio com o resto do mundo (extra-UE). O primeiro é medido com as declarações das empresas (Intrastat), porque não há alfândega entre países da UE; o segundo, com as declarações aduaneiras. Em cada ano, a União Europeia é a dos países membros nesse ano.",
    tambem: ["Intrastat", "Extrastat", "comércio internacional de bens"],
    ver: ["balanca-de-pagamentos", "grandes-categorias-economicas"],
    indicadores: ["exportacoes-de-bens", "importacoes-de-bens", "saldo-comercial-de-bens"],
  },
  {
    id: "grandes-categorias-economicas", termo: "Grandes Categorias Económicas", area: "economia",
    texto: "Classificação dos bens pelo uso que têm: alimentares e bebidas, fornecimentos industriais (matérias-primas e produtos intermédios), combustíveis e lubrificantes, máquinas e outros bens de capital, material de transporte e bens de consumo. É a que o INE usa para mostrar as exportações e importações de bens por tipo.",
    tambem: ["CGCE", "tipo de bens"],
    ver: ["comercio-intra-e-extra-ue"],
    indicadores: ["exportacoes-de-bens", "importacoes-de-bens"],
  },
  {
    id: "consumo-individual-efetivo", termo: "Consumo individual efetivo", area: "economia",
    texto: "Tudo o que as famílias consomem, incluindo os serviços de saúde e de educação pagos pelo Estado. Por habitante e em paridades de poder de compra, é a medida que o Eurostat considera mais adequada para comparar o bem-estar material das famílias entre países.",
    tambem: ["nível de vida", "CIE"],
    ver: ["pib-per-capita", "paridades-de-poder-de-compra"],
    indicadores: ["nivel-de-vida"],
  },
  {
    id: "formacao-bruta-de-capital-fixo", termo: "Formação bruta de capital fixo", area: "economia",
    texto: "O nome técnico do investimento nas contas nacionais: a despesa de empresas, Estado e famílias em bens duradouros que servem para produzir no futuro, como habitação e outros edifícios, estradas, máquinas, equipamento e software.",
    tambem: ["FBCF", "investimento"],
    ver: ["variacao-de-existencias", "pib"],
    indicadores: ["investimento", "investimento-em-percentagem-do-pib", "investimento-publico", "taxa-de-investimento-das-empresas"],
  },
  {
    id: "indicador-coincidente", termo: "Indicador coincidente", area: "economia",
    texto: "Indicador do Banco de Portugal que resume num só número a evolução recente da atividade económica, a partir de vários dados mensais que saem antes do PIB, como a produção, as vendas, o emprego e a confiança. Mostra a variação face ao mesmo mês do ano anterior.",
    tambem: ["atividade económica"],
    ver: ["pib"],
    indicadores: ["indicador-coincidente-da-atividade"],
  },
  {
    id: "inflacao", termo: "Inflação", area: "economia",
    texto: "Subida generalizada e continuada dos preços. Em Portugal, mede-se pela variação do índice de preços no consumidor (IPC) do INE face ao mesmo mês do ano anterior. Inflação a descer não quer dizer preços a descer, mas preços a subir mais devagar; quando a variação é negativa, fala-se de deflação.",
    tambem: ["preços", "custo de vida", "deflação"],
    ver: ["ipc-e-ihpc", "inflacao-subjacente", "variacao-media-anual"],
    indicadores: ["inflacao", "precos-dos-alimentos", "precos-da-energia"],
  },
  {
    id: "inflacao-subjacente", termo: "Inflação subjacente", area: "economia",
    texto: "Variação dos preços medida pelo IPC sem os produtos energéticos e os alimentares não transformados, como fruta, legumes, carne e peixe frescos. Por deixar de fora os preços que mais oscilam, indica a tendência de fundo dos preços.",
    tambem: ["core"],
    ver: ["inflacao", "ipc-e-ihpc"],
    indicadores: ["inflacao-subjacente"],
  },
  {
    id: "investimento-direto-estrangeiro", termo: "Investimento direto estrangeiro", area: "economia",
    texto: "O que investidores não residentes aplicam em empresas portuguesas em que têm, ou passam a ter, uma participação duradoura, de 10 % ou mais do capital. Não inclui a compra de pequenas participações em bolsa, que conta como investimento de carteira.",
    tambem: ["IDE"],
    ver: ["posicao-de-investimento-internacional"],
    indicadores: ["investimento-direto-estrangeiro"],
  },
  {
    id: "ipc-e-ihpc", termo: "IPC e IHPC", area: "economia",
    texto: "O Índice de Preços no Consumidor (IPC) é a medida nacional da inflação, publicada pelo INE a partir dos preços de um cabaz de bens e serviços comprados pelas famílias. O Índice Harmonizado (IHPC) segue o mesmo método em todos os países da União Europeia e é o usado nas comparações europeias e pelo Banco Central Europeu.",
    tambem: ["índice de preços no consumidor", "índice harmonizado"],
    ver: ["inflacao", "inflacao-subjacente"],
    indicadores: ["inflacao"],
  },
  {
    id: "nivel-de-precos", termo: "Nível de preços (UE = 100)", area: "economia",
    texto: "Nível dos preços do consumo das famílias em comparação com a média da União Europeia, igual a 100. Um valor de 90 quer dizer que os preços são cerca de 10 % mais baixos do que a média. Ao contrário da inflação, compara níveis entre países, não a evolução no tempo.",
    tambem: ["custo de vida", "preços face à UE"],
    ver: ["paridades-de-poder-de-compra", "indice-base-100"],
    indicadores: ["nivel-de-precos"],
  },
  {
    id: "pib", termo: "PIB", area: "economia",
    texto: "Produto interno bruto: o valor dos bens e serviços finais produzidos no país num período. Em volume, ou real, desconta a subida dos preços e mostra se a economia produz mais; a preços correntes, ou nominal, inclui-a. Quando se fala de crescimento da economia, fala-se do PIB em volume.",
    tambem: ["produto interno bruto", "crescimento económico", "economia"],
    ver: ["nominal-e-real", "pib-per-capita", "percentagem-do-pib"],
    indicadores: ["crescimento-do-pib", "pib-real", "pib-nominal"],
  },
  {
    id: "pib-per-capita", termo: "PIB per capita", area: "economia",
    texto: "O PIB dividido pela população. Para comparar países, o Eurostat converte-o em paridades de poder de compra e apresenta-o em percentagem da média da UE. Mede a produção por habitante, não o rendimento que fica no país nem a forma como se distribui.",
    tambem: ["por habitante", "riqueza"],
    ver: ["pib", "paridades-de-poder-de-compra", "consumo-individual-efetivo"],
    indicadores: ["pib-per-capita"],
  },
  {
    id: "posicao-de-investimento-internacional", termo: "Posição de investimento internacional", area: "economia",
    texto: "Diferença entre o que os residentes em Portugal (Estado, empresas, bancos e famílias) têm no estrangeiro e o que devem ao estrangeiro, no fim de cada ano. Um valor negativo quer dizer que o país deve mais ao exterior do que lá tem.",
    tambem: ["PII", "posição face ao exterior", "dívida externa"],
    ver: ["balanca-corrente", "investimento-direto-estrangeiro"],
    indicadores: ["divida-ao-exterior"],
  },
  {
    id: "produtividade-do-trabalho", termo: "Produtividade do trabalho", area: "economia",
    texto: "Valor produzido por hora trabalhada. Para comparar países, o Eurostat calcula-o a preços correntes de cada ano e converte-o em paridades de poder de compra, apresentando-o em percentagem da média da União Europeia.",
    tambem: ["produtividade"],
    ver: ["pib", "paridades-de-poder-de-compra"],
    indicadores: ["produtividade"],
  },
  {
    id: "quota-nas-exportacoes", termo: "Quota nas exportações mundiais", area: "economia",
    texto: "Parte de Portugal nas exportações mundiais de bens e serviços. O indicador do site mostra a variação dessa parte em cinco anos: um valor positivo quer dizer que as exportações portuguesas cresceram mais depressa do que as do mundo.",
    tambem: ["quota de mercado", "competitividade"],
    indicadores: ["quota-nas-exportacoes-mundiais", "exportacoes"],
  },
  {
    id: "variacao-de-existencias", termo: "Variação de existências", area: "economia",
    texto: "Diferença entre os bens que entram e os que saem dos armazéns das empresas num período: matérias-primas, produtos em curso e produtos acabados. É uma das parcelas do investimento no PIB e pode mudar muito de um trimestre para o outro.",
    tambem: ["stocks", "inventários"],
    ver: ["formacao-bruta-de-capital-fixo"],
    indicadores: ["variacao-de-existencias"],
  },
  {
    id: "zona-euro-e-ue", termo: "Zona Euro e União Europeia", area: "economia",
    texto: "A União Europeia tem 27 Estados-membros. A Zona Euro é o grupo dos que usam o euro, que desde 2026 são 21. As comparações do site usam a média da UE ou da Zona Euro conforme o que a fonte publica.",
    tambem: ["UE", "UE27", "área do euro", "euro"],
    ver: ["euribor", "taxa-de-juro-do-bce"],
  },

  // --- Trabalho e rendimentos ---------------------------------------------------------------------
  {
    id: "coeficiente-de-gini", termo: "Coeficiente de Gini", area: "trabalho",
    texto: "Medida da desigualdade na distribuição do rendimento, numa escala de 0 a 100: 0 quer dizer que todos têm o mesmo rendimento, 100 que uma só pessoa tem o rendimento todo. Calcula-se sobre o rendimento disponível por adulto equivalente, depois de impostos e de transferências sociais.",
    tambem: ["Gini", "desigualdade"],
    ver: ["adulto-equivalente", "risco-de-pobreza"],
    indicadores: ["desigualdade"],
  },
  {
    id: "desemprego-de-longa-duracao", termo: "Desemprego de longa duração", area: "trabalho",
    texto: "Pessoas desempregadas há 12 meses ou mais, em percentagem da população ativa. É a parte do desemprego de resolução mais difícil, porque quanto mais tempo alguém está sem trabalho, mais difícil tende a ser voltar a encontrá-lo.",
    tambem: ["longa duração"],
    ver: ["taxa-de-desemprego", "populacao-ativa"],
    indicadores: ["desemprego-de-longa-duracao"],
  },
  {
    id: "diferenca-salarial", termo: "Diferença salarial entre homens e mulheres", area: "trabalho",
    texto: "Diferença entre o ganho médio por hora dos homens e o das mulheres, em percentagem do ganho dos homens, nas empresas e serviços, sem a administração pública. Compara médias, não trabalhos iguais: reflete também diferenças de profissão, de setor e de carreira.",
    tambem: ["disparidade salarial", "gender pay gap"],
    indicadores: ["diferenca-salarial-entre-homens-e-mulheres"],
  },
  {
    id: "jovens-nem-nem", termo: "Jovens que não estudam nem trabalham", area: "trabalho",
    texto: "Peso, no total dos jovens dos 15 aos 29 anos, dos que não têm emprego e não estão a estudar nem em formação. Inclui tanto quem procura trabalho como quem não procura.",
    tambem: ["NEET", "nem-nem"],
    ver: ["abandono-escolar-precoce", "taxa-de-desemprego"],
    indicadores: ["jovens-nem-nem", "desemprego-jovem"],
  },
  {
    id: "populacao-ativa", termo: "População ativa", area: "trabalho",
    texto: "Pessoas que trabalham ou que procuram ativamente trabalho e estão disponíveis para começar. Os reformados, os estudantes que não procuram emprego e quem trata da casa sem procurar emprego contam como inativos.",
    tambem: ["ativos", "inativos", "força de trabalho"],
    ver: ["taxa-de-desemprego", "taxa-de-atividade"],
    indicadores: ["populacao-ativa", "taxa-de-atividade"],
  },
  {
    id: "privacao-material-e-social-severa", termo: "Privação material e social severa", area: "trabalho",
    texto: "Situação de quem não consegue suportar pelo menos 7 de 13 itens básicos, como aquecer a casa, pagar as contas a tempo, uma refeição de carne ou peixe de dois em dois dias, uma despesa inesperada ou uma semana de férias por ano. Mede a pobreza pelas carências, e não pelo rendimento.",
    tambem: ["privação material", "carência"],
    ver: ["risco-de-pobreza"],
    indicadores: ["privacao-material-severa"],
  },
  {
    id: "rendimento-disponivel", termo: "Rendimento disponível", area: "trabalho",
    texto: "O que fica às famílias para gastar ou poupar, depois de pagarem impostos e contribuições e de receberem pensões e outras prestações sociais. Nas contas nacionais, o rendimento disponível ajustado soma ainda os serviços públicos que as famílias recebem em espécie, como a saúde e a educação.",
    tambem: ["rendimento das famílias"],
    ver: ["taxa-de-poupanca", "adulto-equivalente"],
    indicadores: ["rendimento-disponivel-das-familias", "poupanca-das-familias"],
  },
  {
    id: "risco-de-pobreza", termo: "Taxa de risco de pobreza", area: "trabalho",
    texto: "Percentagem da população com rendimento abaixo do limiar de pobreza, igual a 60 % do rendimento mediano do país por adulto equivalente, depois de pensões e outras transferências sociais. É uma medida relativa: se o rendimento mediano descer, o limiar também desce. É o indicador de pobreza monetária usado pela União Europeia.",
    tambem: ["pobreza", "limiar de pobreza", "pobreza monetária"],
    ver: ["mediana", "adulto-equivalente", "privacao-material-e-social-severa"],
    indicadores: ["risco-de-pobreza", "trabalhadores-pobres", "limiar-de-pobreza"],
  },
  {
    id: "subutilizacao-do-trabalho", termo: "Subutilização do trabalho", area: "trabalho",
    texto: "Medida mais ampla do que o desemprego: soma aos desempregados quem trabalha a tempo parcial mas queria trabalhar mais horas, e quem quer trabalhar mas não procurou emprego ou não pode começar de imediato.",
    tambem: ["subemprego", "inativos desencorajados"],
    ver: ["taxa-de-desemprego"],
    indicadores: ["subutilizacao-do-trabalho"],
  },
  {
    id: "taxa-de-atividade", termo: "Taxa de atividade", area: "trabalho",
    texto: "Percentagem das pessoas com 16 ou mais anos que trabalham ou procuram trabalho, segundo o Inquérito ao Emprego do INE. Como a base inclui os reformados, o envelhecimento da população tende a fazê-la descer.",
    tambem: ["participação no mercado de trabalho"],
    ver: ["populacao-ativa", "taxa-de-emprego"],
    indicadores: ["taxa-de-atividade"],
  },
  {
    id: "taxa-de-desemprego", termo: "Taxa de desemprego", area: "trabalho",
    texto: "Percentagem de desempregados na população ativa. Conta como desempregado quem não tem trabalho, está disponível para começar e procurou emprego nas últimas quatro semanas, segundo o Inquérito ao Emprego do INE, feito a milhares de famílias. Não é o número de inscritos nos centros de emprego, que o IEFP publica à parte.",
    tambem: ["desemprego", "desempregados"],
    ver: ["populacao-ativa", "subutilizacao-do-trabalho", "desemprego-de-longa-duracao"],
    indicadores: ["desemprego", "desemprego-jovem", "desemprego-dos-imigrantes"],
  },
  {
    id: "taxa-de-emprego", termo: "Taxa de emprego", area: "trabalho",
    texto: "Proporção das pessoas dos 20 aos 64 anos que têm emprego. É a medida usada nas metas europeias de emprego e, ao contrário da taxa de desemprego, não depende de as pessoas estarem ou não à procura de trabalho.",
    tambem: ["emprego"],
    ver: ["taxa-de-atividade", "taxa-de-desemprego"],
    indicadores: ["taxa-de-emprego", "emprego"],
  },
  {
    id: "taxa-de-poupanca", termo: "Taxa de poupança das famílias", area: "trabalho",
    texto: "Parte do rendimento disponível das famílias que não é gasta em consumo, em percentagem desse rendimento.",
    tambem: ["poupança"],
    ver: ["rendimento-disponivel"],
    indicadores: ["poupanca-das-familias"],
  },

  // --- Finanças públicas --------------------------------------------------------------------------
  {
    id: "administracoes-publicas", termo: "Administrações públicas", area: "financas",
    texto: "O conjunto formado pela administração central (o Estado e os serviços e fundos autónomos), pelas regiões autónomas, pelas autarquias locais e pela Segurança Social. É a este conjunto que se referem o saldo orçamental e a dívida pública nas regras europeias.",
    tambem: ["Estado", "setor público"],
    ver: ["saldo-orcamental", "divida-publica"],
    indicadores: ["despesa-publica", "receita-publica"],
  },
  {
    id: "carga-fiscal", termo: "Carga fiscal", area: "financas",
    texto: "Soma dos impostos, como o IRS, o IVA e o IRC, e das contribuições sociais obrigatórias cobrados num ano, deduzidos dos montantes de cobrança improvável, em percentagem do PIB.",
    tambem: ["impostos", "receita fiscal", "IRS", "IVA"],
    ver: ["percentagem-do-pib", "administracoes-publicas"],
    indicadores: ["receita-fiscal", "receita-publica"],
  },
  {
    id: "divida-publica", termo: "Dívida pública", area: "financas",
    texto: "Dívida bruta das administrações públicas, ao valor nominal, tal como é medida para as regras orçamentais europeias (o chamado critério de Maastricht). Inclui os empréstimos, os títulos de dívida, como as Obrigações do Tesouro, e os depósitos, como os certificados de aforro.",
    tambem: ["Maastricht", "dívida do Estado"],
    ver: ["administracoes-publicas", "percentagem-do-pib", "juro-das-obrigacoes"],
    indicadores: ["divida-publica", "divida-publica-em-euros", "juros-da-divida", "prazo-medio-da-divida"],
  },
  {
    id: "fundo-de-equilibrio-financeiro", termo: "Fundo de Equilíbrio Financeiro", area: "financas",
    texto: "A maior transferência do Orçamento do Estado para as câmaras municipais, prevista na Lei das Finanças Locais (Lei n.º 73/2013). Metade reparte-se por todas as câmaras para terem condições financeiras para as suas funções; a outra metade corrige desigualdades, a favor dos municípios menos desenvolvidos. Uma parte é para despesas correntes e outra para investimento.",
    tambem: ["FEF", "Fundo Geral Municipal", "Fundo de Coesão Municipal", "transferências para os municípios"],
    ver: ["administracoes-publicas"],
  },
  {
    id: "juro-das-obrigacoes", termo: "Juro das obrigações a 10 anos", area: "financas",
    texto: "Rendimento das Obrigações do Tesouro a 10 anos no mercado secundário, isto é, o juro que os investidores exigem para emprestar ao Estado a esse prazo. Sobe quando exigem mais para emprestar, por exemplo por verem mais risco ou por esperarem juros mais altos.",
    tambem: ["yield", "taxa de rendibilidade", "Obrigações do Tesouro", "OT"],
    ver: ["divida-publica"],
    indicadores: ["juro-obrigacoes-10-anos"],
  },
  {
    id: "patrimonio-liquido", termo: "Património líquido", area: "financas",
    texto: "No balanço de uma entidade pública, como uma câmara municipal, o que sobra do que ela tem (o ativo) depois de descontar o que deve (o passivo). É o mesmo que o capital próprio no balanço de uma empresa. O ativo é sempre igual à soma do património líquido e do passivo.",
    tambem: ["balanço", "ativo", "passivo", "capital próprio", "SNC-AP"],
    ver: ["divida-publica"],
  },
  {
    id: "prestacoes-sociais", termo: "Prestações sociais", area: "financas",
    texto: "Pagamentos em dinheiro das administrações públicas às famílias, como as pensões, o subsídio de desemprego e o abono de família.",
    tambem: ["pensões", "subsídios", "transferências sociais"],
    ver: ["administracoes-publicas"],
    indicadores: ["prestacoes-sociais", "despesa-publica-com-a-velhice"],
  },
  {
    id: "saldo-orcamental", termo: "Saldo orçamental", area: "financas",
    texto: "Diferença entre a receita e a despesa das administrações públicas. Quando é negativo, há défice; quando é positivo, há excedente. Os valores do site seguem a contabilidade nacional, a que conta para as regras europeias, e podem diferir da execução orçamental mensal, feita em contabilidade pública.",
    tambem: ["défice", "excedente", "superavit"],
    ver: ["administracoes-publicas", "divida-publica"],
    indicadores: ["saldo-orcamental"],
  },

  // --- Juros, crédito e habitação -----------------------------------------------------------------
  {
    id: "amortizacao-antecipada", termo: "Amortização antecipada", area: "banca",
    texto: "Pagamento de um crédito, ou de parte dele, antes do prazo combinado. Na amortização total, o crédito fica saldado; na parcial, paga-se uma parte do que falta e baixa a prestação ou o prazo.",
    tambem: ["amortização total", "amortização parcial", "pagar o crédito antes do prazo"],
    ver: ["taxa-variavel-e-fixa"],
    indicadores: ["credito-a-habitacao"],
  },
  {
    id: "avaliacao-bancaria", termo: "Avaliação bancária", area: "banca",
    texto: "Valor mediano por metro quadrado que os bancos atribuem às casas avaliadas nos pedidos de crédito à habitação. Não é o preço de venda: é a avaliação que o banco faz para decidir o crédito.",
    tambem: ["valor de avaliação", "metro quadrado"],
    ver: ["mediana"],
    indicadores: ["avaliacao-bancaria", "preco-por-metro-quadrado"],
  },
  {
    id: "credito-vencido", termo: "Crédito vencido", area: "banca",
    texto: "Parte de um empréstimo cujo pagamento já devia ter sido feito e não foi: prestações em atraso. O rácio de crédito vencido é o valor em atraso em percentagem do total emprestado. É uma medida mais estreita do que os empréstimos não produtivos (NPL), que incluem também os créditos que o banco considera de pagamento improvável.",
    tambem: ["incumprimento", "prestações em atraso", "rácio de crédito vencido"],
    ver: ["credito-malparado"],
    indicadores: ["credito-malparado"],
  },
  {
    id: "credito-malparado", termo: "Empréstimos não produtivos (NPL)", area: "banca",
    texto: "Empréstimos com pagamentos em atraso há mais de 90 dias ou cujo pagamento é improvável. O rácio mede a sua proporção no total dos empréstimos dos bancos.",
    tambem: ["NPL", "crédito malparado", "incumprimento"],
    ver: ["racio-cet1"],
    indicadores: ["credito-malparado"],
  },
  {
    id: "euribor", termo: "Euribor", area: "banca",
    texto: "Taxa de juro de referência do mercado monetário da Zona Euro, que reflete o custo a que os bancos se financiam entre si, nos prazos de 3, 6 e 12 meses. Serve de indexante a grande parte dos créditos à habitação com taxa variável em Portugal. Euribor® é uma marca do European Money Markets Institute; o site mostra as médias mensais publicadas pelo BCE.",
    tambem: ["indexante"],
    ver: ["taxa-variavel-e-fixa", "taxa-de-juro-do-bce"],
    indicadores: ["euribor", "prestacao-da-casa"],
  },
  {
    id: "racio-cet1", termo: "Rácio CET1", area: "banca",
    texto: "Rácio de fundos próprios principais de nível 1: o capital de melhor qualidade dos bancos em percentagem dos ativos ponderados pelo risco, em que os empréstimos e outros ativos contam mais quanto maior for o risco. É a principal medida de solidez usada pelos supervisores.",
    tambem: ["CET1", "solidez dos bancos", "capital"],
    ver: ["credito-malparado"],
    indicadores: ["solidez-dos-bancos"],
  },
  {
    id: "racio-de-transformacao", termo: "Rácio de transformação", area: "banca",
    texto: "Empréstimos concedidos pelos bancos a famílias e empresas em percentagem dos depósitos que recebem. Acima de 100 %, os bancos emprestam mais do que recebem em depósitos e têm de se financiar de outra forma.",
    tambem: ["crédito face aos depósitos"],
    indicadores: ["credito-face-aos-depositos", "depositos", "credito"],
  },
  {
    id: "sobrecarga-habitacao", termo: "Sobrecarga das despesas com habitação", area: "banca",
    texto: "Situação das pessoas que vivem em agregados cujas despesas com a casa (renda ou juros do crédito, condomínio, água, eletricidade e gás) excedem 40 % do rendimento disponível.",
    tambem: ["custo da habitação"],
    ver: ["sobrelotacao", "taxa-de-esforco"],
    indicadores: ["casa-pesa-demasiado"],
  },
  {
    id: "sobrelotacao", termo: "Sobrelotação da habitação", area: "banca",
    texto: "Situação de quem vive numa casa com menos divisões do que as necessárias para o agregado, por exemplo quando adolescentes de sexos diferentes partilham o quarto.",
    tambem: ["casas sobrelotadas"],
    ver: ["sobrecarga-habitacao"],
    indicadores: ["casas-sobrelotadas"],
  },
  {
    id: "taa-e-taxa-implicita", termo: "TAA e taxa de juro implícita", area: "banca",
    texto: "A taxa anualizada acordada (TAA) é o juro médio dos contratos novos de crédito de cada mês. A taxa de juro implícita é a média do juro pago em todos os contratos em curso, novos e antigos, e por isso muda mais devagar.",
    tambem: ["TAA", "taxa implícita", "juro do crédito"],
    ver: ["taxa-variavel-e-fixa", "euribor"],
    indicadores: ["taxa-credito-habitacao", "juro-do-credito-a-habitacao"],
  },
  {
    id: "taeg", termo: "TAEG", area: "banca",
    texto: "Taxa anual de encargos efetiva global: o custo total de um crédito num ano, em percentagem do valor emprestado. Além do juro, inclui as comissões, os seguros obrigatórios e os impostos ligados ao crédito, por isso é mais alta do que a taxa de juro e é a que se deve usar para comparar propostas.",
    tambem: ["custo total do crédito", "taxa anual de encargos efetiva global"],
    ver: ["taa-e-taxa-implicita"],
    indicadores: ["taxa-credito-habitacao"],
  },
  {
    id: "taxa-de-esforco", termo: "Taxa de esforço (DSTI)", area: "banca",
    texto: "Parte do rendimento líquido mensal de uma família que vai para as prestações de todos os seus créditos (em inglês, debt service to income, DSTI). Os bancos calculam-na quando analisam um pedido de crédito. Desde 1 de agosto de 2026, pela recomendação macroprudencial n.º 1/2026 do Banco de Portugal, a taxa de esforço dos novos créditos à habitação e ao consumo não deve ultrapassar 45 % (até então, 50 %).",
    tambem: ["DSTI", "recomendação macroprudencial", "limite ao crédito"],
    ver: ["sobrecarga-habitacao", "taeg"],
    indicadores: ["prestacao-da-casa", "credito-a-habitacao"],
  },
  {
    id: "taxa-de-juro-do-bce", termo: "Taxas de juro do BCE", area: "banca",
    texto: "Taxas que o Banco Central Europeu fixa para a Zona Euro. A da facilidade permanente de depósito, o juro que os bancos recebem pelo dinheiro que deixam no banco central de um dia para o outro, é desde 2024 a taxa com que o BCE conduz a política monetária. A das operações principais de refinanciamento foi a referência mais usada até 2022.",
    tambem: ["BCE", "taxa diretora", "facilidade de depósito", "política monetária"],
    ver: ["euribor", "zona-euro-e-ue"],
    indicadores: ["taxa-de-juro-do-bce"],
  },
  {
    id: "taxa-variavel-e-fixa", termo: "Taxa variável, fixa e mista", area: "banca",
    texto: "Num crédito a taxa variável, o juro acompanha um indexante, quase sempre a Euribor, mais uma margem fixa, o spread; a prestação muda quando o indexante muda. Num crédito a taxa fixa, o juro mantém-se durante o prazo acordado. A taxa mista é fixa nos primeiros anos (por exemplo, 2 a 10) e variável depois.",
    tambem: ["spread", "indexante", "prestação", "taxa mista"],
    ver: ["euribor", "taa-e-taxa-implicita"],
    indicadores: ["credito-habitacao-a-taxa-variavel", "prestacao-da-casa"],
  },

  // --- População, saúde e educação ----------------------------------------------------------------
  {
    id: "abandono-escolar-precoce", termo: "Abandono escolar precoce", area: "sociedade",
    texto: "Jovens dos 18 aos 24 anos que não concluíram o ensino secundário e não estão a estudar nem em formação, em percentagem da população do mesmo grupo etário. Os dados vêm do Inquérito ao Emprego.",
    tambem: ["abandono escolar", "saída precoce"],
    ver: ["jovens-nem-nem"],
    indicadores: ["abandono-escolar-precoce"],
  },
  {
    id: "anos-de-vida-saudavel", termo: "Anos de vida saudável", area: "sociedade",
    texto: "Anos que uma pessoa pode esperar viver, à nascença, sem limitações de saúde nas atividades do dia a dia. Combina a esperança de vida com as respostas a um inquérito europeu sobre limitações de saúde.",
    tambem: ["vida saudável", "HLY"],
    ver: ["esperanca-de-vida"],
    indicadores: ["anos-de-vida-saudavel"],
  },
  {
    id: "esperanca-de-vida", termo: "Esperança de vida à nascença", area: "sociedade",
    texto: "Número médio de anos que um recém-nascido viveria se, ao longo da vida, estivesse sujeito às probabilidades de morte por idade observadas nesse ano. Não é uma previsão: resume as condições de mortalidade de cada ano.",
    tambem: ["esperança média de vida", "longevidade"],
    ver: ["anos-de-vida-saudavel", "mortalidade-evitavel"],
    indicadores: ["esperanca-de-vida"],
  },
  {
    id: "indice-de-dependencia-de-idosos", termo: "Índice de dependência de idosos", area: "sociedade",
    texto: "Pessoas com 65 ou mais anos por cada 100 pessoas dos 15 aos 64 anos, a idade considerada ativa. Dá uma ideia de quantos idosos há para cada pessoa em idade de trabalhar.",
    tambem: ["dependência", "idosos"],
    ver: ["indice-de-envelhecimento"],
    indicadores: ["dependencia-de-idosos"],
  },
  {
    id: "indice-de-envelhecimento", termo: "Índice de envelhecimento", area: "sociedade",
    texto: "Relação entre a população com 65 ou mais anos e a população até aos 14 anos, em número de idosos por cada 100 jovens. Acima de 100, há mais idosos do que jovens.",
    tambem: ["envelhecimento"],
    ver: ["indice-de-dependencia-de-idosos", "indice-sintetico-de-fecundidade"],
    indicadores: ["envelhecimento", "populacao-com-65-ou-mais-anos"],
  },
  {
    id: "indice-sintetico-de-fecundidade", termo: "Índice sintético de fecundidade", area: "sociedade",
    texto: "Número médio de filhos que cada mulher teria ao longo da vida se mantivesse os comportamentos de fecundidade observados nesse ano. Cerca de 2,1 filhos por mulher é o nível que assegura a substituição das gerações.",
    tambem: ["filhos por mulher", "fecundidade", "natalidade"],
    ver: ["saldo-natural", "indice-de-envelhecimento"],
    indicadores: ["fecundidade", "nascimentos", "idade-da-mae-ao-primeiro-filho"],
  },
  {
    id: "mortalidade-evitavel", termo: "Mortalidade evitável", area: "sociedade",
    texto: "Óbitos antes dos 75 anos por causas que se podem evitar com prevenção, como a vacinação ou a redução do consumo de tabaco e de álcool, ou tratar com cuidados de saúde atempados, por cada 100 000 habitantes.",
    tambem: ["mortes evitáveis", "mortalidade tratável"],
    ver: ["esperanca-de-vida", "mortalidade-infantil"],
    indicadores: ["mortes-evitaveis"],
  },
  {
    id: "mortalidade-infantil", termo: "Mortalidade infantil", area: "sociedade",
    texto: "Óbitos de crianças com menos de um ano de idade, por cada mil nados-vivos do mesmo ano.",
    tambem: ["nados-vivos"],
    ver: ["mortalidade-evitavel"],
    indicadores: ["mortalidade-infantil"],
  },
  {
    id: "saldo-migratorio", termo: "Saldo migratório", area: "sociedade",
    texto: "Diferença, num ano, entre as pessoas que passaram a residir em Portugal e as que saíram para residir noutro país. Valores positivos indicam mais entradas do que saídas.",
    tambem: ["migrações", "imigração", "emigração"],
    ver: ["saldo-natural"],
    indicadores: ["saldo-migratorio", "imigrantes", "emigrantes"],
  },
  {
    id: "saldo-natural", termo: "Saldo natural", area: "sociedade",
    texto: "Diferença entre os nascimentos e os óbitos de cada ano. Junto com o saldo migratório, explica porque é que a população cresce ou diminui.",
    tambem: ["crescimento natural"],
    ver: ["saldo-migratorio", "indice-sintetico-de-fecundidade"],
    indicadores: ["saldo-natural", "nascimentos", "obitos", "populacao"],
  },
  {
    id: "uls", termo: "Unidade Local de Saúde (ULS)", area: "sociedade",
    texto: "Organização do SNS que junta os hospitais e os centros de saúde de uma região. Desde janeiro de 2024, as ULS cobrem todo o continente, e o Portal da Transparência do SNS publica muitos dados por ULS.",
    tambem: ["ULS", "SNS", "hospitais", "centros de saúde"],
    indicadores: ["utentes-sem-medico-de-familia", "atendimentos-nas-urgencias", "pessoas-a-espera-de-cirurgia"],
  },

  // --- Energia e ambiente -------------------------------------------------------------------------
  {
    id: "co2-equivalente", termo: "CO₂ equivalente", area: "ambiente",
    texto: "Unidade que soma os vários gases com efeito de estufa, convertendo cada um na quantidade de dióxido de carbono que teria o mesmo efeito no aquecimento do planeta. Uma tonelada de metano, por exemplo, conta como várias dezenas de toneladas de CO₂.",
    tambem: ["gases com efeito de estufa", "emissões", "carbono", "CO2"],
    indicadores: ["emissoes-de-gases-com-efeito-de-estufa"],
  },
  {
    id: "dependencia-energetica", termo: "Dependência energética", area: "ambiente",
    texto: "Importações líquidas de energia (importações menos exportações) em percentagem da energia bruta disponível no país, que soma a produção nacional, as importações líquidas e a variação de stocks.",
    tambem: ["energia importada"],
    ver: ["energia-renovavel"],
    indicadores: ["dependencia-energetica", "importacoes-de-gas-natural"],
  },
  {
    id: "energia-renovavel", termo: "Quota de energia renovável", area: "ambiente",
    texto: "Percentagem do consumo final bruto de energia (eletricidade, aquecimento e arrefecimento, transportes e outros usos) que provém de fontes renováveis, como a água, o vento, o sol e a biomassa. É mais baixa do que a quota renovável da eletricidade, porque os transportes e o aquecimento usam ainda muitos combustíveis fósseis.",
    tambem: ["renováveis", "eletricidade renovável"],
    ver: ["dependencia-energetica"],
    indicadores: ["energia-renovavel", "eletricidade-renovavel"],
  },
  {
    id: "indice-de-exploracao-da-agua", termo: "Índice de exploração da água (WEI+)", area: "ambiente",
    texto: "Água doce captada em cada ano em percentagem dos recursos de água doce renováveis. Quanto mais alto, maior a pressão sobre os rios, as albufeiras e os aquíferos.",
    tambem: ["WEI", "escassez de água", "pressão sobre a água"],
    indicadores: ["pressao-sobre-a-agua"],
  },
  {
    id: "particulas-finas", termo: "Partículas finas (PM2,5)", area: "ambiente",
    texto: "Partículas no ar com diâmetro inferior a 2,5 micrómetros, pequenas o suficiente para chegarem aos pulmões. O indicador do site é a concentração média anual, calculada pela Agência Portuguesa do Ambiente a partir das estações de medição da qualidade do ar.",
    tambem: ["PM2,5", "PM2.5", "qualidade do ar", "poluição"],
    indicadores: ["particulas-finas"],
  },
];
