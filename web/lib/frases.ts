/**
 * Frases escritas por regras, a partir dos números (nada é gerado por IA).
 * Cada frase é um modelo fixo, escolhido pelas condições dos dados: nunca
 * contradiz o número ao lado. Corre no browser, para acompanhar o período escolhido.
 */
import { emPeriodo, periodoLongo, POR_ANO } from "./periodos";
import { numero, unidadeCurta, valorComUnidade } from "./formato";
import type { Frequencia, Ponto, SerieCliente } from "./tipos";
import type { Variacao } from "./variacao";

function emRelacaoA(freq: Frequencia, homologa: boolean, v?: Variacao): string {
  // A fonte saltou períodos (ex.: um inquérito de dois em dois anos): diz-se qual é o de comparação.
  if (v && !v.seguido) return emPeriodo(v.anterior[0], freq);
  if (homologa && freq !== "anual" && freq !== "letivo") {
    return { diaria: "há um ano", semanal: "há um ano", mensal: "no mesmo mês do ano anterior", trimestral: "no mesmo trimestre do ano anterior", semestral: "no mesmo semestre do ano anterior" }[freq];
  }
  return { diaria: "no dia anterior", semanal: "na semana anterior", mensal: "no mês anterior", trimestral: "no trimestre anterior", semestral: "no semestre anterior", anual: "no ano anterior", letivo: "no ano letivo anterior" }[freq];
}

type Modelo = (s: SerieCliente, v: Variacao) => string | null;

const ESPECIFICAS: Record<string, Modelo> = {
  "pt.precos.ipc.homologa": (s, v) => {
    const a = Number((v.atual[1] as number).toFixed(1));
    const ant = emRelacaoA(s.freq, v.homologa, v);
    if (a < 0) return "Os preços estão, em média, mais baixos do que há um ano.";
    if (a === 0) return "Os preços estão, em média, iguais aos de há um ano.";
    if (Number((v.anterior[1] as number).toFixed(1)) <= 0) return "Os preços voltaram a estar, em média, mais altos do que há um ano.";
    if (v.direcao === "desce") return `Os preços continuam a subir, mas a um ritmo mais lento do que ${ant}.`;
    if (v.direcao === "sobe") return `Os preços estão a subir a um ritmo mais rápido do que ${ant}.`;
    return `Os preços sobem ao mesmo ritmo que ${ant}.`;
  },
  "pt.emprego.desemprego.taxa": (s, v) => {
    const ant = emRelacaoA(s.freq, v.homologa, v);
    if (v.direcao === "desce") return `Há proporcionalmente menos pessoas à procura de emprego do que ${ant}.`;
    if (v.direcao === "sobe") return `Há proporcionalmente mais pessoas à procura de emprego do que ${ant}.`;
    return `A proporção de pessoas à procura de emprego não mudou face ${ant.replace(/^no /, "ao ").replace(/^em /, "a ")}.`;
  },
  "pt.economia.pib.real.homologa": (_s, v) => {
    const a = Number((v.atual[1] as number).toFixed(1));
    const b = Number((v.anterior[1] as number).toFixed(1));
    if (a === 0) return "A economia produziu o mesmo que há um ano.";
    const base = a > 0 ? `A economia produziu ${numero(a, 1)} % mais do que há um ano` : `A economia produziu ${numero(-a, 1)} % menos do que há um ano`;
    if (v.direcao === "estavel") return `${base}.`;
    if (a > 0 && b <= 0) return `${base}: voltou a crescer.`;
    if (a < 0 && b >= 0) return `${base}: passou a contrair-se.`;
    if (a > 0) return v.direcao === "sobe" ? `${base}, e acelerou.` : `${base}, mas abrandou.`;
    return v.direcao === "desce" ? `${base}, e a quebra agravou-se.` : `${base}, mas a quebra atenuou-se.`;
  },
  // Diz o facto (mais caras ou mais baratas num ano), qual era a taxa antes e o ritmo.
  "pt.habitacao.precos.homologa": (s, v) => {
    const a = Number((v.atual[1] as number).toFixed(1));
    const b = Number((v.anterior[1] as number).toFixed(1));
    const agora = a > 0 ? `As casas ficaram ${numero(a, 1)} % mais caras num ano.`
      : a < 0 ? `As casas ficaram ${numero(-a, 1)} % mais baratas num ano.`
      : "As casas custam, em média, o mesmo que há um ano.";
    const antes = b > 0 ? `a subida tinha sido de ${numero(b, 1)} %`
      : b < 0 ? `os preços tinham descido ${numero(-b, 1)} %`
      : "os preços estavam iguais aos de um ano antes";
    // O ritmo: é ele que o "melhorou/piorou" ao lado avalia (a taxa compara-se com a anterior).
    const ritmo = a > 0 && b > 0 && a !== b ? (a < b ? " A subida abrandou." : " A subida acelerou.")
      : a < 0 && b < 0 && a !== b ? (a < b ? " A descida acentuou-se." : " A descida atenuou-se.")
      : "";
    return `${agora} ${maiuscula(emRelacaoA(s.freq, v.homologa, v))}, ${antes}.${ritmo}`;
  },
};

/** "Subiu face ao ano anterior, quando era 35,1 % do PIB.": o facto, com o valor de comparação. */
function generica(s: SerieCliente, v: Variacao): string {
  const ant = emRelacaoA(s.freq, v.homologa, v);
  const antes = valorComUnidade(v.anterior[1] as number, s.unidade, s.casas);
  if (v.direcao === "sobe") return `Subiu ${textoComparacao(s.freq, v.homologa, v)}, quando era ${antes}.`;
  if (v.direcao === "desce") return `Desceu ${textoComparacao(s.freq, v.homologa, v)}, quando era ${antes}.`;
  return `Igual ao valor ${ant.replace(/^no /, "do ").replace(/^na /, "da ").replace(/^há /, "de há ").replace(/^em /, "de ").replace(/^a (\d)/, "de $1")}.`;
}

/**
 * Com `agregada` (valores que nós calculámos a partir dos publicados, por exemplo
 * médias anuais), usa-se só a frase genérica: as frases específicas interpretam o
 * valor publicado e não seriam rigorosas para uma média nossa.
 */
export function fraseDeContexto(s: SerieCliente, v: Variacao | null, agregada = false): string | null {
  if (!v) return null;
  if (v.quebra && s.avaliarQuebra) return `${generica(s, v).replace(/\.$/, "")}, mas a fonte mudou o método entre estes dois valores.`;
  if (v.quebra) {
    const art = (p: string) => (s.freq === "trimestral" || s.freq === "semestral" || s.freq === "letivo" ? `o ${periodoLongo(p, s.freq)}` : periodoLongo(p, s.freq));
    return `A fonte mudou o método entre ${art(v.anterior[0])} e ${art(v.atual[0])}: os dois valores não são diretamente comparáveis.`;
  }
  if (agregada) return generica(s, v);
  return ESPECIFICAS[s.id]?.(s, v) ?? generica(s, v);
}

/**
 * "face ao mês anterior", "face ao mesmo trimestre do ano anterior", "face a 2023" (quando a fonte
 * saltou períodos). Numa taxa de variação, compara-se a taxa: "face à taxa do mês anterior".
 */
export function textoComparacao(freq: Frequencia, homologa: boolean, v?: Variacao, deTaxa = false): string {
  if (v && !v.seguido) return `${deTaxa ? "face à taxa de" : "face a"} ${periodoLongo(v.anterior[0], freq)}`;
  const t = emRelacaoA(freq, homologa).replace(/^há um ano$/, "no mesmo dia do ano anterior");
  return t.replace(/^no /, deTaxa ? "face à taxa do " : "face ao ").replace(/^na /, deTaxa ? "face à taxa da " : "face à ");
}

/**
 * "face a setembro de 2026", "face ao 1.º trimestre de 2026", "face a 2025"; numa taxa de
 * variação, "face à taxa de setembro de 2026".
 */
export function faceAoPeriodo(periodo: string, freq: Frequencia, deTaxa = false): string {
  const em = emPeriodo(periodo, freq);
  if (deTaxa) return em.replace(/^em /, "face à taxa de ").replace(/^no /, "face à taxa do ").replace(/^a /, "face à taxa de ");
  return em.replace(/^em /, "face a ").replace(/^no /, "face ao ").replace(/^a /, "face a ");
}

/**
 * A comparação com o período dito por extenso e com o mesmo nome que tem nas páginas dos
 * indicadores: "face a setembro de 2026 (período anterior)", "face a outubro de 2025 (período
 * homólogo)". Nos anos, só o ano ("face a 2025").
 */
export function comparacaoExplicita(freq: Frequencia, v: Variacao, deTaxa = false): string {
  const base = faceAoPeriodo(v.anterior[0], freq, deTaxa);
  if (!v.seguido || freq === "anual" || freq === "letivo") return base;
  return `${base} (${v.homologa ? "período homólogo" : "período anterior"})`;
}

function maiuscula(t: string): string {
  return t.replace(/^./, (x) => x.toUpperCase());
}

/** "pontos percentuais" nas percentagens, "pontos" nos saldos; a própria unidade nos outros casos (anos, filhos por mulher). */
function palavraDiferenca(unidade: string): string {
  if (unidade.startsWith("saldo") || unidade.startsWith("pontos")) return "pontos";
  if (unidade.includes("%")) return "pontos percentuais";
  return unidadeCurta(unidade);
}

// --- Nota sobre a evolução no período escolhido ---------------------------------

interface Contexto {
  serie: SerieCliente;
  pontos: Ponto[];        // na frequência escolhida, já cortados ao período visível
  todos: Ponto[];         // toda a série, na frequência escolhida
  freq: Frequencia;
  comparadores: { rotulo: string; pontos: Ponto[]; freq: Frequencia }[];
  /** Série de Portugal a comparar com as médias europeias (a harmonizada, quando a principal é nacional). */
  baseComparacao?: { rotulo: string; pontos: Ponto[] };
}

/**
 * Três a cinco frases sobre o que aconteceu no período visível: extremos,
 * posição do valor atual, tendência recente, recorde e comparação com a Europa.
 */
export function notaEvolucao(c: Contexto): string[] {
  const { serie: s, freq } = c;
  const pts = c.pontos.filter((p) => p[1] !== null);
  if (pts.length < 3) return [];
  const fmt = (v: number) => valorComUnidade(v, s.unidade, s.casas);
  const per = (p: string) => periodoLongo(p, freq);
  // "o 4.º trimestre de 2016", "agosto de 2026", "2025": com artigo quando o português o pede.
  const art = (p: string) => (freq === "trimestral" || freq === "semestral" || freq === "letivo" ? `o ${per(p)}` : per(p));
  const frases: string[] = [];

  const ini = pts[0];
  const fim = pts[pts.length - 1];
  let max = pts[0];
  let min = pts[0];
  for (const p of pts) {
    if ((p[1] as number) > (max[1] as number)) max = p;
    if ((p[1] as number) < (min[1] as number)) min = p;
  }
  const vi = ini[1] as number;
  const vf = fim[1] as number;

  // 0. Quebra de série no período visível: o início e o fim não se comparam diretamente
  const quebrasNoPeriodo = (s.quebras ?? []).filter((q) => q > ini[0] && q <= fim[0]).sort();
  const quebra = quebrasNoPeriodo.length > 0;
  if (quebra) {
    const quando = quebrasNoPeriodo.map((q) => emPeriodo(q, freq)).join(", ").replace(/, ([^,]*)$/, " e $1");
    frases.push(`A fonte mudou o método ${quando}: os valores anteriores e posteriores não são diretamente comparáveis.`);
  }

  // 1. Do início ao fim do período
  const subiu = vf > vi;
  const igual = Number(vf.toFixed(s.casas)) === Number(vi.toFixed(s.casas));
  frases.push(
    igual
      ? `Entre ${art(ini[0])} e ${art(fim[0])}, o valor inicial e o final coincidem (${fmt(vf)}).`
      : `Entre ${art(ini[0])} e ${art(fim[0])}, ${subiu ? "subiu" : "desceu"} de ${fmt(vi)} para ${fmt(vf)}.`,
  );

  // 2. Extremos
  if (max[0] !== fim[0] && min[0] !== fim[0]) {
    frases.push(`O valor mais alto foi ${fmt(max[1] as number)}, ${emPeriodo(max[0], freq)}; o mais baixo, ${fmt(min[1] as number)}, ${emPeriodo(min[0], freq)}.`);
  } else if (max[0] === fim[0] && pts.length > 4) {
    frases.push(`O valor atual é o mais alto deste período; o mais baixo foi ${fmt(min[1] as number)}, ${emPeriodo(min[0], freq)}.`);
  } else if (min[0] === fim[0] && pts.length > 4) {
    frases.push(`O valor atual é o mais baixo deste período; o mais alto foi ${fmt(max[1] as number)}, ${emPeriodo(max[0], freq)}.`);
  }

  // 3. Recorde em toda a série. Só conta desde a última quebra de série: antes dela a fonte
  //    contava de outra forma e os valores não se comparam.
  const ultimaQuebra = [...(s.quebras ?? [])].sort().pop();
  const todos = c.todos.filter((p) => p[1] !== null && (!ultimaQuebra || p[0] >= ultimaQuebra));
  const idx = todos.findIndex((p) => p[0] === fim[0]);
  if (idx > 0 && idx === todos.length - 1) {
    let k = idx - 1;
    while (k >= 0 && (todos[k][1] as number) < vf) k--;
    const kMaisAlto = k;
    k = idx - 1;
    while (k >= 0 && (todos[k][1] as number) > vf) k--;
    const kMaisBaixo = k;
    const minimoRecuo = Math.max(4, POR_ANO[freq] * 2);
    const inicioSerie = ultimaQuebra ? `desde a mudança de método (${per(todos[0][0])})` : `desde o início da série (${per(todos[0][0])})`;
    if (idx - kMaisAlto > minimoRecuo) {
      frases.push(kMaisAlto < 0 ? `É o valor mais alto ${inicioSerie}.` : `É o valor mais alto desde ${art(todos[kMaisAlto][0])}.`);
    } else if (idx - kMaisBaixo > minimoRecuo) {
      frases.push(kMaisBaixo < 0 ? `É o valor mais baixo ${inicioSerie}.` : `É o valor mais baixo desde ${art(todos[kMaisBaixo][0])}.`);
    }
  }

  // 4. Média do período (sem sentido se a forma de contar mudou a meio)
  const media = pts.reduce((a, p) => a + (p[1] as number), 0) / pts.length;
  if (pts.length >= 8 && !quebra) {
    const dif = vf - media;
    if (Math.abs(dif) > Math.abs(media) * 0.02 + 10 ** -s.casas) {
      frases.push(`Está ${dif > 0 ? "acima" : "abaixo"} da média do período (${fmt(media)}).`);
    } else {
      frases.push(`Está próximo da média do período (${fmt(media)}).`);
    }
  }

  // 5. Linha de referência do gráfico (ex.: objetivo de 2 % do BCE, 60 % do PIB, meta da UE)
  if (s.referencia && s.tipo !== "indice") {
    const d = vf - s.referencia.valor;
    const rot = s.referencia.rotulo.replace(/^./, (x) => x.toLowerCase());
    if (Number(d.toFixed(s.casas)) === 0) frases.push(`Está na linha de referência do gráfico: ${rot}.`);
    else frases.push(`Está ${numero(Math.abs(d), s.casas)} ${palavraDiferenca(s.unidade)} ${d > 0 ? "acima" : "abaixo"} da linha de referência do gráfico: ${rot}.`);
  }

  // 6. Comparação com a média europeia, no último período comum (dentro do período visível)
  const visiveis = new Set(pts.map((p) => p[0]));
  const base = c.baseComparacao ? c.baseComparacao.pontos.filter((p) => p[1] !== null && visiveis.has(p[0])) : pts;
  const quem = c.baseComparacao ? `Portugal (${c.baseComparacao.rotulo.replace(/^Portugal \((.*)\)$/, "$1")})` : "Portugal";
  for (const comp of c.comparadores) {
    const mapa = new Map(comp.pontos.filter((p) => p[1] !== null).map((p) => [p[0], p[1] as number]));
    let alvo: Ponto | undefined;
    for (let i = base.length - 1; i >= 0; i--) if (mapa.has(base[i][0])) { alvo = base[i]; break; }
    if (!alvo) continue;
    const vc = mapa.get(alvo[0]) as number;
    const va = alvo[1] as number;
    const unidadeDif = s.tipo === "taxa" ? `${numero(Math.abs(va - vc), s.casas)} ${palavraDiferenca(s.unidade)}` : `${numero(Math.abs((va - vc) / vc) * 100, 0)} %`;
    const media = comp.rotulo === "União Europeia" ? "média da União Europeia" : comp.rotulo === "Zona Euro" ? "média da Zona Euro" : null;
    if (Number((va - vc).toFixed(s.casas)) === 0) {
      frases.push(`${maiuscula(emPeriodo(alvo[0], freq))}, ${quem} estava ao nível ${media ? `da ${media}` : `de ${comp.rotulo}`} (${fmt(vc)}).`);
    } else {
      frases.push(`${maiuscula(emPeriodo(alvo[0], freq))}, ${quem} estava ${unidadeDif} ${va > vc ? "acima" : "abaixo"} ${media ? `da ${media}` : `de ${comp.rotulo}`} (${fmt(vc)}).`);
    }
    break;
  }

  return frases;
}

// --- Números do período (por baixo do gráfico) ------------------------------------

export interface Figura {
  rotulo: string;
  /** Texto do valor (quando não é uma variação). */
  valor: string | null;
  /** Variação do início ao fim do período (desenhada com a seta e o juízo). */
  variacao?: Variacao;
  detalhe: string;
}

/**
 * Os números do período visível no gráfico, em blocos curtos: a variação do primeiro ao último
 * valor, o valor mais alto e o mais baixo, a média e, quando há, a comparação com a média europeia
 * e com a linha de referência. Tudo calculado com os valores do gráfico.
 */
export function figurasEvolucao(c: Contexto, variacao: (ini: Ponto, fim: Ponto) => Variacao | null): { figuras: Figura[]; quebra: string | null; de: string; ate: string } | null {
  const { serie: s, freq } = c;
  const pts = c.pontos.filter((p) => p[1] !== null);
  if (pts.length < 2) return null;
  const fmt = (v: number) => valorComUnidade(v, s.unidade, s.casas);
  const per = (p: string) => periodoLongo(p, freq).replace(/^./, (x) => x.toUpperCase());
  const ini = pts[0];
  const fim = pts[pts.length - 1];
  let max = pts[0];
  let min = pts[0];
  for (const p of pts) {
    if ((p[1] as number) > (max[1] as number)) max = p;
    if ((p[1] as number) < (min[1] as number)) min = p;
  }
  const quebras = (s.quebras ?? []).filter((q) => q > ini[0] && q <= fim[0]).sort();
  const figuras: Figura[] = [];

  // Sem ajustamento sazonal, compara-se com o mesmo período do primeiro ano visível (outubro com outubro)
  const sazonal = s.comparacao === "ano_anterior" && freq !== "anual" && freq !== "letivo";
  const epoca = (p: string) => p.split("-")[1] ?? "";
  const base0 = sazonal ? pts.find((p) => epoca(p[0]) === epoca(fim[0])) ?? ini : ini;
  const v = base0[0] !== fim[0] ? variacao(base0, fim) : null;
  if (v) figuras.push({ rotulo: "Variação no período", valor: null, variacao: v, detalhe: `Face a ${periodoLongo(base0[0], freq)} (${fmt(base0[1] as number)})` });
  figuras.push({ rotulo: "Valor mais alto", valor: fmt(max[1] as number), detalhe: max[0] === fim[0] ? `${per(max[0])}, o último valor` : per(max[0]) });
  figuras.push({ rotulo: "Valor mais baixo", valor: fmt(min[1] as number), detalhe: min[0] === fim[0] ? `${per(min[0])}, o último valor` : per(min[0]) });
  if (pts.length >= 4 && !quebras.length) {
    const media = pts.reduce((a, p) => a + (p[1] as number), 0) / pts.length;
    figuras.push({ rotulo: "Média do período", valor: fmt(media), detalhe: `${pts.length} valores` });
  }

  // Comparação com a média europeia, no último período comum dentro do período visível
  const visiveis = new Set(pts.map((p) => p[0]));
  const base = c.baseComparacao ? c.baseComparacao.pontos.filter((p) => p[1] !== null && visiveis.has(p[0])) : pts;
  for (const comp of c.comparadores) {
    const mapa = new Map(comp.pontos.filter((p) => p[1] !== null).map((p) => [p[0], p[1] as number]));
    let alvo: Ponto | undefined;
    for (let i = base.length - 1; i >= 0; i--) if (mapa.has(base[i][0])) { alvo = base[i]; break; }
    if (!alvo) continue;
    const vc = mapa.get(alvo[0]) as number;
    const va = alvo[1] as number;
    const dif = va - vc;
    const nome = comp.rotulo === "União Europeia" ? "média da UE" : comp.rotulo === "Zona Euro" ? "média da Zona Euro" : comp.rotulo;
    const valor = Number(dif.toFixed(s.casas)) === 0
      ? "Igual"
      : s.tipo === "taxa"
        ? `${dif > 0 ? "+" : "−"}${numero(Math.abs(dif), s.casas)} ${palavraDiferenca(s.unidade).replace("pontos percentuais", "p.p.")}`
        : `${dif > 0 ? "+" : "−"}${numero(Math.abs(dif / vc) * 100, 0)} %`;
    figuras.push({ rotulo: `Face à ${nome}`, valor, detalhe: `${per(alvo[0])}: Portugal ${fmt(va)}; ${comp.rotulo === "União Europeia" ? "UE" : comp.rotulo} ${fmt(vc)}` });
    break;
  }

  // Linha de referência do gráfico (ex.: objetivo de 2 % do BCE, 60 % do PIB)
  if (s.referencia && s.tipo !== "indice") {
    const d = (fim[1] as number) - s.referencia.valor;
    const rot = s.referencia.rotulo.replace(/^./, (x) => x.toUpperCase());
    figuras.push({
      rotulo: "Face à referência",
      valor: Number(d.toFixed(s.casas)) === 0 ? "Igual" : `${d > 0 ? "+" : "−"}${numero(Math.abs(d), s.casas)} ${palavraDiferenca(s.unidade).replace("pontos percentuais", "p.p.")}`,
      detalhe: rot,
    });
  }

  const quebra = quebras.length
    ? `A fonte mudou o método ${quebras.map((q) => emPeriodo(q, freq)).join(", ").replace(/, ([^,]*)$/, " e $1")}: os valores anteriores e posteriores não são diretamente comparáveis.`
    : null;
  return { figuras, quebra, de: periodoLongo(ini[0], freq), ate: periodoLongo(fim[0], freq) };
}
