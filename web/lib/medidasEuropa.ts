/**
 * Página Europa: a que se refere a percentagem de cada indicador cuja unidade é só «%».
 * Cada texto segue a definição oficial da série que entra na comparação entre países
 * (Eurostat ou BCE) e completa o nome do indicador; o período junta-se a seguir
 * («…, no 2.º trimestre de 2026»).
 */
export const MEDIDA_EUROPA: Record<string, string> = {
  // Contas nacionais trimestrais (Eurostat, namq_10_gdp, volumes encadeados)
  "crescimento-do-pib": "Variação real (sem o efeito dos preços) face ao mesmo trimestre do ano anterior",
  "pib-nominal": "Valor do PIB num trimestre, a preços correntes, em mil milhões de euros (ajustado de sazonalidade)",
  "pib-real": "Valor do PIB num trimestre, a preços de 2020, em mil milhões de euros (ajustado de sazonalidade)",
  consumo: "Variação real (sem o efeito dos preços) face ao mesmo trimestre do ano anterior",
  investimento: "Variação real (sem o efeito dos preços) face ao mesmo trimestre do ano anterior",
  exportacoes: "Variação real (sem o efeito dos preços) face ao mesmo trimestre do ano anterior",
  importacoes: "Variação real (sem o efeito dos preços) face ao mesmo trimestre do ano anterior",
  "rendimento-disponivel-das-familias": "Variação do rendimento disponível das famílias por habitante face ao ano anterior, descontada a inflação",
  "quota-nas-exportacoes-mundiais": "Variação, em cinco anos, da quota de cada país nas exportações mundiais de bens e serviços",
  "quota-nas-exportacoes-mundiais#1": "Variação, em cinco anos, da quota de cada país nas exportações mundiais de bens",
  "quota-nas-exportacoes-mundiais#2": "Variação, em cinco anos, da quota de cada país nas exportações mundiais de serviços",
  "pib-per-capita#1": "Variação real (sem o efeito dos preços) do PIB por habitante face ao ano anterior",

  // Indústria e preços
  "producao-automovel": "Variação do volume produzido pela indústria automóvel face ao mesmo mês do ano anterior",
  "producao-mineira": "Variação do volume produzido pelas indústrias extrativas face ao mesmo mês do ano anterior",
  inflacao: "Variação dos preços no consumidor face ao mesmo mês do ano anterior, medida pelo índice harmonizado (IHPC)",
  "precos-na-producao-industrial": "Variação dos preços de venda da indústria no mercado interno face ao mesmo mês do ano anterior",
  "preco-das-casas": "Variação dos preços das casas face ao mesmo trimestre do ano anterior",
  "juro-obrigacoes-10-anos": "Juro anual das obrigações do Estado a 10 anos no mercado secundário",

  // Emprego
  desemprego: "Percentagem de desempregados na população ativa, isto é, nas pessoas empregadas ou à procura de emprego",
  "desemprego-jovem": "Percentagem de desempregados entre os jovens ativos com menos de 25 anos",
  "desemprego-dos-imigrantes": "Percentagem de desempregados entre as pessoas ativas dos 15 aos 74 anos nascidas fora do país onde vivem",
  "taxa-de-emprego": "Percentagem das pessoas dos 20 aos 64 anos que têm emprego",
  "contratos-temporarios": "Percentagem dos trabalhadores por conta de outrem dos 15 aos 64 anos com contrato a prazo ou outro vínculo temporário",
  "vagas-de-emprego": "Postos de trabalho por preencher em percentagem do total de postos, ocupados e por preencher",
  "diferenca-salarial-entre-homens-e-mulheres": "Diferença entre o ganho médio por hora dos homens e o das mulheres, em percentagem do ganho dos homens",

  // Educação
  "abandono-escolar-precoce": "Percentagem dos jovens dos 18 aos 24 anos que não concluíram o ensino secundário e não estão a estudar nem em formação",
  "emprego-dos-recem-diplomados": "Percentagem com emprego entre os jovens dos 20 aos 34 anos que concluíram o secundário ou o superior há 1 a 3 anos e já não estudam",
  "adultos-em-formacao": "Percentagem dos adultos dos 25 aos 64 anos que estudaram ou fizeram formação nas quatro semanas anteriores ao inquérito",
  "jovens-nem-nem": "Percentagem dos jovens dos 15 aos 29 anos sem emprego e que não estão a estudar nem em formação",
  "pre-escolar": "Percentagem das crianças entre os 3 anos e a idade de entrada no ensino básico que frequentam a educação pré-escolar",
  "adultos-com-secundario": "Percentagem da população dos 25 aos 64 anos com, pelo menos, o ensino secundário",
  "jovens-com-curso-superior": "Percentagem da população dos 25 aos 34 anos com um curso superior",

  // Rendimentos e condições de vida
  "risco-de-pobreza": "Percentagem da população com rendimento abaixo de 60 % do rendimento mediano do país, depois das transferências sociais",
  "privacao-material-severa": "Percentagem da população que, por falta de dinheiro, não tem pelo menos 7 de 13 bens, serviços ou atividades básicos",
  "trabalhadores-pobres": "Percentagem das pessoas com 18 ou mais anos que trabalham e vivem com rendimento abaixo do limiar de pobreza",
  "casa-pesa-demasiado": "Percentagem da população que vive em agregados cujas despesas com a habitação excedem 40 % do rendimento disponível",
  "casas-sobrelotadas": "Percentagem da população que vive em casas com menos divisões do que as necessárias para o agregado",
  "cuidados-medicos-por-satisfazer": "Percentagem das pessoas com 16 ou mais anos que não fizeram uma consulta ou exame médico de que precisavam, por custo, distância ou lista de espera",

  // Sociedade digital
  "utilizadores-de-internet": "Percentagem das pessoas dos 16 aos 74 anos que usaram a internet nos três meses anteriores ao inquérito",
  "compras-pela-internet": "Percentagem das pessoas dos 16 aos 74 anos que compraram bens ou serviços pela internet nos 12 meses anteriores ao inquérito",
  "competencias-digitais": "Percentagem das pessoas dos 16 aos 74 anos com competências digitais pelo menos básicas",
  "inteligencia-artificial-nas-empresas": "Percentagem das empresas com 10 ou mais pessoas ao serviço que usam pelo menos uma tecnologia de inteligência artificial",

  // Energia e ambiente
  "energia-renovavel": "Percentagem do consumo final bruto de energia que provém de fontes renováveis",
  "eletricidade-renovavel": "Percentagem da produção líquida de eletricidade obtida de fontes renováveis",
  "dependencia-energetica": "Importações líquidas de energia em percentagem da energia bruta disponível no país",
  reciclagem: "Percentagem dos resíduos urbanos que é reciclada, incluindo a compostagem",
  "pressao-sobre-a-agua": "Água doce consumida (captada menos a devolvida ao ambiente) em percentagem dos recursos renováveis de água doce",
  "carros-eletricos": "Percentagem dos automóveis de passageiros novos que não emitem gases pelo escape (elétricos a bateria ou a hidrogénio)",
};
