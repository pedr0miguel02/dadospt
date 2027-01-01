/**
 * Os sinais de alerta das entidades públicas (data/contratos/sinais.json, pipeline/contratos_sinais.py): os tipos e os textos. Serve no navegador.
 * São só das entidades, por decisão: quem escolhe o procedimento, quem convida e quem publica é a entidade, e não a empresa. Nenhum nomeia empresas.
 */
/** [valor, numerador, denominador, posição no grupo (0 a 99) ou null, 1 se fica assinalado, "*" se a comparação é com todas]. */
export type Medida = [number, number, number, number | null, 0 | 1, "*"?];
/** [contrato, dia da alteração, preço inicial, preço atual, objeto, motivo]. */
export type CasoSubida = [string, string, number, number, string, string];
export interface SinaisFicha { g: string; s: Record<string, Medida>; a?: CasoSubida[] }
/** O grupo num sinal: quantas entraram, o máximo da escala, as barras do histograma e os quantis 25, 50, 75 e 90. */
export interface Distribuicao { n: number; max: number; h: number[]; q: [number, number, number, number] }
export type Grupos = Record<string, Record<string, Distribuicao>>;
/** Uma linha de «Onde aparece cada sinal»: [chave, nome, grupo, {sinal: medida}]. */
export type LinhaSinais = [string, string, string, Record<string, Medida>];

export const TIPOS_ENTIDADE: Record<string, { um: string; varios: string; todos: string }> = {
  municipio: { um: "Município", varios: "municípios", todos: "dos municípios" },
  freguesia: { um: "Freguesia", varios: "freguesias", todos: "das freguesias" },
  intermunicipal: { um: "Serviço municipalizado ou entidade intermunicipal", varios: "serviços municipalizados e entidades intermunicipais", todos: "dos serviços municipalizados e das entidades intermunicipais" },
  saude: { um: "Serviço de saúde", varios: "hospitais e outros serviços de saúde", todos: "dos hospitais e de outros serviços de saúde" },
  superior: { um: "Ensino superior", varios: "instituições de ensino superior", todos: "das instituições de ensino superior" },
  escola: { um: "Escola", varios: "escolas e agrupamentos", todos: "das escolas e dos agrupamentos" },
  estado: { um: "Serviço do Estado", varios: "serviços do Estado, institutos e reguladores", todos: "dos serviços do Estado, dos institutos e dos reguladores" },
  empresa: { um: "Empresa", varios: "empresas públicas, municipais e outras", todos: "das empresas públicas, municipais e outras" },
  associacao: { um: "Associação, fundação ou cooperativa", varios: "associações, fundações e cooperativas", todos: "das associações, das fundações e das cooperativas" },
};

/** As partes da vida de um contrato, pela ordem em que os sinais aparecem. */
export const AREAS = ["Procedimento", "Concorrência", "Concentração", "Preço e execução", "Publicação"] as const;
export interface Sinal {
  nome: string;
  area: (typeof AREAS)[number];
  /** «habitual» compara com as semelhantes; «casos» conta os que passam um limite da lei ou repetem um padrão. */
  tipo: "habitual" | "casos";
  mede: string;
  explica: string;
  base?: { texto: string; url?: string };
  /** A secção da página que mostra o país. */
  seccao?: string;
  /** O denominador: «40 concursos». */
  de?: [um: string, varios: string];
}
const CCP = "https://files.diariodarepublica.pt/1s/2026/09/17200/0000200283.pdf";
const PORTARIA = "https://www.base.gov.pt/Base4/media/aezdh4bi/portaria-318-b_2023_portal-base.pdf";
const COMISSAO = "https://ec.europa.eu/internal_market/scoreboard/_docs/2019/performance_per_policy_area/public_procurement_en.pdf";
const CONCORRENCIA = "https://www.concorrencia.pt/sites/default/files/2021-06/Guia_Combate_Conluio_AdC.pdf";
const ccp = (texto: string) => ({ texto: `Código dos Contratos Públicos, ${texto}`, url: CCP });

/** `desde` e `ano`: o primeiro e o último ano da análise. A ordem é a da vida de um contrato: a escolha, a concorrência, o preço e a publicação. */
export const sinaisDe = (desde: string, ano: string): Record<string, Sinal> => {
  const limite: Sinal = {
    nome: "Limite da empresa já atingido", area: "Procedimento", tipo: "casos", seccao: "lp-repetidos",
    mede: `Os contratos de ${ano} escolhidos em função do valor com uma empresa que, nesse ano e nos dois anteriores, já tinha somado o limite legal na mesma entidade.`,
    explica: "A lei prevê exceções para as autarquias com um único fornecedor local, e no Estado conta cada serviço em separado. O artigo registado no BASE também pode estar errado.",
    base: ccp("artigo 113.º, n.os 2 a 4"),
  };
  const seguidas: Sinal = {
    nome: "Compras seguidas em 30 dias", area: "Procedimento", tipo: "casos", seccao: "lp-seguidos",
    mede: "Os casos em que dois ou mais ajustes diretos à mesma empresa, com o mesmo código de produto e em 30 dias, somam o limite legal.",
    explica: "Podem ser necessidades diferentes, registadas com o mesmo código. A lei proíbe dividir um contrato com o fim de evitar o concurso, e essa intenção não se vê nos registos.",
    base: ccp("artigo 17.º-B (fracionamento)"),
  };
  const aumento: Sinal = {
    nome: "Contratos com aumento de preço", area: "Preço e execução", tipo: "habitual", de: ["contrato", "contratos"],
    mede: `A percentagem de contratos celebrados desde ${desde} cujo preço subiu depois da assinatura, segundo as alterações registadas no BASE.`,
    explica: "As obras têm trabalhos complementares e revisões de preços, e há contratos que já preveem renovações.",
    base: ccp("artigo 312.º"),
  };
  const metade: Sinal = {
    nome: "Preço mais de 50 % acima do inicial", area: "Preço e execução", tipo: "casos",
    mede: `Os contratos celebrados desde ${desde} que, depois das alterações, têm um preço mais de 50 % superior ao inicial.`,
    explica: "O limite de 50 % aplica-se aos trabalhos e bens complementares e às circunstâncias imprevistas. As renovações e as revisões de preços previstas no contrato não têm esse limite, e os contratos anteriores a outubro de 2026 seguem as regras da data do procedimento.",
    base: ccp("artigo 312.º, n.º 1, alíneas c) e d)"),
  };
  const final: Sinal = {
    nome: "Preço pago superior ao contratado", area: "Preço e execução", tipo: "habitual", seccao: "lp-mais", de: ["contrato concluído", "contratos concluídos"],
    mede: "A percentagem de contratos concluídos em que o preço pago foi superior ao contratado.",
    explica: "Nas obras, a revisão de preços é obrigatória por lei. Os contratos com um preço pago mais de três vezes superior são quase sempre erros de registo e não entram.",
  };
  const perto: Sinal = {
    nome: "Ajustes diretos próximos do limite", area: "Procedimento", tipo: "habitual", seccao: "lp-limites", de: ["ajuste direto pelo valor", "ajustes diretos pelo valor"],
    mede: "A percentagem de ajustes diretos escolhidos em função do valor com um preço até 5 % inferior ao máximo permitido.",
    explica: "Muitas entidades fixam o preço-base no máximo permitido, o que é legal. Merece atenção quando a mesma necessidade é repartida por vários contratos.",
    base: ccp("artigos 19.º e 20.º"),
  };
  const sozinha: Sinal = {
    nome: "Concursos com um só concorrente", area: "Concorrência", tipo: "habitual", seccao: "lp-concorrentes", de: ["concurso", "concursos"],
    mede: "A percentagem de concursos públicos em que só uma empresa concorreu.",
    explica: "Pode haver poucas empresas no ramo ou na região, um prazo curto ou um preço-base demasiado baixo.",
    base: { texto: "Comissão Europeia: nos contratos acima dos limiares europeus, até 10 % é bom e acima de 20 % é insatisfatório", url: COMISSAO },
  };
  const consulta: Sinal = {
    nome: "Consultas prévias com uma só resposta", area: "Concorrência", tipo: "habitual", seccao: "lp-consultas", de: ["consulta prévia", "consultas prévias"],
    mede: "A percentagem de consultas prévias em que só uma das empresas convidadas respondeu. A lei obriga a convidar pelo menos três.",
    explica: "É o resultado mais comum no país: cerca de metade das consultas têm uma só resposta. Algumas entidades podem registar apenas a empresa vencedora.",
    base: ccp("artigos 112.º, n.º 1, e 114.º, n.º 1"),
  };
  return {
    sc: {
      nome: "Valor contratado sem concurso", area: "Procedimento", tipo: "habitual", seccao: "lp-razoes",
      mede: "A parte do valor contratada por ajuste direto ou por consulta prévia, em que só apresenta proposta quem a entidade convida.",
      explica: "A lei permite-o nas compras de menor valor, nas urgências e quando existe um único fornecedor possível. As entidades pequenas têm, em regra, percentagens mais altas.",
      base: ccp("artigos 19.º a 27.º"),
    },
    ur: {
      nome: "Valor contratado por urgência", area: "Procedimento", tipo: "habitual", seccao: "lp-razoes",
      mede: "A parte do valor contratada por ajuste direto com o motivo de urgência imperiosa.",
      explica: "A lei exige um acontecimento imprevisível que não seja imputável à entidade, como uma tempestade ou um incêndio. Só fica assinalada a partir de 5 % do valor.",
      base: ccp("artigo 24.º, n.º 1, alínea c)"),
    },
    pe: perto,
    sg: seguidas,
    rp: limite,
    pq: {
      nome: "Concursos com o prazo mínimo", area: "Concorrência", tipo: "habitual", de: ["concurso", "concursos"],
      mede: "A percentagem de concursos em que as empresas tiveram até 7 dias para apresentar propostas, ou até 15 dias nas obras.",
      explica: "Abaixo dos limiares europeus, o mínimo legal é de 6 dias e, nas obras, de 14, ou de 6 quando os trabalhos são simples. Um prazo curto é legal, mas reduz o número de empresas que conseguem concorrer.",
      base: ccp("artigo 135.º"),
    },
    um: sozinha,
    cu: consulta,
    mc: {
      nome: "As mesmas convidadas, a mesma vencedora", area: "Concorrência", tipo: "casos", seccao: "lp-convidadas",
      mede: "Os grupos de três ou mais empresas que foram convidados para três ou mais consultas prévias, sempre os mesmos, e em que ganhou sempre a mesma empresa.",
      explica: "Num ramo com poucas empresas na região, é natural convidar sempre as mesmas. A Autoridade da Concorrência inclui nos seus sinais de alerta os casos em que a mesma empresa vence de forma recorrente e as outras continuam a concorrer sem sucesso.",
      base: { texto: "Autoridade da Concorrência, Guia de boas práticas no combate ao conluio na contratação pública", url: CONCORRENCIA },
    },
    nr: {
      nome: "Empresas convidadas que nunca responderam", area: "Concorrência", tipo: "casos",
      mede: "As empresas convidadas para cinco ou mais consultas prévias da entidade que não responderam a nenhuma.",
      explica: "Podem não ter interesse ou capacidade para responder. Ainda assim, contam para o mínimo legal de três convidadas.",
      base: ccp("artigos 112.º, n.º 1, e 114.º, n.º 1"),
    },
    pb: {
      nome: "Propostas iguais ao preço-base", area: "Concorrência", tipo: "habitual", de: ["concurso", "concursos"],
      mede: "A percentagem de concursos em que o preço do contrato ficou entre 98 % e 100 % do máximo que a entidade aceitava pagar.",
      explica: "Um preço-base demasiado baixo também tem este resultado. Onde existe concorrência, o preço costuma descer.",
    },
    ma: {
      nome: "Peso da empresa que mais recebeu", area: "Concentração", tipo: "habitual", seccao: "lp-pares",
      mede: "A parte do valor contratado que coube a uma única empresa.",
      explica: "Uma obra grande ou uma concessão de muitos anos é suficiente para dar um valor alto.",
    },
    au: aumento,
    a5: metade,
    cf: final,
    pz: {
      nome: "Contratos publicados fora do prazo", area: "Publicação", tipo: "habitual", seccao: "lp-demoras", de: ["contrato", "contratos"],
      mede: "A percentagem de contratos publicados no BASE mais de 20 dias úteis depois da assinatura.",
      explica: "É o prazo em vigor desde 2023. Alguns registos podem ter a data de assinatura errada.",
      base: { texto: "Portaria n.º 318-B/2023, artigo 8.º, n.º 1, alínea j)", url: PORTARIA },
    },
    dp: {
      nome: "Contratos publicados depois de terminarem", area: "Publicação", tipo: "habitual", seccao: "lp-demoras", de: ["contrato", "contratos"],
      mede: "A percentagem de ajustes diretos e de consultas prévias publicados no BASE já depois de terminado o prazo de execução.",
      explica: "Nestes procedimentos, a lei não permite pagamentos antes da publicação. Os contratos de poucos dias, como os espetáculos, são os mais afetados.",
      base: ccp("artigo 127.º, n.º 3"),
    },
  };
};

/** Os contratos que fazem um sinal assinalado (data/contratos/provas.json e fundo.json). Sem o nome da empresa, que está no contrato. */
/** [contrato, dia, valor, objeto, pormenor]. O pormenor é o preço pago, os dias, o limite, o preço-base, as convidadas ou [já somado, limite]. */
export type Prova = [string, string, number, string, number | [number, number] | null];
/** [soma, limite, [[contrato, dia, valor, objeto]…], quantos] */
export type ProvaSeguidos = [number, number, [string, string, number, string][], number];
/** Quantas empresas convidadas sempre juntas, em quantas consultas, em quantas só respondeu a vencedora, e as últimas. */
export interface MesmasConvidadas { conv: number; n: number; sozinha: number; valor: number; contratos: [string, string, number, string][] }
export interface Provas {
  s: Record<string, Prova[]>; sg?: ProvaSeguidos[]; mc?: MesmasConvidadas[];
  /** Quantos convites recebeu cada empresa que nunca respondeu. */
  nr?: number[];
  /** Anúncios de concursos: [número, publicação, dias para concorrer, objeto, anúncio no Diário da República] */
  pq?: [string, string, number, string, string | null][];
}
