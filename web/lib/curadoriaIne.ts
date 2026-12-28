/**
 * Que indicadores do INE (sem página própria) o site mostra.
 *
 * Decisão do Pedro (dez. 2026): retirar os que não acrescentam nada a quem quer saber como está o
 * país, os que têm muito poucos valores e os que repetem o que o site já tem noutro sítio (ex.: a
 * abstenção, que está na secção das eleições). O resultado é um conjunto mais pequeno, em que cada
 * indicador tem os valores guardados no site (abre logo) e é confirmado no INE em tempo real.
 *
 * As regras, por ordem:
 * 1. Periodicidade: só mensais, trimestrais, semestrais e anuais (os não periódicos, decenais,
 *    quinquenais, sexenais, bienais… têm poucos valores: Censos, eleições, inquéritos esporádicos).
 * 2. Assuntos do INE fora do âmbito do site ou muito especializados (SUBTEMAS_FORA).
 * 3. Em alguns assuntos, só os indicadores principais (SO_ESTES).
 * 4. Nomes que indicam detalhe técnico, desagregações de pormenor ou dados já tratados no site
 *    (NOMES_FORA).
 * 5. Menos de 5 valores no tempo (contados na cópia guardada do indicador, quando existe).
 *
 * Nada aqui muda valores: só decide o que aparece nas listas e na procura.
 */
import { nomeDoIndicador, type CatalogoINE, type EntradaCatalogo } from "./ine";

const PERIODICIDADES = new Set(["Mensal", "Trimestral", "Semestral", "Anual"]);

/** Mínimo de valores (períodos) para um indicador aparecer. */
export const MINIMO_PERIODOS = 5;

const SUBTEMAS_FORA = new Set([
  // Agricultura, floresta e pescas: balanços de produtos, efetivos, culturas e pesca (o site tem páginas próprias para o essencial)
  "Balança alimentar",
  "Balanços de aprovisionamento",
  "Produção animal",
  "Produção vegetal",
  "Pesca",
  "Floresta",
  // Ambiente: estações meteorológicas, despesa dos municípios, indicadores agroambientais
  "Agroambientais",
  "Proteção do ambiente",
  "Ar e clima",
  // Território
  "Geografia física",
  "Ordenamento do território",
  "Infraestruturas e equipamentos",
  // Transportes por água e aéreos (o site tem passageiros nos aeroportos e mercadorias nos portos)
  "Transportes por água",
  "Transportes aéreos",
  // Empresas: assuntos especializados (o Banco de Portugal cobre a banca)
  "Filiais de empresas estrangeiras",
  "Fundos de investimento mobiliário e imobiliário",
  "Instituições de crédito e sociedades financeiras",
  "Seguros e resseguros",
  "Serviços especializados",
  // Justiça: registos e execução de penas
  "Execução de penas e medidas de intervenção social",
  "Registos e notariado",
  // Finanças das câmaras municipais, ponto a ponto
  "Administração local",
  // Cultura e desporto: o site tem páginas próprias para cinema, museus, espetáculos, livros e desporto federado
  "Cultura",
  "Desporto e lazer",
  // Sociedade da informação: centenas de variantes; a comparação europeia (Eurostat) entra depois
  "Sociedade da informação",
  // Comércio interno: unidades comerciais de dimensão relevante
  "Comércio interno",
  // Fluxos entre estados do mercado de trabalho (técnico)
  "Fluxos entre estados do mercado de trabalho",
  // Formação profissional e cidadania (jornalistas)
  "Formação",
  "Cidadania",
  "",
]);

/** Nestes assuntos, só os indicadores principais (pelo nome, sem acentos nem maiúsculas a contar). */
const SO_ESTES: Record<string, string[]> = {
  "Contas integradas das empresas": [
    "Empresas",
    "Pessoal ao serviço das Empresas",
    "Volume de negócios das empresas",
    "Valor acrescentado bruto das empresas",
    "Produtividade aparente do trabalho nas empresas",
    "Remunerações das Empresas",
    "Resultado líquido do período das empresas",
    "Formação bruta de capital fixo das Empresas",
    "Autonomia financeira das sociedades",
    "Rácio de endividamento das sociedades",
    "Solvabilidade das sociedades",
    "Rendibilidade dos capitais próprios das sociedades",
  ],
  "Regime da segurança social": [
    "Pensões da segurança social",
    "Pensionistas da segurança social em 31 dezembro",
    "Novas/os beneficiárias/os de subsídios de desemprego da segurança social",
    "Duração média do subsídio de desemprego da segurança social",
    "Valor médio do subsídio de doença da segurança social",
    "Valor processado de subsídios de desemprego da segurança social",
    "Valor processado do rendimento social de inserção da segurança social",
    "Valor processado do abono de família para crianças e jovens da segurança social",
    "Valor processado das prestações de layoff da segurança social",
  ],
  "Justiça criminal": [
    "Agentes/ suspeitas/os identificadas/os em crimes de violência doméstica",
    "Lesadas/os/ ofendidas/os identificadas/os em crimes de violência doméstica",
    "Lotação dos estabelecimentos prisionais",
    "Tempo para resolução processual",
    "Arguidas/os em processos crime na fase de julgamento findos nos tribunais judiciais de 1ª instância",
  ],
  "Comércio internacional": [
    "Grau de abertura",
    "Taxa de cobertura das importações pelas exportações",
    "Taxa de variação homóloga das exportações de bens",
    "Taxa de variação homóloga das importações de bens",
    "Proporção de exportações de bens intra-UE",
    "Proporção de importações de bens intra-UE",
    "Empresas importadoras de bens",
  ],
  "Administração central": ["Saldo das Administrações Públicas no ano terminado no trimestre"],
};

/** Detalhe técnico, desagregações de pormenor ou assuntos tratados noutra parte do site. */
const NOMES_FORA: RegExp[] = [
  // Eleições (há a secção das eleições)
  /absten|eleitor|votant|eleiç|mandatos/i,
  // Tábuas de mortalidade
  / - n?(qx|lx|dx|ex|tx|lx)$/i,
  /^(Anos completos após|Sobreviventes|Quociente de mortalidade|Esperança média de vida à idade x)/i,
  // Inquéritos de conjuntura: respostas detalhadas (ficam os indicadores de confiança)
  /^(Apreciação sobre|Obstáculo|Incerteza|Existência de fatores|Perspetiva|Encomendas a fornecedores|Capacidade produtiva da construção)/i,
  // Turismo: alojamentos de nicho
  /colónias de férias|pousadas da juventude|parques de campismo|^Campistas/i,
  // Comunicações: rede postal, telefones públicos, SMS e roaming
  /postais|postal|correio|telefónicos públicos|Postos telefónicos|SMS|roaming|Redes de atendimento|Clientes do serviço telefónico fixo/i,
  // Construção: rácios estruturais
  /^(Divisões por fogo|Pavimentos por edifício|Superfície habitável|Proporção de superfície total|Superfície total das obras|Fogos (licenciados|concluídos) por pavimento)/i,
  // Hospitais: equipamentos
  /Scanners|ressonância|Salas de operação/i,
  // Distribuições (repartições em percentagem de outro indicador)
  /^(Distribuição|Repartição) d/i,
  // Dados de mercado de terceiros (petróleo Brent): o site só usa fontes oficiais
  /Brent/i,
  /Embaixador|[Dd]irigentes no setor|Jornalistas/i,
  /Televisão Digital Terrestre|\bTDT\b/i,
  /Câmaras? [Mm]unicipa|[Oo]rganismos de administração/i,
  /em ofertas de educação e formação|^Média de alunas/i,
  /Poupança de energia primária|na administração regional e local|edifícios da administração central/i,
  /^Índice de paridade/i,
  /fontes de água insalubre/i,
  // Um inquérito com milhares de produtos, um a um, e sem total: a página abriria na extração de hulha
  /^Produtos (produzidos|vendidos)/i,
  /^(Relação de masculinidade ao óbito|Proporção de óbitos)/i,
  /^Óbitos (fetais|perinatais|neonatais|pós-neonatais|de 7 e mais dias|de 16 e mais anos|entre as idades|de 0 - 4)/i,
  /^Fluxos (anuais|trimestrais)/i,
  // Casamentos: variantes de pormenor (ficam os casamentos, os divórcios e a idade média ao casamento)
  /^(Casamentos celebrados \(|Casamentos celebrados de cônjuges|Casamentos celebrados entre pessoas do mesmo sexo|Casamentos dissolvidos \(|Casamentos dissolvidos por morte|Casamentos dissolvidos por divórcio \(|Casamentos dissolvidos$|Casamentos interrompidos|Cônjuges|Proporção de casamentos|Proporção de primeiros casamentos|Taxa bruta de viuvez|Idade média d[ao] (mulher|homem))/i,
  // Estimativas de população: pormenores
  /^(Idade da população residente|Índice de potencialidade|Mulheres em idade fértil)/i,
  // Ensino: contagens de estabelecimentos de pormenor
  /^Estabelecimentos de ensino básico \(1º ciclo\)/i,
  // Demografia das empresas: conselhos de administração do PSI
  /conselho de administração/i,
  // Mercado de trabalho: dispersões regionais (técnico)
  /^Dispersão (das taxas|regional)/i,
  // Energia: consumo por tipo de consumidor de pormenor
  /na agricultura por consumidor|na indústria por consumidor/i,
  // Transportes: dados operacionais das empresas de transporte e das redes
  /empresas exploradoras|empresas de transporte rodoviário|^(Lugares|Passageiros|Tonelada|Veículos)-quilómetro|^Material (circulante|ferroviário)|Mercadorias perigosas|^Coeficiente de utilização|^Distância (percorrida|total)|pontes$|^Densidade da rede|^Extensão|^Repartição modal|^Proporção de (mercadorias|viagens)|^Serviços do transporte|^Peso da mercadoria|pesados de mercadorias utilizados|^Movimento intrarregional|^Tomadas nos pontos|^Tráfego rodoviário|^Consumo (de combustível|de electricidade|de gás natural) das empresas|^Investimentos efetuados/i,
  // Rendimento declarado no IRS: variantes (o site tem a página "Desigualdade do rendimento declarado")
  /^(Desigualdade na distribuição do rendimento bruto declarado|Coeficiente de Gini do rendimento bruto declarado)/i,
];

const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const SO_ESTES_NORM: Record<string, Set<string>> = Object.fromEntries(Object.entries(SO_ESTES).map(([k, v]) => [k, new Set(v.map(sem))]));

/**
 * Indicadores relevantes que ficam no site com menos de 5 valores (decisão do Pedro, 13 dez. 2026): o INE
 * recomeçou-os há pouco (NUTS 2024, desde 2021 ou 2022) e a versão antiga, mais longa, já não é atualizada.
 * Precisam de ter pelo menos 2 valores na cópia guardada (os que abrem vazios ficam sempre de fora).
 */
const SEM_MINIMO = new Set([
  "0009598", "0013558", // Água captada
  // (O "Ganho mensal" NUTS 2024 fica de fora: o INE só o publica por quartis e o site já tem o ganho médio mensal.)
  "0013188", // Óbitos por doença COVID-19
  "0013222", // Óbitos infantis
  "0013423", // Taxa de mortalidade por acidentes rodoviários por 100 000 habitantes
  "0014134", // Grau de abertura
  "0014166", // Desemprego registado por 100 habitantes com 15 ou mais anos de idade
  "0014403", // Proporção da despesa em investigação e desenvolvimento (I&D) no PIB
  "0014410", // Remuneração média mensal de base
  "0014469", // Taxa de mortalidade por lesões autoprovocadas intencionalmente (suicídio) por 100 000 habitantes
  "0014565", // Consumo doméstico de eletricidade e gás natural por habitante
]);

/** Passa todas as regras menos a do número de valores (a que depende da cópia guardada)? */
export function entraSemContarValores(c: CatalogoINE, i: EntradaCatalogo): boolean {
  if (!PERIODICIDADES.has(c.periodicidades[i[3]] ?? "")) return false;
  const subtema = c.subtemas[i[2]]?.[1] ?? "";
  if (SUBTEMAS_FORA.has(subtema)) return false;
  const nome = nomeDoIndicador(i[1]);
  const so = SO_ESTES_NORM[subtema];
  if (so && !so.has(sem(nome))) return false;
  if (NOMES_FORA.some((r) => r.test(nome))) return false;
  return true;
}

/** O indicador do INE entra no site? `periodos`: número de períodos na cópia guardada (null se não houver cópia). */
export function entraNoSite(c: CatalogoINE, i: EntradaCatalogo, periodos: number | null): boolean {
  if (!entraSemContarValores(c, i)) return false;
  if (periodos !== null && periodos < (SEM_MINIMO.has(i[0]) ? 2 : MINIMO_PERIODOS)) return false;
  return true;
}
