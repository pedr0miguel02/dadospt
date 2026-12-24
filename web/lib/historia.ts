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
  { n: "D. Afonso Henriques", c: "o Conquistador", de: 1143, ate: 1185, d: 1, q: "Fez de um condado um reino e levou a fronteira do Mondego até ao Tejo e ao Alentejo." },
  { n: "D. Sancho I", c: "o Povoador", de: 1185, ate: 1211, d: 1, q: "Deu forais e chamou gente para as terras conquistadas, que estavam quase vazias." },
  { n: "D. Afonso II", c: "o Gordo", de: 1211, ate: 1223, d: 1, q: "Mandou escrever as primeiras leis gerais do reino." },
  { n: "D. Sancho II", c: "o Capelo", de: 1223, ate: 1248, d: 1, q: "Conquistou quase todo o Alentejo, mas o papa afastou-o do governo em 1245." },
  { n: "D. Afonso III", c: "o Bolonhês", de: 1248, ate: 1279, d: 1, q: "Acabou a conquista do Algarve e chamou às cortes de Leiria, em 1254, os representantes dos concelhos." },
  { n: "D. Dinis", c: "o Lavrador", de: 1279, ate: 1325, d: 1, q: "Fundou a universidade, fixou a fronteira com Castela e mandou escrever os documentos em português." },
  { n: "D. Afonso IV", c: "o Bravo", de: 1325, ate: 1357, d: 1, q: "Combateu ao lado de Castela no Salado. No seu tempo chegou a Peste Negra e foi morta Inês de Castro." },
  { n: "D. Pedro I", c: "o Justiceiro", de: 1357, ate: 1367, d: 1, q: "Reinou dez anos em paz e declarou Inês de Castro sua mulher, depois de morta." },
  { n: "D. Fernando", c: "o Formoso", de: 1367, ate: 1383, d: 1, q: "Fez três guerras com Castela. Morreu sem filho varão e abriu uma crise." },
  { n: "D. João I", c: "o de Boa Memória", de: 1385, ate: 1433, d: 2, q: "Eleito pelas cortes de Coimbra, ganhou em Aljubarrota e tomou Ceuta. Foi o rei que reinou mais tempo." },
  { n: "D. Duarte", c: "o Eloquente", de: 1433, ate: 1438, d: 2, q: "Escreveu livros. A expedição a Tânger, em 1437, foi um desastre." },
  { n: "D. Afonso V", c: "o Africano", de: 1438, ate: 1481, d: 2, q: "Tomou praças em Marrocos e tentou, sem o conseguir, ser rei de Castela." },
  { n: "D. João II", c: "o Príncipe Perfeito", de: 1481, ate: 1495, d: 2, q: "Tirou poder à alta nobreza e assinou Tordesilhas, que dividiu o mundo com Castela." },
  { n: "D. Manuel I", c: "o Venturoso", de: 1495, ate: 1521, d: 2, q: "No seu reinado chegou-se à Índia e ao Brasil. Obrigou os judeus a converterem-se ou a partir." },
  { n: "D. João III", c: "o Piedoso", de: 1521, ate: 1557, d: 2, q: "Mandou povoar o Brasil, pediu a Inquisição ao papa e fixou a universidade em Coimbra." },
  { n: "D. Sebastião", c: "o Desejado", de: 1557, ate: 1578, d: 2, q: "Foi rei aos três anos e morreu aos 24, em Alcácer Quibir, sem deixar filhos." },
  { n: "D. Henrique", c: "o Casto", de: 1578, ate: 1580, d: 2, q: "Cardeal e tio-avô do rei anterior, morreu sem escolher quem lhe sucedia." },
  { n: "Filipe I", c: "o Prudente", de: 1581, ate: 1598, d: 3, q: "Filipe II de Espanha. Prometeu às cortes de Tomar manter as leis e a língua do reino." },
  { n: "Filipe II", c: "o Pio", de: 1598, ate: 1621, d: 3, q: "Publicou as Ordenações Filipinas, que duraram séculos. Só veio a Portugal uma vez." },
  { n: "Filipe III", c: "o Grande", de: 1621, ate: 1640, d: 3, q: "Os impostos para as guerras de Espanha acabaram em revoltas e na perda de Portugal." },
  { n: "D. João IV", c: "o Restaurador", de: 1640, ate: 1656, d: 4, q: "Aclamado a 1 de dezembro de 1640, passou o reinado a defender a independência." },
  { n: "D. Afonso VI", c: "o Vitorioso", de: 1656, ate: 1683, d: 4, q: "Ganharam-se as últimas batalhas da Restauração, mas o irmão tirou-lhe o governo em 1667." },
  { n: "D. Pedro II", c: "o Pacífico", de: 1683, ate: 1706, d: 4, q: "Regente desde 1668, fez a paz com Espanha. No fim do reinado descobriu-se ouro no Brasil." },
  { n: "D. João V", c: "o Magnânimo", de: 1706, ate: 1750, d: 4, q: "Com o ouro do Brasil fez o convento de Mafra e o aqueduto das Águas Livres." },
  { n: "D. José I", c: "o Reformador", de: 1750, ate: 1777, d: 4, q: "Deixou o governo ao marquês de Pombal, que reconstruiu Lisboa e expulsou os jesuítas." },
  { n: "D. Maria I", c: "a Piedosa", de: 1777, ate: 1816, d: 4, q: "A primeira rainha a governar por direito próprio. Adoeceu, e o filho governou por ela desde 1792." },
  { n: "D. João VI", c: "o Clemente", de: 1816, ate: 1826, d: 4, q: "Reinou primeiro no Rio de Janeiro. Voltou em 1821, jurou a Constituição e perdeu o Brasil." },
  { n: "D. Pedro IV", c: "o Rei Soldado", de: 1826, ate: 1826, d: 4, t: "Menos de dois meses", q: "Já era imperador do Brasil. Deu ao país a Carta Constitucional e passou a coroa à filha." },
  { n: "D. Maria II", c: "a Educadora", de: 1826, ate: 1853, d: 4, q: "Rainha aos sete anos, perdeu o trono para o tio entre 1828 e 1834. Criou o ensino liceal." },
  { n: "D. Miguel", c: "o Absolutista", de: 1828, ate: 1834, d: 4, q: "Acabou com a Carta e governou como rei absoluto, até perder a guerra civil." },
  { n: "D. Pedro V", c: "o Esperançoso", de: 1853, ate: 1861, d: 4, q: "Inaugurou o caminho de ferro e o telégrafo elétrico. Morreu aos 24 anos." },
  { n: "D. Luís I", c: "o Popular", de: 1861, ate: 1889, d: 4, q: "No seu reinado acabou a pena de morte para crimes civis e a escravatura." },
  { n: "D. Carlos I", c: "o Diplomata", de: 1889, ate: 1908, d: 4, q: "Cedeu ao ultimato inglês de 1890 e foi morto a tiro, com o filho mais velho, no Terreiro do Paço." },
  { n: "D. Manuel II", c: "o Patriota", de: 1908, ate: 1910, d: 4, q: "O último rei. Subiu ao trono aos 18 anos e saiu do país dois anos depois." },
];
export const PRESIDENTES: Governante[] = [
  { n: "Teófilo Braga", c: "Presidente do Governo Provisório", de: 1910, ate: 1911, d: 5, q: "Escritor e professor, chefiou o primeiro governo da República. Voltou por quatro meses em 1915, já como presidente." },
  { n: "Manuel de Arriaga", c: "Presidente da República", de: 1911, ate: 1915, d: 5, q: "O primeiro presidente eleito, pelo Parlamento." },
  { n: "Bernardino Machado", c: "Presidente da República", de: 1915, ate: 1917, d: 5, q: "Era o presidente quando Portugal entrou na Grande Guerra. Afastado por Sidónio Pais, voltou ao cargo em 1925." },
  { n: "Sidónio Pais", c: "Presidente da República", de: 1917, ate: 1918, d: 5, q: "Tomou o poder pela força, foi eleito por voto direto e morreu num atentado na estação do Rossio." },
  { n: "Canto e Castro", c: "Presidente da República", de: 1918, ate: 1919, d: 5, q: "Almirante, governou durante a tentativa de restaurar a monarquia no Porto." },
  { n: "António José de Almeida", c: "Presidente da República", de: 1919, ate: 1923, d: 5, q: "O único presidente da Primeira República que cumpriu o mandato até ao fim." },
  { n: "Manuel Teixeira Gomes", c: "Presidente da República", de: 1923, ate: 1925, d: 5, q: "Escritor. Demitiu-se e foi viver para a Argélia." },
  { n: "Bernardino Machado", c: "Presidente da República", de: 1925, ate: 1926, d: 5, q: "No segundo mandato foi afastado pelo golpe de 28 de maio." },
  { n: "Mendes Cabeçadas", c: "Chefe do Estado", de: 1926, ate: 1926, d: 6, t: "Duas semanas e meia", q: "Oficial da Marinha, ficou com os poderes do presidente a seguir ao golpe de 28 de maio." },
  { n: "Gomes da Costa", c: "Chefe do Estado", de: 1926, ate: 1926, d: 6, t: "Três semanas", q: "O general que comandou o golpe a partir de Braga. Em julho, os outros militares afastaram-no." },
  { n: "Óscar Carmona", c: "Presidente da República", de: 1926, ate: 1951, d: 6, q: "General saído do golpe de 1926. Com ele, Salazar chegou às Finanças e depois ao governo." },
  { n: "Craveiro Lopes", c: "Presidente da República", de: 1951, ate: 1958, d: 6, q: "O regime não o quis para um segundo mandato." },
  { n: "Américo Tomás", c: "Presidente da República", de: 1958, ate: 1974, d: 6, q: "Declarado vencedor contra Humberto Delgado, foi o último presidente da ditadura." },
];

/** Os acontecimentos por que o fio passa. */
export interface Acontecimento { a: number; t: string; x: string }
export const ACONTECIMENTOS: Acontecimento[] = [
  { a: 1128, t: "Batalha de São Mamede", x: "Perto de Guimarães, Afonso Henriques vence a mãe, D. Teresa, e fica com o governo do Condado Portucalense." },
  { a: 1143, t: "Nasce um reino", x: "Em Zamora, o rei de Leão e Castela trata Afonso Henriques como rei. É a data que se usa para o nascimento de Portugal." },
  { a: 1147, t: "Lisboa é tomada", x: "Com a ajuda de cruzados do norte da Europa, a cidade rende-se depois de quase quatro meses de cerco." },
  { a: 1179, t: "O papa confirma", x: "A bula Manifestis Probatum reconhece Portugal como reino." },
  { a: 1249, t: "O Algarve", x: "Faro rende-se a D. Afonso III. Acaba a conquista do território aos muçulmanos." },
  { a: 1290, t: "A universidade", x: "D. Dinis funda em Lisboa os Estudos Gerais, a universidade que acabaria em Coimbra." },
  { a: 1297, t: "A fronteira", x: "O Tratado de Alcanizes acerta os limites com Castela. São, quase sem mudanças, os de hoje." },
  { a: 1348, t: "A Peste Negra", x: "Chega no outono e mata uma parte enorme da população, talvez um terço." },
  { a: 1385, t: "Aljubarrota", x: "D. João I, eleito pelas cortes, derrota um exército castelhano muito maior e garante a independência." },
  { a: 1415, t: "Ceuta", x: "A conquista desta cidade do norte de África começa a expansão para fora da Europa." },
  { a: 1444, t: "O mercado de Lagos", x: "Vendem-se no Algarve 235 pessoas capturadas em África. O tráfico de escravizados duraria mais de quatro séculos." },
  { a: 1498, t: "O caminho para a Índia", x: "Vasco da Gama chega a Calecute por mar, depois de dar a volta a África." },
  { a: 1500, t: "O Brasil", x: "A armada de Pedro Álvares Cabral chega à costa da Bahia. No território já viviam milhões de indígenas." },
  { a: 1536, t: "A Inquisição", x: "O tribunal começa a funcionar em Portugal. Perseguiu sobretudo os descendentes de judeus e só acabou em 1821." },
  { a: 1572, t: "Os Lusíadas", x: "Luís de Camões publica em Lisboa o poema da viagem de Vasco da Gama." },
  { a: 1580, t: "Um rei para dois países", x: "Sem herdeiros diretos, a coroa passa para o rei de Espanha. Portugal mantém leis, moeda e língua próprias." },
  { a: 1640, t: "A Restauração", x: "A 1 de dezembro, um grupo de nobres toma o paço em Lisboa e faz rei o duque de Bragança." },
  { a: 1697, t: "O ouro do Brasil", x: "Chegam a Lisboa as primeiras remessas de ouro de Minas Gerais, arrancado sobretudo por escravizados." },
  { a: 1755, t: "O terramoto", x: "Na manhã de 1 de novembro, um sismo, um maremoto e vários dias de fogo destroem grande parte de Lisboa." },
  { a: 1807, t: "A corte foge", x: "As tropas de Napoleão entram em Lisboa. A família real já ia a caminho do Rio de Janeiro." },
  { a: 1820, t: "A Revolução Liberal", x: "Começa no Porto, a 24 de agosto. Dois anos depois, o país tem a primeira Constituição." },
  { a: 1822, t: "O Brasil separa-se", x: "D. Pedro, filho do rei, declara a independência a 7 de setembro." },
  { a: 1834, t: "Fim da guerra civil", x: "Os liberais vencem D. Miguel. São extintas as ordens religiosas masculinas e vendidos os seus bens." },
  { a: 1856, t: "O primeiro comboio", x: "Vai de Lisboa ao Carregado, a 28 de outubro." },
  { a: 1867, t: "Sem pena de morte", x: "Portugal é dos primeiros países da Europa a aboli-la para os crimes civis." },
  { a: 1869, t: "Fim da escravatura", x: "É abolida em todos os territórios portugueses, embora o trabalho forçado continue em África durante quase um século." },
  { a: 1910, t: "A República", x: "A 5 de outubro, a República é proclamada da varanda da Câmara de Lisboa. O rei embarca na Ericeira." },
  { a: 1916, t: "A Grande Guerra", x: "A Alemanha declara guerra a Portugal, que envia soldados para França e para África." },
  { a: 1926, t: "O golpe militar", x: "A 28 de maio, os militares acabam com a Primeira República. Seguem-se 48 anos de ditadura." },
  { a: 1933, t: "O Estado Novo", x: "Uma nova Constituição dá forma ao regime de Salazar, com censura, partido único e polícia política." },
  { a: 1961, t: "A guerra em África", x: "Começa em Angola e alarga-se à Guiné e a Moçambique. No mesmo ano, a Índia ocupa Goa, Damão e Diu." },
  { a: 1974, t: "O 25 de Abril", x: "O Movimento das Forças Armadas derruba a ditadura numa madrugada. O povo sai à rua e enche as espingardas de cravos." },
  { a: 1975, t: "Eleições livres", x: "Nas primeiras com voto de todos os adultos, participam mais de nove em cada dez eleitores. As colónias tornam-se independentes." },
  { a: 1986, t: "A Europa", x: "Portugal entra nas Comunidades Europeias a 1 de janeiro, no mesmo dia que Espanha." },
  { a: 1999, t: "Macau", x: "A 20 de dezembro, o último território administrado por Portugal passa para a China." },
  { a: 2002, t: "O euro no bolso", x: "As notas e moedas de euro substituem o escudo, que vinha de 1911." },
  { a: HOJE, t: "Hoje", x: "Portugal vive há mais anos em democracia do que viveu em ditadura." },
];

/** A corte e a moeda de cada época: [desde, nome]. */
export const CAPITAIS: [number, string][] = [[1128, "Guimarães"], [1131, "Coimbra"], [1255, "Lisboa"], [1808, "Rio de Janeiro"], [1821, "Lisboa"]];
export const MOEDAS: [number, string][] = [[1128, "Dinheiro"], [1433, "Real"], [1911, "Escudo"], [2002, "Euro"]];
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
  { a: 1128, t: "Do Minho ao Mondego", x: "O Condado Portucalense acabava em Coimbra. Para lá do Mondego era terra de fronteira." },
  { a: 1147, t: "Até ao Tejo", x: "No mesmo ano caem Santarém e Lisboa. Évora é tomada em 1165, mas em 1191 perde-se quase tudo a sul do Tejo." },
  { a: 1217, t: "O Alto Alentejo", x: "Alcácer do Sal abre de novo o caminho para sul. Elvas fica portuguesa em 1230." },
  { a: 1238, t: "O Baixo Alentejo", x: "A Ordem de Santiago desce o Guadiana e toma Mértola." },
  { a: 1249, t: "O Algarve", x: "Faro, Silves, Loulé e Albufeira completam a costa. O rei passa a chamar-se rei de Portugal e do Algarve." },
  { a: 1297, t: "Riba-Côa", x: "Em Alcanizes, Castela entrega as terras a leste do rio Côa. O mapa do continente fica quase como hoje." },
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
  { n: "Constituição de 1822", a: 1822, v: [[1822.75, 1823.45], [1836.7, 1838.3]], x: "A primeira. O poder vem da nação e o Parlamento manda mais do que o rei." },
  { n: "Carta Constitucional", a: 1826, v: [[1826.55, 1828.4], [1834.4, 1836.7], [1842.1, 1910.76]], x: "Dada por D. Pedro IV, devolveu poder ao rei. É a que esteve mais tempo em vigor." },
  { n: "Constituição de 1838", a: 1838, v: [[1838.3, 1842.1]], x: "Um meio-termo entre as duas anteriores, que não durou quatro anos." },
  { n: "Constituição de 1911", a: 1911, v: [[1911.65, 1926.4]], x: "A da Primeira República: separou o Estado das igrejas e deu o centro ao Parlamento." },
  { n: "Constituição de 1933", a: 1933, v: [[1933.28, 1974.32]], x: "A do Estado Novo. Tinha direitos escritos que as leis esvaziavam." },
  { n: "Constituição de 1976", a: 1976, v: [[1976.32, HOJE + 1]], x: "A da democracia. Já foi revista várias vezes e continua em vigor." },
];
export const TIPOS: Record<string, { nome: string; um: string; cor: string }> = {
  pre: { nome: "Antas, menires e gravuras", um: "Pré-história", cor: "#7a4fc9" }, castro: { nome: "Castros e povoados", um: "Povoado antigo", cor: "#a0622d" }, romano: { nome: "Vestígios romanos", um: "Época romana", cor: "#d8432a" }, castelo: { nome: "Castelos, torres e fortes", um: "Fortificação", cor: "#0b2257" }, igreja: { nome: "Igrejas, capelas e cruzeiros", um: "Edifício religioso", cor: "#1764f2" },
  mosteiro: { nome: "Mosteiros e conventos", um: "Mosteiro ou convento", cor: "#2f9fd0" }, pelourinho: { nome: "Pelourinhos", um: "Pelourinho", cor: "#e08a00" }, casa: { nome: "Palácios, solares e casas", um: "Palácio ou casa", cor: "#f2593d" }, agua: { nome: "Pontes, fontes e aquedutos", um: "Ponte ou fonte", cor: "#0e9384" }, outro: { nome: "Outros", um: "Outro imóvel", cor: "#7c889c" },
};
/** [nome, x, y, concelho, tipo, n (nacional) i (interesse público) m (municipal), ano da classificação] */
export type Monumento = [string, number, number, string, string, "n" | "i" | "m", number | null];
export interface DadosHistoria { riqueza: Record<string, [number, number][]>; trafico: [number, number, number][]; etapas: string[]; contorno: string }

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
