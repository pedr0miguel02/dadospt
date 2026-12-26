/**
 * A história de Portugal: quem governou, os acontecimentos, as terras que foram portuguesas e as constituições. São factos escritos à mão, com as
 * datas das obras de referência; os números vêm de data/historia (scripts/preparar-historia.py). Sem módulos do servidor.
 */
export const COMECO = 1128;
/** O dia em que o site foi compilado. */
export const DIA = process.env.NEXT_PUBLIC_DIA ?? new Date().toISOString().slice(0, 10);
export const HOJE = Number(DIA.slice(0, 4));
/** O mesmo, com a parte do ano que já passou: 2026,98 no fim de dezembro. */
export const AGORA = HOJE + (Number(DIA.slice(5, 7)) - 1 + Number(DIA.slice(8)) / 31) / 12;

/** Os períodos, com a cor do fio. */
export interface Periodo { nome: string; de: number; ate: number; cor: string; regime: string }
export const PERIODOS: Periodo[] = [
  { nome: "Condado Portucalense", de: 1128, ate: 1143, cor: "#8db6fa", regime: "Condado de Leão" },
  { nome: "Primeira dinastia", de: 1143, ate: 1383, cor: "#1764f2", regime: "Monarquia" },
  { nome: "Interregno", de: 1383, ate: 1385, cor: "#9aa6b8", regime: "Sem rei" },
  { nome: "Dinastia de Avis", de: 1385, ate: 1580, cor: "#0e9384", regime: "Monarquia" },
  { nome: "Dinastia filipina", de: 1580, ate: 1640, cor: "#f2593d", regime: "Monarquia unida a Espanha" },
  { nome: "Dinastia de Bragança", de: 1640, ate: 1820, cor: "#7a4fc9", regime: "Monarquia absoluta" },
  { nome: "Monarquia constitucional", de: 1820, ate: 1910, cor: "#a884e6", regime: "Monarquia constitucional" },
  { nome: "Primeira República", de: 1910, ate: 1926, cor: "#d8432a", regime: "República" },
  { nome: "Ditadura", de: 1926, ate: 1974, cor: "#55617a", regime: "Ditadura" },
  { nome: "Democracia", de: 1974, ate: HOJE + 1, cor: "#ffc72e", regime: "Democracia" },
];
export const periodoDe = (a: number) => PERIODOS.find((p) => a >= p.de && a < p.ate) ?? PERIODOS[PERIODOS.length - 1];

/** [nome, cognome ou cargo, começo, fim, o que fica do governo] */
export interface Governante { n: string; c: string; de: number; ate: number; q: string; /** 1 a 4: a dinastia; 5: Primeira República; 6: ditadura; 7: democracia. */ d: number; /** Quanto durou, quando não chegou a passar de um ano civil para o outro. */ t?: string }
export const REIS: Governante[] = [
  { n: "D. Afonso Henriques", c: "o Conquistador", de: 1143, ate: 1185, d: 1, q: "Fundador do reino. Alargou o território do Mondego até ao Tejo e ao Alentejo." },
  { n: "D. Sancho I", c: "o Povoador", de: 1185, ate: 1211, d: 1, q: "Concedeu forais e promoveu o povoamento das terras conquistadas." },
  { n: "D. Afonso II", c: "o Gordo", de: 1211, ate: 1223, d: 1, q: "Promulgou as primeiras leis gerais do reino." },
  { n: "D. Sancho II", c: "o Capelo", de: 1223, ate: 1248, d: 1, q: "Conquistou quase todo o Alentejo, mas o papa afastou-o do governo em 1245." },
  { n: "D. Afonso III", c: "o Bolonhês", de: 1248, ate: 1279, d: 1, q: "Concluiu a conquista do Algarve e chamou às cortes de Leiria, em 1254, os representantes dos concelhos." },
  { n: "D. Dinis", c: "o Lavrador", de: 1279, ate: 1325, d: 1, q: "Fundou a universidade, fixou a fronteira com Castela e adotou o português nos documentos oficiais." },
  { n: "D. Afonso IV", c: "o Bravo", de: 1325, ate: 1357, d: 1, q: "Combateu ao lado de Castela no Salado. No seu reinado chegou a Peste Negra e foi morta Inês de Castro." },
  { n: "D. Pedro I", c: "o Justiceiro", de: 1357, ate: 1367, d: 1, q: "Reinou dez anos em paz e declarou Inês de Castro sua mulher, depois de morta." },
  { n: "D. Fernando", c: "o Formoso", de: 1367, ate: 1383, d: 1, q: "Fez três guerras com Castela. Morreu sem filho varão e abriu uma crise." },
  { n: "D. João I", c: "o de Boa Memória", de: 1385, ate: 1433, d: 2, q: "Eleito pelas cortes de Coimbra, venceu a batalha de Aljubarrota e conquistou Ceuta. Foi o rei que reinou mais tempo." },
  { n: "D. Duarte", c: "o Eloquente", de: 1433, ate: 1438, d: 2, q: "Autor de obras literárias. A expedição a Tânger, em 1437, terminou em derrota." },
  { n: "D. Afonso V", c: "o Africano", de: 1438, ate: 1481, d: 2, q: "Tomou praças em Marrocos e tentou, sem o conseguir, ser rei de Castela." },
  { n: "D. João II", c: "o Príncipe Perfeito", de: 1481, ate: 1495, d: 2, q: "Reduziu o poder da alta nobreza e assinou Tordesilhas, que dividiu o mundo com Castela." },
  { n: "D. Manuel I", c: "o Venturoso", de: 1495, ate: 1521, d: 2, q: "No seu reinado os portugueses chegaram à Índia e ao Brasil. Obrigou os judeus a converterem-se ou a sair do reino." },
  { n: "D. João III", c: "o Piedoso", de: 1521, ate: 1557, d: 2, q: "Iniciou o povoamento do Brasil, pediu a Inquisição ao papa e fixou a universidade em Coimbra." },
  { n: "D. Sebastião", c: "o Desejado", de: 1557, ate: 1578, d: 2, q: "Foi rei aos três anos e morreu aos 24, em Alcácer Quibir, sem deixar filhos." },
  { n: "D. Henrique", c: "o Casto", de: 1578, ate: 1580, d: 2, q: "Cardeal e tio-avô do rei anterior, morreu sem designar sucessor." },
  { n: "Filipe I", c: "o Prudente", de: 1581, ate: 1598, d: 3, q: "Filipe II de Espanha. Prometeu às cortes de Tomar manter as leis e a língua do reino." },
  { n: "Filipe II", c: "o Pio", de: 1598, ate: 1621, d: 3, q: "Publicou as Ordenações Filipinas, que duraram séculos. Visitou Portugal apenas uma vez." },
  { n: "Filipe III", c: "o Grande", de: 1621, ate: 1640, d: 3, q: "Os impostos para as guerras de Espanha provocaram revoltas. Em 1640 perdeu Portugal." },
  { n: "D. João IV", c: "o Restaurador", de: 1640, ate: 1656, d: 4, q: "Aclamado a 1 de dezembro de 1640, defendeu a independência durante todo o reinado." },
  { n: "D. Afonso VI", c: "o Vitorioso", de: 1656, ate: 1683, d: 4, q: "No seu reinado foram vencidas as últimas batalhas da Restauração. O irmão afastou-o do governo em 1667." },
  { n: "D. Pedro II", c: "o Pacífico", de: 1683, ate: 1706, d: 4, q: "Regente desde 1668, fez a paz com Espanha. No fim do reinado descobriu-se ouro no Brasil." },
  { n: "D. João V", c: "o Magnânimo", de: 1706, ate: 1750, d: 4, q: "Com o ouro do Brasil mandou construir o convento de Mafra e o aqueduto das Águas Livres." },
  { n: "D. José I", c: "o Reformador", de: 1750, ate: 1777, d: 4, q: "Entregou o governo ao marquês de Pombal, que reconstruiu Lisboa e expulsou os jesuítas." },
  { n: "D. Maria I", c: "a Piedosa", de: 1777, ate: 1816, d: 4, q: "A primeira rainha a governar por direito próprio. Adoeceu, e o filho governou por ela desde 1792." },
  { n: "D. João VI", c: "o Clemente", de: 1816, ate: 1826, d: 4, q: "Reinou primeiro no Rio de Janeiro. Voltou em 1821, jurou a Constituição e perdeu o Brasil." },
  { n: "D. Pedro IV", c: "o Rei Soldado", de: 1826, ate: 1826, d: 4, t: "Menos de dois meses", q: "Era já imperador do Brasil. Outorgou a Carta Constitucional e abdicou a favor da filha." },
  { n: "D. Maria II", c: "a Educadora", de: 1826, ate: 1853, d: 4, q: "Rainha aos sete anos, perdeu o trono para o tio entre 1828 e 1834. Criou o ensino liceal." },
  { n: "D. Miguel", c: "o Absolutista", de: 1828, ate: 1834, d: 4, q: "Aboliu a Carta e governou como rei absoluto, até perder a guerra civil." },
  { n: "D. Pedro V", c: "o Esperançoso", de: 1853, ate: 1861, d: 4, q: "Inaugurou o caminho de ferro e o telégrafo elétrico. Morreu aos 24 anos." },
  { n: "D. Luís I", c: "o Popular", de: 1861, ate: 1889, d: 4, q: "No seu reinado foi abolida a pena de morte para crimes civis e inaugurada a ponte Maria Pia, no Porto." },
  { n: "D. Carlos I", c: "o Diplomata", de: 1889, ate: 1908, d: 4, q: "Cedeu ao ultimato inglês de 1890 e foi morto a tiro, com o filho mais velho, no Terreiro do Paço." },
  { n: "D. Manuel II", c: "o Patriota", de: 1908, ate: 1910, d: 4, q: "Último rei de Portugal. Subiu ao trono aos 18 anos e partiu para o exílio dois anos depois." },
];
export const PRESIDENTES: Governante[] = [
  { n: "Teófilo Braga", c: "Presidente do Governo Provisório", de: 1910, ate: 1911, d: 5, q: "Escritor e professor, chefiou o primeiro governo da República. Foi Presidente da República durante quatro meses em 1915." },
  { n: "Manuel de Arriaga", c: "Presidente da República", de: 1911, ate: 1915, d: 5, q: "O primeiro presidente eleito, pelo Parlamento." },
  { n: "Bernardino Machado", c: "Presidente da República", de: 1915, ate: 1917, d: 5, q: "Era o presidente quando Portugal entrou na Grande Guerra. Afastado por Sidónio Pais, voltou ao cargo em 1925." },
  { n: "Sidónio Pais", c: "Presidente da República", de: 1917, ate: 1918, d: 5, q: "Tomou o poder pela força, foi eleito por voto direto e morreu num atentado na estação do Rossio." },
  { n: "Canto e Castro", c: "Presidente da República", de: 1918, ate: 1919, d: 5, q: "Almirante, governou durante a tentativa de restaurar a monarquia no Porto." },
  { n: "António José de Almeida", c: "Presidente da República", de: 1919, ate: 1923, d: 5, q: "O único presidente da Primeira República que cumpriu o mandato até ao fim." },
  { n: "Manuel Teixeira Gomes", c: "Presidente da República", de: 1923, ate: 1925, d: 5, q: "Escritor. Demitiu-se e foi viver para a Argélia." },
  { n: "Bernardino Machado", c: "Presidente da República", de: 1925, ate: 1926, d: 5, q: "No segundo mandato foi afastado pelo golpe de 28 de maio." },
  { n: "Mendes Cabeçadas", c: "Chefe do Estado", de: 1926, ate: 1926, d: 6, t: "Duas semanas e meia", q: "Oficial da Marinha, ficou com os poderes do presidente a seguir ao golpe de 28 de maio." },
  { n: "Gomes da Costa", c: "Chefe do Estado", de: 1926, ate: 1926, d: 6, t: "Três semanas", q: "O general que comandou o golpe a partir de Braga. Em julho, os outros militares afastaram-no." },
  { n: "Óscar Carmona", c: "Presidente da República", de: 1926, ate: 1951, d: 6, q: "General do golpe de 1926. Nomeou Salazar ministro das Finanças e depois chefe do governo." },
  { n: "Craveiro Lopes", c: "Presidente da República", de: 1951, ate: 1958, d: 6, q: "O regime não o reconduziu para um segundo mandato." },
  { n: "Américo Tomás", c: "Presidente da República", de: 1958, ate: 1974, d: 6, q: "Declarado vencedor contra Humberto Delgado, foi o último presidente da ditadura." },
];

/** Os acontecimentos por que o fio passa. `k`: o tema. */
export type Tema = "r" | "g" | "m" | "c" | "v";
export const TEMAS: Record<Tema, { n: string; cor: string }> = { r: { n: "Poder", cor: "#1764f2" }, g: { n: "Guerras e território", cor: "#d8432a" }, m: { n: "Expansão marítima", cor: "#0e9384" }, c: { n: "Cultura e ciência", cor: "#7a4fc9" }, v: { n: "Sociedade", cor: "#e08a00" } };
export interface Acontecimento { a: number; k: Tema; t: string; x: string }
export const ACONTECIMENTOS: Acontecimento[] = [
  { a: 1128, k: "g", t: "Batalha de São Mamede", x: "Perto de Guimarães, Afonso Henriques vence a mãe, D. Teresa, e fica com o governo do Condado Portucalense." },
  { a: 1139, k: "g", t: "Batalha de Ourique", x: "D. Afonso Henriques ganha no sul uma batalha contra os muçulmanos e passa a intitular-se rei." },
  { a: 1143, k: "r", t: "Tratado de Zamora", x: "Em Zamora, o rei de Leão e Castela trata Afonso Henriques como rei. É a data habitualmente usada para a fundação de Portugal." },
  { a: 1147, k: "g", t: "Conquista de Lisboa", x: "Com a ajuda de cruzados do norte da Europa, a cidade rende-se depois de quase quatro meses de cerco." },
  { a: 1153, k: "c", t: "Mosteiro de Alcobaça", x: "O rei dá aos monges de Cister as terras onde nasce um dos maiores mosteiros do país." },
  { a: 1179, k: "r", t: "Reconhecimento pelo papa", x: "A bula Manifestis Probatum reconhece Portugal como reino." },
  { a: 1211, k: "r", t: "Primeiras leis gerais", x: "D. Afonso II reúne a nobreza e o clero em Coimbra e aprova as primeiras leis gerais do reino." },
  { a: 1214, k: "c", t: "Documentos em português", x: "O testamento de D. Afonso II, de 27 de junho, é um dos documentos mais antigos escritos em português." },
  { a: 1249, k: "g", t: "Conquista do Algarve", x: "Faro rende-se a D. Afonso III. Termina a conquista do território aos muçulmanos." },
  { a: 1254, k: "r", t: "Representantes do povo nas cortes", x: "Em Leiria, os representantes dos concelhos participam pela primeira vez nas cortes, ao lado do clero e da nobreza." },
  { a: 1290, k: "c", t: "Fundação da universidade", x: "D. Dinis funda em Lisboa os Estudos Gerais, a universidade que acabaria em Coimbra." },
  { a: 1297, k: "g", t: "Definição da fronteira", x: "O Tratado de Alcanizes define a fronteira com Castela, que se mantém quase sem alterações." },
  { a: 1319, k: "r", t: "A Ordem de Cristo", x: "O papa aprova a ordem que D. Dinis cria com os bens dos Templários. A sua cruz foi depois usada nas velas dos navios." },
  { a: 1340, k: "g", t: "Batalha do Salado", x: "D. Afonso IV junta-se ao rei de Castela e vencem, no sul de Espanha, um grande exército vindo de Marrocos." },
  { a: 1348, k: "v", t: "A Peste Negra", x: "Chega no outono e mata uma grande parte da população, talvez um terço." },
  { a: 1355, k: "r", t: "Inês de Castro", x: "É morta em Coimbra por ordem de D. Afonso IV. O príncipe D. Pedro, que vivia com ela, revolta-se contra o pai." },
  { a: 1373, k: "r", t: "A aliança com Inglaterra", x: "Assina-se em Londres um tratado que o de Windsor confirma em 1386. É a aliança mais antiga ainda em vigor." },
  { a: 1383, k: "r", t: "Crise de sucessão", x: "D. Fernando morre sem filho varão. Lisboa recusa um rei castelhano e escolhe o mestre de Avis como defensor do reino." },
  { a: 1385, k: "g", t: "Batalha de Aljubarrota", x: "D. João I, eleito pelas cortes, derrota um exército castelhano muito maior e garante a independência." },
  { a: 1415, k: "m", t: "Conquista de Ceuta", x: "A conquista desta cidade do norte de África começa a expansão para fora da Europa." },
  { a: 1419, k: "m", t: "Chegada à Madeira", x: "João Gonçalves Zarco e Tristão Vaz Teixeira chegam à ilha, que não tinha habitantes." },
  { a: 1427, k: "m", t: "Chegada aos Açores", x: "É a data mais aceite para a chegada às primeiras ilhas do arquipélago, também desabitado." },
  { a: 1434, k: "m", t: "Passagem do cabo Bojador", x: "Gil Eanes passa o cabo da costa africana a partir do qual os marinheiros receavam navegar." },
  { a: 1487, k: "c", t: "O primeiro livro impresso", x: "Sai em Faro, da oficina de Samuel Gacon. É um Pentateuco em hebraico." },
  { a: 1488, k: "m", t: "Passagem do cabo da Boa Esperança", x: "Bartolomeu Dias dobra o sul de África e demonstra que é possível chegar ao Índico por mar." },
  { a: 1494, k: "m", t: "Tratado de Tordesilhas", x: "Portugal e Castela dividem entre si as terras por descobrir, com uma linha imaginária no meio do Atlântico." },
  { a: 1496, k: "r", t: "Expulsão de judeus e muçulmanos", x: "D. Manuel I ordena a sua saída do reino. No ano seguinte, a maioria dos judeus é batizada à força." },
  { a: 1498, k: "m", t: "Viagem marítima à Índia", x: "Vasco da Gama chega a Calecute por mar, depois de contornar África." },
  { a: 1500, k: "m", t: "Chegada ao Brasil", x: "A armada de Pedro Álvares Cabral chega à costa da Bahia. No território já viviam milhões de indígenas." },
  { a: 1501, k: "c", t: "Mosteiro dos Jerónimos", x: "Começa por esta altura a obra do mosteiro, em Belém, paga com uma parte dos ganhos das especiarias." },
  { a: 1510, k: "m", t: "Conquista de Goa", x: "Afonso de Albuquerque toma a cidade, que viria a ser a capital do Estado Português da Índia." },
  { a: 1519, k: "m", t: "A primeira volta ao mundo", x: "Fernão de Magalhães, português ao serviço de Espanha, parte com cinco navios. Morre durante a viagem; um dos navios regressa em 1522." },
  { a: 1536, k: "r", t: "Tribunal da Inquisição", x: "O tribunal começa a funcionar em Portugal. Perseguiu sobretudo os descendentes de judeus e foi extinto em 1821." },
  { a: 1543, k: "m", t: "Chegada ao Japão", x: "Mercadores portugueses chegam à ilha de Tanegashima. São os primeiros europeus de que existe registo no país." },
  { a: 1557, k: "m", t: "Estabelecimento em Macau", x: "É a data habitualmente aceite para o início da povoação portuguesa na costa da China." },
  { a: 1572, k: "c", t: "Publicação de «Os Lusíadas»", x: "Luís de Camões publica em Lisboa o poema da viagem de Vasco da Gama." },
  { a: 1578, k: "g", t: "Batalha de Alcácer Quibir", x: "A 4 de agosto, D. Sebastião morre numa batalha em Marrocos, sem deixar filhos." },
  { a: 1580, k: "r", t: "União Ibérica", x: "Sem herdeiros diretos, a coroa passa para o rei de Espanha. Portugal mantém leis, moeda e língua próprias." },
  { a: 1640, k: "r", t: "Restauração da independência", x: "A 1 de dezembro, um grupo de nobres ocupa o paço em Lisboa e aclama rei o duque de Bragança." },
  { a: 1654, k: "m", t: "Saída dos holandeses do Brasil", x: "Rendem-se no Recife, depois de 24 anos no nordeste do território." },
  { a: 1668, k: "g", t: "A paz com Espanha", x: "Ao fim de 28 anos de guerra, Espanha reconhece a independência de Portugal." },
  { a: 1697, k: "v", t: "O ouro do Brasil", x: "Chegam a Lisboa as primeiras remessas de ouro de Minas Gerais." },
  { a: 1703, k: "v", t: "O tratado de Methuen", x: "Portugal passa a importar tecidos ingleses e o vinho português paga taxas mais baixas em Inglaterra." },
  { a: 1717, k: "c", t: "Palácio de Mafra", x: "D. João V lança a primeira pedra do palácio e convento, onde chegaram a trabalhar dezenas de milhares de homens." },
  { a: 1748, k: "v", t: "Aqueduto das Águas Livres", x: "O aqueduto começa a abastecer a cidade de Lisboa." },
  { a: 1755, k: "v", t: "Terramoto de 1755", x: "Na manhã de 1 de novembro, um sismo, um maremoto e vários dias de fogo destroem grande parte de Lisboa." },
  { a: 1756, k: "v", t: "Região demarcada do Douro", x: "Uma companhia do Estado demarca a região do vinho do Porto, uma das mais antigas do mundo." },
  { a: 1759, k: "r", t: "Expulsão dos jesuítas", x: "Sebastião José de Carvalho e Melo, futuro marquês de Pombal, ordena a sua expulsão do reino." },
  { a: 1772, k: "c", t: "Reforma da universidade", x: "Coimbra ganha laboratórios, museu, observatório e jardim botânico, e as ciências entram no ensino." },
  { a: 1797, k: "v", t: "O papel-moeda", x: "Para pagar as despesas da guerra, o Estado faz circular como dinheiro títulos do Tesouro. As notas de banco só chegam em 1822." },
  { a: 1807, k: "g", t: "Partida da corte para o Brasil", x: "As tropas de Napoleão entram em Lisboa. A família real tinha partido para o Rio de Janeiro." },
  { a: 1810, k: "g", t: "As Linhas de Torres", x: "Uma cadeia de fortes a norte de Lisboa trava a terceira invasão francesa." },
  { a: 1815, k: "r", t: "Elevação do Brasil a reino", x: "Deixa de ser colónia e forma com Portugal e os Algarves um reino unido, governado do Rio de Janeiro." },
  { a: 1820, k: "r", t: "A Revolução Liberal", x: "Começa no Porto, a 24 de agosto. Dois anos depois, o país tem a primeira Constituição." },
  { a: 1822, k: "r", t: "Independência do Brasil", x: "D. Pedro, filho do rei, declara a independência a 7 de setembro." },
  { a: 1832, k: "g", t: "O cerco do Porto", x: "D. Pedro desembarca a norte da cidade com o exército liberal. Os absolutistas cercam-na durante mais de um ano." },
  { a: 1834, k: "g", t: "Fim da guerra civil", x: "Os liberais vencem D. Miguel. São extintas as ordens religiosas masculinas e vendidos os seus bens." },
  { a: 1836, k: "c", t: "Criação dos liceus", x: "Passos Manuel manda criar um em cada capital de distrito." },
  { a: 1846, k: "v", t: "Revolta da Maria da Fonte", x: "Mulheres do Minho revoltam-se contra os impostos e a proibição dos enterros nas igrejas. O governo cai." },
  { a: 1852, k: "v", t: "Adoção do sistema métrico", x: "Um decreto adota o sistema métrico. Até então, as medidas variavam entre localidades." },
  { a: 1853, k: "v", t: "O primeiro selo", x: "É vendido a partir de 1 de julho, com o perfil de D. Maria II." },
  { a: 1856, k: "v", t: "O primeiro comboio", x: "Vai de Lisboa ao Carregado, a 28 de outubro." },
  { a: 1864, k: "v", t: "Primeiro recenseamento", x: "Realiza-se o primeiro recenseamento geral moderno, no dia 1 de janeiro." },
  { a: 1867, k: "r", t: "Abolição da pena de morte", x: "Portugal é um dos primeiros países da Europa a aboli-la para os crimes civis." },
  { a: 1869, k: "r", t: "Fim da escravatura", x: "É abolida em todos os territórios portugueses, a 25 de fevereiro." },
  { a: 1877, k: "v", t: "A ponte Maria Pia", x: "A empresa de Gustave Eiffel lança sobre o Douro, no Porto, o maior arco de ferro do mundo até então." },
  { a: 1890, k: "m", t: "O ultimato inglês", x: "Londres exige que Portugal saia das terras entre Angola e Moçambique. O governo cede. «A Portuguesa» é composta em sinal de protesto." },
  { a: 1891, k: "r", t: "A revolta do Porto", x: "A 31 de janeiro falha a primeira tentativa de implantação da República. A bandeira dos revoltosos era verde e vermelha." },
  { a: 1896, k: "c", t: "Primeiras sessões de cinema", x: "Aurélio Paz dos Reis mostra no Porto os primeiros filmes feitos por um português." },
  { a: 1908, k: "r", t: "O regicídio", x: "A 1 de fevereiro, D. Carlos e o príncipe herdeiro são mortos a tiro no Terreiro do Paço." },
  { a: 1910, k: "r", t: "Implantação da República", x: "A 5 de outubro, a República é proclamada da varanda da Câmara de Lisboa. O rei embarca na Ericeira." },
  { a: 1911, k: "v", t: "Primeiro voto de uma mulher", x: "Carolina Beatriz Ângelo, médica e viúva, é a primeira a votar em Portugal. A lei muda depois para o impedir." },
  { a: 1916, k: "g", t: "Entrada na Grande Guerra", x: "A Alemanha declara guerra a Portugal, que envia soldados para França e para África." },
  { a: 1917, k: "c", t: "Fátima", x: "Três crianças contam ter visto Nossa Senhora na Cova da Iria. O local torna-se um dos principais santuários católicos." },
  { a: 1918, k: "g", t: "Batalha de La Lys e gripe pneumónica", x: "Em abril, as tropas portuguesas são derrotadas na Flandres. No outono, a pneumónica mata dezenas de milhares de pessoas." },
  { a: 1922, k: "c", t: "Travessia aérea do Atlântico Sul", x: "Gago Coutinho e Sacadura Cabral voam de Lisboa ao Rio de Janeiro. É a primeira travessia aérea do Atlântico Sul." },
  { a: 1926, k: "r", t: "Golpe militar", x: "A 28 de maio, um golpe militar põe fim à Primeira República. Seguem-se 48 anos de ditadura." },
  { a: 1933, k: "r", t: "O Estado Novo", x: "Uma nova Constituição dá forma ao regime de Salazar, com censura, partido único e polícia política." },
  { a: 1940, k: "v", t: "Os vistos de Bordéus", x: "O cônsul Aristides de Sousa Mendes emite milhares de vistos a refugiados da guerra, contra as ordens de Salazar." },
  { a: 1949, k: "m", t: "Entrada na NATO e Nobel da Medicina", x: "Portugal é um dos doze fundadores da aliança. No mesmo ano, Egas Moniz recebe o Nobel da Medicina." },
  { a: 1955, k: "m", t: "Entrada nas Nações Unidas", x: "Portugal é admitido na organização a 14 de dezembro." },
  { a: 1957, k: "c", t: "Início das emissões de televisão", x: "A RTP começa as emissões regulares a 7 de março." },
  { a: 1958, k: "r", t: "Candidatura de Humberto Delgado", x: "O general reúne multidões na campanha presidencial. O resultado oficial atribui a vitória ao candidato do regime." },
  { a: 1961, k: "g", t: "A guerra em África", x: "Começa em Angola e alarga-se à Guiné e a Moçambique. No mesmo ano, a Índia ocupa Goa, Damão e Diu." },
  { a: 1966, k: "v", t: "A ponte sobre o Tejo", x: "Abre em Lisboa, a 6 de agosto, com o maior vão suspenso da Europa à época." },
  { a: 1968, k: "r", t: "Substituição de Salazar", x: "Doente, depois de uma queda, é substituído por Marcello Caetano. O regime mantém-se." },
  { a: 1974, k: "r", t: "O 25 de Abril", x: "O Movimento das Forças Armadas derruba a ditadura. A população sai à rua e coloca cravos nas espingardas dos soldados." },
  { a: 1975, k: "r", t: "Primeiras eleições livres", x: "Nas primeiras eleições com voto de todos os adultos, participam mais de nove em cada dez eleitores. As colónias tornam-se independentes." },
  { a: 1976, k: "r", t: "Constituição de 1976", x: "Entra em vigor a 25 de abril. No mesmo ano realizam-se eleições para o Parlamento, o Presidente, as regiões autónomas e as câmaras." },
  { a: 1979, k: "v", t: "O Serviço Nacional de Saúde", x: "É criado por uma lei de 15 de setembro." },
  { a: 1984, k: "c", t: "Primeira medalha de ouro olímpica", x: "Carlos Lopes vence a maratona de Los Angeles, a 12 de agosto." },
  { a: 1986, k: "m", t: "Entrada na Comunidade Económica Europeia", x: "Portugal entra nas Comunidades Europeias a 1 de janeiro, no mesmo dia que Espanha." },
  { a: 1988, k: "v", t: "O incêndio do Chiado", x: "A 25 de agosto, o fogo destrói parte da zona comercial do centro de Lisboa. Álvaro Siza dirige a reconstrução." },
  { a: 1998, k: "c", t: "Expo’98 e Nobel da Literatura", x: "Lisboa recebe a Exposição Mundial dedicada aos oceanos. Em outubro, José Saramago recebe o Nobel da Literatura." },
  { a: 1999, k: "m", t: "Transferência de Macau", x: "A 20 de dezembro termina a administração portuguesa do último território fora da Europa e das ilhas." },
  { a: 2002, k: "v", t: "Notas e moedas de euro", x: "As notas e moedas de euro substituem o escudo, em vigor desde 1911." },
  { a: 2007, k: "m", t: "O Tratado de Lisboa", x: "A 13 de dezembro, os países da União Europeia assinam nos Jerónimos o tratado que ainda define o seu funcionamento." },
  { a: 2011, k: "v", t: "Assistência financeira internacional", x: "O Estado pede ajuda à União Europeia e ao FMI: 78 mil milhões de euros, com cortes na despesa e aumento de impostos." },
  { a: 2016, k: "c", t: "Campeões da Europa", x: "Portugal vence a França na final de futebol, a 10 de julho. Em outubro, António Guterres é escolhido para secretário‑geral da ONU." },
  { a: 2017, k: "v", t: "Incêndios de 2017", x: "Os incêndios de junho e de outubro matam mais de cem pessoas no centro do país." },
  { a: 2020, k: "v", t: "Pandemia de covid-19", x: "Os primeiros casos de covid-19 são confirmados a 2 de março. Duas semanas depois é declarado o estado de emergência e o confinamento." },
  { a: 2025, k: "v", t: "Apagão na Península Ibérica", x: "A 28 de abril, o continente e Espanha ficam sem eletricidade durante horas." },
  { a: HOJE, k: "r", t: "Hoje", x: "A duração da democracia ultrapassa a da ditadura." },
];

/** As bandeiras: [desde, título, o que mudou, quadrada]. O ficheiro é public/historia/bandeiras/<ano>.svg (scripts/desenhar-bandeiras.py). */
export interface Bandeira { a: number; t: string; q: string; x: string; quadrada?: boolean }
export const BANDEIRAS: Bandeira[] = [
  { a: 1143, t: "A cruz azul", q: "D. Afonso Henriques", x: "Segundo a tradição, o primeiro rei usava um escudo branco com uma cruz azul, como o do pai. Não se conhece nenhum original.", quadrada: true },
  { a: 1185, t: "As cinco quinas", q: "De D. Sancho I a D. Sancho II", x: "A cruz dá lugar a cinco escudetes azuis semeados de pontos de prata, os besantes. Os dos lados apontam para o centro.", quadrada: true },
  { a: 1248, t: "Os castelos", q: "De D. Afonso III a D. Fernando", x: "D. Afonso III não era o filho mais velho e tinha de distinguir as suas armas das do pai. Junta-lhes uma orla vermelha com castelos de ouro, da família da mãe, que era de Castela.", quadrada: true },
  { a: 1385, t: "A cruz de Avis", q: "De D. João I a D. Afonso V", x: "D. João I era mestre da Ordem de Avis e inclui na orla as pontas floridas da cruz verde. Os besantes de cada escudete ficam em cinco.", quadrada: true },
  { a: 1485, t: "As quinas de pé", q: "D. João II", x: "Saem as pontas da cruz de Avis e os escudetes dos lados passam a estar direitos, como os outros. É assim que estão hoje.", quadrada: true },
  { a: 1495, t: "O pano branco", q: "D. Manuel I e D. João III", x: "As armas deixam de ocupar toda a bandeira e passam a um escudo no meio de uma bandeira branca, com uma coroa real aberta por cima.", },
  { a: 1578, t: "A coroa fecha-se", q: "De D. Sebastião a Filipe III", x: "No fim do reinado de D. Sebastião, a coroa ganha arcos. Os três reis de Espanha que se seguem não mudam a bandeira de Portugal." },
  { a: 1640, t: "A Restauração", q: "De D. João IV a D. Pedro II", x: "O escudo em pano branco, com a coroa já de cinco arcos à vista, torna-se o símbolo da independência recuperada." },
  { a: 1707, t: "O forro vermelho", q: "De D. João V a D. Maria I", x: "O escudo passa a terminar em bico, ao estilo da época, e a coroa leva um forro vermelho." },
  { a: 1816, t: "A esfera armilar", q: "D. João VI", x: "O Brasil tinha passado a reino, e o rei põe o escudo sobre uma esfera armilar de ouro em fundo azul. A esfera sai em 1826, quando ele morre." },
  { a: 1830, t: "Azul e branco", q: "De D. Maria II a D. Manuel II", x: "No meio da guerra entre liberais e absolutistas, a regência que governava em nome de D. Maria II divide o pano ao meio. Em 1834, com a vitória liberal, passa a valer em todo o país." },
  { a: 1911, t: "Verde e vermelho", q: "A República", x: "É aprovada pela Assembleia Constituinte a 19 de junho. A esfera armilar lembra as viagens por mar, e o escudo mantém as quinas e os castelos." },
];
/** A bandeira que valia num ano: entre 1826 e 1834 volta a branca, sem a esfera. */
export const bandeiraDe = (a: number): Bandeira => (a >= 1826 && a < 1834 ? BANDEIRAS[8] : ([...BANDEIRAS].reverse().find((b) => a >= b.a) ?? BANDEIRAS[0]));

/** D. António, prior do Crato: há quem o conte entre os reis (e então são 35) e quem não o conte. Fica à parte, para não entrar nas contas dos reinados. */
export const ANTONIO: Governante = { n: "D. António", c: "o Prior do Crato", de: 1580, ate: 1580, d: 2, t: "Dois meses no continente", q: "Aclamado em Santarém, em junho de 1580, foi vencido em Alcântara pelo exército de Filipe II de Espanha. Os Açores ficaram do seu lado até 1583." };
/** Os retratos: quem os fez, quando e a página do Wikimedia Commons de onde vêm. Todos são pinturas em domínio público; `lic` é a licença da fotografia, quando a tem. */
export interface Credito { a: string; q?: string; f: string; lic?: string }
const AMARAL = (n: string): Credito => ({ a: "Miguel António do Amaral", q: "cerca de 1780", f: `D. ${n} (c. 1780) - Série Régia de Miguel António do Amaral (Paços do Concelho, Moita).png` }), SUFRAGIO = (n: string): Credito => ({ a: "Veloso Salgado, em «O Sufrágio»", q: "1913", f: `O Sufrágio, de Veloso Salgado (pormenor) - ${n}.png` });
export const RETRATOS: Record<string, Credito> = {
  "afonso-henriques": { a: "autor desconhecido", f: "D. Afonso Henriques O Conquistador.jpg" }, "sancho-i": { a: "autor desconhecido", f: "Sancho I o Povoador.jpg" }, "afonso-ii": { a: "autor desconhecido", f: "AfonsoII.jpg" },
  "sancho-ii": { a: "Henrique Ferreira", q: "1718", f: "D. Sancho II (1718) - Henrique Ferreira.png", lic: "fotografia de RickMorais, CC BY-SA 4.0" }, "afonso-iii": AMARAL("Afonso III"), dinis: AMARAL("Dinis"), "afonso-iv": AMARAL("Afonso IV"),
  "pedro-i": { a: "autor desconhecido", f: "D. Pedro I de Portugal.png" }, fernando: { a: "Henrique Ferreira", q: "1720", f: "Portrait of King Fernando I, Belem Collection.JPG" },
  "joao-i": { a: "autor desconhecido", q: "século XV", f: "Anoniem - Koning Johan I van Portugal (1450-1500) - Lissabon Museu Nacional de Arte Antiga 19-10-2010 16-12-61.jpg" }, duarte: { a: "escola portuguesa", q: "século XVIII", f: "Duarte I.jpg" }, "afonso-v": AMARAL("Afonso V"),
  "joao-ii": { a: "autor desconhecido", q: "século XVIII, a partir de uma pintura do século XVI", f: "Joao II de Portugal (cropped).png" }, "manuel-i": { a: "escola portuguesa", f: "D. Manuel I half-length – Museu de Marinha.jpg", lic: "fotografia com licença CC BY-SA 4.0" },
  "joao-iii": { a: "atribuído a Cristóvão Lopes", q: "século XVI", f: "D. João III - Cristóvão Lopes (attrib).png" }, sebastiao: { a: "Cristóvão de Morais", q: "1571", f: "Sebastião de Portugal, c. 1571-1574 - Cristóvão de Morais (Google Art Project).jpg" },
  henrique: { a: "Domenico Tintoretto", q: "1579", f: "Retrato do Cardeal D. Henrique, Domenico Robusti, MNAA 01.jpg", lic: "fotografia com licença CC BY-SA 4.0" }, antonio: { a: "gravura de Christiaan Hagen", q: "século XVII", f: "Anthony I of Portugal.jpg" },
  "filipe-i": { a: "Sofonisba Anguissola", q: "1565", f: "Portrait of Philip II of Spain by Sofonisba Anguissola - 002b.jpg" }, "filipe-ii": { a: "Andrés López Polanco", q: "depois de 1617", f: "Felipe III de España.jpg" }, "filipe-iii": { a: "Diego Velázquez", q: "1644", f: "Philip IV of Spain - Velázquez 1644.jpg" },
  "joao-iv": { a: "escola portuguesa", q: "século XVIII", f: "João IV.jpg" }, "afonso-vi": { a: "Domenico Duprà", q: "século XVIII", f: "Afonso VI de Portugal.JPG" }, "pedro-ii": { a: "Domenico Duprà", q: "cerca de 1729", f: "D. Pedro II, Rei de Portugal.JPG" }, "joao-v": { a: "Jean Ranc", q: "1729", f: "D. João V (1689-1750) Hd.jpg" },
  "jose-i": { a: "autor desconhecido", q: "século XVIII", f: "Rei D. José I.jpg" }, "maria-i": { a: "atribuído a Giuseppe Troni", q: "1783", f: "Maria I, Queen of Portugal - Giuseppe Troni, atribuído (Turim, 1739-Lisboa, 1810) - Google Cultural Institute.jpg" }, "joao-vi": { a: "José Leandro de Carvalho", q: "cerca de 1818", f: "DomJoãoVI-pintordesconhecido.jpg" },
  "pedro-iv": { a: "a partir de John Simpson", q: "cerca de 1835", f: "Portrait of Dom Pedro, Duke of Bragança - Google Art Project.jpg" }, "maria-ii": { a: "John Simpson", q: "cerca de 1837", f: "Queen Maria II by John Simpson.jpg" }, miguel: { a: "Johann Ender", q: "século XIX", f: "Portrait of Miguel I of Braganza.jpg" },
  "pedro-v": { a: "José Rodrigues", q: "século XIX", f: "D Pedro V.jpg" }, "luis-i": { a: "autor desconhecido", q: "século XIX", f: "Ludwig I von Portugal.jpg" }, "carlos-i": { a: "José Malhoa", q: "1890", f: "Carlos I of Portugal by José Malhoa.jpg" }, "manuel-ii": { a: "José Malhoa", q: "1908", f: "Rei D. Manuel II.jpg" },
  "teofilo-braga": { a: "Columbano Bordalo Pinheiro", q: "1917", f: "Retrato de Teófilo Braga (1917) - Columbano Bordalo Pinheiro.png" }, "manuel-de-arriaga": { a: "Columbano Bordalo Pinheiro", f: "De Arriaga.jpg" }, "manuel-teixeira-gomes": { a: "Columbano Bordalo Pinheiro", q: "1925", f: "Retrato de Manuel Teixeira Gomes (1925) - Columbano Bordalo Pinheiro.png" },
  "bernardino-machado": SUFRAGIO("Bernardino Machado"), "antonio-jose-de-almeida": SUFRAGIO("António José de Almeida"),
};
/** O nome do ficheiro em public/historia/retratos, ou nada para quem não tem retrato livre de direitos. */
export const retrato = (g: { n: string }): string | null => { const s = g.n.replace(/^D\. /, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-"); return RETRATOS[s] ? s : null; };

/** A corte e a moeda de cada época: [desde, nome]. */
export const CAPITAIS: [number, string][] = [[1128, "Guimarães"], [1131, "Coimbra"], [1255, "Lisboa"], [1808, "Rio de Janeiro"], [1821, "Lisboa"]];
export const MOEDAS: [number, string][] = [[1128, "Dinheiro"], [1435, "Real"], [1911, "Escudo"], [2002, "Euro"]];
export const desde = (l: [number, string][], a: number) => [...l].reverse().find(([d]) => a >= d)?.[1] ?? l[0][1];
/** Milhões de habitantes: até 1821, estimativas da base de Maddison; de 1864 em diante, recenseamentos do INE. */
export const HABITANTES: [number, number][] = [[1500, 1], [1600, 1.1], [1700, 2], [1820, 3.3]];

/** As conquistas: [ano em que ficou portuguesa, nome, longitude, latitude]. */
export const CIDADES: [number, string, number, number][] = [
  [1128, "Guimarães", -8.29, 41.44], [1128, "Braga", -8.43, 41.55], [1128, "Porto", -8.61, 41.15], [1128, "Viseu", -7.91, 40.66], [1128, "Coimbra", -8.43, 40.21], [1147, "Santarém", -8.69, 39.24], [1147, "Lisboa", -9.14, 38.71], [1165, "Évora", -7.91, 38.57],
  [1217, "Alcácer do Sal", -8.51, 38.37], [1230, "Elvas", -7.16, 38.88], [1232, "Moura", -7.45, 38.14], [1238, "Mértola", -7.66, 37.64], [1242, "Tavira", -7.65, 37.13], [1249, "Faro", -7.93, 37.02], [1249, "Silves", -8.44, 37.19], [1297, "Sabugal", -7.09, 40.35], [1297, "Almeida", -6.91, 40.73],
];
/** Cada etapa junta mais uma parte do país (data/historia/historia.json, pela mesma ordem). */
export const ETAPAS: { a: number; t: string; x: string }[] = [
  { a: 1128, t: "Do Minho ao Mondego", x: "O Condado Portucalense acabava em Coimbra. A sul do Mondego ficava a zona de fronteira." },
  { a: 1147, t: "Até ao Tejo", x: "No mesmo ano caem Santarém e Lisboa. Évora é tomada em 1165, mas em 1191 é perdido quase todo o território a sul do Tejo." },
  { a: 1217, t: "O Alto Alentejo", x: "A conquista de Alcácer do Sal permite avançar para sul. Elvas é conquistada em 1230." },
  { a: 1238, t: "O Baixo Alentejo", x: "A Ordem de Santiago desce o Guadiana e toma Mértola." },
  { a: 1249, t: "O Algarve", x: "Faro, Silves, Loulé e Albufeira completam a costa. O rei passa a chamar-se rei de Portugal e do Algarve." },
  { a: 1297, t: "Riba-Côa", x: "Em Alcanizes, Castela entrega as terras a leste do rio Côa. O território continental fica quase igual ao atual." },
];

/** As terras fora da Europa: [nome, longitude, latitude, primeiro ano, último ano ou null se ainda é, onde]. */
export type Terra = [string, number, number, number, number | null, string];
export const TERRAS: Terra[] = [
  ["Ceuta", -5.3, 35.9, 1415, 1640, "Norte de África"], ["Madeira", -17, 32.7, 1419, null, "Atlântico"], ["Açores", -27.5, 38.6, 1439, null, "Atlântico"], ["Arguim", -16.4, 20.6, 1445, 1633, "Mauritânia"], ["Cabo Verde", -23.6, 15, 1462, 1975, "Atlântico"], ["São Tomé e Príncipe", 6.7, 0.3, 1470, 1975, "Golfo da Guiné"], ["Tânger", -5.8, 35.8, 1471, 1662, "Marrocos"],
  ["São Jorge da Mina", -1.35, 5.1, 1482, 1637, "Gana"], ["Brasil", -44, -14, 1500, 1822, "América"], ["Cochim", 76.2, 10, 1503, 1663, "Índia"], ["Moçambique", 37, -16, 1507, 1975, "África"], ["Mascate", 58.6, 23.6, 1507, 1650, "Omã"], ["Goa", 73.9, 15.5, 1510, 1961, "Índia"], ["Malaca", 102.2, 2.2, 1511, 1641, "Malásia"], ["Mazagão", -8.5, 33.3, 1514, 1769, "Marrocos"],
  ["Ormuz", 56.5, 27.1, 1515, 1622, "Golfo Pérsico"], ["Colombo", 79.9, 6.9, 1518, 1656, "Sri Lanca"], ["Bombaim", 72.8, 19, 1534, 1661, "Índia"], ["Diu", 71, 20.7, 1535, 1961, "Índia"], ["Macau", 113.5, 22.2, 1557, 1999, "China"], ["Nagasáqui", 129.9, 32.8, 1571, 1639, "Japão"], ["Angola", 15, -11, 1575, 1975, "África"], ["Guiné", -15, 12, 1588, 1974, "África"], ["Mombaça", 39.7, -4, 1593, 1698, "Quénia"], ["Colónia do Sacramento", -57.8, -34.5, 1680, 1777, "Uruguai"], ["Timor", 125.6, -8.7, 1702, 1975, "Ásia"],
];

/** As constituições: os anos em que esteve cada uma em vigor. */
export const CONSTITUICOES: { n: string; a: number; v: [number, number][]; x: string }[] = [
  { n: "Constituição de 1822", a: 1822, v: [[1822.75, 1823.45], [1836.7, 1838.3]], x: "Primeira constituição portuguesa. A soberania pertence à nação e o Parlamento tem mais poder do que o rei." },
  { n: "Carta Constitucional", a: 1826, v: [[1826.55, 1828.4], [1834.4, 1836.7], [1842.1, 1910.76]], x: "Outorgada por D. Pedro IV, reforçou o poder do rei. É a que esteve mais tempo em vigor." },
  { n: "Constituição de 1838", a: 1838, v: [[1838.3, 1842.1]], x: "Compromisso entre as duas anteriores. Vigorou menos de quatro anos." },
  { n: "Constituição de 1911", a: 1911, v: [[1911.65, 1926.4]], x: "Constituição da Primeira República: separou o Estado das igrejas e deu o papel principal ao Parlamento." },
  { n: "Constituição de 1933", a: 1933, v: [[1933.28, 1974.32]], x: "A do Estado Novo. Tinha direitos escritos que as leis esvaziavam." },
  { n: "Constituição de 1976", a: 1976, v: [[1976.32, HOJE + 1]], x: "Constituição da democracia. Foi revista várias vezes e está em vigor." },
];
export const TIPOS: Record<string, { nome: string; um: string; cor: string }> = {
  pre: { nome: "Antas, menires e gravuras", um: "Pré-história", cor: "#7a4fc9" }, castro: { nome: "Castros e povoados", um: "Povoado antigo", cor: "#a0622d" }, romano: { nome: "Vestígios romanos", um: "Época romana", cor: "#d8432a" }, castelo: { nome: "Castelos, torres e fortes", um: "Fortificação", cor: "#0b2257" }, igreja: { nome: "Igrejas, capelas e cruzeiros", um: "Edifício religioso", cor: "#1764f2" },
  mosteiro: { nome: "Mosteiros e conventos", um: "Mosteiro ou convento", cor: "#2f9fd0" }, pelourinho: { nome: "Pelourinhos", um: "Pelourinho", cor: "#e08a00" }, casa: { nome: "Palácios, solares e casas", um: "Palácio ou casa", cor: "#f2593d" }, agua: { nome: "Pontes, fontes e aquedutos", um: "Ponte ou fonte", cor: "#0e9384" }, outro: { nome: "Outros", um: "Outro imóvel", cor: "#7c889c" },
};
/** [nome, x, y, concelho, tipo, n (nacional) i (interesse público) m (municipal), ano da classificação] */
export type Monumento = [string, number, number, string, string, "n" | "i" | "m", number | null];
export interface DadosHistoria { riqueza: Record<string, [number, number][]>; etapas: string[]; contorno: string }

/**
 * O rendimento por habitante de Portugal em percentagem do de outro país. Antes de 1950, a média de onze anos à volta de cada um (os valores
 * antigos saltam muito de um ano para o outro), numa janela que encolhe junto das pontas; de 1950 em diante, o valor de cada ano.
 */
export function relativo(portugal: [number, number][], outro: [number, number][]): { a: number; m: number }[] {
  const o = new Map(outro), l = portugal.filter(([a]) => o.has(a)).map(([a, v]) => ({ a, r: (v / o.get(a)!) * 100 }));
  return l.map(({ a, r }) => { const j = a >= 1950 ? 0 : Math.min(5, 1950 - a, a - l[0].a), v = l.filter((x) => Math.abs(x.a - a) <= j); return { a, m: j ? v.reduce((s, x) => s + x.r, 0) / v.length : r }; });
}

const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\s/g, "\u00a0");
export const num = n;
export const anosDe = (g: { de: number; ate: number }) => Math.max(1, Math.min(HOJE, g.ate) - g.de);
