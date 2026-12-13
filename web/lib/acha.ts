/**
 * As perguntas do "Acha que sabe?": valores oficiais que o site já tem, lidos ao compilar (mudam
 * sozinhos quando sai um valor novo). Os limites de cada régua são fixos e não dependem da resposta,
 * para não a denunciar; só se alargam se um dia o valor sair deles.
 */
import { lerSerie } from "./dados";
import { numero } from "./formato";
import { periodoLongo } from "./periodos";
import type { Frequencia } from "./tipos";

export interface PerguntaRegua {
  tipo: "regua";
  id: string;
  pergunta: string;
  ajuda: string;
  unidade: string;
  /** Texto da unidade a seguir ao número ("%", "€", "anos"...). */
  sufixo: string;
  casas: number;
  min: number;
  max: number;
  passo: number;
  valor: number;
  quando: string;
  href: string;
  fonte: string;
  contexto: string;
}

export interface PerguntaLinha {
  tipo: "linha";
  id: string;
  pergunta: string;
  ajuda: string;
  unidade: string;
  sufixo: string;
  casas: number;
  /** [ano, valor] de todos os anos; os primeiros até `corte` aparecem, os outros desenha-os o leitor. */
  pontos: [number, number][];
  corte: number;
  max: number;
  href: string;
  fonte: string;
  contexto: string;
}

export type Pergunta = PerguntaRegua | PerguntaLinha;

interface Def {
  id: string;
  serie: string;
  pergunta: string;
  ajuda: string;
  sufixo: string;
  casas: number;
  min: number;
  max: number;
  passo: number;
  escala?: number;
  contexto: (v: number, quando: string) => string;
}

const fmt = (v: number, casas: number) => numero(v, casas);

const REGUAS: Def[] = [
  { id: "desemprego", serie: "pt.emprego.desemprego.taxa", pergunta: "Que parte de quem quer trabalhar está desempregada?", ajuda: "A taxa de desemprego: desempregados em percentagem da população ativa.", sufixo: "%", casas: 1, min: 0, max: 25, passo: 0.1,
    contexto: (v, q) => `Em ${q}, ${fmt(v, 1)} em cada 100 pessoas ativas procuravam trabalho sem o ter.` },
  { id: "inflacao", serie: "pt.precos.ipc.homologa", pergunta: "Quanto subiram os preços num ano?", ajuda: "A inflação: a variação dos preços no consumidor face ao mesmo mês do ano anterior.", sufixo: "%", casas: 1, min: -2, max: 12, passo: 0.1,
    contexto: (v, q) => `O que custava 100 € um ano antes custava ${fmt(100 + v, 2)} € em ${q}.` },
  { id: "salario", serie: "pt.rendimentos.remuneracao-media", pergunta: "Qual é o salário médio bruto por mês?", ajuda: "A remuneração bruta total mensal média por trabalhador por conta de outrem.", sufixo: "€", casas: 0, min: 500, max: 4000, passo: 10,
    contexto: (v, q) => `É a média de todos os trabalhadores por conta de outrem, antes de impostos e descontos, no ${q}.` },
  { id: "divida", serie: "pt.financas.divida-pib", pergunta: "Quanto deve o Estado, em percentagem de tudo o que o país produz num ano?", ajuda: "A dívida pública em percentagem do PIB.", sufixo: "%", casas: 1, min: 0, max: 250, passo: 0.5,
    contexto: (v, q) => `No ${q}, a dívida era de ${fmt(v, 1)} % do PIB.` },
  { id: "idade", serie: "pt.populacao.idade-mediana", pergunta: "Que idade divide a população ao meio, metade mais nova e metade mais velha?", ajuda: "A idade mediana da população residente.", sufixo: "anos", casas: 1, min: 25, max: 60, passo: 0.5,
    contexto: (v, q) => `Em ${q}, metade dos residentes tinha mais de ${fmt(v, 1)} anos.` },
  { id: "filhos", serie: "pt.populacao.fecundidade", pergunta: "Quantos filhos tem, em média, cada mulher?", ajuda: "O índice sintético de fecundidade. Para a população se renovar sozinha, seriam precisos cerca de 2,1.", sufixo: "filhos", casas: 2, min: 0, max: 4, passo: 0.05,
    contexto: (v, q) => `Em ${q}: ${fmt(v, 2)} filhos por mulher.` },
  { id: "renovavel", serie: "pt.energia.eletricidade-renovavel", pergunta: "Que parte da eletricidade produzida cá vem de fontes renováveis?", ajuda: "Água, vento, sol, biomassa e geotermia, em percentagem da eletricidade produzida no mês.", sufixo: "%", casas: 0, min: 0, max: 100, passo: 1,
    contexto: (v, q) => `Em ${q}, ${fmt(v, 0)} % da eletricidade produzida em Portugal veio de fontes renováveis.` },
  { id: "fora", serie: "pt.populacao.fora-casamento", pergunta: "Que parte dos bebés nasce fora do casamento?", ajuda: "Nados-vivos de pais não casados, em percentagem dos nascimentos.", sufixo: "%", casas: 0, min: 0, max: 100, passo: 1,
    contexto: (v, q) => `Em ${q}, ${fmt(v, 0)} % dos bebés nasceram de pais que não eram casados.` },
  { id: "ardida", serie: "pt.ambiente.area-ardida", pergunta: "Quantos hectares arderam nos incêndios rurais do último ano?", ajuda: "A área ardida no continente, em milhares de hectares. Mil hectares são 10 km².", sufixo: "mil ha", casas: 0, min: 0, max: 1000, passo: 5,
    contexto: (v, q) => `Em ${q} arderam ${fmt(v, 0)} mil hectares, cerca de ${fmt(v * 10, 0)} km².` },
];

function ultimo(id: string) {
  const f = lerSerie(id);
  if (!f) return null;
  const o = [...f.observacoes].reverse().find((x) => x.valor !== null);
  return o ? { f, valor: o.valor as number, periodo: o.periodo } : null;
}

export function perguntas(): Pergunta[] {
  const out: Pergunta[] = [];

  // A primeira: desenhar a linha da população estrangeira
  const est = lerSerie("pt.populacao.estrangeiros");
  if (est) {
    const pontos = est.observacoes.filter((o) => o.valor !== null).map((o) => [Number(o.periodo), o.valor as number] as [number, number]);
    if (pontos.length > 12) {
      const corte = pontos[Math.max(6, pontos.length - 11)][0];
      // Quatro linhas de grelha a um passo redondo (1, 2, 2,5 ou 5 vezes uma potência de 10)
      const alvo = (Math.max(...pontos.map((p) => p[1])) * 1.3) / 4;
      const pot = 10 ** Math.floor(Math.log10(alvo));
      const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((s) => s >= alvo) ?? 10 * pot;
      const max = passo * 4;
      out.push({
        tipo: "linha", id: "estrangeiros", unidade: est.unidade, sufixo: "mil", casas: 0, pontos, corte, max,
        pergunta: `Quantos estrangeiros vivem em Portugal? Desenhe a linha depois de ${corte}.`,
        ajuda: "A população estrangeira com autorização de residência, em milhares de pessoas, no fim de cada ano.",
        href: `/indicadores/${est.slug}`,
        fonte: est.fonte.entidade,
        contexto: `Em ${corte} eram ${fmt(pontos.find((p) => p[0] === corte)![1], 0)} mil; em ${pontos[pontos.length - 1][0]}, ${fmt(pontos[pontos.length - 1][1], 0)} mil.`,
      });
    }
  }

  for (const d of REGUAS) {
    const u = ultimo(d.serie);
    if (!u) continue;
    const quando = periodoLongo(u.periodo, u.f.frequencia as Frequencia);
    out.push({
      tipo: "regua", id: d.id, pergunta: d.pergunta, ajuda: d.ajuda, unidade: u.f.unidade, sufixo: d.sufixo, casas: d.casas,
      min: Math.min(d.min, Math.floor(u.valor)), max: Math.max(d.max, Math.ceil(u.valor)), passo: d.passo,
      valor: u.valor, quando, href: `/indicadores/${u.f.slug}`, fonte: u.f.fonte.entidade, contexto: d.contexto(u.valor, quando),
    });
  }
  return out;
}
