/**
 * As imagens para partilhar das páginas de Explorar e das páginas do site: histórias, máquina do
 * tempo, «Acha que sabe?», o ano em números, infográficos, fontes, glossário, perguntas frequentes,
 * sobre, simuladores e a página inicial.
 */
import "server-only";

import type { Ano } from "../ano";
import type { CartaoPartilha, ItemLista, ItemNumero, SerieLinha } from "../cartaoPartilha";
import { numerosCompletos } from "../contagem";
import { lerSerie, type Resumo } from "../dados";
import { FAQ } from "../faq";
import { numero, partesDoValor, valorComUnidade } from "../formato";
import type { Historia, PassoH } from "../historias";
import type { IndicadorMaquina } from "../maquinaTipos";
import { periodoLongo } from "../periodos";
import { NOME_TEMA, TEMAS } from "../temas";
import type { Frequencia } from "../tipos";
import { itemDeResumo, itensDe, lista, maiuscula, n0 } from "./comum";
import { FONTES_OFICIAIS } from "../fontesOficiais";

/** A frequência de uma série das histórias pelo passo entre pontos (x é o ano com fração). */
function frequenciaDe(xs: number[]): Frequencia {
  let passo = Infinity;
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 1e-6) passo = Math.min(passo, xs[i] - xs[i - 1]);
  return passo < 0.15 ? "mensal" : passo < 0.4 ? "trimestral" : passo < 0.75 ? "semestral" : "anual";
}
/** O período (como nos ficheiros: 2024-03, 2024-Q1, 2024-S1, 2024) de um ponto x. */
function periodoDe(x: number, f: Frequencia): string {
  const ano = Math.floor(x + 1e-6);
  const fr = x - ano;
  if (f === "mensal") return `${ano}-${String(Math.round(fr * 12) + 1).padStart(2, "0")}`;
  if (f === "trimestral") return `${ano}-Q${Math.round(fr * 4) + 1}`;
  if (f === "semestral") return `${ano}-S${Math.round(fr * 2) + 1}`;
  return String(ano);
}
const CORES_HISTORIA = ["#1764f2", "#d6337f", "#0e9384", "#f0912b", "#8d9893"];

/** Uma cena de uma história: a série em linhas ou barras, com o que a cena conta. */
export function cartaoCena(h: Historia, passo: PassoH, k: number): CartaoPartilha {
  const series: SerieLinha[] = passo.series.filter((s) => s.pontos.length > 1).slice(0, 4).map((s, i) => {
    const pontos = s.pontos.filter((p) => passo.desde === undefined || p.x >= passo.desde), freq = frequenciaDe(pontos.map((p) => p.x));
    return { rotulo: s.rotulo, pontos: pontos.map((p) => [periodoDe(p.x, freq), p.v, 0] as [string, number, 0]), freq, cor: CORES_HISTORIA[i % CORES_HISTORIA.length], principal: i === 0 };
  });
  return {
    titulo: passo.titulo,
    subtitulo: passo.texto.replace(/\*\*/g, ""),
    destaque: h.titulo,
    fonte: `${h.fontes.length > 1 ? "Fontes" : "Fonte"}: ${lista(h.fontes.map((f) => f.nome))}`,
    endereco: `lusometro.pt/historias/${h.slug}`,
    ficheiro: `historia-${h.slug}-${k + 1}`,
    visual: { tipo: "linha", series, unidade: passo.series[0]?.sufixo?.trim() ?? "", tituloEixo: passo.eixo, zero: passo.zero ?? passo.tipo !== "linha", grafico: passo.tipo === "barras" || passo.tipo === "meses" ? "barras" : "linhas" },
  };
}
/** Uma história: o gráfico da primeira cena, com o texto da história. */
export const cartaoHistoria = (h: Historia): CartaoPartilha => ({ ...cartaoCena(h, h.passos[0], 0), titulo: h.titulo, subtitulo: h.subtitulo, destaque: h.passos[0].titulo, ficheiro: `historia-${h.slug}` });

export function cartaoHistorias(lista_: Historia[]): CartaoPartilha | null {
  if (!lista_.length) return null;
  return {
    titulo: "Histórias contadas com os números de Portugal",
    subtitulo: `${lista_.length} histórias em gráficos, passo a passo, feitas só com dados oficiais.`,
    fonte: "Fontes: as de cada história, indicadas no fim de cada uma",
    endereco: "lusometro.pt/historias",
    ficheiro: "historias",
    visual: { tipo: "lista", colunas: 2, itens: lista_.slice(0, 12).map((h): ItemLista => ({ titulo: h.titulo, texto: h.subtitulo })) },
  };
}

/** A máquina do tempo: o valor de hoje e o do primeiro ano, com a linha pelo meio. */
export function cartaoMaquina(inds: IndicadorMaquina[]): CartaoPartilha | null {
  const PREFERIDOS = ["pt.emprego.salario-minimo", "pt.populacao.esperanca-vida", "pt.precos.ipc.media12", "pt.emprego.desemprego.taxa", "pt.populacao.residente", "pt.financas.divida-pib"];
  const porId = new Map(inds.map((i) => [i.id, i]));
  const escolhidos = PREFERIDOS.map((id) => porId.get(id)).filter((i): i is IndicadorMaquina => !!i);
  for (const i of inds) if (escolhidos.length < 6 && !escolhidos.includes(i)) escolhidos.push(i);
  const itens: ItemNumero[] = escolhidos.slice(0, 6).map((i) => {
    const anos = Object.keys(i.valores).map(Number).sort((a, b) => a - b);
    const primeiro = anos[0];
    const suf = i.sufixo.trim();
    return {
      rotulo: i.nome,
      valor: numero(i.agora.v, i.casas),
      sufixo: suf || undefined,
      detalhe: `${maiuscula(i.agora.quando)}; em ${primeiro}: ${numero(i.valores[primeiro], i.casas)}${suf ? ` ${suf}` : ""}`,
      serie: anos.map((a) => i.valores[a]),
    };
  });
  if (itens.length < 3) return null;
  const fontes = [...new Set(escolhidos.slice(0, 6).map((i) => lerSerie(i.id)?.fonte.entidade).filter((x): x is string => !!x))];
  return {
    titulo: "Portugal ontem e hoje",
    subtitulo: "O valor mais recente de alguns indicadores e o do primeiro ano com dados, com a linha de todos os anos pelo meio.",
    fonte: `${fontes.length > 1 ? "Fontes" : "Fonte"}: ${lista(fontes)}`,
    endereco: "lusometro.pt/maquina-do-tempo",
    ficheiro: "maquina-do-tempo",
    visual: { tipo: "numeros", colunas: 3, itens },
  };
}

/** «Acha que sabe?»: as perguntas, sem as respostas. */
export function cartaoAcha(ps: { pergunta: string; quando?: string }[]): CartaoPartilha | null {
  if (ps.length < 3) return null;
  return {
    titulo: "Acha que sabe? Os números de Portugal",
    subtitulo: "Dez perguntas tiradas à sorte, com a resposta oficial depois de cada palpite. Quantos pontos faz?",
    fonte: "Fontes: as de cada pergunta, indicadas na resposta",
    endereco: "lusometro.pt/acha-que-sabe",
    ficheiro: "acha-que-sabe",
    visual: { tipo: "lista", colunas: 2, itens: ps.slice(0, 8).map((p, k): ItemLista => ({ titulo: p.pergunta, etiqueta: `${k + 1}.ª` })) },
  };
}

/** O ano em números: quantos valores, os máximos e mínimos de sempre e os lugares na UE. */
export function cartaoAno(a: Ano): CartaoPartilha {
  const recordes: ItemLista[] = [
    ...a.maximos.slice(0, 4).map((r): ItemLista => ({ titulo: r.nome, etiqueta: "Máximo", cor: "#1764f2", texto: `${valorComUnidade(r.valor, r.unidade, r.casas)}, ${r.periodo}; o mais alto desde ${r.desde}` })),
    ...a.minimos.slice(0, 4).map((r): ItemLista => ({ titulo: r.nome, etiqueta: "Mínimo", cor: "#1a7f6b", texto: `${valorComUnidade(r.valor, r.unidade, r.casas)}, ${r.periodo}; o mais baixo desde ${r.desde}` })),
  ];
  return {
    titulo: `${a.ano} em números`,
    subtitulo: `O ano em Portugal nos dados oficiais${a.completo ? "" : `, até ${a.ate}`}: quantos valores foram publicados e os máximos e mínimos de sempre.`,
    fonte: "Fontes: as de cada indicador (INE, Eurostat, Banco de Portugal e outras entidades oficiais)",
    endereco: `lusometro.pt/ano/${a.ano}`,
    ficheiro: `ano-${a.ano}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", colunas: 3, itens: [
          { rotulo: "Valores oficiais", valor: n0(a.valores), detalhe: `Sobre ${a.ano}, nos indicadores do Lusómetro` },
          { rotulo: "Indicadores", valor: n0(a.indicadores), detalhe: "Com pelo menos um valor do ano" },
          { rotulo: "Fontes", valor: n0(a.fontes), detalhe: "Entidades oficiais" },
        ] },
        ...(recordes.length ? [{ tipo: "lista" as const, colunas: 2 as const, itens: recordes }] : []),
      ],
    },
  };
}

/** Os infográficos: alguns dos números que desenham. */
export function cartaoInfograficos(): CartaoPartilha | null {
  const { itens, fontes } = itensDe(["esperanca-de-vida", "desemprego", "inflacao", "preco-das-casas", "divida-publica", "eletricidade-renovavel"]);
  if (itens.length < 3) return null;
  return {
    titulo: "Portugal em infográficos",
    subtitulo: "Os números principais do país, desenhados a partir dos dados oficiais mais recentes.",
    fonte: `${fontes.length > 1 ? "Fontes" : "Fonte"}: ${lista(fontes)}`,
    endereco: "lusometro.pt/infograficos",
    ficheiro: "infograficos",
    visual: { tipo: "numeros", colunas: 3, itens },
  };
}

/** A página inicial: os seis indicadores principais. */
export function cartaoInicio(principais: Resumo[]): CartaoPartilha | null {
  if (principais.length < 3) return null;
  const fontes = [...new Set(principais.flatMap((r) => r.fonte.split(/\s*\/\s*/)))];
  return {
    titulo: "Portugal em seis números",
    subtitulo: "Os indicadores principais do país, com o último valor oficial, a variação e a linha dos últimos dez anos.",
    fonte: `Fontes: ${lista(fontes)}`,
    endereco: "lusometro.pt",
    ficheiro: "portugal-em-seis-numeros",
    visual: { tipo: "numeros", colunas: 3, itens: principais.map((r) => itemDeResumo(r)) },
  };
}

/** As fontes: quantos indicadores vêm de cada entidade. */
export function cartaoFontes(): CartaoPartilha | null {
  const n = numerosCompletos();
  const porFonte = [...n.porFonte].filter((f) => f.n > 0).sort((a, b) => b.n - a.n);
  if (!porFonte.length) return null;
  const top = porFonte.slice(0, 10);
  const resto = porFonte.slice(10).reduce((s, f) => s + f.n, 0);
  return {
    titulo: "De onde vêm os números do Lusómetro",
    subtitulo: `${n0(n.indicadores)} indicadores, todos de fontes oficiais. Quantos vêm de cada entidade.`,
    fonte: "Fonte: Lusómetro, contagem dos indicadores por fonte",
    endereco: "lusometro.pt/fontes",
    ficheiro: "fontes",
    visual: {
      tipo: "barras",
      coluna: "Indicadores",
      itens: [
        ...top.map((f) => ({ nome: f.nome, valor: f.n, texto: n0(f.n) })),
        ...(resto ? [{ nome: `Outras ${porFonte.length - 10} entidades`, valor: resto, texto: n0(resto), cor: "#8d9893" }] : []),
      ],
    },
  };
}

/** O glossário: alguns termos e o que querem dizer. */
export function cartaoGlossario(termos: { id: string; termo: string; texto: string }[]): CartaoPartilha | null {
  const PREFERIDOS = ["pib", "inflacao", "ppc", "mediana", "euribor", "taxa-de-desemprego", "ajustado-de-sazonalidade", "variacao-homologa"];
  const porId = new Map(termos.map((t) => [t.id, t]));
  const escolhidos = PREFERIDOS.map((id) => porId.get(id)).filter((t): t is (typeof termos)[number] => !!t);
  for (const t of termos) if (escolhidos.length < 6 && !escolhidos.includes(t)) escolhidos.push(t);
  const curto = (t: string) => {
    const limpo = t.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    const frase = limpo.split(/(?<=\.)\s/)[0];
    return frase.length > 150 ? `${frase.slice(0, 147).trimEnd()}…` : frase;
  };
  return {
    titulo: "O que querem dizer os números",
    subtitulo: `${termos.length} termos explicados em português simples, do PIB à Euribor.`,
    fonte: "Fonte: Lusómetro, glossário",
    endereco: "lusometro.pt/glossario",
    ficheiro: "glossario",
    visual: { tipo: "lista", colunas: 2, itens: escolhidos.slice(0, 6).map((t): ItemLista => ({ titulo: t.termo, texto: curto(t.texto) })) },
  };
}

export function cartaoFaq(): CartaoPartilha {
  const todas = FAQ.flatMap((c) => c.perguntas);
  return {
    titulo: "Perguntas frequentes sobre o Lusómetro",
    subtitulo: `As respostas a ${todas.length} perguntas sobre os dados, as fontes e o site.`,
    fonte: "Fonte: Lusómetro",
    endereco: "lusometro.pt/faq",
    ficheiro: "perguntas-frequentes",
    visual: { tipo: "lista", colunas: 2, itens: todas.slice(0, 10).map((p): ItemLista => ({ titulo: p.pergunta })) },
  };
}

/** Sobre: o site em números. */
export function cartaoSobre(): CartaoPartilha {
  const n = numerosCompletos();
  return {
    titulo: "O Lusómetro em números",
    subtitulo: "Os dados oficiais sobre Portugal num só sítio, atualizados todos os dias, sem estimativas próprias.",
    fonte: "Fonte: Lusómetro",
    endereco: "lusometro.pt/sobre",
    ficheiro: "sobre-o-lusometro",
    visual: {
      tipo: "numeros",
      colunas: 3,
      itens: [
        { rotulo: "Indicadores", valor: n0(n.indicadores), detalhe: "Todos de fontes oficiais" },
        { rotulo: "Valores oficiais", valor: n0(n.valores), detalhe: "Guardados nas séries do site" },
        { rotulo: "Fontes", valor: n0(FONTES_OFICIAIS.length), detalhe: "INE, Eurostat, Banco de Portugal e outras entidades oficiais" },
        { rotulo: "Temas", valor: n0(TEMAS.length), detalhe: `Da ${TEMAS[0].nome.toLowerCase()} à ${TEMAS[TEMAS.length - 1].nome.toLowerCase()}` },
        ...(n.desde ? [{ rotulo: "Desde", valor: n.desde, detalhe: n.desdeIndicador ? `O valor mais antigo: ${n.desdeIndicador.nome.toLowerCase()}` : undefined }] : []),
      ],
    },
  };
}

/** Os simuladores: a lista, com o que cada um faz. */
export function cartaoSimuladores(menu: { nome: string; resumo?: string }[]): CartaoPartilha {
  return {
    titulo: "Os simuladores do Lusómetro",
    subtitulo: `${menu.length} simuladores para fazer contas à vida: salário, IRS, crédito, rendas, impostos e mais.`,
    fonte: "Fontes: as de cada simulador, indicadas na sua página",
    endereco: "lusometro.pt/simuladores",
    ficheiro: "simuladores",
    visual: { tipo: "lista", colunas: 2, itens: menu.slice(0, 16).map((m): ItemLista => ({ titulo: m.nome, texto: m.resumo })) },
  };
}

export { NOME_TEMA, periodoLongo, partesDoValor };

/** As páginas de informação (privacidade, termos, acessibilidade): o índice das secções. */
export function cartaoIndice(titulo: string, subtitulo: string, seccoes: string[], caminho: string): CartaoPartilha {
  return {
    titulo,
    subtitulo,
    fonte: "Fonte: Lusómetro",
    endereco: `lusometro.pt/${caminho}`,
    ficheiro: caminho,
    visual: { tipo: "lista", colunas: 2, itens: seccoes.map((s, k): ItemLista => ({ titulo: s.replace(/^\d+\.\s*/, ""), etiqueta: `${k + 1}` })) },
  };
}
