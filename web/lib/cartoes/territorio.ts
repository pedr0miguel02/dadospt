/**
 * As imagens para partilhar das páginas do território: concelhos, distritos, regiões, transportes,
 * hospitais, lojas do cidadão, Segurança Social e alojamento local.
 */
import { deLugar } from "@/lib/lugares";
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { dadosAlojamento } from "../alojamentoLocal";
import type { CartaoPartilha, ItemBarra, ItemNumero } from "../cartaoPartilha";
import { lerDistritos, lerMapa, lerSerie, pastaDados } from "../dados";
import { AZUIS_MAPA, classesMapa } from "../escalaMapa";
import { numero, partesDoValor } from "../formato";
import { dadosHospitais } from "../hospitais";
import { compararNomes } from "../ordem";
import { periodoLongo } from "../periodos";
import { dadosSeguranca } from "../segurancaSocial";
import { dadosServicos } from "../servicosPublicos";
import { DISTRITOS, type Concelho, type ValorTerritorio } from "../territorio";
import { descodificar } from "../transportesTipos";
import { lista, maiuscula, n0, regiaoDoConcelho } from "./comum";

/** A fonte de um mapa: a entidade e, quando a há, a origem dos dados ("com dados do …"). */
function fonteDe(bruta: string, entidade?: string): string {
  const base = entidade ?? bruta.split(",")[0].trim();
  const limpa = bruta.replace(/\s*\(indicadores? [^)]*\)/g, "");
  const comDados = limpa.match(/com dados d[aeo]s? .+?(\([^)]*\)|$)/);
  return `Fonte: ${base}${comDados ? `, ${comDados[0].trim()}` : ""}`;
}

/** As entidades que publicam os valores mostrados (os dos ficheiros por concelho ou por distrito). */
function fontesDos(ids: string[], nivel: "concelho" | "distrito"): string {
  const entidade = (id: string) => {
    const bruta = nivel === "concelho" ? lerMapa(id)?.fonte : lerDistritos(id)?.fonte;
    return bruta ? bruta.split(",")[0].trim() : lerSerie(id)?.fonte.entidade;
  };
  const e = [...new Set(ids.map(entidade).filter((x): x is string => !!x))];
  return e.length ? `${e.length > 1 ? "Fontes" : "Fonte"}: ${lista(e)}` : "Fonte: Instituto Nacional de Estatística";
}

/** Os indicadores preferidos para os números de um concelho ou distrito, pela ordem. */
const PREFERIDOS = [
  "pt.populacao.residente", "pt.rendimentos.ganho-medio", "pt.habitacao.vendas-m2", "pt.habitacao.rendas.novos-contratos",
  "pt.populacao.envelhecimento", "pt.emprego.desemprego-registado", "pt.rendimentos.salario-liquido", "pt.populacao.saldo-natural",
  "pt.educacao.conclusao-secundario", "pt.economia.turismo",
];

function itensTerritorio(valores: ValorTerritorio[], de: string, nivel: "concelho" | "distrito", n = 6): { itens: ItemNumero[]; fonte: string } {
  const porId = new Map(valores.map((v) => [v.indicador.id, v]));
  const escolhidos = PREFERIDOS.map((id) => porId.get(id)).filter((v): v is ValorTerritorio => !!v);
  for (const v of valores) if (escolhidos.length < n && !escolhidos.includes(v)) escolhidos.push(v);
  const mostrados = escolhidos.slice(0, n);
  return { fonte: fontesDos(mostrados.map((v) => v.indicador.id), nivel), itens: mostrados.map((v) => {
    const p = partesDoValor(v.valor, v.unidade, v.casas);
    return {
      rotulo: v.indicador.nome,
      valor: p.numero,
      sufixo: p.sufixo || undefined,
      detalhe: `${maiuscula(periodoLongo(v.periodo, v.frequencia))}; ${v.posicao}.º entre ${v.de} ${de}`,
      serie: v.evolucao.length > 2 ? v.evolucao.map((e) => e[2]) : undefined,
    };
  }) };
}

export function cartaoConcelho(c: Concelho, distrito: string, valores: ValorTerritorio[]): CartaoPartilha {
  const t = itensTerritorio(valores, "concelhos", "concelho");
  const onde = distrito.startsWith("Região Autónoma") ? distrito : `distrito ${deLugar(distrito)}`;
  return {
    titulo: `${c.nome} em números`,
    subtitulo: `Os indicadores oficiais mais recentes do concelho (${onde}) e o lugar entre os concelhos com valor publicado.`,
    fonte: t.fonte,
    endereco: `lusometro.pt/concelhos/${c.slug}`,
    ficheiro: `concelho-${c.slug}`,
    visual: { tipo: "localizador", nivel: "concelho", codigo: c.codigo, itens: t.itens },
  };
}

export function cartaoDistrito(d: { codigo: string; nome: string; slug: string }, valores: ValorTerritorio[]): CartaoPartilha {
  const regiao = d.codigo === "20" || d.codigo === "30";
  const t = itensTerritorio(valores, "distritos e regiões", "distrito");
  return {
    titulo: `${regiao ? `A ${d.nome}` : `O distrito ${deLugar(d.nome)}`} em números`,
    subtitulo: `Os indicadores oficiais mais recentes ${regiao ? "da região autónoma" : "do distrito"} e o lugar entre os 18 distritos e as duas regiões autónomas.`,
    fonte: t.fonte,
    endereco: `lusometro.pt/distritos/${d.slug}`,
    ficheiro: `distrito-${d.slug}`,
    visual: { tipo: "localizador", nivel: "distrito", codigo: d.codigo, itens: t.itens },
  };
}

export function cartaoRegiao(r: { codigo: string; nome: string; slug: string; nivel: "nuts2" | "nuts3"; ambas: boolean }, valores: ValorTerritorio[], de: string): CartaoPartilha {
  const por = new Map(valores.map((v) => [v.indicador.id.replace(/\.regioes$/, ""), v]));
  const ids = r.nivel === "nuts3" || r.ambas
    ? ["ine.0014103", "pt.rendimentos.ganho-medio", "pt.habitacao.vendas-m2", "pt.habitacao.rendas.novos-contratos", "pt.populacao.envelhecimento", "pt.saude.medicos"]
    : ["pt.rendimentos.salario-liquido", "ine.0012136", "ine.0014080", "ine.0014107", "ine.0014472", "ine.0013277"];
  const escolhidos = ids.flatMap((id) => { const v = por.get(id); return v ? [v] : []; });
  return {
    titulo: `${r.nome}: a região em números`,
    subtitulo: `Os indicadores oficiais mais recentes ${de} e o lugar entre as ${r.nivel === "nuts3" || r.ambas ? "26 sub-regiões NUTS III" : "9 regiões NUTS II"}.`,
    fonte: "Fonte: Instituto Nacional de Estatística",
    endereco: `lusometro.pt/regioes/${r.slug}`,
    ficheiro: `regiao-${r.slug}`,
    visual: { tipo: "localizador", nivel: r.nivel, codigo: r.codigo, itens: escolhidos.map((v) => {
      const p = partesDoValor(v.valor, v.unidade, v.casas);
      return { rotulo: v.indicador.nome, valor: p.numero, sufixo: p.sufixo || undefined, detalhe: `${maiuscula(periodoLongo(v.periodo, v.frequencia))}; ${v.posicao}.º entre ${v.de} regiões`, serie: v.evolucao.length > 2 ? v.evolucao.map((e) => e[2]) : undefined };
    }) },
  };
}

/** Um mapa por concelho de um indicador (o período mais recente). */
function mapaConcelhos(id: string, nomes: Map<string, string>, titulo: string, endereco: string, ficheiro: string): CartaoPartilha | null {
  const m = lerMapa(id);
  const s = lerSerie(id);
  if (!m || m.nivel !== "concelho" || !m.periodos.length) return null;
  const periodo = m.periodos.at(-1)!;
  const linhas = Object.entries(m.valores[periodo] ?? {}).filter(([cod]) => nomes.has(cod)).map(([codigo, valor]) => ({ codigo, nome: nomes.get(codigo)!, valor }));
  const unidade = m.unidade || s?.unidade || "";
  return {
    titulo,
    subtitulo: `${s?.nome ?? titulo}, ${periodoLongo(periodo, m.frequencia)}, nos ${linhas.length} concelhos com valor publicado. As dez mais altas e as dez mais baixas à direita.`,
    fonte: fonteDe(m.fonte, s?.fonte.entidade),
    endereco,
    ficheiro: `${ficheiro}-${periodo}`,
    visual: { tipo: "mapa", nivel: "concelho", linhas, unidade, casas: m.casas, coluna: maiuscula(unidade || "Valor") },
  };
}

export function cartaoConcelhos(todos: Concelho[]): CartaoPartilha | null {
  return mapaConcelhos("pt.rendimentos.ganho-medio", new Map(todos.map((c) => [c.codigo, c.nome])), "O ganho médio mensal em cada concelho de Portugal", "lusometro.pt/concelhos", "concelhos-ganho-medio");
}
export function cartaoAtlas(todos: Concelho[]): CartaoPartilha | null {
  return mapaConcelhos("pt.habitacao.vendas-m2", new Map(todos.map((c) => [c.codigo, c.nome])), "O preço das casas por m² em cada concelho de Portugal", "lusometro.pt/concelhos/atlas", "concelhos-preco-casas-m2");
}
export function cartaoEncontrar(todos: Concelho[]): CartaoPartilha | null {
  return mapaConcelhos("pt.populacao.envelhecimento", new Map(todos.map((c) => [c.codigo, c.nome])), "O envelhecimento em cada concelho de Portugal", "lusometro.pt/concelhos/encontrar", "concelhos-envelhecimento");
}
export function cartaoCompararConcelhos(todos: Concelho[]): CartaoPartilha | null {
  return mapaConcelhos("pt.habitacao.rendas.novos-contratos", new Map(todos.map((c) => [c.codigo, c.nome])), "A renda das casas por m² em cada concelho de Portugal", "lusometro.pt/concelhos/comparar", "concelhos-rendas-m2");
}

/** Um mapa por distrito e região autónoma (o período mais recente). */
function mapaDistritos(id: string, titulo: string, endereco: string, ficheiro: string): CartaoPartilha | null {
  const d = lerDistritos(id);
  const s = lerSerie(id);
  if (!d || !d.periodos.length) return null;
  const periodo = d.periodos.at(-1)!;
  const linhas = d.distritos.filter((x) => typeof x.valores[periodo] === "number").map((x) => ({ codigo: x.codigo, nome: x.nome, valor: x.valores[periodo] }));
  return {
    titulo,
    subtitulo: `${s?.nome ?? titulo}, ${periodo}, nos 18 distritos e nas regiões autónomas dos Açores e da Madeira.`,
    fonte: fonteDe(d.fonte, s?.fonte.entidade),
    endereco,
    ficheiro: `${ficheiro}-${periodo}`,
    visual: { tipo: "mapa", nivel: "distrito", linhas, unidade: d.unidade || s?.unidade || "", casas: d.casas, coluna: maiuscula(d.unidade || s?.unidade || "Valor") },
  };
}
export const cartaoDistritos = () => mapaDistritos("pt.populacao.residente", "A população de cada distrito de Portugal", "lusometro.pt/distritos", "distritos-populacao");
export const cartaoCompararDistritos = () => mapaDistritos("pt.populacao.saldo-natural", "Nascimentos menos óbitos em cada distrito de Portugal", "lusometro.pt/distritos/comparar", "distritos-saldo-natural");

export function cartaoRegioes(nomes: Map<string, string>, endereco = "lusometro.pt/regioes"): CartaoPartilha | null {
  const m = lerMapa("pt.europa.pib-per-capita-ppc");
  const s = lerSerie("pt.europa.pib-per-capita-ppc");
  if (!m || !m.periodos.length) return null;
  const periodo = m.periodos.at(-1)!;
  const linhas = Object.entries(m.valores[periodo] ?? {}).map(([codigo, valor]) => ({ codigo, nome: nomes.get(codigo) ?? codigo, valor }));
  return {
    titulo: "A riqueza de cada região de Portugal, ao lado da média da UE",
    subtitulo: `PIB por habitante em paridades de poder de compra nas sub-regiões NUTS III, em ${periodo}, em percentagem da média da União Europeia (UE = 100).`,
    fonte: fonteDe(m.fonte, s?.fonte.entidade),
    endereco,
    ficheiro: `regioes-pib-por-habitante-${periodo}`,
    visual: { tipo: "mapa", nivel: m.nivel, versao: m.versao, linhas, unidade: m.unidade, casas: m.casas, coluna: "% da média da UE" },
  };
}

// ---------------------------------------------------------------------------------------------

/** O metro de Lisboa e do Porto, desenhados com as cores das linhas. */
export function cartaoTransportes(): CartaoPartilha | null {
  const ler = (chave: string) => {
    const f = path.join(pastaDados(), "transportes", `${chave}.json`);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as {
      nome: string; caixa: [number, number, number, number]; linhas: [string, string, string, number, number, number][];
      tracados: Record<string, { t: string[]; p: number[] }>; paragens: { ids: string[]; xy?: number[] } & Record<string, unknown>; fonte: string;
    }) : null;
  };
  const redes = [ler("metro-lisboa"), ler("metro-porto")].filter((r): r is NonNullable<typeof r> => !!r);
  if (!redes.length) return null;
  const desenho = redes.map((r) => {
    const [, lat0, , lat1] = r.caixa;
    const cosf = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
    const porId = new Map(r.linhas.map((l) => [l[0], l]));
    const linhas = Object.entries(r.tracados).filter(([id]) => porId.has(id)).map(([id, t]) => ({
      cor: /^#[0-9a-f]{6}$/i.test(porId.get(id)![2]) ? porId.get(id)![2] : "#2443b5",
      tracos: t.t.map((cod) => descodificar(cod).map(([x, y]) => [x * cosf, y] as [number, number])),
    }));
    const xy = (r.paragens as { xy?: number[] }).xy ?? [];
    const estacoes: [number, number][] = [];
    for (let i = 0; i + 1 < xy.length; i += 2) estacoes.push([xy[i] * cosf, xy[i + 1]]);
    // As linhas pelo nome curto, sem os serviços expressos (o Bx do Porto é a linha B)
    const nomes = r.linhas.map((l) => l[0]).filter((id) => !/x$/i.test(id));
    return { nome: r.nome, detalhe: `Linhas ${lista(nomes)}`, linhas, estacoes };
  });
  return {
    titulo: "O metro de Lisboa e do Porto",
    subtitulo: "As linhas e as estações das duas redes de metro do país, com as cores de cada linha.",
    fonte: "Fontes: Metropolitano de Lisboa (CC BY 4.0) e Metro do Porto, GTFS",
    endereco: "lusometro.pt/transportes",
    ficheiro: "transportes-metro-lisboa-porto",
    visual: { tipo: "rede", redes: desenho },
  };
}

export function cartaoHospitais(): CartaoPartilha | null {
  const d = dadosHospitais();
  const ind = d?.indicadores.find((i) => i.id === "consultas");
  if (!d || !ind) return null;
  const com = d.instituicoes.filter((i) => typeof i.v[ind.id] === "number");
  const { porCodigo, classes } = classesMapa(com.map((i) => ({ codigo: i.n, valor: i.v[ind.id] })));
  const ord = [...com].sort((a, b) => b.v[ind.id] - a.v[ind.id]);
  return {
    titulo: "As primeiras consultas a tempo nos hospitais do SNS",
    subtitulo: `${ind.descricao} ${maiuscula(periodoLongo(ind.periodo, "mensal"))}.`,
    fonte: "Fonte: Portal da Transparência do SNS",
    endereco: "lusometro.pt/hospitais",
    ficheiro: `hospitais-consultas-a-tempo-${ind.periodo}`,
    visual: {
      tipo: "pontos",
      titulo: "% das primeiras consultas a tempo",
      pontos: com.map((i) => ({ lat: i.lat, lon: i.lon, regiao: i.lon < -20 ? "acores" : i.lon < -15 ? "madeira" : "continente", cor: AZUIS_MAPA[porCodigo.get(i.n) ?? 0], r: 8 })),
      legenda: [...classes].reverse().map((c) => ({ cor: AZUIS_MAPA[c.indice], rotulo: c.rotulo })),
      lado: [
        { rotulo: "A mais alta", valor: numero(ord[0].v[ind.id], 1), sufixo: "%", detalhe: ord[0].n },
        { rotulo: "A mais baixa", valor: numero(ord.at(-1)!.v[ind.id], 1), sufixo: "%", detalhe: ord.at(-1)!.n },
      ],
    },
  };
}

export function cartaoServicos(): CartaoPartilha | null {
  const d = dadosServicos();
  if (!d) return null;
  const com = d.pontos.filter((p) => typeof p.lat === "number" && typeof p.lon === "number");
  const lojas = d.pontos.filter((p) => p.t === "loja").length;
  const espacos = d.pontos.filter((p) => p.t === "espaco").length;
  const concelhos = new Set(d.pontos.map((p) => p.c)).size;
  const insular = d.pontos.some((p) => regiaoDoConcelho(p.c) !== "continente");
  return {
    titulo: "Onde tratar de assuntos com o Estado",
    subtitulo: `As Lojas do Cidadão e os Espaços Cidadão ${insular ? "do país" : "do continente"}, na rede publicada pela Agência para a Reforma Tecnológica do Estado.`,
    fonte: `Fonte: ${d.fonte}`,
    endereco: "lusometro.pt/servicos-publicos",
    ficheiro: "lojas-e-espacos-cidadao",
    visual: {
      tipo: "pontos",
      pontos: [...com.filter((p) => p.t === "espaco"), ...com.filter((p) => p.t === "loja")].map((p) => ({ lat: p.lat!, lon: p.lon!, regiao: regiaoDoConcelho(p.c), cor: p.t === "loja" ? "#2443b5" : "#1a9e77", r: p.t === "loja" ? 8 : 4.5 })),
      legenda: [{ cor: "#2443b5", rotulo: "Loja do Cidadão" }, { cor: "#1a9e77", rotulo: "Espaço Cidadão" }],
      lado: [
        { rotulo: "Lojas do Cidadão", valor: n0(lojas), detalhe: "Vários serviços públicos no mesmo espaço" },
        { rotulo: "Espaços Cidadão", valor: n0(espacos), detalhe: "Balcões de atendimento assistido, muitas vezes nas juntas e câmaras" },
        { rotulo: "Concelhos", valor: n0(concelhos), detalhe: "Com pelo menos uma Loja ou um Espaço Cidadão" },
      ],
    },
  };
}

export function cartaoSeguranca(nomes: Map<string, string>): CartaoPartilha | null {
  const ind = dadosSeguranca().find((i) => i.id === "pt.protecao-social.pensao-media") ?? dadosSeguranca()[0];
  if (!ind) return null;
  const linhas = Object.entries(ind.valores).filter(([c]) => nomes.has(c)).map(([codigo, valor]) => ({ codigo, nome: nomes.get(codigo)!, valor }));
  const s = lerSerie(ind.id);
  const m = lerMapa(ind.id);
  return {
    titulo: `${ind.curto} em cada concelho de Portugal`,
    subtitulo: `${ind.nome}, ${ind.periodo}. As dez mais altas e as dez mais baixas à direita.`,
    fonte: m ? fonteDe(m.fonte) : `Fonte: ${s?.fonte.entidade ?? "Instituto Nacional de Estatística"}`,
    endereco: "lusometro.pt/seguranca-social",
    ficheiro: `seguranca-social-${ind.slug}-${ind.periodo}`,
    visual: { tipo: "mapa", nivel: "concelho", linhas, unidade: ind.unidade, casas: ind.casas, coluna: maiuscula(ind.unidade) },
  };
}

export function cartaoAlojamento(): CartaoPartilha | null {
  const d = dadosAlojamento();
  if (!d) return null;
  const top: ItemBarra[] = Object.values(d.concelhos).sort((a, b) => b.n - a.n || compararNomes(a.nome, b.nome)).slice(0, 12).map((c) => ({ nome: c.nome, valor: c.n, texto: n0(c.n) }));
  return {
    titulo: "O alojamento local em Portugal",
    subtitulo: `As casas registadas para turistas no Registo Nacional de Alojamento Local, a ${d.ultimo_registo.split("-").reverse().join("/")}.`,
    fonte: "Fonte: Turismo de Portugal, Registo Nacional de Alojamento Local",
    endereco: "lusometro.pt/alojamento-local",
    ficheiro: `alojamento-local-${d.ultimo_registo}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", colunas: 3, itens: [
          { rotulo: "Registos", valor: n0(d.total), detalhe: "Alojamentos locais registados" },
          { rotulo: "Capacidade", valor: n0(d.utentes), sufixo: "utentes", detalhe: "Quantas pessoas podem acolher" },
          { rotulo: "Freguesias", valor: n0(d.freguesias_com_al), detalhe: "Com pelo menos um alojamento local" },
        ] },
        { tipo: "barras", coluna: "Os concelhos com mais registos", itens: top },
      ],
    },
  };
}

export { DISTRITOS };
