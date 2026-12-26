import { deLugar } from "@/lib/lugares";
import type { ItemProcura } from "@/components/Procurar";

import { regioesComPagina } from "./grupos";
import { dadosAguas } from "./aguasBalneares";
import { anosComPagina } from "./anos";
import { areas } from "./areas";
import { lerDistritos, paginas } from "./dados";
import { partidoPE } from "./europeu";
import { mepsComPagina } from "./europeuDados";
import { concelhos, DISTRITOS } from "./territorio";
import { NOME_TEMA, TEMAS } from "./temas";

/**
 * Tudo o que a caixa «Procurar» encontra: temas, simuladores, indicadores, concelhos e distritos. Fica num ficheiro
 * estático (/procura.json) que a caixa só pede quando se abre; antes ia dentro de cada página
 * do site e pesava cerca de 85 kB em cada uma, repetidos em todas as publicações.
 */
/** Palavras com que se procuram as páginas do menu que não têm uma entrada própria em baixo. */
const TERMOS_MENU: Record<string, string> = {
  "/causas-de-morte": "mortalidade mortes óbitos morrer causas de morte cancro enfarte AVC suicídio excesso de mortalidade frio calor onda de calor óbitos por dia EVM SICO DGS",
  "/alertas-alimentares": "alertas alimentares RASFF segurança alimentar salmonela listeria alergénios pesticidas recolha de produtos produto retirado contaminação DGAV ASAE",
  "/empresas": "empresas criadas constituídas dissolvidas encerradas insolvências falências insolventes abrir empresa sobrevivência nascimentos de empresas concelho atividade CAE",
  "/meios-de-pagamento": "cartão multibanco MB WAY levantamentos numerário dinheiro transferências imediatas débitos diretos cheques compras pagamentos eletrónicos",
  "/simuladores/recibos-verdes": "trabalhador independente freelancer retenção IVA segurança social contribuições",
  "/simuladores/subsidio-de-desemprego": "desempregado valor duração prazo de garantia desconto",
  "/simuladores/fim-do-contrato": "indemnização compensação despedimento férias não gozadas caducidade contrato a termo",
  "/simuladores/reforma": "pensão de velhice idade da reforma penalização fator de sustentabilidade carreira contributiva",
  "/simuladores/onde-fico": "rendimento classe média decil percentil comparação ricos pobres",
  "/simuladores/comprar-ou-arrendar": "casa habitação renda crédito comparação",
  "/simuladores/certificados-de-aforro": "poupança juro Estado IGCP série F prémio de permanência",
  "/eleicoes": "resultados eleitorais eleições legislativas autárquicas presidenciais europeias regionais votos mandatos abstenção",
  "/eleicoes/legislativas": "eleições legislativas resultados deputados votos abstenção círculos",
  "/eleicoes/autarquicas": "eleições autárquicas resultados câmaras presidentes de câmara vereadores juntas de freguesia",
  "/eleicoes/presidenciais": "eleições presidenciais resultados candidatos segunda volta presidente",
  "/eleicoes/europeias": "eleições europeias resultados eurodeputados parlamento europeu",
  "/eleicoes/regionais": "eleições regionais Açores Madeira assembleia legislativa",
  "/indicadores": "todos os indicadores lista estatísticas",
  "/comparar": "comparar dois indicadores correlação gráfico",
  "/semana": "valores publicados novidades última semana atualizações",
  "/calendario/publicacoes": "calendário de publicações próximas datas INE",
  "/calendario": "calendário feriados pontes férias 2027 dias úteis planear férias",
  "/meteorologia": "tempo meteorologia temperatura chuva vento estações IPMA",
  "/meteorologia/previsao": "previsão do tempo próximos dias chuva temperatura concelho",
  "/meteorologia/avisos": "avisos meteorológicos amarelo laranja vermelho alerta tempestade",
  "/meteorologia/mar": "ondas estado do mar altura agitação marítima temperatura da água",
  "/meteorologia/clima": "clima seca precipitação média mensal concelhos",
  "/meteorologia/lua": "lua cheia fases da lua lua nova nascer da lua",
  "/meteorologia/sismos": "sismos terramotos tremor de terra magnitude epicentro",
  "/emissoes-industriais": "CO2 fábricas emissões indústria licenças refinaria cimenteiras central",
  "/concelhos": "municípios concelhos lista mapa câmaras",
  "/distritos": "distritos lista mapa",
  "/regioes": "regiões NUTS III sub-regiões comunidades intermunicipais",
  "/concelhos/atlas": "atlas mapa concelhos correlação dois indicadores",
  "/concelhos/comparar": "comparar concelhos municípios",
  "/parlamento": "assembleia da república deputados votações grupos parlamentares iniciativas projetos de lei",
  "/presidente": "presidente da república promulgações vetos veto Belém diplomas",
  "/contas-do-estado": "receitas despesas do Estado impostos onde se gasta défice excedente",
  "/orcamento": "orçamento do estado OE 2027 propostas de alteração votações",
  "/fundos-europeus": "fundos europeus PRR Portugal 2030 projetos beneficiários bazuca",
  "/apoios-publicos": "subsídios subvenções apoios públicos beneficiários IGF",
  "/beneficios-fiscais": "benefícios fiscais isenções IRC empresas",
  "/contratos": "contratos públicos Portal BASE ajuste direto empresas entidades",
  "/europa": "união europeia comparação países média europeia posição de Portugal",
  "/simuladores": "simuladores calculadoras",
  "/infograficos": "infográficos imagens gráficos partilhar",
  "/fontes": "fontes metodologia licenças de onde vêm os dados",
  "/glossario": "glossário definições significado termos",
  "/faq": "perguntas frequentes ajuda dúvidas",
  "/sobre": "sobre o Lusómetro autor contacto",
};

export async function indiceProcura(): Promise<ItemProcura[]> {
  const nomeDistrito = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
  const regiao = (codigo: string) => (codigo === "20" ? "Região Autónoma dos Açores" : codigo === "30" ? "Região Autónoma da Madeira" : `distrito ${deLugar(nomeDistrito.get(codigo) ?? "")}`);
  const lista: ItemProcura[] = [
    ...TEMAS.map((t) => ({ href: `/temas/${t.id}`, nome: t.nome, detalhe: "Tema", icone: t.id, tipo: "tema" as const, termos: t.resumo })),
    { href: "/hoje", nome: "Hoje", detalhe: "O dia em Portugal", icone: "hoje", tipo: "tema" as const, termos: "hoje dia agora nascer do sol pôr do sol lua tempo previsão avisos feriado sismos câmbio publicações" },
    ...anosComPagina().map((a) => ({ href: `/ano/${a}`, nome: `${a} em números`, detalhe: "O ano nos dados oficiais", icone: "ano", tipo: "tema" as const, termos: `ano ${a} balanço resumo retrospetiva máximos mínimos recordes eleições` })),
    { href: "/habitacao/jovens", nome: "Jovens e habitação", detalhe: "Habitação", icone: "habitacao", tipo: "tema" as const, termos: "jovens casa dos pais idade de saída sair de casa arrendar comprar proprietários inquilinos regime de ocupação famílias jovens habitação crédito" },
    { href: "/europa/orcamento", nome: "Orçamento da União Europeia", detalhe: "Europa", icone: "europa", tipo: "tema" as const, termos: "orçamento da união europeia contribuintes líquidos beneficiários líquidos saldo contribuição portugal recebe paga fundos bruxelas alemanha net contributors NextGenerationEU" },
    { href: "/urgencias", nome: "Urgências hospitalares", detalhe: "Saúde", icone: "saude", tipo: "tema" as const, termos: "urgências urgência hospital espera tempo de espera triagem manchester pulseira amarela laranja verde vermelha azul pediátrica obstétrica psiquiátrica episódios hospitais SNS" },
    { href: "/emergencia-medica", nome: "Emergência médica", detalhe: "Saúde", icone: "saude", tipo: "tema" as const, termos: "112 inem emergência médica chamadas ambulância ambulâncias vmer helicóptero codu socorro acidentes paragem cardíaca ocorrências" },
    { href: "/agua-da-torneira", nome: "Água da torneira", detalhe: "Energia e ambiente", icone: "energia-e-ambiente", tipo: "tema" as const, termos: "água torneira preço conta fatura tarifa saneamento esgotos lixo resíduos concelho fugas perdas qualidade segura ERSAR concessão câmara serviços municipalizados tarifa social" },
    { href: "/poluentes", nome: "Emissões de poluentes para o ar", detalhe: "Energia e ambiente", icone: "energia-e-ambiente", tipo: "tema" as const, termos: "poluição poluentes ar partículas finas PM2,5 óxidos de azoto NOx enxofre SO2 amoníaco compostos orgânicos voláteis monóxido de carbono lareiras carros fábricas pecuária emissões tetos diretiva" },
    { href: "/areas-protegidas", nome: "Áreas protegidas", detalhe: "Energia e ambiente", icone: "areas-protegidas", tipo: "tema" as const, termos: "áreas protegidas parque nacional parques naturais reservas naturais reserva natureza paisagem protegida monumento natural Gerês Peneda serra da Estrela Arrábida Ria Formosa Sintra Berlengas Selvagens Montesinho Alvão Costa Vicentina ICNF RNAP lobo lince lontra animais espécies fogo ardeu" },
    { href: "/listas-de-espera", nome: "Listas de espera do SNS", detalhe: "Saúde", icone: "listas-de-espera", tipo: "tema" as const, termos: "lista listas de espera cirurgia cirurgias operação operações consulta consultas especialidade hospital hospitais inscritos LIC TMRG tempo máximo de resposta garantido vale cirurgia SIGIC SNS SINACC atraso" },
    { href: "/acidentes-na-estrada", nome: "Acidentes rodoviários", detalhe: "Transportes", icone: "acidentes-na-estrada", tipo: "tema" as const, termos: "acidente acidentes estrada sinistralidade rodoviária mortos feridos graves vítimas atropelamento colisão despiste velocidade álcool ponto negro pontos negros concelho ANSR carro mota peão peões autoestrada" },
    { href: "/nomes", nome: "Nomes dos bebés", detalhe: "População", icone: "nomes", tipo: "tema" as const, termos: "nome nomes próprios próprio bebés bebé Maria João Francisco Leonor mais comuns populares únicos registo civil IRN menino menina significado" },
    { href: "/sondagens", nome: "Sondagens", detalhe: "Política", icone: "sondagens", tipo: "tema" as const, termos: "sondagem sondagens intenção de voto legislativas inquérito margem de erro indecisos ficha técnica Aximage Pitagórica Intercampus CESOP Católica ICS ISCTE Eurosondagem ERC eleições partidos AD Chega PS" },
    { href: "/partidos-na-televisao", nome: "Partidos nos noticiários", detalhe: "Comunicação social", icone: "partidos-na-televisao", tipo: "tema" as const, termos: "partidos televisão noticiários telejornal pluralismo político tempo de antena presença presenças RTP SIC TVI CMTV Governo Presidente campanha entrevistas ERC" },
    { href: "/publicidade-do-estado", nome: "Publicidade do Estado", detalhe: "Comunicação social", icone: "publicidade-do-estado", tipo: "tema" as const, termos: "publicidade institucional do Estado campanhas anúncios jornais rádios televisões DGS ANSR valor pago regional local 25 % ERC" },
    { href: "/comunicacao-social", nome: "Jornais, rádios e televisões", detalhe: "Comunicação social", icone: "comunicacao-social", tipo: "tema" as const, termos: "comunicação social media jornal jornais rádio rádios televisão canais revista proprietário proprietários dono donos grupo Impresa Media Capital Medialivre Cofina Bauer Global Media Renascença RTP SIC TVI Expresso Público transparência ERC concelho" },
    { href: "/creches-e-lares", nome: "Creches e lares", detalhe: "Proteção social", icone: "creches-e-lares", tipo: "tema" as const, termos: "creche creches lar lares de idosos vagas lugares ama berçário infantário pré-escolar jardim de infância ATL CATL tempos livres centro de dia apoio domiciliário centro de convívio terceira idade ERPI IPSS Misericórdia Carta Social cobertura ocupação concelho" },
    { href: "/jogo-online", nome: "Jogo online", detalhe: "Economia", icone: "jogo-online", tipo: "tema" as const, termos: "jogo apostas online desportivas casino máquinas slots roleta blackjack póquer crash bingo prémios odds autoexclusão autoexcluídos vício dependência SRIJ IEJO imposto especial de jogo receita bruta futebol linha 1414" },
    { href: "/lixo", nome: "Resíduos urbanos", detalhe: "Energia e ambiente", icone: "lixo", tipo: "tema" as const, termos: "lixo resíduos urbanos reciclagem reciclar ecoponto aterro incineração compostagem recolha seletiva plástico vidro papel embalagens biorresíduos metas concelho" },
    { href: "/turismo", nome: "Turistas e dormidas", detalhe: "Turismo", icone: "chegadas", tipo: "tema" as const, termos: "turismo turistas dormidas hóspedes hotéis hotel estrangeiros países ingleses alemães espanhóis americanos sazonalidade verão Algarve Lisboa férias viagens" },
    { href: "/voos", nome: "Voos e aeroportos", detalhe: "Transportes", icone: "voos", tipo: "tema" as const, termos: "voos aviões aeroporto aeroportos lisboa porto faro funchal madeira ponta delgada rotas destinos passageiros companhias partidas chegadas aviação TAP ryanair easyjet" },
    { href: "/pisa", nome: "Resultados do PISA", detalhe: "Educação", icone: "pisa", tipo: "tema" as const, termos: "pisa ocde alunos 15 anos leitura matemática ciências testes escola resultados notas ranking países literacia educação" },
    { href: "/lingua-portuguesa", nome: "Países de língua portuguesa", detalhe: "Mundo", icone: "lingua-portuguesa", tipo: "tema" as const, termos: "lusofonia palop cplp brasil angola moçambique cabo verde guiné-bissau guiné são tomé e príncipe timor-leste timor guiné equatorial hino hinos brasileiros angolanos cabo-verdianos língua portuguesa países lusófonos" },
    { href: "/emprego-publico", nome: "Emprego público", detalhe: "Emprego e rendimentos", icone: "emprego-publico", tipo: "tema" as const, termos: "funcionários públicos função pública administração pública emprego público DGAEP professores médicos enfermeiros polícias militares juízes salários dos funcionários públicos quantos funcionários ministério câmaras autarquias reformas aposentações" },
    { href: "/comercio-com-o-mundo", nome: "Comércio internacional de bens", detalhe: "Comércio externo", icone: "comercio-com-o-mundo", tipo: "tema" as const, termos: "exportações importações comércio externo internacional balança comercial produtos países o que Portugal exporta importa carros medicamentos combustíveis calçado roupa cortiça exportações por concelho clientes fornecedores espanha alemanha" },
    { href: "/do-campo-a-mesa", nome: "Produção e consumo de alimentos", detalhe: "Agricultura e pescas", icone: "do-campo-a-mesa", tipo: "tema" as const, termos: "agricultura alimentos comida autossuficiência autoaprovisionamento trigo pão azeite azeitona vinho vinha fruta carne leite batata arroz milho exportações importações cortiça calorias balança alimentar dieta" },
    { href: "/rios", nome: "Rios e bacias hidrográficas", detalhe: "Energia e ambiente", icone: "rios", tipo: "tema" as const, termos: "rio rios ribeira ribeiras bacia bacias hidrográfica hidrográficas afluente afluentes nascente foz lagoa lagoas lago albufeira Tejo Douro Mondego Guadiana Minho Lima Sado Vouga Zêzere Cávado Ave Mira Sorraia Côa Sabor Alqueva água estado ecológico" },
    { href: "/historia-de-portugal", nome: "História de Portugal", detalhe: "Explorar", icone: "historia-de-portugal", tipo: "tema" as const, termos: "história reis rei rainha dinastia dinastias monarquia república ditadura estado novo salazar 25 de abril reconquista descobrimentos expansão império colónias bandeira bandeiras moedas notas escudo real cruzado terramoto 1755 constituição constituições castelos castelo mosteiro monumento monumentos nacionais património classificado pelourinho afonso henriques dinis aljubarrota restauração presidentes" },
    { href: "/geologia", nome: "Geologia de Portugal", detalhe: "Energia e ambiente", icone: "geologia", tipo: "tema" as const, termos: "geologia rocha rochas granito xisto calcário mármore basalto idade era período jurássico cretácico carbónico quaternário mapa geológico falha falhas vulcão vulcões erupção erupções Capelinhos Açores geossítio geossítios geoparque geoparques solo chão" },
    { href: "/mar", nome: "Mar português", detalhe: "Agricultura e pescas", icone: "oceano", tipo: "tema" as const, termos: "mar oceano zona económica exclusiva ZEE plataforma continental profundidade fundo do mar batimetria pesca pescas peixe sardinha carapau cavala atum polvo bacalhau lota porto portos pescadores barcos frota aquicultura espécies orca orcas banco Gorringe canhão da Nazaré" },
    { href: "/relevo", nome: "Relevo de Portugal", detalhe: "Energia e ambiente", icone: "relevo", tipo: "tema" as const, termos: "relevo altitude altitudes serra serras montanha montanhas ponto mais alto pico Torre Estrela Gerês Marão Larouco Pico Ruivo hipsometria perfil corte terreno 3D planície vértice geodésico" },
    { href: "/minas", nome: "Minas, pedreiras e águas minerais", detalhe: "Energia e ambiente", icone: "energia-e-ambiente", tipo: "tema" as const, termos: "minas mina lítio cobre ouro volfrâmio tungsténio urânio pedreiras pedreira granito mármore calcário águas minerais termas caldas prospeção concessão DGEG Barroso Neves-Corvo Aljustrel recuperação ambiental" },
    { href: "/centrais-eletricas", nome: "Centrais elétricas", detalhe: "Energia e ambiente", icone: "energia-e-ambiente", tipo: "tema" as const, termos: "centrais elétricas aerogeradores eólicas eólica ventoinhas parques solares fotovoltaica painéis barragens mini-hídricas biomassa cogeração energia renovável DGEG concelho" },
    { href: "/medicamentos", nome: "Medicamentos", detalhe: "Saúde", icone: "saude", tipo: "tema" as const, termos: "medicamentos remédios fármacos farmácia farmácias genéricos despesa comparticipação preço embalagem SNS hospitais diabetes insulina antidepressivos antibióticos reações adversas farmacovigilância Infarmed RAM vacinas" },
    { href: "/ensaios-clinicos", nome: "Ensaios clínicos", detalhe: "Saúde", icone: "saude", tipo: "tema" as const, termos: "ensaios clínicos investigação medicamentos fase I II III IV Infarmed promotor farmacêutica cancro autorização estudos" },
    { href: "/censos", nome: "Censos desde 1864", detalhe: "População", icone: "populacao", tipo: "tema" as const, termos: "censos censo recenseamento população habitantes concelho história pirâmide etária idades envelhecimento analfabetismo instrução estado civil solteiros casados viúvos divorciados famílias estrangeiros despovoamento interior 1864 1900 1960" },
    { href: "/cinema", nome: "Cinema", detalhe: "Cultura e desporto", icone: "cultura-e-desporto", tipo: "tema" as const, termos: "cinema filmes filme português espectadores bilhetes salas ecrãs sessões receitas bilheteira cultura ICA" },
    { href: "/desporto", nome: "Desporto", detalhe: "Cultura e desporto", icone: "cultura-e-desporto", tipo: "tema" as const, termos: "desporto federado medalhas olímpicas jogos olímpicos olimpíadas medalha de ouro prata bronze pódio campeões olímpicos Carlos Lopes Rosa Mota Fernanda Ribeiro Nelson Évora Pedro Pichardo Iúri Leitão Rui Oliveira Telma Monteiro Fernando Pimenta Patrícia Mamona futebol natação voleibol andebol basquetebol ténis ginástica atletismo judo praticantes atletas clubes treinadores árbitros federações mulheres no desporto" },
    { href: "/tribunais", nome: "Tribunais", detalhe: "Justiça e segurança", icone: "justica-e-seguranca", tipo: "tema" as const, termos: "tribunais processos pendentes entrados findos duração média comarca comarcas juízes juízas magistrados procuradores oficiais de justiça lentidão atrasos execuções dívidas" },
    { href: "/crime", nome: "Criminalidade", detalhe: "Justiça e segurança", icone: "justica-e-seguranca", tipo: "tema" as const, termos: "crime crimes criminalidade furto roubo assalto violência doméstica homicídio concelho polícia PSP GNR vítimas suspeitos condenados reclusos prisão prisões taxa de criminalidade álcool" },
    { href: "/tribunal-de-contas", nome: "Relatórios do Tribunal de Contas", detalhe: "Política", icone: "justica-e-seguranca", tipo: "tema" as const, termos: "tribunal de contas auditoria auditorias relatórios câmaras municípios hospitais PPP PRR contas responsabilidades financeiras" },
    { href: "/patrimonio-doado", nome: "Património público doado", detalhe: "Política", icone: "protecao-social", tipo: "tema" as const, termos: "doações doação património público terrenos imóveis viaturas câmara bombeiros associações IGF oferta cedência" },
    { href: "/internamentos", nome: "Internamentos nos hospitais do SNS", detalhe: "Saúde", icone: "saude", tipo: "tema" as const, termos: "internamentos internamento hospital motivos doenças diagnóstico ambulatório dias de cama óbitos hospitalares pneumonia gripe respiratórias tumores saúde mental sazonalidade ULS morbilidade" },
    { href: "/escolas", nome: "Escolas", detalhe: "Educação", icone: "educacao", tipo: "tema" as const, termos: "escolas ranking básico secundário ciclo alunos conclusão retenção chumbos ação social escolar infoescolas concelho escola profissional" },
    { href: "/cursos-superiores", nome: "Cursos superiores", detalhe: "Educação", icone: "educacao", tipo: "tema" as const, termos: "cursos superiores universidade politécnico licenciatura mestrado notas de entrada média de acesso nota do último colocado candidatura medicina engenharia direito enfermagem empregabilidade desemprego infocursos dges faculdade" },
    { href: "/precos-na-europa", nome: "Preços na Europa", detalhe: "Europa", icone: "europa", tipo: "tema" as const, termos: "preços na europa custo de vida nível de preços paridade poder de compra supermercado alimentos restaurantes hotéis roupa carros combustíveis eletricidade tabaco comparar países espanha caro barato" },
    { href: "/edificios-da-uniao", nome: "Sedes das instituições europeias", detalhe: "Europa", icone: "edificios-da-uniao", tipo: "tema" as const, termos: "edifícios união europeia berlaymont comissão europeia europa conselho europeu conselho paul-henri spaak louise weiss parlamento europeu tribunal de justiça banco europeu de investimento bei banco central europeu bce bruxelas estrasburgo luxemburgo frankfurt maquetes 3d sedes instituições antónio costa von der leyen metsola lagarde calviño lenaerts como se faz uma lei europeia taxa do bce crédito à habitação" },
    { href: "/onu", nome: "Portugal na ONU", detalhe: "Mundo", icone: "onu", tipo: "tema" as const, termos: "onu nações unidas organização das nações unidas secretário-geral antónio guterres catherine pollard conselho de segurança veto presidência resolução assembleia geral capacetes azuis missões de paz república centro-africana timor angola líbano quota orçamento bandeira da onu sede nova iorque hino quem paga a onu quem vota como portugal votações da onu votos resoluções vetos como votou portugal cada país" },
    { href: "/europa#hinos", nome: "Os hinos dos 27 países da União Europeia", detalhe: "Europa", icone: "europa", tipo: "tema" as const, termos: "hino hinos nacional a portuguesa hino à alegria marselhesa ouvir música" },
    { href: "/nato", nome: "Portugal na NATO", detalhe: "Mundo", icone: "nato", tipo: "tema" as const, termos: "nato otan aliança atlântica tratado do atlântico norte artigo 5 secretário-geral mark rutte stoltenberg bandeira da nato hino da nato sede bruxelas países membros aliados defesa despesa militar 2 % do pib 3,5 % 5 % forças armadas militares oeiras strikfornato jallc academia nci cimeira de lisboa" },
    { href: "/europa#uni", nome: "A União Europeia: bandeira, hino e quem preside", detalhe: "Europa", icone: "europa", tipo: "tema" as const, termos: "união europeia ue bandeira da europa estrelas hino da europa hino à alegria beethoven lema unida na diversidade dia da europa 9 de maio presidente comissão conselho parlamento von der leyen costa metsola presidência rotativa euro" },
    { href: "/europa/regioes", nome: "Regiões portuguesas na Europa", detalhe: "Europa", icone: "europa", tipo: "tema" as const, termos: "regiões NUTS 2 Norte Centro Algarve Alentejo Grande Lisboa Setúbal Oeste Açores Madeira União Europeia Eurostat PIB" },
    ...(dadosAguas() ? [{ href: "/aguas-balneares", nome: "Águas balneares", detalhe: "Energia e ambiente", icone: "energia-e-ambiente", tipo: "tema" as const, termos: "águas balneares praias praia qualidade da água banhos fluvial excelente boa má época balnear verão" }] : []),
    { href: "/seguranca-social", nome: "Segurança Social", detalhe: "Proteção social", icone: "protecao-social", tipo: "tema" as const, termos: "segurança social rsi rendimento social de inserção pensões pensão média subsídio de desemprego baixa doença abono de família licença parental concelho" },
    { href: "/habitacao", nome: "Mercado da habitação", detalhe: "Habitação", icone: "habitacao", tipo: "tema" as const, termos: "mercado da habitação imobiliário casas crédito à habitação incumprimento crédito vencido malparado juros euribor taxa fixa mista variável prestação da casa vendas de casas preços avaliação bancária rendas licenças construção" },
    { href: "/contratos/concursos", nome: "Concursos abertos", detalhe: "Política", icone: "financas-publicas", tipo: "tema" as const, termos: "concursos públicos abertos anúncios procedimentos propostas prazo preço base lotes peças caderno de encargos critérios empreitada obras aquisição Diário da República concorrer" },
    { href: "/contratos/natal", nome: "Contratos de Natal", detalhe: "Política", icone: "financas-publicas", tipo: "tema" as const, termos: "natal iluminações luzes árvore de natal cabazes festas animação pista de gelo brinquedos prendas almoço jantar câmaras municípios contratos públicos quanto custa" },
    { href: "/contratos/alteracoes", nome: "Alterações a contratos", detalhe: "Política", icone: "financas-publicas", tipo: "tema" as const, termos: "alterações modificações contratos públicos aditamentos trabalhos a mais complementares derrapagem revisão de preços prorrogação prazo adenda BASE" },
    { href: "/contratos/recentes", nome: "Contratos públicos recentes", detalhe: "Política", icone: "financas-publicas", tipo: "tema" as const, termos: "contratos públicos recentes novos últimos publicados concelho câmara município ajuste direto empresa adjudicação BASE" },
    { href: "/contratos/lupa", nome: "Análise de contratos públicos", detalhe: "Política", icone: "financas-publicas", tipo: "tema" as const, termos: "contratos públicos ajuste direto ajustes diretos vigilância suspeitos limite empresas concursos concorrentes fracionamento corrupção transparência BASE urgência" },
    { href: "/trabalho", nome: "Mercado de trabalho", detalhe: "Emprego e rendimentos", icone: "emprego-e-rendimentos", tipo: "tema" as const, termos: "mercado de trabalho emprego desemprego desempregados jovens IEFP centros de emprego ofertas de emprego vagas salários salário médio líquido mínimo contratos a prazo tempo parcial teletrabalho" },
    { href: "/conjuntura", nome: "Conjuntura económica", detalhe: "Economia", icone: "economia", tipo: "tema" as const, termos: "conjuntura economia agora PIB crescimento atividade inflação preços consumo confiança juros euribor BCE exportações importações balança corrente dívida pública défice" },
    { href: "/migracoes", nome: "Migrações", detalhe: "População", icone: "populacao", tipo: "tema" as const, termos: "imigrantes imigração estrangeiros emigrantes emigração autorizações de residência nacionalidade asilo refugiados brasileiros AIMA" },
    { href: "/servicos-publicos", nome: "Lojas e Espaços Cidadão", detalhe: "Atendimento ao público", icone: "camara", tipo: "tema" as const, termos: "loja do cidadão espaço cidadão atendimento finanças registos cartão de cidadão segurança social balcão horário perto de mim" },
    { href: "/acha-que-sabe", nome: "Teste de conhecimentos", detalhe: "Jogo", icone: "acha", tipo: "tema" as const, termos: "jogo quiz adivinhar perguntas números teste conhecimentos desafio" },
    { href: "/governos", nome: "Composição dos governos", detalhe: "Política", icone: "hoje", tipo: "tema" as const, termos: "governo governos ministros ministra ministro secretários de estado conselho de ministros composição remodelação demissão governantes pastas António Costa Luís Montenegro" },
    { href: "/chefes-do-governo", nome: "Chefes do Governo desde 1820", detalhe: "Política", icone: "hoje", tipo: "tema" as const, termos: "primeiros-ministros primeiro-ministro chefes do governo presidente do conselho história monarquia constitucional primeira república ditadura estado novo salazar fontes pereira de melo quem governava" },
    { href: "/eleicoes/democracia", nome: "Democracia desde 1974", detalhe: "Política", icone: "cravo", tipo: "tema" as const, termos: "25 de abril democracia governos primeiros-ministros presidentes da república assembleia deputados desde 1974 história política governo provisório constitucional" },
    { href: "/historias", nome: "Histórias com dados", detalhe: "Histórias", icone: "historias", tipo: "tema" as const, termos: "histórias histórias com dados troika dívida desemprego envelhecimento eletricidade renovável turismo scrollytelling" },
    { href: "/maquina-do-tempo", nome: "Portugal desde 1960", detalhe: "Comparar anos", icone: "maquina", tipo: "tema" as const, termos: "máquina do tempo antes e agora 1974 1986 euro anos passado comparar ano história" },
    { href: "/qualidade-do-ar", nome: "Qualidade do ar", detalhe: "Ambiente", icone: "ar", tipo: "tema" as const, termos: "qualidade do ar poluição poluentes dióxido de azoto NO2 partículas PM10 PM2,5 PM2.5 ozono O3 estações APA respirar smog" },
    { href: "/alojamento-local", nome: "Alojamento local", detalhe: "Turismo", icone: "alojamento", tipo: "tema" as const, termos: "alojamento local AL RNAL airbnb casas turistas apartamentos registo concelho freguesia hostel" },
    { href: "/transportes", nome: "Transportes públicos", detalhe: "Transportes", icone: "transportes", tipo: "tema" as const, termos: "autocarros autocarro metro metropolitano carris metropolitana stcp metro do porto metro de lisboa tml transportes públicos mapa linhas paragens estações percurso caminho como ir itinerário rede lisboa porto área metropolitana almada sintra setúbal seixal loures gaia matosinhos maia gondomar" },
    { href: "/praias", nome: "Praias", detalhe: "Energia e ambiente", icone: "mar", tipo: "tema" as const, termos: "praias praia bandeira azul mar ondas temperatura da água índice ultravioleta uv sol verão época balnear costa" },
    { href: "/albufeiras", nome: "Albufeiras", detalhe: "Energia e ambiente", icone: "albufeira", tipo: "tema" as const, termos: "albufeiras barragens água armazenada seca reservas hídricas bacias hidrográficas Alqueva Castelo de Bode APA SNIRH nível" },
    { href: "/eletricidade", nome: "Eletricidade", detalhe: "Energia e ambiente", icone: "sol", tipo: "tema" as const, termos: "eletricidade energia luz renováveis solar eólica vento barragens hídrica gás natural carvão nuclear importação exportação espanha produção gwh" },
    { href: "/incendios", nome: "Incêndios rurais", detalhe: "Energia e ambiente", icone: "incendio", tipo: "tema" as const, termos: "incêndios fogos florestais área ardida hectares distritos ICNF ardeu 2017 2025" },
    { href: "/combustiveis", nome: "Preços dos combustíveis", detalhe: "Energia e ambiente", icone: "energia-e-ambiente", tipo: "tema" as const, termos: "combustíveis gasolina gasóleo diesel GPL preço posto de abastecimento bomba mais barato perto de mim DGEG litro" },
    { href: "/hospitais", nome: "Hospitais do SNS", detalhe: "Saúde", icone: "saude", tipo: "tema" as const, termos: "hospital hospitais unidade local de saúde ULS SNS consultas cirurgia tempo de espera listas de espera TMRG perto de mim internamento" },
    { href: "/diario-da-republica", nome: "Diário da República", detalhe: "Diário da República", icone: "parlamento", tipo: "tema" as const, termos: "diário da república leis decreto-lei decretos portarias resoluções conselho de ministros legislação nova lei publicada sumário" },
    { href: "/mundo", nome: "Portugal no mundo", detalhe: "Comparações internacionais", icone: "mundo", tipo: "tema" as const, termos: "mundo países Brasil Angola Estados Unidos China Japão comparação internacional Banco Mundial PIB per capita esperança de vida ranking" },
    { href: "/simuladores/hondt", nome: "Método de Hondt", detalhe: "Simulador", icone: "hondt", tipo: "tema" as const, termos: "hondt método deputados mandatos círculos eleitorais legislativas simulação coligação maioria círculo nacional votos" },
    { href: "/parlamento-europeu", nome: "Parlamento Europeu", detalhe: "Parlamento", icone: "parlamento-europeu", tipo: "tema" as const, termos: "parlamento europeu eurodeputados eurodeputado deputados europeus bruxelas estrasburgo votações como votaram presenças união europeia ue grupo ppe socialistas s&d renew patriotas esquerda perguntas relatórios moção de censura comissão europeia von der leyen" },
    ...mepsComPagina().map(({ slug, m }) => ({ href: `/parlamento-europeu/${slug}`, nome: m.nome, detalhe: `Eurodeputad${m.sexo === "F" ? "a" : "o"} ${partidoPE(m.partido).do}`, icone: "parlamento-europeu", tipo: "tema" as const, termos: `${m.nome} eurodeputad${m.sexo === "F" ? "a" : "o"} parlamento europeu ${partidoPE(m.partido).nome}` })),
    { href: "/parlamento/agenda", nome: "Agenda do Parlamento", detalhe: "Parlamento", icone: "parlamento", tipo: "tema" as const, termos: "agenda plenário ordem do dia comissões parlamentares comissão de inquérito conferência de líderes assembleia da república sessão debate" },
    { href: "/concelhos/encontrar", nome: "Encontrar concelhos", detalhe: "Concelhos", icone: "encontrar", tipo: "tema" as const, termos: "onde viver melhores concelhos escolher filtrar procurar município casa salário escola saúde segurança" },
    { href: "/financas-das-camaras", nome: "Finanças das câmaras", detalhe: "Política", icone: "autarquicas", tipo: "tema" as const, termos: "câmaras municipais contas municipais dívida receitas despesas orçamento municipal prazo de pagamentos trabalhadores IMI IMT derrama descentralização autarquias" },
    { href: "/financas-das-camaras/rubricas", nome: "Uma rubrica em todas as câmaras", detalhe: "Finanças das câmaras", icone: "autarquicas", tipo: "tema" as const, termos: "comparar câmaras rubricas quanto gasta habitação refeições escolares horas extraordinárias taxa turística publicidade iluminação pública seguros combustíveis consultadoria investimento balanço" },
    { href: "/simuladores/dias-para-o-estado", nome: "Dias de trabalho para pagar impostos", detalhe: "Simulador", icone: "dia-fiscal", tipo: "tema" as const, termos: "dias para o estado dia de trabalho impostos contribuições carga fiscal libertação independência IRS IVA segurança social combustíveis IUC IMI salário" },
    { href: "/simuladores/investimento", nome: "Investimento", detalhe: "Simulador", icone: "investimento", tipo: "tema" as const, termos: "juros compostos poupança investir aplicação depósito a prazo obrigações tesouro fundos ETF ações comissões imposto 28% mais-valias inflação rentabilidade quanto vou ter quanto poupar por mês" },
    { href: "/simuladores/salario-liquido", nome: "Salário líquido", detalhe: "Simulador", icone: "salario", tipo: "tema" as const, termos: "ordenado bruto líquido 2026 IRS retenção na fonte segurança social TSU custo empresa subsídio de férias natal duodécimos alimentação IRS Jovem deficiência Açores Madeira horas extra trabalho suplementar prémio quota sindical" },
    { href: "/simuladores/credito-habitacao", nome: "Crédito à habitação", detalhe: "Simulador", icone: "credito", tipo: "tema" as const, termos: "prestação empréstimo casa Euribor spread taxa de juro" },
    { href: "/simuladores/a-minha-inflacao", nome: "Inflação pessoal", detalhe: "Simulador", icone: "cabaz", tipo: "tema" as const, termos: "inflação pessoal minha inflação cabaz despesas preços classes IHPC custo de vida" },
    { href: "/simuladores/renda", nome: "Atualização da renda", detalhe: "Simulador", icone: "renda", tipo: "tema" as const, termos: "renda aumento atualização coeficiente arrendamento senhorio inquilino 2027 quanto sobe" },
    { href: "/simuladores/inflacao", nome: "Poder de compra", detalhe: "Simulador", icone: "inflacao", tipo: "tema" as const, termos: "inflação IPC atualizar valor quanto valem hoje euros" },
    { href: "/simuladores/imi", nome: "IMI", detalhe: "Simulador", icone: "imi", tipo: "tema" as const, termos: "imposto municipal sobre imóveis taxa VPT caderneta predial casa" },
    { href: "/simuladores/irs", nome: "IRS", detalhe: "Simulador", icone: "irs", tipo: "tema" as const, termos: "imposto sobre o rendimento reembolso declaração deduções escalões dependentes IRS Jovem tributação conjunta separada mínimo de existência e-fatura" },
    { href: "/simuladores/iuc", nome: "IUC", detalhe: "Simulador", icone: "iuc", tipo: "tema" as const, termos: "imposto único de circulação selo do carro automóvel mota cilindrada CO2 emissões gasóleo gasolina matrícula" },
    { href: "/simuladores/credito-automovel", nome: "Crédito automóvel", detalhe: "Simulador", icone: "credito-auto", tipo: "tema" as const, termos: "crédito carro automóvel prestação TAEG TAN MTIC imposto do selo comissões valor residual financiamento comprar carro empréstimo" },
    { href: "/simuladores/conta-da-luz", nome: "Fatura da eletricidade", detalhe: "Simulador", icone: "conta-da-luz", tipo: "tema" as const, termos: "conta da luz fatura eletricidade comparar tarifas ofertas comercializador mais barato ERSE simulador potência contratada kVA kWh bi-horária tri-horária vazio cheias ponta horas tarifa social mercado regulado livre mudar de comercializador EDP Galp Endesa Goldenergy Iberdrola Repsol" },
    { href: "/simuladores/custo-do-carro", nome: "Custo anual do automóvel", detalhe: "Simulador", icone: "custo-carro", tipo: "tema" as const, termos: "custo do carro por ano por quilómetro combustível gasolina gasóleo GPL elétrico consumo IUC seguro manutenção portagens estacionamento inspeção despesas" },
    { href: "/simuladores/imt", nome: "IMT e imposto do selo", detalhe: "Simulador", icone: "imt", tipo: "tema" as const, termos: "IMT imposto municipal sobre as transmissões onerosas imposto do selo compra de casa escritura IMT Jovem habitação própria permanente não residentes escalões 2026" },
    { href: "/simuladores/escudos", nome: "Escudos e euros", detalhe: "Simulador", icone: "escudos", tipo: "tema" as const, termos: "conversor escudo euro contos 200,482" },
    ...paginas().map((p) => ({
      href: `/indicadores/${p.slug}`,
      nome: p.ficheiro.nome,
      detalhe: NOME_TEMA[p.ficheiro.tema] ?? p.ficheiro.tema,
      icone: p.ficheiro.tema,
      tipo: "indicador" as const,
      // Os indicadores com a secção «Por distrito» também se encontram pelo nome do distrito
      termos: [p.ficheiro.pergunta ?? "", ...(lerDistritos(p.ficheiro.id)?.distritos.map((d) => d.nome) ?? [])].join(" "),
    })),
    // Os concelhos e os distritos, para se chegar à página de cada um escrevendo o nome
    ...(await concelhos()).map((c) => ({
      href: `/concelhos/${c.slug}`,
      nome: c.nome,
      detalhe: `Concelho, ${regiao(c.distrito)}`,
      icone: "camara",
      tipo: "tema" as const,
      termos: `concelho município câmara municipal ${nomeDistrito.get(c.distrito) ?? ""}`,
    })),
    // As contas de cada câmara: a seguir ao concelho, com um nome próprio
    ...(await concelhos()).map((c) => ({
      href: `/financas-das-camaras/${c.slug}`,
      nome: `Contas da câmara: ${c.nome}`,
      detalhe: "Finanças das câmaras",
      icone: "autarquicas",
      tipo: "tema" as const,
      termos: "contas câmara municipal receitas despesas dívida investimento balanço orçamento",
    })),
    ...DISTRITOS.map((d) => ({
      href: `/distritos/${d.slug}`,
      nome: d.nome,
      detalhe: d.codigo === "20" || d.codigo === "30" ? "Região autónoma" : "Distrito",
      icone: "capital",
      tipo: "tema" as const,
      termos: "distrito região autónoma",
    })),
    // (as regiões autónomas já estão entre os distritos)
    ...(await regioesComPagina()).filter((r) => r.codigo !== "20" && r.codigo !== "30").map((r) => ({
      href: `/regioes/${r.slug}`,
      nome: r.nome,
      detalhe: r.nivel === "nuts2" ? "Região" : "Sub-região",
      icone: "superficie",
      tipo: "tema" as const,
      termos: "região sub-região NUTS",
    })),
  ];
  // As páginas do menu sem entrada própria na lista, com o nome e o resumo que têm no menu
  const tem = new Set(lista.map((i) => i.href));
  const menu = areas().flatMap((a) => a.grupos.flatMap((g) => g.itens.map((i) => ({ i, detalhe: a.id === "simuladores" ? "Simulador" : a.nome })))).concat(areas().filter((a) => a.href).map((a) => ({ i: { href: a.href!, nome: a.nome, resumo: a.resumo, icone: a.icone }, detalhe: "Área do site" })));
  const doMenu: ItemProcura[] = [];
  for (const { i, detalhe } of menu) {
    if (tem.has(i.href) || i.href.includes("#")) continue;
    tem.add(i.href);
    doMenu.push({ href: i.href, nome: i.nome, detalhe, icone: i.icone, tipo: "tema", termos: `${i.resumo} ${TERMOS_MENU[i.href] ?? ""}`.trim() });
  }
  return [...doMenu, ...lista];
}
