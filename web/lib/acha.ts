/**
 * O banco de perguntas do «Acha que sabe?»: só valores oficiais que o site já tem, lidos ao compilar (mudam sozinhos quando sai um
 * valor novo). De cada vez que a página abre, o jogo tira dez à sorte, de feitios diferentes; nas de pôr por ordem e nos duelos, os
 * países e os concelhos também se tiram à sorte. Os limites de cada régua são fixos e não dependem da resposta, para não a denunciar.
 */
import "server-only";

import type { PAno, PDuelo, Pergunta, POrdem } from "./achaTipos";
import { lerMapa, lerSerie, type Ficheiro } from "./dados";
import { numero } from "./formato";
import type { FormaH } from "./historias";
import { dadosMundo } from "./mundo";
import { PAISES_UE } from "./paisesUE";
import { periodoLongo } from "./periodos";
import { concelhos } from "./territorio";
import type { Frequencia } from "./tipos";

const NB = " ", ano = (p: string) => Number(p.slice(0, 4)), href = (f: Ficheiro) => (f.slug ? `/indicadores/${f.slug}` : "/indicadores"), maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** «em outubro de 2026», «no 2.º trimestre de 2026»; e «de», «do». */
const em = (q: string) => (/^\d\.º|^ano letivo/.test(q) ? `no ${q}` : `em ${q}`), de = (q: string) => (/^\d\.º|^ano letivo/.test(q) ? `do ${q}` : `de ${q}`);
const semZeros = (v: number, casas: number) => (Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 100 ? Math.min(casas, 1) : Math.min(casas, 2));
const comS = (v: number, casas: number, s: string) => `${numero(v, casas)}${s ? NB + s : ""}`;
function ler(id: string) {
  const f = lerSerie(`pt.${id}`);
  if (!f) return null;
  const obs = f.observacoes.filter((o): o is typeof o & { valor: number } => o.valor !== null);
  return obs.length ? { f, obs, u: obs[obs.length - 1], quando: (p: string) => periodoLongo(p, f.frequencia as Frequencia) } : null;
}

/* [série, pergunta, ajuda, sufixo, casas, mínimo, máximo, passo] */
const REGUAS: [string, string, string, string, number, number, number, number][] = [
  ["emprego.desemprego.taxa", "Qual é a taxa de desemprego?", "Desempregados em percentagem da população ativa.", "%", 1, 0, 25, 0.1],
  ["precos.ipc.homologa", "Qual foi a subida dos preços no último ano?", "A inflação: a variação dos preços face ao mesmo mês do ano anterior.", "%", 1, -2, 12, 0.1],
  ["rendimentos.remuneracao-media", "Qual é o salário médio bruto por mês?", "A remuneração bruta total mensal média por trabalhador por conta de outrem.", "€", 0, 500, 4000, 10],
  ["rendimentos.salario-liquido", "Qual é o salário líquido médio dos trabalhadores por conta de outrem?", "Valor mensal, depois de impostos e contribuições.", "€", 0, 400, 3000, 10],
  ["financas.divida-pib", "Qual é a dívida pública, em percentagem do PIB?", "O PIB é o valor de tudo o que o país produz num ano.", "%", 1, 0, 250, 0.5],
  ["populacao.idade-mediana", "Qual é a idade mediana da população?", "Metade dos residentes é mais nova e metade é mais velha.", "anos", 1, 25, 60, 0.1],
  ["populacao.fecundidade", "Quantos filhos tem, em média, cada mulher?", "Para substituir as gerações são necessários cerca de 2,1.", "filhos", 2, 0, 4, 0.01],
  ["ambiente.area-ardida", "Qual foi a área ardida nos incêndios do último ano?", "No continente, em milhares de hectares. Mil hectares são 10 km².", "mil ha", 0, 0, 800, 5],
  ["populacao.idade-mae-primeiro-filho", "Com que idade têm as mulheres, em média, o primeiro filho?", "A idade média da mãe ao nascimento do primeiro filho.", "anos", 1, 18, 42, 0.1],
  ["populacao.esperanca-vida-65", "Quantos anos mais vive, em média, uma pessoa com 65 anos?", "A esperança de vida aos 65 anos.", "anos", 1, 5, 40, 0.1],
  ["habitacao.vendas-m2", "Qual é o preço mediano de venda do metro quadrado de habitação?", "A mediana das casas vendidas nos últimos 12 meses, em todo o país.", "€", 0, 300, 6000, 20],
  ["habitacao.rendas.novos-contratos", "Qual é a renda mediana por metro quadrado nos novos contratos?", "Valor mensal.", "€", 2, 1, 25, 0.05],
  ["habitacao.prestacao", "Qual é a prestação média do crédito à habitação?", "Por mês, em todos os créditos à habitação em curso.", "€", 0, 50, 1200, 5],
  ["habitacao.transacoes", "Quantas casas se venderam no último trimestre com dados?", "Casas novas e usadas compradas por famílias e empresas.", "casas", 0, 5000, 90000, 250],
  ["transportes.automoveis", "Quantos carros há por cada mil habitantes?", "Automóveis ligeiros de passageiros registados.", "carros", 0, 100, 1000, 5],
  ["transportes.idade-carros", "Que idade tem, em média, um carro em Portugal?", "Automóveis em circulação que foram à inspeção.", "anos", 1, 3, 25, 0.1],
  ["transportes.mortes-estrada", "Quantas pessoas morrem na estrada por cada milhão de habitantes?", "Num ano, no local ou nos 30 dias seguintes ao acidente.", "pessoas", 0, 0, 250, 1],
  ["saude.sem-medico-familia", "Quantas pessoas não têm médico de família?", "Utentes inscritos nos centros de saúde do Continente.", "pessoas", 0, 0, 4000000, 10000],
  ["saude.espera-cirurgia", "Quantas pessoas esperam por uma cirurgia no SNS?", "A lista de espera dos hospitais públicos do Continente.", "pessoas", 0, 0, 900000, 2500],
  ["saude.partos", "Quantos partos fizeram os hospitais do SNS no último ano?", "Hospitais públicos do Continente.", "partos", 0, 10000, 200000, 500],
  ["justica.reclusos", "Quantas pessoas estão presas em Portugal?", "Reclusos no fim do ano, em milhares.", "mil", 1, 1, 40, 0.1],
  ["justica.duracao-processos-civeis", "Qual é a duração média de um processo cível nos tribunais?", "A duração média dos processos terminados na primeira instância.", "meses", 0, 1, 80, 1],
  ["seguranca.bombeiros", "Quantos bombeiros há em Portugal?", "Voluntários e profissionais dos corpos de bombeiros.", "bombeiros", 0, 5000, 100000, 250],
  ["cultura.preco-bilhetes", "Quanto custa, em média, um bilhete para um espetáculo ao vivo?", "Receitas de bilheteira divididas pelos bilhetes vendidos.", "€", 1, 2, 80, 0.5],
  ["cultura.espetadores-cinema", "Quantos bilhetes de cinema se venderam no último ano?", "Em milhões de bilhetes.", "milhões", 1, 0, 50, 0.1],
  ["transportes.autoestradas", "Quantos quilómetros de autoestrada tem o país?", "A rede toda, com e sem portagem.", "km", 0, 200, 8000, 20],
  ["populacao.divorcio", "Quantos divórcios há por ano por cada mil habitantes?", "A taxa bruta de divórcio.", "por mil", 1, 0, 6, 0.1],
  ["economia.turismo-estada", "Quantas noites fica cada hóspede, em média?", "Nos alojamentos turísticos.", "noites", 1, 1, 10, 0.1],
  ["protecao-social.pensao-media", "Quanto recebe por ano, em média, um pensionista da Segurança Social?", "O valor médio das pensões, por ano.", "€", 0, 2000, 25000, 50],
  ["economia.receitas-turismo", "Quanto gastam os visitantes estrangeiros em Portugal num mês?", "As receitas do turismo no último mês com dados, corrigidas de sazonalidade.", "milhões de €", 0, 200, 8000, 25],
  ["justica.homicidios", "Quantos homicídios há por ano por cada milhão de habitantes?", "Homicídios voluntários consumados registados pelas polícias.", "por milhão", 1, 0, 40, 0.1],
  ["emprego.horas-trabalhadas", "Quantas horas trabalha por semana, em média, uma pessoa empregada?", "As horas habituais no emprego principal, em média.", "horas", 1, 25, 50, 0.1],
];

/* [série, pergunta, forma] : percentagens, para pintar em cem */
const GENTE: [string, string, FormaH][] = [
  ["populacao.fora-casamento", "Em cada 100 bebés, quantos nascem de pais que não são casados?", "bebe"],
  ["energia.eletricidade-renovavel", "De cada 100 unidades de eletricidade produzidas em Portugal, quantas têm origem renovável?", "ponto"],
  ["populacao.casamentos-catolicos", "Em cada 100 casamentos, quantos são católicos?", "aliancas"],
  ["educacao.superior-25-34", "De cada 100 pessoas dos 25 aos 34 anos, quantas têm um curso superior?", "pessoa"],
  ["habitacao.jovens-casa-dos-pais", "De cada 100 pessoas dos 25 aos 34 anos, quantas vivem com os pais?", "pessoa"],
  ["habitacao.casa-propria", "Em cada 100 pessoas, quantas vivem em casa própria?", "casa"],
  ["educacao.professores-50-anos", "De cada 100 professores do 1.º e do 2.º ciclo, quantos têm 50 ou mais anos?", "pessoa"],
  ["transportes.carros-emissoes-nulas", "Em cada 100 carros novos, quantos são totalmente elétricos?", "carro"],
  ["rendimentos.pobreza", "Em cada 100 pessoas, quantas estão em risco de pobreza?", "pessoa"],
  ["emprego.teletrabalho", "Em cada 100 pessoas com emprego, quantas trabalham habitualmente a partir de casa?", "pessoa"],
  ["populacao.idosos", "Em cada 100 residentes, quantos têm 65 ou mais anos?", "pessoa"],
  ["habitacao.casa-fria", "Em cada 100 pessoas, quantas não conseguem manter a casa aquecida?", "casa"],
  ["ambiente.reciclagem", "De cada 100 kg de resíduos urbanos, quantos são reciclados?", "ponto"],
  ["emprego.desemprego-jovem", "De cada 100 jovens que trabalham ou procuram trabalho, quantos estão sem emprego?", "pessoa"],
  ["saude.genericos", "Em cada 100 embalagens de medicamentos vendidas nas farmácias, quantas são de genéricos?", "ponto"],
  ["economia.turismo-nao-residentes", "Em cada 100 hóspedes dos hotéis, quantos residem no estrangeiro?", "pessoa"],
  ["energia.dependencia", "De cada 100 unidades de energia consumidas no país, quantas são importadas?", "ponto"],
  ["educacao.secundario-25-64", "De cada 100 adultos dos 25 aos 64 anos, quantos têm pelo menos o 12.º ano?", "pessoa"],
  ["saude.doenca-prolongada", "Em cada 100 pessoas, quantas dizem ter uma doença prolongada?", "pessoa"],
  ["rendimentos.trabalhadores-pobres", "Em cada 100 pessoas com emprego, quantas são pobres?", "pessoa"],
  ["digital.internet-em-casa", "Em cada 100 casas, quantas têm internet?", "casa"],
  ["emprego.contratos-temporarios", "Em cada 100 trabalhadores por conta de outrem, quantos têm contrato a prazo?", "pessoa"],
  ["economia.exportacoes-espanha", "De cada 100 € de bens que Portugal exporta, quantos vão para Espanha?", "ponto"],
];

/* [série, o que se desenha, sufixo, casas, quantos anos esconder] */
const LINHAS: [string, string, string, number, number][] = [
  ["populacao.estrangeiros", "Quantos estrangeiros vivem em Portugal?", "mil", 0, 11],
  ["educacao.abandono-precoce", "Que percentagem de jovens abandona a escola antes do 12.º ano?", "%", 1, 16],
  ["cultura.espetadores-cinema", "Quantos bilhetes de cinema se vendem por ano?", "milhões", 1, 26],
  ["populacao.fecundidade", "Quantos filhos tem cada mulher?", "", 2, 25],
  ["transportes.autoestradas", "Quantos quilómetros de autoestrada há?", "km", 0, 27],
  ["ambiente.area-ardida", "Quantos hectares ardem por ano?", "mil ha", 0, 10],
  ["populacao.idade-primeiro-casamento", "Com que idade casam as mulheres pela primeira vez?", "anos", 1, 25],
  ["cultura.visitantes-museus", "Quantas visitas recebem os museus por ano?", "milhões", 1, 22],
  ["rendimentos.poupanca", "Que percentagem do rendimento poupam as famílias?", "%", 1, 25],
  ["transportes.mortes-estrada", "Quantas pessoas morrem na estrada por milhão de habitantes?", "", 0, 13],
  ["habitacao.casa-fria", "Que percentagem de pessoas não consegue manter a casa aquecida?", "%", 1, 11],
  ["populacao.saldo-migratorio", "Qual é o saldo entre imigrantes e emigrantes?", "pessoas", 0, 12],
  ["populacao.imigrantes", "Quantos imigrantes chegam a Portugal por ano?", "pessoas", 0, 9],
  ["educacao.superior-25-34", "Que percentagem de pessoas dos 25 aos 34 anos tem curso superior?", "%", 1, 16],
  ["agricultura.producao-azeite", "Quanto azeite se produz por ano?", "milhões hl", 2, 14],
  ["populacao.nupcialidade", "Quantos casamentos há por mil habitantes?", "", 1, 25],
];

/* [série, máximo ou mínimo, pergunta, o que dizer do valor, desde] */
const ANOS: [string, "max" | "min", string, (v: string) => string, number?][] = [
  ["cultura.espetadores-cinema", "max", "Em que ano se venderam mais bilhetes de cinema?", (v) => `Venderam-se ${v} de bilhetes.`],
  ["populacao.divorcio", "max", "Em que ano houve mais divórcios por habitante?", (v) => `Foram ${v} por cada mil habitantes.`],
  ["ambiente.area-ardida", "max", "Em que ano arderam mais hectares?", (v) => `Arderam ${v}.`],
  ["populacao.nupcialidade", "max", "Desde 1970, em que ano houve mais casamentos por habitante?", (v) => `Foram ${v} casamentos por cada mil habitantes.`],
  ["rendimentos.poupanca", "max", "Em que ano pouparam mais as famílias, em percentagem do rendimento?", (v) => `A taxa de poupança foi de ${v} do rendimento.`],
  ["populacao.saldo-migratorio", "min", "Desde 1991, em que ano foi mais negativo o saldo migratório?", (v) => `Saíram mais ${v.replace("−", "")} do que as que entraram.`],
  ["populacao.imigrantes", "max", "Desde 2008, em que ano chegaram mais pessoas para viver em Portugal?", (v) => `Chegaram ${v}.`],
  ["financas.saldo-pib", "min", "Em que ano foi maior o défice do Estado, em percentagem do PIB?", (v) => `O saldo foi de ${v} do PIB.`],
  ["emprego.desemprego.taxa", "max", "Em que ano chegou o desemprego ao valor mais alto?", (v) => `Chegou a ${v} da população ativa.`],
  ["precos.ipc.homologa", "max", "Desde 1997, em que ano chegou a inflação ao valor mais alto?", (v) => `Chegou a ${v}.`],
  ["financas.juro-ot-10a", "max", "Desde 1995, em que ano pagou o Estado o juro mais alto a dez anos?", (v) => `Chegou a ${v}.`, 1995],
  ["cultura.espetadores-teatro", "min", "Desde 1950, em que ano teve o teatro menos público?", (v) => `Foram ${v} de espetadores.`],
  ["habitacao.fogos-concluidos", "min", "Desde 2004, em que ano houve o trimestre com menos casas concluídas?", (v) => `Foram concluídas ${v}.`],
  ["ambiente.incendios-rurais", "max", "Desde 2001, em que ano houve mais incêndios?", (v) => `Foram ${v}.`],
  ["saude.mortalidade-infantil", "min", "Em que ano morreram menos bebés por cada mil que nasceram?", (v) => `Foram ${v} por mil.`],
  ["populacao.fecundidade", "min", "Desde 1971, em que ano teve cada mulher menos filhos?", (v) => `Foram ${v} filhos por mulher.`],
  ["transportes.rede-ferroviaria", "min", "Desde 1970, quando ficou mais curta a rede de comboios?", (v) => `A rede tinha ${v}.`],
  ["agricultura.capturas-pescado", "max", "Desde 1969, em que ano foi maior a quantidade de pescado?", (v) => `Foram ${v}.`],
];

/* Séries anuais para reconhecer pela forma: [série, nome a dizer] */
const FORMAS: [string, string][] = [
  ["educacao.abandono-precoce", "o abandono escolar"], ["populacao.idade-mediana", "a idade mediana"], ["populacao.divorcio", "os divórcios"], ["populacao.nupcialidade", "os casamentos"], ["populacao.fecundidade", "os filhos por mulher"], ["saude.mortalidade-infantil", "a mortalidade infantil"], ["cultura.espetadores-cinema", "os bilhetes de cinema"], ["cultura.espetadores-teatro", "o público do teatro"], ["cultura.visitantes-museus", "as visitas a museus"], ["rendimentos.poupanca", "a poupança das famílias"], ["transportes.autoestradas", "os quilómetros de autoestrada"], ["transportes.rede-ferroviaria", "os quilómetros de linha de comboio"], ["saude.medicos-inscritos", "os médicos por habitante"], ["populacao.saldo-natural", "os nascimentos menos as mortes"], ["populacao.saldo-migratorio", "o saldo migratório"], ["ambiente.residuos-urbanos", "o lixo por habitante"], ["ambiente.emissoes-gee", "as emissões por habitante"], ["energia.dependencia", "a dependência energética"], ["financas.saldo-pib", "o saldo das contas do Estado"], ["rendimentos.salario-real", "o salário ajustado à inflação"], ["rendimentos.pobreza", "o risco de pobreza"], ["economia.investimento-pib", "o investimento em percentagem do PIB"], ["economia.peso-industria", "o peso da indústria"], ["agricultura.capturas-pescado", "o peixe pescado"], ["agricultura.producao-azeite", "a produção de azeite"], ["agricultura.emprego", "o emprego na agricultura"], ["justica.reclusos", "o número de presos"], ["protecao-social.subsidio-desemprego", "os beneficiários do subsídio de desemprego"], ["educacao.diplomados", "os diplomados do superior"], ["educacao.superior-25-34", "os jovens com curso superior"], ["emprego.horas-trabalhadas", "as horas de trabalho por semana"], ["populacao.casamentos-catolicos", "os casamentos católicos"], ["protecao-social.despesa", "a despesa com proteção social"],
];

/* Indicadores europeus: [série, pergunta para ordenar, pergunta do duelo, sufixo, casas, em cima, em baixo] */
const EUROPA: [string, string, string, string, number, string, string][] = [
  ["europa.salario-tempo-inteiro", "Onde são mais altos os salários?", "Em que país são mais altos os salários?", "€ por ano", 0, "Mais alto", "Mais baixo"],
  ["europa.nivel-precos", "Onde são mais altos os preços?", "Onde são mais altos os preços?", "(UE = 100)", 0, "Mais caro", "Mais barato"],
  ["energia.renovaveis", "Quem usa mais energia renovável?", "Quem usa mais energia renovável?", "%", 1, "Mais", "Menos"],
  ["ambiente.reciclagem", "Quem recicla mais?", "Quem recicla mais?", "%", 1, "Mais", "Menos"],
  ["habitacao.idade-saida-casa-pais", "Onde saem os jovens mais tarde de casa dos pais?", "Onde saem os jovens mais tarde de casa dos pais?", "anos", 1, "Mais tarde", "Mais cedo"],
  ["populacao.esperanca-vida", "Onde é maior a esperança de vida?", "Onde é maior a esperança de vida?", "anos", 1, "Mais anos", "Menos anos"],
  ["emprego.horas-trabalhadas", "Onde se trabalha mais horas por semana?", "Onde se trabalha mais horas?", "horas", 1, "Mais horas", "Menos horas"],
  ["rendimentos.gini", "Onde são mais desiguais os rendimentos?", "Onde há mais desigualdade?", "", 1, "Mais desigual", "Mais igual"],
  ["habitacao.casa-propria", "Onde há mais pessoas em casa própria?", "Onde há mais pessoas em casa própria?", "%", 1, "Mais", "Menos"],
  ["habitacao.casa-fria", "Onde há mais pessoas sem capacidade para aquecer a casa?", "Onde há mais pessoas sem capacidade para aquecer a casa?", "%", 1, "Mais", "Menos"],
  ["justica.policias", "Onde há mais polícias por habitante?", "Quem tem mais polícias por habitante?", "por 100 mil", 0, "Mais", "Menos"],
  ["transportes.mortes-estrada", "Onde há mais mortes na estrada por habitante?", "Onde há mais mortes na estrada por habitante?", "por milhão", 0, "Mais", "Menos"],
  ["transportes.automoveis", "Onde há mais carros por habitante?", "Onde há mais carros por habitante?", "por mil", 0, "Mais", "Menos"],
  ["saude.alcool-diario", "Onde há mais pessoas a consumir álcool todos os dias?", "Onde há mais pessoas a consumir álcool todos os dias?", "%", 1, "Mais", "Menos"],
  ["emprego.teletrabalho", "Onde se trabalha mais a partir de casa?", "Onde há mais teletrabalho?", "%", 1, "Mais", "Menos"],
  ["educacao.superior-25-34", "Onde há mais jovens com curso superior?", "Onde há mais jovens com curso superior?", "%", 1, "Mais", "Menos"],
  ["europa.satisfacao-vida", "Onde estão as pessoas mais satisfeitas com a vida?", "Onde há mais satisfação com a vida?", "em 10", 1, "Mais", "Menos"],
  ["energia.gasolina", "Onde é mais cara a gasolina?", "Onde é mais cara a gasolina?", "€", 2, "Mais cara", "Mais barata"],
  ["populacao.idade-mediana", "Que países têm a população mais velha?", "Que país tem a população mais envelhecida?", "anos", 1, "Mais velho", "Mais novo"],
  ["europa.pib-per-capita-ppc", "Que países são mais ricos por habitante?", "Que país é mais rico por habitante?", "(UE = 100)", 0, "Mais rico", "Menos rico"],
  ["financas.carga-fiscal", "Onde pesam mais os impostos e as contribuições?", "Onde pesam mais os impostos?", "% do PIB", 1, "Mais", "Menos"],
  ["ambiente.emissoes-gee", "Quem emite mais gases com efeito de estufa por habitante?", "Quem emite mais por habitante?", "t", 1, "Mais", "Menos"],
  ["saude.medicos", "Onde há mais médicos por habitante?", "Onde há mais médicos por habitante?", "por 100 mil", 0, "Mais", "Menos"],
  ["rendimentos.trabalhadores-pobres", "Onde há mais trabalhadores pobres?", "Onde há mais trabalhadores pobres?", "%", 1, "Mais", "Menos"],
];

/** Concelhos que quase toda a gente conhece, para os duelos terem graça. */
const CONHECIDOS = new Set("Lisboa|Porto|Braga|Coimbra|Aveiro|Faro|Évora|Beja|Setúbal|Leiria|Viseu|Guarda|Bragança|Vila Real|Viana do Castelo|Castelo Branco|Portalegre|Santarém|Sintra|Cascais|Oeiras|Almada|Vila Nova de Gaia|Matosinhos|Guimarães|Funchal|Ponta Delgada|Albufeira|Loulé|Portimão|Figueira da Foz|Óbidos|Nazaré|Barcelos|Covilhã|Chaves|Elvas|Sines|Fátima|Tomar|Caldas da Rainha|Lagos|Tavira|Odemira|Angra do Heroísmo|Amadora|Loures|Barreiro|Montijo|Póvoa de Varzim".split("|"));
/* Por concelho: [mapa, pergunta do duelo, pergunta do mapa (o primeiro), sufixo, casas, o contrário também dá pergunta de mapa] */
const LUGARES: [string, string, string, string, number, string?][] = [
  ["habitacao.vendas-m2", "Onde é mais caro comprar casa?", "Em que concelho é mais caro o metro quadrado de casa?", "€ por m²", 0, "Em que concelho é mais barato o metro quadrado de casa?"],
  ["rendimentos.ganho-medio", "Onde são mais altos os salários?", "Em que concelho são mais altos os salários dos trabalhadores?", "€ por mês", 0, "Em que concelho são mais baixos os salários dos trabalhadores?"],
  ["populacao.envelhecimento", "Onde há mais idosos por cada jovem?", "Qual é o concelho mais envelhecido do país?", "idosos por 100 jovens", 0, "Qual é o concelho menos envelhecido do país?"],
  ["saude.medicos", "Onde há mais médicos por habitante?", "Em que concelho há mais médicos por habitante?", "por mil habitantes", 1],
  ["economia.turismo", "Onde há mais dormidas de turistas por habitante?", "Que concelho tem mais dormidas de turistas por habitante?", "por 100 habitantes", 0],
  ["protecao-social.rsi", "Onde há mais beneficiários do rendimento social de inserção?", "Em que concelho há mais beneficiários do RSI por habitante?", "por mil habitantes", 1],
  ["populacao.natalidade-taxa", "Onde nascem mais bebés por habitante?", "Em que concelho nascem mais bebés por habitante?", "por mil habitantes", 1, "Em que concelho nascem menos bebés por habitante?"],
  ["ambiente.residuos-urbanos", "Onde se produzem mais resíduos por habitante?", "Em que concelho se produzem mais resíduos por habitante?", "kg por ano", 0],
  ["energia.consumo-domestico-eletricidade", "Onde é maior o consumo doméstico de eletricidade?", "Em que concelho é maior o consumo doméstico de eletricidade?", "kWh por habitante", 0],
  ["economia.exportacoes-bens", "Que concelho exporta mais?", "Que concelho exporta mais?", "milhões de € no mês", 0],
  ["educacao.alunos-nao-superior", "Onde há mais alunos?", "", "alunos", 0],
  ["transportes.acidentes-vitimas", "Onde houve mais acidentes com vítimas?", "", "acidentes", 0],
  ["financas.camaras-receitas-habitante", "Que câmara tem mais receita por habitante?", "Que câmara tem mais receita por habitante?", "€", 0],
  ["rendimentos.trabalhadores-ensino-superior", "Onde há mais trabalhadores com curso superior?", "Em que concelho há mais trabalhadores com curso superior?", "%", 1],
  ["habitacao.rendas.novos-contratos", "Onde é mais cara a renda?", "", "€ por m²", 2],
  ["populacao.casamentos-catolicos", "Onde há mais casamentos católicos?", "", "%", 0],
  ["cultura.visitantes-museus", "Onde há mais visitas a museus por habitante?", "Que concelho tem mais visitas a museus por habitante?", "por habitante", 1],
  ["populacao.saldo-migratorio", "", "Que concelho cresceu mais com a imigração?", "% da população", 2],
  ["seguranca.bombeiros", "Onde há mais bombeiros?", "", "bombeiros", 0],
  ["protecao-social.pensao-media", "Onde são mais altas as pensões?", "Em que concelho são mais altas as pensões?", "€ por ano", 0],
];

/* A população de Portugal ao lado da de outro país (Banco Mundial) */
const MUNDO: [string, string, string][] = [["ES", "Espanha", "de Espanha"], ["FR", "França", "de França"], ["BE", "Bélgica", "da Bélgica"], ["AO", "Angola", "de Angola"], ["CH", "Suíça", "da Suíça"], ["GR", "Grécia", "da Grécia"], ["NL", "Países Baixos", "dos Países Baixos"], ["MA", "Marrocos", "de Marrocos"]];
/* O mesmo indicador em dois anos: [série, o que é, ano, sufixo, casas] */
const TEMPOS: [string, string, number, string, number][] = [
  ["populacao.estrangeiros", "os estrangeiros a viver em Portugal", 2015, "mil", 0], ["emprego.salario-minimo", "o salário mínimo", 2006, "€", 0], ["transportes.autoestradas", "a rede de autoestradas", 1995, "km", 0], ["cultura.visitantes-museus", "as visitas a museus", 2000, "milhões", 1], ["energia.potencia-renovavel", "a potência renovável instalada", 2005, "MW", 0], ["habitacao.avaliacao-bancaria", "o valor do metro quadrado das casas", 2015, "€", 0], ["agricultura.emprego", "o emprego na agricultura", 1995, "mil", 0], ["saude.medicos-inscritos", "os médicos por 100 mil habitantes", 1985, "", 0], ["cultura.espetadores-cinema", "os bilhetes de cinema", 1976, "milhões", 1], ["agricultura.capturas-pescado", "o peixe pescado", 1986, "mil t", 0], ["justica.reclusos", "o número de presos", 1995, "mil", 1], ["populacao.imigrantes", "o número de imigrantes num ano", 2016, "", 0], ["agricultura.producao-azeite", "a produção de azeite", 2000, "milhões hl", 2], ["transportes.automoveis", "o número de carros por mil habitantes", 1990, "", 0],
];

let cache: Promise<Pergunta[]> | null = null;
export const perguntas = (): Promise<Pergunta[]> => (cache ??= fazer());

async function fazer(): Promise<Pergunta[]> {
  const out: Pergunta[] = [];
  for (const [id, pergunta, ajuda, sufixo, casas, min, max, passo] of REGUAS) {
    const s = ler(id); if (!s) continue;
    const v = s.u.valor * (id === "justica.homicidios" ? 10 : 1);
    out.push({ tipo: "regua", id: `r-${id}`, pergunta, ajuda, sufixo, casas, min: Math.min(min, Math.floor(v)), max: Math.max(max, Math.ceil(v)), passo, valor: v, href: href(s.f), fonte: s.f.fonte.entidade, contexto: `${maiuscula(s.quando(s.u.periodo))}: ${comS(v, casas, sufixo)}.` });
  }
  for (const [id, pergunta, forma] of GENTE) {
    const s = ler(id); if (!s) continue;
    const p = s.obs[Math.max(0, s.obs.length - (s.f.frequencia === "mensal" ? 121 : s.f.frequencia === "trimestral" ? 41 : 11))];
    out.push({ tipo: "gente", id: `g-${id}`, pergunta, forma, valor: s.u.valor, casas: 1, href: href(s.f), fonte: s.f.fonte.entidade, contexto: `${maiuscula(em(s.quando(s.u.periodo)))}, ${numero(s.u.valor, 1)}${NB}%.${p !== s.u && ano(p.periodo) < ano(s.u.periodo) ? ` ${maiuscula(em(s.quando(p.periodo)))}, eram ${numero(p.valor, 1)}${NB}%.` : ""}` });
  }
  for (const [id, pergunta, sufixo, casas, esconder] of LINHAS) {
    const s = ler(id); if (!s || s.f.frequencia !== "anual" || s.obs.length < 14) continue;
    const pontos = s.obs.map((o) => [ano(o.periodo), o.valor] as [number, number]), fim = pontos[pontos.length - 1], corte = [...pontos].reverse().find(([a]) => a <= fim[0] - esconder)?.[0] ?? pontos[0][0], c = pontos.find(([a]) => a === corte)!, topo = Math.max(...pontos.map((p) => p[1])) * 1.18, pot = 10 ** Math.floor(Math.log10(topo / 4)), passo = [1, 1.5, 2, 2.5, 3, 4, 5, 10].map((m) => m * pot).find((x) => x >= topo / 4) ?? 10 * pot;
    if (pontos.some((p) => p[1] < 0) || pontos.filter(([a]) => a <= corte).length < 3) continue;
    out.push({ tipo: "linha", id: `l-${id}`, pergunta: `${pergunta} Desenhe o que aconteceu depois de ${corte}.`, sufixo, casas, pontos, corte, max: passo * 4, href: href(s.f), fonte: s.f.fonte.entidade, contexto: `De ${comS(c[1], casas, sufixo)} em ${corte} para ${comS(fim[1], casas, sufixo)} em ${fim[0]}.` });
  }
  for (const [id, lado, pergunta, dizer, desde] of ANOS) {
    const s = ler(id); if (!s) continue;
    const obs = desde ? s.obs.filter((o) => ano(o.periodo) >= desde) : s.obs, m = obs.reduce((a, b) => ((lado === "max" ? b.valor > a.valor : b.valor < a.valor) ? b : a)), un = s.f.unidade.replace("% da população ativa", "%").replace(/^% .*/, "%").replace(/ de (espetadores|visitantes|pessoas)$/, "").replace(/^por mil.*/, "").replace("filhos por mulher", "").trim();
    out.push({ tipo: "ano", id: `a-${id}-${lado}`, pergunta, min: ano(obs[0].periodo), max: ano(obs[obs.length - 1].periodo), valor: ano(m.periodo), href: href(s.f), fonte: s.f.fonte.entidade, contexto: `Foi ${em(s.quando(m.periodo))}. ${dizer(comS(m.valor, semZeros(m.valor, s.f.casas ?? 1), un))}` } satisfies PAno);
  }
  for (const [id, nome] of FORMAS) {
    const s = ler(id); if (!s || s.f.frequencia !== "anual") continue;
    const pontos = s.obs.filter((o) => ano(o.periodo) >= 1995).map((o) => [ano(o.periodo), Number(o.valor.toPrecision(4))] as [number, number]);
    if (pontos.length < 15 || pontos[0][0] > 2001) continue;
    out.push({ tipo: "linhas", id: `f-${id}`, pergunta: `Uma destas linhas mostra ${nome}, desde ${pontos[0][0]}. Qual?`, nome: maiuscula(nome.replace(/^(o|a|os|as) /, "")), pontos, href: href(s.f), fonte: s.f.fonte.entidade, contexto: `${maiuscula(nome)}: ${comS(pontos[0][1], semZeros(pontos[0][1], s.f.casas ?? 1), s.f.unidade)} em ${pontos[0][0]} e ${comS(s.u.valor, semZeros(s.u.valor, s.f.casas ?? 1), s.f.unidade)} em ${ano(s.u.periodo)}.` });
  }
  for (const [id, ordenar, duelo, sufixo, casas, topo, fundo] of EUROPA) {
    const pt = ler(id); if (!pt) continue;
    const paises = PAISES_UE.map((p) => ({ p, s: p.codigo === "PT" ? pt : ler(`${id}.${p.codigo.toLowerCase()}`) })), conta = new Map<string, number>();
    for (const x of paises) for (const o of x.s?.obs ?? []) conta.set(o.periodo, (conta.get(o.periodo) ?? 0) + 1);
    // O período mais recente em que há valor para Portugal e para pelo menos 20 países
    const quando = [...conta].filter(([q, k]) => k >= 20 && pt.obs.some((o) => o.periodo === q)).map(([q]) => q).sort().pop(); if (!quando) continue;
    const itens = paises.flatMap(({ p, s }) => { const o = s?.obs.find((z) => z.periodo === quando); return o ? [[p.nome, Number(o.valor.toPrecision(6))] as [string, number]] : []; });
    const lugar = 1 + itens.filter((i) => i[1] > itens.find((z) => z[0] === "Portugal")![1]).length, comum = { href: href(pt.f), fonte: pt.f.fonte.entidade, sufixo, casas, itens, contexto: `Dados ${de(pt.quando(quando))}. Entre os ${itens.length} países da UE com valor, Portugal está em ${lugar}.º lugar, a contar do mais alto.` };
    out.push({ tipo: "ordem", id: `o-${id}`, pergunta: ordenar, ajuda: "Arraste os países até ficarem por ordem.", topo, fundo, ...comum } satisfies POrdem);
    out.push({ tipo: "duelo", id: `d-${id}`, pergunta: duelo, ajuda: "Cinco duelos entre países. Toque no que considera ter o valor mais alto.", ...comum } satisfies PDuelo);
  }
  const nomes = new Map((await concelhos()).map((c) => [c.codigo, c.nome]));
  for (const [id, duelo, mapa, sufixo, casas, contrario] of LUGARES) {
    const m = lerMapa(`pt.${id}`), f = lerSerie(`pt.${id}`); if (!m || !f || m.nivel !== "concelho") continue;
    const quando = m.periodos[m.periodos.length - 1], v = Object.entries(m.valores[quando]).filter((x): x is [string, number] => x[1] !== null && nomes.has(x[0])).sort((a, b) => b[1] - a[1]), p = periodoLongo(quando, m.frequencia as Frequencia), base = { href: `${href(f)}#concelhos`, fonte: f.fonte.entidade, sufixo, casas };
    if (duelo) out.push({ tipo: "duelo", id: `dc-${id}`, pergunta: duelo, ajuda: "Cinco duelos entre concelhos. Toque no que considera ter o valor mais alto.", itens: v.filter(([c]) => CONHECIDOS.has(nomes.get(c)!)).map(([c, x]) => [nomes.get(c)!, Number(x.toPrecision(6))]), contexto: `Dados ${de(p)}. Entre todos os concelhos, o primeiro é ${nomes.get(v[0][0])}: ${comS(v[0][1], casas, sufixo)}.`, ...base });
    for (const [perg, l, k] of [[mapa, v, "mais"], [contrario ?? "", [...v].reverse(), "menos"]] as const) if (perg) out.push({ tipo: "mapa", id: `m-${id}-${k}`, pergunta: perg, ajuda: "Toque no mapa. Pode aproximar.", ordem: l.map((x) => x[0]), valores: l.map((x) => Number(x[1].toPrecision(6))), contexto: `Dados ${de(p)}. Os primeiros são ${l.slice(0, 3).map(([c]) => nomes.get(c)).join(", ").replace(/, ([^,]*)$/, " e $1")}.`, ...base });
  }
  const mundo = dadosMundo();
  const pop = mundo?.indicadores.find((x) => x.id === "SP.POP.TOTL"), eu = pop?.ultimos.PT, milhoes = (v: number) => comS(v / 1e6, 1, "milhões");
  for (const [iso, pais, de] of MUNDO) {
    const o = pop?.ultimos[iso]; if (!eu || !o) continue;
    out.push({ tipo: "tamanho", id: `t-pop-${iso}`, pergunta: `Se este círculo é a população ${de}, de que tamanho é a de Portugal?`, ajuda: "Arraste o círculo de Portugal até ficar com a área certa.", sufixo: "milhões", casas: 1, ref: [pais, o[1] / 1e6], alvo: ["Portugal", eu[1] / 1e6], href: "/mundo", fonte: "Banco Mundial", contexto: `${pais}: ${milhoes(o[1])} de pessoas (${o[0]}). Portugal: ${milhoes(eu[1])} (${eu[0]}).` });
  }
  for (const [id, coisa, a, sufixo, casas] of TEMPOS) {
    const s = ler(id), o = s?.obs.find((x) => ano(x.periodo) === a); if (!s || !o) continue;
    const q = s.quando(o.periodo), u = s.quando(s.u.periodo);
    out.push({ tipo: "tamanho", id: `t-${id}`, pergunta: `Se este círculo ${/^os |^as /.test(coisa) ? "são" : "é"} ${coisa} em ${q}, de que tamanho ${/^os |^as /.test(coisa) ? "são" : "é"} em ${u}?`, ajuda: "Arraste o segundo círculo até ficar com a área certa.", sufixo, casas, ref: [q, o.valor], alvo: [u, s.u.valor], href: href(s.f), fonte: s.f.fonte.entidade, contexto: `De ${comS(o.valor, casas, sufixo)} em ${q} para ${comS(s.u.valor, casas, sufixo)} em ${u}.` });
  }
  return out;
}
