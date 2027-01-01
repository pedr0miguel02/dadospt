/**
 * As imagens para partilhar das páginas de política: eleições, Parlamento, Presidente, democracia,
 * Orçamento do Estado, contratos públicos, finanças das câmaras e fundos europeus.
 * As cores e os símbolos dos partidos são os das páginas.
 */
import { duracao as tempoNoGoverno, pessoas, type DadosGovernos } from "../governosTipos";
import { destinoDe, partidosAR, votosDesenho } from "@/lib/votosParlamento";
import { dataLonga } from "@/lib/periodos";
import { dadosRecentes, dosUltimosDias, quantosPorLer } from "@/lib/recentes";
import { dadosAlteracoes } from "@/lib/alteracoes";
import { comPrazo, dadosConcursos } from "@/lib/concursos";
import { diasAte, hojeLisboa } from "@/lib/concursosTipos";
import "server-only";

import { dadosLupa, fichasEmpresas, fichasEntidades } from "../lupa";
import { anosDasCamaras, linhasDasCamaras } from "../camarasPorAno";

import SIMBOLOS from "../simbolosPartidos.json";
import { dadosAgendaAR } from "../agendaAR";
import { dadosAutarquias, anosDivida, financasDaCamara } from "../autarquias";
import type { CartaoPartilha, ItemBarra, ItemLista, ItemNumero, PartidoHemiciclo, SegmentoFaixa } from "../cartaoPartilha";
import { historicoDaCamara, rubricaEmTodas } from "../contasLongas";
import { dadosContratos } from "../contratos";
import { dadosNatal, somaEpoca } from "../natal";
import { dadosChefes } from "../chefes";
import { duracao } from "../chefesTipos";
import { dadosDemocracia } from "../democracia";
import { autarquicas, nacionais, regionais, resumoAutarquicas, type TipoNacional } from "../eleicoes";
import { candidaturas, dataPorExtenso, participacao, sobreValidos, type Candidatura } from "../eleicoesCalc";
import { numero } from "../formato";
import { dadosFundos } from "../fundos";
import { dadosOrcamento } from "../orcamento";
import { type DadosEuropeu, type Eurodeputado, NOME_GRUPO, partidoPE, PARTIDOS_PE, slugMep } from "../europeu";
import { paresCidades } from "../europeuDados";
import { contasPorGrupo, daEsquerdaParaADireita, dadosGoverno, dadosParlamento, ePrimeiroMinistro, resumoLegislatura } from "../parlamento";
import { ordemEspetro, partido } from "../partidos";
import { dadosPresidencia, PRESIDENTES } from "../presidente";
import { concelhos, DISTRITOS } from "../territorio";
import { lista, n0 } from "./comum";

const TEM_SIMBOLO = new Set(Object.keys(SIMBOLOS as Record<string, unknown>));
const CINZA = "#8d9893";

/** A cor de um partido (hexadecimal, a do tema claro). */
const cor = (id: string) => partido(id).claro;

/** Os símbolos de uma candidatura: os dos partidos que os têm (a CDU com os do PCP e do PEV). */
function simbolosDe(ids: string[]): string[] {
  return ids.flatMap((id) => (id === "cdu" ? ["pcp", "pev"] : [id])).filter((id) => TEM_SIMBOLO.has(id));
}

/** Os grupos parlamentares: o partido (da lista das eleições) e o símbolo de cada um. */
const PARTIDO_DO_GRUPO: Record<string, string> = {
  PSD: "psd", CH: "ch", PS: "ps", IL: "il", L: "livre", PCP: "cdu", "CDS-PP": "cds", BE: "be", JPP: "jpp", PAN: "pan", PEV: "pev",
};
const SIMBOLO_DO_GRUPO: Record<string, string> = { PS: "ps", PSD: "psd", CH: "ch", IL: "il", L: "livre", PCP: "pcp", BE: "be", "CDS-PP": "cds", PAN: "pan", JPP: "jpp", PEV: "pev" };
const corDoGrupo = (sigla: string) => (PARTIDO_DO_GRUPO[sigla] ? cor(PARTIDO_DO_GRUPO[sigla]) : CINZA);
const simboloDoGrupo = (sigla: string) => (SIMBOLO_DO_GRUPO[sigla] && TEM_SIMBOLO.has(SIMBOLO_DO_GRUPO[sigla]) ? [SIMBOLO_DO_GRUPO[sigla]] : []);

/** Os lugares de cada candidatura, da esquerda para a direita, para o hemiciclo. */
function hemiciclo(cands: Candidatura[]): PartidoHemiciclo[] {
  return cands
    .filter((c) => c.mandatos > 0)
    .sort((a, b) => ordemEspetro(a.id) - ordemEspetro(b.id) || b.mandatos - a.mandatos)
    .map((c) => ({ sigla: c.sigla, nome: c.nome || c.sigla, lugares: c.mandatos, cor: cor(c.partidos[0]?.id ?? c.id), simbolos: simbolosDe(c.partidos.map((p) => p.id)) }));
}

/** As candidaturas mais votadas como barras (as outras juntas numa só, quando são muitas). */
function barrasVotos(cands: Candidatura[], n = 8, presidenciais = false): ItemBarra[] {
  const principais = cands.slice(0, n);
  const itens: ItemBarra[] = principais.map((c) => ({
    nome: presidenciais ? c.sigla : c.sigla,
    valor: c.pct,
    texto: `${numero(c.pct, 1)} %`,
    cor: cor(c.partidos[0]?.id ?? c.id),
    simbolos: presidenciais ? undefined : simbolosDe(c.partidos.map((p) => p.id)),
    detalhe: presidenciais ? c.nome || undefined : c.mandatos ? `${c.mandatos} ${c.mandatos === 1 ? "mandato" : "mandatos"}` : undefined,
  }));
  const resto = cands.slice(n);
  if (resto.length) {
    const pct = resto.reduce((s, c) => s + c.pct, 0);
    itens.push({ nome: `Outras ${resto.length} candidaturas`, valor: pct, texto: `${numero(pct, 1)} %`, cor: CINZA });
  }
  return itens;
}

const NOMES_TIPO: Record<TipoNacional, string> = { legislativas: "Eleições legislativas", presidenciais: "Eleições presidenciais", europeias: "Eleições europeias" };

/** A última eleição nacional de um tipo: o hemiciclo (quando há mandatos) e os votos. */
export function cartaoEleicaoNacional(tipo: TipoNacional): CartaoPartilha | null {
  const { fonte, eleicoes } = nacionais(tipo);
  const e = eleicoes.at(-1);
  if (!e) return null;
  const pr = tipo === "presidenciais" ? e.id : undefined;
  const cands = candidaturas(e.total, pr);
  if (!cands.length) return null;
  const part = participacao(e.total);
  const volta = /-(\d)$/.exec(e.id)?.[1];
  const ano = e.id.slice(0, 4);
  const base = sobreValidos(pr) ? "dos votos válidos (sem brancos nem nulos)" : "dos votantes, como nos resultados do MAI";
  const titulo = tipo === "presidenciais"
    ? `Presidenciais de ${ano}${volta ? `, ${volta}.ª volta` : ""}: resultados em Portugal`
    : `${NOMES_TIPO[tipo]} de ${ano}: resultados em Portugal`;
  const subtitulo = `${dataPorExtenso(e.data)}. Percentagens ${base}${part !== null ? `; participação de ${numero(part, 1)} %` : ""}.`;
  const total = cands.reduce((s, c) => s + c.mandatos, 0);
  // O hemiciclo só com muitos lugares (os 21 eurodeputados ficam melhor em barras, com os mandatos)
  const comHemiciclo = tipo !== "presidenciais" && total >= 100;
  if (tipo === "presidenciais") {
    const primeira = volta === "2" ? eleicoes.find((x) => x.id === `${ano}-1`) : null;
    const c1 = primeira ? candidaturas(primeira.total, primeira.id) : null;
    const eleito = cands[0];
    return {
      titulo: `Presidenciais de ${ano}: resultados em Portugal`,
      subtitulo: `${primeira ? `1.ª volta a ${dataPorExtenso(primeira.data)}, 2.ª volta a ${dataPorExtenso(e.data)}` : dataPorExtenso(e.data)}. Percentagens ${base}.`,
      fonte: `Fonte: ${fonte.entidade}`,
      endereco: "lusometro.pt/eleicoes/presidenciais",
      ficheiro: `presidenciais-${ano}`,
      visual: {
        tipo: "compor",
        partes: [
          { tipo: "numeros", colunas: 2, itens: [
            { rotulo: "Eleito", valor: eleito.sigla, detalhe: `${numero(eleito.pct, 1)} % na ${volta ?? "1"}.ª volta${eleito.nome ? `; apoio: ${eleito.nome}` : ""}`, cor: cor(eleito.partidos[0]?.id ?? eleito.id) },
            { rotulo: "Participação", valor: part !== null ? numero(part, 1) : "—", sufixo: "%", detalhe: `Na ${volta ?? "1"}.ª volta` },
          ] },
          { tipo: "barras", coluna: volta === "2" ? "2.ª volta" : "Votos", itens: barrasVotos(cands, 8, true) },
          ...(c1 ? [{ tipo: "barras" as const, coluna: "1.ª volta", itens: barrasVotos(c1, 8, true) }] : []),
        ],
      },
    };
  }
  return {
    titulo,
    subtitulo,
    fonte: `Fonte: ${fonte.entidade}`,
    endereco: `lusometro.pt/eleicoes/${tipo}`,
    ficheiro: `${tipo}-${e.id}`,
    visual: comHemiciclo
      ? {
          tipo: "compor",
          partes: [
            { tipo: "hemiciclo", total, partidos: hemiciclo(cands), maioria: tipo === "legislativas" ? Math.floor(total / 2) + 1 : undefined, legenda: "deputados" },
            { tipo: "barras", coluna: "Votos", itens: barrasVotos(cands) },
          ],
        }
      : { tipo: "barras", coluna: total ? `Votos (e mandatos, entre ${total})` : "Votos", itens: barrasVotos(cands) },
  };
}

/** As últimas autárquicas: quantas câmaras ganhou cada partido. */
export function cartaoAutarquicas(): CartaoPartilha | null {
  const { fonte, eleicoes } = autarquicas();
  const e = eleicoes.at(-1);
  if (!e) return null;
  const r = resumoAutarquicas(e);
  const total = r.camaras.reduce((s, g) => s + g.total, 0);
  const itens: ItemBarra[] = r.camaras.slice(0, 10).map((g) => {
    const p = partido(g.id);
    return {
      nome: g.id === "gce" ? "Grupos de cidadãos" : p.sigla,
      valor: g.total,
      texto: n0(g.total),
      cor: cor(g.id),
      simbolos: g.id === "gce" ? undefined : simbolosDe([g.id]),
      detalhe: [g.maiorias ? `${g.maiorias} com maioria absoluta` : null, g.coligacao ? `${g.coligacao} em coligação` : null].filter(Boolean).join("; ") || undefined,
    };
  });
  const resto = r.camaras.slice(10).reduce((s, g) => s + g.total, 0);
  if (resto) itens.push({ nome: "Outros", valor: resto, texto: n0(resto), cor: CINZA });
  return {
    titulo: `Autárquicas de ${e.id.slice(0, 4)}: câmaras ganhas por cada partido`,
    subtitulo: `${dataPorExtenso(e.data)}. Lista mais votada em cada uma das ${total} câmaras municipais, pelo partido que a lidera (sozinho ou em coligação).`,
    fonte: `Fonte: ${fonte.entidade}`,
    endereco: "lusometro.pt/eleicoes/autarquicas",
    ficheiro: `autarquicas-${e.id}`,
    visual: { tipo: "barras", coluna: "Câmaras municipais", itens },
  };
}

/** As últimas regionais dos Açores e da Madeira: os deputados de cada partido. */
export function cartaoRegionais(): CartaoPartilha | null {
  const { fonte, eleicoes } = regionais();
  const partes = (["acores", "madeira"] as const).flatMap((regiao) => {
    const e = eleicoes.filter((x) => x.regiao === regiao).at(-1);
    if (!e) return [];
    const cands = candidaturas(e.total).filter((c) => c.mandatos > 0);
    const total = cands.reduce((s, c) => s + c.mandatos, 0);
    return [{ e, total, regiao, itens: cands.map((c): ItemBarra => ({ nome: c.sigla, valor: c.mandatos, texto: n0(c.mandatos), cor: cor(c.partidos[0]?.id ?? c.id), simbolos: simbolosDe(c.partidos.map((p) => p.id)), detalhe: `${numero(c.pct, 1)} %` })) }];
  });
  if (!partes.length) return null;
  const nomeRegiao = (r: string) => (r === "acores" ? "Açores" : "Madeira");
  return {
    titulo: "Últimas eleições regionais dos Açores e da Madeira",
    subtitulo: `${partes.map((p) => `${nomeRegiao(p.regiao)}: ${dataPorExtenso(p.e.data)}`).join("; ")}. Deputados eleitos por cada candidatura e percentagem de votos.`,
    fonte: `Fonte: ${fonte.entidade}`,
    endereco: "lusometro.pt/eleicoes/regionais",
    ficheiro: "regionais-acores-madeira",
    visual: {
      tipo: "compor",
      partes: partes.map((p) => ({ tipo: "barras" as const, coluna: `${p.regiao === "acores" ? "Assembleia Legislativa dos Açores" : "Assembleia Legislativa da Madeira"}: ${p.total} deputados`, itens: p.itens })),
    },
  };
}

/** Composição da Assembleia da República: os lugares de cada grupo e o que se votou na legislatura. */
export function cartaoParlamento(): CartaoPartilha | null {
  const d = dadosParlamento();
  if (!d) return null;
  const grupos = daEsquerdaParaADireita(d.grupos.filter((g) => g.lugares > 0));
  const r = resumoLegislatura(d);
  const { governo } = contasPorGrupo(d);
  const numeros: ItemNumero[] = [
    { rotulo: "Iniciativas", valor: n0(r.iniciativas), detalhe: "Projetos e propostas de lei, de resolução e outras" },
    { rotulo: "Votações em plenário", valor: n0(r.votacoes), detalhe: `${n0(r.aprovadas)} aprovadas; ${n0(r.unanimes)} por unanimidade` },
    { rotulo: "Propostas do Governo", valor: n0(governo.apresentadas), detalhe: `${n0(governo.aprovadas)} aprovadas` },
  ];
  return {
    titulo: "Composição da Assembleia da República",
    subtitulo: `Lugares de cada grupo parlamentar, num total de ${d.deputados}, na ${d.legislatura.sigla} Legislatura, da esquerda para a direita, e atividade desde ${dataPorExtenso(d.legislatura.inicio)}.`,
    fonte: "Fonte: Assembleia da República (dados abertos)",
    endereco: "lusometro.pt/parlamento",
    ficheiro: `parlamento-${d.legislatura.sigla}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "hemiciclo", total: d.deputados, maioria: Math.floor(d.deputados / 2) + 1, legenda: "deputados", partidos: grupos.map((g) => ({ sigla: g.sigla, nome: g.nome, lugares: g.lugares, cor: corDoGrupo(g.sigla), simbolos: simboloDoGrupo(g.sigla) })) },
        { tipo: "numeros", colunas: 3, itens: numeros },
      ],
    },
  };
}

/** Um partido no Parlamento: os números e quem vota como ele. */
export function cartaoPartido(sigla: string): CartaoPartilha | null {
  const d = dadosParlamento();
  const ps = d ? partidosAR(d) : [];
  const p = ps.find((x) => x.sigla === sigla);
  if (!d || !p) return null;
  const suas = d.iniciativas.filter((i) => i.autores.includes(sigla));
  const v = votosDesenho(d).iguais[sigla];
  const barras: ItemBarra[] = ps.filter((x) => x.sigla !== sigla && v[x.sigla][1] >= 50).map((x) => ({ x, pct: (v[x.sigla][0] / v[x.sigla][1]) * 100 })).sort((a, b) => b.pct - a.pct)
    .map(({ x, pct }) => ({ nome: x.sigla, valor: pct, texto: `${Math.round(pct)} %`, cor: corDoGrupo(x.sigla), simbolos: simboloDoGrupo(x.sigla) }));
  return {
    titulo: `${p.nome} no Parlamento`,
    subtitulo: `Na ${d.legislatura.sigla} Legislatura, desde ${dataPorExtenso(d.legislatura.inicio)}: propostas e percentagem de votos iguais aos dos outros partidos.`,
    fonte: "Fonte: Assembleia da República (dados abertos)",
    endereco: `lusometro.pt/parlamento/${p.slug}`,
    ficheiro: `parlamento-${p.slug}`,
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Deputados", valor: n0(p.lugares), detalhe: `Dos ${d.deputados} da Assembleia` },
        { rotulo: "Iniciativas", valor: n0(suas.length), detalhe: "Sozinho ou com outros autores" },
        { rotulo: "Aprovadas", valor: n0(suas.filter((i) => ["publicada", "aprovada"].includes(destinoDe(i))).length), detalhe: "Na última votação em plenário" },
      ] },
      { tipo: "barras", coluna: `Percentagem de votações iguais às do ${sigla} (sem as unânimes)`, itens: barras, minimo: 0, maximo: 100 },
    ] },
  };
}

/** O Parlamento Europeu: os portugueses por grupo e a coincidência entre partidos nas duas cidades. */
export function cartaoEuropeu(d: DadosEuropeu): CartaoPartilha {
  const pares = paresCidades(d).filter((c) => c.pe[1] >= 200 && c.ar[1] >= 100).map((c) => ({ c, pe: (100 * c.pe[0]) / c.pe[1], ar: (100 * c.ar[0]) / c.ar[1] })).sort((x, y) => Math.abs(y.pe - y.ar) - Math.abs(x.pe - x.ar)).slice(0, 5);
  const ps = PARTIDOS_PE.map((p) => ({ p, n: d.meps.filter((m) => m.partido === p.sigla && !m.ate).length })).filter((x) => x.n);
  return {
    titulo: "Eurodeputados portugueses",
    subtitulo: `Os ${ps.reduce((s, x) => s + x.n, 0)} eurodeputados por partido e pares de partidos com maior diferença entre as votações em Bruxelas e em Lisboa.`,
    fonte: "Fontes: Parlamento Europeu e Assembleia da República (dados abertos)",
    endereco: "lusometro.pt/parlamento-europeu",
    ficheiro: "parlamento-europeu",
    visual: { tipo: "compor", partes: [
      { tipo: "hemiciclo", total: ps.reduce((s, x) => s + x.n, 0), legenda: "eurodeputados", partidos: ps.map(({ p, n }) => ({ sigla: p.gp, nome: p.nome, lugares: n, cor: corDoGrupo(p.gp), simbolos: simboloDoGrupo(p.gp) })) },
      { tipo: "barras", coluna: "Votam da mesma forma no Parlamento Europeu, em cada 100 votações", minimo: 0, maximo: 100, itens: pares.map(({ c, pe, ar }) => ({ nome: `${partidoPE(c.a).gp} e ${partidoPE(c.b).gp}`, valor: pe, texto: `${Math.round(pe)} %`, detalhe: `na Assembleia da República, ${Math.round(ar)} %` })) },
    ] },
  };
}

/** Um eurodeputado português: presenças, votos e trabalho. */
export function cartaoEurodeputado(d: DadosEuropeu, m: Eurodeputado): CartaoPartilha {
  const p = partidoPE(m.partido), t = (a: number, b: number) => `${Math.round((100 * a) / Math.max(b, 1))} %`, md = d.resumo.medias;
  return {
    titulo: m.nome,
    subtitulo: `${p.nome}, ${NOME_GRUPO[m.grupo].no}. Dados do Parlamento Europeu desde julho de 2024.`,
    fonte: "Fonte: Parlamento Europeu (dados abertos)",
    endereco: `lusometro.pt/parlamento-europeu/${slugMep(m.nome)}`,
    ficheiro: `eurodeputado-${slugMep(m.nome)}`,
    visual: { tipo: "numeros", colunas: 2, itens: [
      { rotulo: "Presença nas sessões", valor: t(m.sessoes[0], m.sessoes[1]), detalhe: `Média do Parlamento: ${Math.round(md.sessoes)} %` },
      { rotulo: "Votações em que votou", valor: t(...m.votos), detalhe: `Média do Parlamento: ${Math.round(md.votos)} %` },
      { rotulo: "Votou como o seu grupo", valor: t(...m.leal), detalhe: `${n0(m.leal[0])} de ${n0(m.leal[1])} votações` },
      { rotulo: "Intervenções em debates", valor: n0(m.falas[0]), detalhe: "Em plenário" },
      { rotulo: "Perguntas escritas", valor: n0(m.perguntas[0]), detalhe: `${n0(m.perguntas[1])} com resposta` },
      { rotulo: "Relatórios", valor: n0(m.relatorios), detalhe: `Como relator${m.sexo === "F" ? "a" : ""}` },
    ] },
  };
}

/** A agenda do Parlamento: as próximas reuniões. */
export function cartaoAgendaParlamento(hoje: string): CartaoPartilha | null {
  const a = dadosAgendaAR();
  if (!a) return null;
  const proximos = a.eventos.filter((e) => e.data >= hoje && (e.tipo === "plenario" || e.tipo === "comissao")).sort((x, y) => (x.data + (x.inicio ?? "")).localeCompare(y.data + (y.inicio ?? ""))).slice(0, 10);
  if (proximos.length < 3) return null;
  const dia = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return `${d}/${m}`; };
  return {
    titulo: "Agenda da Assembleia da República",
    subtitulo: "Próximas reuniões do plenário e das comissões parlamentares, com data e hora.",
    fonte: `Fonte: ${a.fonte}`,
    endereco: "lusometro.pt/parlamento/agenda",
    ficheiro: `parlamento-agenda-${hoje}`,
    visual: {
      tipo: "lista",
      colunas: 2,
      itens: proximos.map((e): ItemLista => ({
        titulo: e.tipo === "plenario" ? e.pontos?.[0] ?? "Sessão plenária" : e.titulo,
        etiqueta: `${dia(e.data)}${e.inicio ? `, ${e.inicio.slice(0, 5)}` : ""}`,
        texto: e.tipo === "plenario" ? "Plenário" : [e.reuniao, e.local].filter(Boolean).join(", ") || "Comissão",
        cor: e.tipo === "plenario" ? "#1764f2" : "#1a7f6b",
      })),
    },
  };
}

/** O Presidente da República: os diplomas promulgados e vetados no mandato. */
export function cartaoPresidente(): CartaoPartilha | null {
  const d = dadosPresidencia();
  const atual = PRESIDENTES.at(-1);
  if (!d || !atual) return null;
  // Os anúncios que o site recolhe começam numa data (d.desde), que pode ser depois da posse
  const desde = d.desde > atual.inicio ? d.desde : atual.inicio;
  const doMandato = d.anuncios.filter((a) => a.data >= desde);
  const diplomas = (a: (typeof doMandato)[number]) => Math.max(1, a.diplomas.length);
  const promulgados = doMandato.filter((a) => a.decisao === "promulgacao").reduce((s, a) => s + diplomas(a), 0);
  const vetados = doMandato.filter((a) => a.decisao === "veto").reduce((s, a) => s + diplomas(a), 0);
  const ultimos = [...doMandato].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6);
  const dia = (iso: string) => { const [y, m, dd] = iso.slice(0, 10).split("-").map(Number); return `${dd}/${m}/${y}`; };
  return {
    titulo: `${atual.nome}: decisões do Presidente da República`,
    subtitulo: `Diplomas promulgados e vetados nos anúncios da Presidência desde ${dataPorExtenso(desde)}${desde === atual.inicio ? ", o dia da posse" : ""}.`,
    fonte: "Fonte: Presidência da República",
    endereco: "lusometro.pt/presidente",
    ficheiro: "presidente-decisoes",
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", colunas: 2, itens: [
          { rotulo: "Diplomas promulgados", valor: n0(promulgados), detalhe: `Em ${n0(doMandato.filter((a) => a.decisao === "promulgacao").length)} anúncios` },
          { rotulo: "Diplomas vetados", valor: n0(vetados), detalhe: "Devolvidos sem promulgação", cor: vetados ? "#b3261e" : undefined },
        ] },
        ...(ultimos.length ? [{ tipo: "lista" as const, itens: ultimos.map((a): ItemLista => ({ titulo: a.titulo, etiqueta: a.decisao === "veto" ? "Veto" : "Promulgação", texto: `${dia(a.data)}${a.tipo ? `; ${a.tipo}` : ""}`, cor: a.decisao === "veto" ? "#b3261e" : "#1764f2" })) }] : []),
      ],
    },
  };
}

/** Desde o 25 de Abril: os Presidentes e os Governos, em faixas com a cor do partido. */
export function cartaoDemocracia(): CartaoPartilha | null {
  const d = dadosDemocracia();
  const ano = (iso: string) => Number(iso.slice(0, 4)) + (Number(iso.slice(5, 7)) - 1) / 12 + (Number(iso.slice(8, 10)) - 1) / 365;
  const fim = ano(d.hoje);
  const AZUIS = ["#1764f2", "#5c98f8"];
  const presidentes: SegmentoFaixa[] = d.presidentes.filter((p) => !p.nome.startsWith("Junta")).map((p, k) => ({
    de: ano(p.inicio), ate: p.fim ? ano(p.fim) : fim, cor: AZUIS[k % 2], texto: p.curto || p.nome.split(" ").at(-1),
  }));
  const governos: SegmentoFaixa[] = d.governos.map((g) => ({
    de: ano(g.inicio), ate: g.fim ? ano(g.fim) : fim, cor: g.partidos.length ? cor(g.partidos[0]) : "#b8c0bc",
    texto: g.partidos.length ? g.partidos.map((x) => partido(x).sigla).join("/") : undefined,
  }));
  const marcas = [1975, 1980, 1990, 2000, 2010, 2020].filter((x) => x < fim);
  return {
    titulo: "Presidentes e Governos desde 1974",
    subtitulo: "Presidentes da República e Governos, de 1974 à atualidade. A cor é a do partido do primeiro-ministro; os governos provisórios e de iniciativa presidencial estão a cinzento.",
    fonte: "Fontes: Portal do Governo, Presidência da República e Ministério da Administração Interna",
    endereco: "lusometro.pt/eleicoes/democracia",
    ficheiro: "democracia-desde-1974",
    visual: { tipo: "faixas", inicio: ano(d.inicio), fim, marcas, linhas: [{ rotulo: "Presidente", segmentos: presidentes }, { rotulo: "Governo", segmentos: governos }] },
  };
}

/** A página Política: quem está em funções e a Assembleia. */
export function cartaoPolitica(): CartaoPartilha | null {
  const parl = cartaoParlamento();
  const g = dadosGoverno();
  const atual = PRESIDENTES.at(-1);
  const pm = g?.membros.find((m) => m.tipo === "pm" || ePrimeiroMinistro(m.cargo));
  if (!parl || parl.visual.tipo !== "compor") return null;
  const numeros: ItemNumero[] = [];
  if (atual) numeros.push({ rotulo: "Presidente da República", valor: atual.nome, detalhe: `Desde ${dataPorExtenso(atual.inicio)}` });
  if (pm && g) numeros.push({ rotulo: pm.sexo === "F" ? "Primeira-ministra" : "Primeiro-ministro", valor: pm.nome, detalhe: `${g.nome}${g.inicio ? `, desde ${dataPorExtenso(g.inicio)}` : ""}` });
  return {
    titulo: "Órgãos de soberania em Portugal",
    subtitulo: "Presidente da República, chefe do Governo e lugares de cada grupo parlamentar na Assembleia da República.",
    fonte: "Fontes: Presidência da República, Portal do Governo e Assembleia da República",
    endereco: "lusometro.pt/eleicoes",
    ficheiro: "politica-quem-decide",
    visual: { tipo: "compor", partes: [{ tipo: "numeros", colunas: 2, itens: numeros }, parl.visual.partes[0]] },
  };
}

/** O Orçamento do Estado no Parlamento: as propostas de alteração aprovadas de cada partido. */
export function cartaoOrcamento(ano?: number): CartaoPartilha | null {
  const d = dadosOrcamento();
  const o = ano ? d?.orcamentos.find((x) => x.ano === ano) : d?.orcamentos[0];
  if (!d || !o) return null;
  const itens: ItemBarra[] = daEsquerdaParaADireita(o.partidos.filter((p) => p.apresentadas > 0))
    .map((p) => ({ nome: p.sigla, valor: p.aprovadas, texto: n0(p.aprovadas), cor: corDoGrupo(p.sigla), simbolos: simboloDoGrupo(p.sigla), detalhe: `de ${n0(p.apresentadas)} apresentadas` }));
  return {
    titulo: `Orçamento do Estado para ${o.ano}: propostas aprovadas de cada partido`,
    subtitulo: `${n0(o.propostas)} propostas de alteração na especialidade: ${n0(o.aprovadas)} aprovadas e ${n0(o.rejeitadas)} rejeitadas. Propostas aprovadas por grupo parlamentar, da esquerda para a direita.`,
    fonte: "Fonte: Assembleia da República (dados abertos)",
    endereco: ano ? `lusometro.pt/orcamento/${ano}` : "lusometro.pt/orcamento",
    ficheiro: `orcamento-${o.ano}-propostas`,
    visual: { tipo: "barras", coluna: "Propostas de alteração aprovadas", itens },
  };
}

const euros = (v: number) => (v >= 1e9 ? `${numero(v / 1e9, 2)} mil milhões de €` : v >= 1e6 ? `${numero(v / 1e6, 1)} milhões de €` : `${n0(v)} €`);
/** Um valor em euros como número grande e unidade ("1,23" e "mil milhões de €"). */
const partesEuros = (v: number): { valor: string; sufixo: string } =>
  v >= 1e9 ? { valor: numero(v / 1e9, 2), sufixo: "mil milhões de €" } : v >= 1e6 ? { valor: numero(v / 1e6, 1), sufixo: "milhões de €" } : { valor: n0(v), sufixo: "€" };

/** Contratos públicos de um ano: quantos, quanto e as entidades que mais contrataram. */
export function cartaoContratos(ano?: number): CartaoPartilha | null {
  const d = dadosContratos();
  const a = ano ? d?.anos.find((x) => x.ano === ano) : d?.anos.at(-1);
  if (!d || !a) return null;
  const emCurso = !ano;
  const top: ItemBarra[] = [...a.entidades].sort((x, y) => y.valor - x.valor).slice(0, 8).map((e) => ({ nome: e.nome, valor: e.valor, texto: euros(e.valor), detalhe: `${n0(e.n)} contratos` }));
  return {
    titulo: `Contratos públicos de ${a.ano}${emCurso ? ", até agora" : ""}`,
    subtitulo: `Contratos assinados em ${a.ano} e publicados no Portal BASE${a.ate ? ` até ${dataLonga(a.ate)}` : ""}: valor total e entidades públicas com maior valor contratado.`,
    fonte: `Fonte: ${d.fonte}`,
    endereco: ano ? `lusometro.pt/contratos/${ano}` : "lusometro.pt/contratos",
    ficheiro: `contratos-${a.ano}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", colunas: 3, itens: [
          { rotulo: "Contratos", valor: n0(a.n), detalhe: `Assinados em ${a.ano}` },
          { rotulo: "Valor", ...partesEuros(a.valor), detalhe: "Soma do preço contratual" },
          { rotulo: "Por ajuste direto", valor: n0(a.ajuste_n), detalhe: `Contratos, no valor de ${euros(a.ajuste_valor)}` },
        ] },
        { tipo: "barras", coluna: "Entidades com maior valor contratado", itens: top },
      ],
    },
  };
}

/** Só as câmaras municipais: o total do último ano e as que mais contrataram. */
export async function cartaoCamaras(): Promise<CartaoPartilha | null> {
  const a = dadosContratos()?.anos.at(-1), t = anosDasCamaras().at(-1);
  if (!a || !t) return null;
  const maiores = linhasDasCamaras(a, await concelhos()).sort((x, y) => y.valor - x.valor).slice(0, 8);
  return {
    titulo: "Contratos das câmaras municipais",
    subtitulo: `Contratos das ${t.camaras} câmaras, assinados em ${t.ano} e registados no Portal BASE.`,
    fonte: "Fonte: IMPIC, Portal BASE (dados.gov.pt)",
    endereco: "lusometro.pt/contratos/camaras",
    ficheiro: `contratos-das-camaras-${t.ano}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", colunas: 3, itens: [
          { rotulo: "Contratos", valor: n0(t.n), detalhe: `Assinados em ${t.ano}` },
          { rotulo: "Valor", ...partesEuros(t.valor), detalhe: `${Math.round((100 * t.valor) / t.pais)}\u00a0% do valor de todo o país` },
          { rotulo: "Por ajuste direto", valor: n0(t.ajusteN), detalhe: `Contratos, no valor de ${euros(t.ajusteValor)}` },
        ] },
        { tipo: "barras", coluna: "Câmaras com maior valor contratado", itens: maiores.map((m) => ({ nome: m.nome, valor: m.valor, texto: euros(m.valor), detalhe: `${n0(m.n)} contratos` })) },
      ],
    },
  };
}

/** Uma entidade ou empresa de cada vez: quantas fichas há. */
export function cartaoEntidades(): CartaoPartilha | null {
  const d = dadosLupa();
  if (!d) return null;
  return {
    titulo: "Contratos de uma entidade ou empresa",
    subtitulo: "Uma ficha por entidade pública e por empresa, com os contratos registados no Portal BASE.",
    fonte: `Fonte: ${d.fonte}`,
    endereco: "lusometro.pt/contratos/entidades",
    ficheiro: "contratos-entidades",
    visual: { tipo: "numeros", colunas: 2, itens: [
      { rotulo: "Entidades públicas", valor: n0(Object.keys(fichasEntidades()).length), detalhe: `Com 15 ou mais contratos desde ${d.janela.de}` },
      { rotulo: "Empresas", valor: n0(Object.keys(fichasEmpresas()).length), detalhe: `Com 15 ou mais contratos, ou 2 milhões de euros, desde ${d.janela.de}` },
    ] },
  };
}

/** Contratos à lupa: os números dos sinais. */
export function cartaoLupa(): CartaoPartilha | null {
  const d = dadosLupa();
  if (!d) return null;
  const u = d.anos[d.anos.length - 1];
  const antes = d.anos[d.anos.length - 2] ?? u;
  const pc = (a: number, b: number) => `${(b ? (a / b) * 100 : 0).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}`;
  const soma = (v: number[]) => v.reduce((t, x) => t + x, 0);
  const f = antes.fecho;
  return {
    titulo: "Análise dos contratos do país",
    subtitulo: "Situações identificadas nos contratos de todas as entidades públicas, no Portal BASE. Não significam que exista uma irregularidade.",
    fonte: `Fonte: ${d.fonte}`,
    endereco: "lusometro.pt/contratos/lupa",
    ficheiro: "contratos-a-lupa",
    visual: { tipo: "numeros", colunas: 3, itens: [
      { rotulo: "Próximos do limite legal", valor: pc(antes.limites.bens[19], soma(antes.limites.bens)), sufixo: "%", detalhe: `Ajustes diretos de bens e serviços entre 19 e 20 mil euros, em ${antes.ano}` },
      { rotulo: "Um só concorrente", valor: pc(u.concorrentes[0], soma(u.concorrentes)), sufixo: "%", detalhe: `Dos concursos públicos de ${u.ano}` },
      { rotulo: "Depois de atingido o limite", valor: n0(d.janela.repetidos.n), detalhe: `Contratos de ${d.janela.ano} com empresas que já o tinham atingido` },
      { rotulo: "Compras seguidas", valor: n0(d.janela.seguidos.n), detalhe: `Casos em 30 dias, desde ${d.janela.de}` },
      { rotulo: "Por urgência", valor: n0(antes.razoes.urgencia?.[0] ?? 0), detalhe: `Ajustes diretos em ${antes.ano}` },
      { rotulo: "Preço final superior", valor: pc(f.mais, f.igual + f.mais + f.menos), sufixo: "%", detalhe: `Dos contratos concluídos de ${antes.ano}` },
    ] },
  };
}

/** Os contratos acabados de publicar: quantos, quanto e os maiores. */
export async function cartaoRecentes(): Promise<CartaoPartilha | null> {
  const d = await dadosRecentes();
  if (!d) return null;
  const cs = dosUltimosDias(d);
  const ad = cs.filter((c) => c[6] === "a");
  const topo: ItemBarra[] = [...cs].sort((a, b) => b[5] - a[5]).slice(0, 7).map((c) => ({ nome: c[7].length > 52 ? `${c[7].slice(0, 50).trimEnd()}…` : c[7], valor: c[5], texto: euros(c[5]), detalhe: d.nomes[c[3]][1] }));
  return {
    titulo: "Contratos públicos recentes",
    subtitulo: `Publicados no Portal BASE de ${dataLonga(d.dias[0][0]).replace(/ de \d{4}$/, "")} a ${dataLonga(d.ate)}.${quantosPorLer(d) ? " Alguns dias estão por acabar de ler." : ""}`,
    fonte: "Fonte: IMPIC, Portal BASE",
    endereco: "lusometro.pt/contratos/recentes",
    ficheiro: `contratos-recentes-${d.ate}`,
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Contratos", valor: n0(cs.length), detalhe: `Em ${d.dias.length} dias` },
        { rotulo: "Valor", ...partesEuros(cs.reduce((t, c) => t + c[5], 0)), detalhe: "Soma do preço contratual, sem IVA" },
        { rotulo: "Ajustes diretos", valor: n0(ad.length), detalhe: `No valor de ${euros(ad.reduce((t, c) => t + c[5], 0))}` },
      ] },
      { tipo: "barras", coluna: "Maiores contratos", itens: topo },
    ] },
  };
}

/** Os chefes do Governo desde 1820: quantos e quem somou mais tempo. */
export function cartaoChefes(): CartaoPartilha | null {
  const d = dadosChefes();
  if (!d) return null;
  const rep = d.regimes.find((r) => r.id === "republica")!;
  return {
    titulo: "Chefes do Governo com mais tempo no cargo",
    subtitulo: "Chefes do Governo de Portugal desde a revolução de 1820, por tempo total no cargo.",
    fonte: "Fonte: Portal do Governo",
    endereco: "lusometro.pt/chefes-do-governo",
    ficheiro: "chefes-do-governo",
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Chefes do Governo", valor: n0(d.pessoas.length), detalhe: "Pessoas diferentes desde 1820" },
        { rotulo: "Primeira República", valor: n0(rep.pessoas), detalhe: "Pessoas em 16 anos" },
        { rotulo: "Mulheres", valor: "1", detalhe: "Maria de Lourdes Pintasilgo" },
      ] },
      { tipo: "barras", coluna: "Tempo no cargo", itens: d.pessoas.slice(0, 9).map((p) => ({ nome: p.nome, valor: p.dias, texto: tempoNoGoverno(p.dias).replace(/ e \d+ dias?$/, ""), detalhe: p.vezes > 1 ? `${p.vezes} passagens` : "1 passagem" })) },
    ] },
  };
}

/** Os contratos de Natal da última época: quantos, quanto, os tipos de despesa e os concelhos com mais. */
export async function cartaoNatal(): Promise<CartaoPartilha | null> {
  const d = await dadosNatal();
  if (!d) return null;
  const u = d.epocas.length - 1, [q, v] = somaEpoca(d.totais[u]), [qa, va] = somaEpoca(d.totais[u - 1]), nomes = new Map((await concelhos()).map((c) => [c.codigo, c.nome]));
  const onde = Object.entries(d.pais.epocas[d.epocas[u]].mapa).sort((a, b) => b[1][1] - a[1][1]);
  return {
    titulo: `Contratos de Natal de ${d.epocas[u]}`,
    subtitulo: `Contratos do Estado e das autarquias para o Natal publicados no Portal BASE até ${dataLonga(d.ate)}.`,
    fonte: "Fonte: IMPIC, Portal BASE",
    endereco: "lusometro.pt/contratos/natal",
    ficheiro: `contratos-de-natal-${d.epocas[u]}`,
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Valor contratado", ...partesEuros(v), detalhe: `${euros(va)} no Natal de ${d.epocas[u - 1]}` },
        { rotulo: "Contratos", valor: n0(q), detalhe: `${n0(qa)} no Natal de ${d.epocas[u - 1]}` },
        { rotulo: "Concelhos", valor: n0(onde.length), detalhe: "Com contratos de Natal" },
      ] },
      { tipo: "barras", coluna: "Concelhos com maior despesa contratada", itens: onde.slice(0, 8).map(([k, x]) => ({ nome: nomes.get(k) ?? k, valor: x[1], texto: euros(x[1]), detalhe: `${n0(x[0])} contratos` })) },
    ] },
  };
}

const curto = (t: string, max = 52) => (t.length > max ? `${t.slice(0, max - 2).trimEnd()}…` : t);
/** Os concursos abertos: quantos, quanto e os maiores. */
export function cartaoConcursos(): CartaoPartilha | null {
  const d = dadosConcursos();
  if (!d) return null;
  const cs = d.abertos.filter(comPrazo);
  const hoje = hojeLisboa();
  const semana = cs.filter((c) => diasAte(hoje, c.l) <= 7).length;
  const topo: ItemBarra[] = [...cs].sort((a, b) => (b.v ?? 0) - (a.v ?? 0)).slice(0, 7).map((c) => ({ nome: curto(c.o), valor: c.v ?? 0, texto: euros(c.v ?? 0), detalhe: c.e[1] }));
  return {
    titulo: "Concursos públicos abertos",
    subtitulo: `A receber propostas a ${dataLonga(hoje)}, com os anúncios publicados até ${dataLonga(d.ate)}.`,
    fonte: "Fonte: IMPIC, anúncios do Diário da República",
    endereco: "lusometro.pt/contratos/concursos",
    ficheiro: `concursos-abertos-${hoje}`,
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Abertos", valor: n0(cs.length), detalhe: "Concursos a receber propostas" },
        { rotulo: "Preço base", ...partesEuros(cs.reduce((t, c) => t + (c.v ?? 0), 0)), detalhe: "Soma dos que o indicam, sem IVA" },
        { rotulo: "Terminam em 7 dias", valor: n0(semana), detalhe: "Prazo para entregar propostas" },
      ] },
      { tipo: "barras", coluna: "Maior preço base", itens: topo },
    ] },
  };
}

/** As alterações a contratos nos últimos doze meses e os que mais subiram. */
export function cartaoAlteracoes(): CartaoPartilha | null {
  const d = dadosAlteracoes();
  if (!d) return null;
  const topo: ItemBarra[] = d.maiores.slice(0, 7).map((c) => ({ nome: curto(c[3]), valor: c[8] - c[6], texto: `+${euros(c[8] - c[6])}`, detalhe: `${curto(d.nomes[c[1]][1], 40)}: de ${euros(c[6])} para ${euros(c[8])}` }));
  return {
    titulo: "Contratos públicos alterados depois da assinatura",
    subtitulo: `Alterações publicadas no Portal BASE de ${dataLonga(d.desde)} a ${dataLonga(d.ate)}.`,
    fonte: "Fonte: IMPIC, Portal BASE",
    endereco: "lusometro.pt/contratos/alteracoes",
    ficheiro: `alteracoes-a-contratos-${d.ate}`,
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Contratos alterados", valor: n0(d.doze.contratos), detalhe: `${n0(d.doze.n)} alterações` },
        { rotulo: "Aumento total", ...partesEuros(d.doze.mais), detalhe: "Soma das subidas de preço, sem IVA" },
        { rotulo: "Mais de 50 % acima", valor: n0(d.doze.acima50), detalhe: "Contratos, face ao preço inicial" },
      ] },
      { tipo: "barras", coluna: "Maiores aumentos desde a assinatura", itens: topo },
    ] },
  };
}

/** As finanças das câmaras: as câmaras com mais dívida no último ano. */
export function cartaoFinancasCamaras(nomes: Map<string, string>): CartaoPartilha | null {
  const d = dadosAutarquias();
  if (!d) return null;
  const anos = anosDivida(d);
  const ano = anos.at(-1);
  if (!ano) return null;
  const linhas = Object.entries(d.divida_anos[ano] ?? {}).filter(([c]) => nomes.has(c)).sort((a, b) => b[1].total - a[1].total).slice(0, 12);
  const itens: ItemBarra[] = linhas.map(([c, v]) => ({ nome: nomes.get(c)!, valor: v.total, texto: euros(v.total) }));
  return {
    titulo: `Câmaras municipais com maior dívida, em ${ano}`,
    subtitulo: "Dívida total de cada município no fim do ano, publicada pela Direção-Geral das Autarquias Locais.",
    fonte: "Fonte: Direção-Geral das Autarquias Locais",
    endereco: "lusometro.pt/financas-das-camaras",
    ficheiro: `camaras-divida-${ano}`,
    visual: { tipo: "barras", coluna: "Dívida total", itens },
  };
}

/** As contas de uma câmara: os números do último ano e a despesa e a receita por capítulo. */
export function cartaoContasCamara(c: { codigo: string; nome: string; slug: string }): CartaoPartilha | null {
  const h = historicoDaCamara(c.codigo);
  if (!h) return null;
  const k = h.anos.length - 1;
  const ano = h.anos[k];
  const lado = (id: "r" | "d") => h.lados.find((l) => l.id === id)!;
  const serie = (vs: (number | null)[]) => vs.filter((v): v is number => v !== null);
  const [r, d] = [lado("r"), lado("d")];
  if (r.total[k] === null || d.total[k] === null) return null;
  const inv = d.linhas.find((l) => l.chave === "investimento");
  const f = financasDaCamara(c.codigo);
  const div = f?.divida.at(-1);
  const itens: ItemNumero[] = [
    { rotulo: "Receita cobrada", ...partesEuros(r.total[k]!), detalhe: `Em ${ano}`, serie: serie(r.total) },
    { rotulo: "Despesa paga", ...partesEuros(d.total[k]!), detalhe: `Em ${ano}`, serie: serie(d.total) },
    ...(inv && inv.valores[k] ? [{ rotulo: "Investimento", ...partesEuros(inv.valores[k]!), detalhe: `Em ${ano}`, serie: serie(inv.valores) }] : []),
    ...(div ? [{ rotulo: "Dívida total", ...partesEuros(div.total), detalhe: `No fim de ${div.ano}`, serie: f!.divida.map((x) => x.total) }] : []),
  ];
  const capitulos: ItemBarra[] = d.linhas.filter((l) => !l.nivel && l.valores[k]).sort((a, b) => b.valores[k]! - a.valores[k]!).slice(0, 7)
    .map((l) => ({ nome: l.nome, valor: l.valores[k]!, texto: euros(l.valores[k]!) }));
  return {
    titulo: `Contas da câmara: ${c.nome}`,
    subtitulo: `Receita e despesa da câmara municipal em ${ano}, com a evolução desde ${h.anos[0]}, e distribuição da despesa.`,
    fonte: "Fonte: Direção-Geral das Autarquias Locais",
    endereco: `lusometro.pt/financas-das-camaras/${c.slug}`,
    ficheiro: `contas-camara-${c.slug}-${ano}`,
    visual: { tipo: "compor", partes: [{ tipo: "numeros", colunas: Math.min(itens.length, 4), itens }, { tipo: "barras", coluna: `Despesa paga em ${ano}`, itens: capitulos }] },
  };
}

/** O comparador de rubricas: o que cada câmara investiu em habitação no último ano. */
export function cartaoRubricas(nomes: Map<string, string>): CartaoPartilha | null {
  const d = rubricaEmTodas("d", "0701020000");
  const ano = d?.anos.at(-1);
  if (!d || !ano) return null;
  const linhas = Object.entries(d.v).flatMap(([c, vs]) => (vs.at(-1) && nomes.has(c) ? [{ codigo: c, nome: nomes.get(c)!, valor: vs.at(-1)! }] : []));
  return {
    titulo: `Investimento das câmaras municipais em habitação, em ${ano}`,
    subtitulo: `Despesa paga na rubrica «Habitações», nas ${linhas.length} câmaras com valor. A página compara todas as rubricas das contas.`,
    fonte: "Fonte: Direção-Geral das Autarquias Locais",
    endereco: "lusometro.pt/financas-das-camaras/rubricas",
    ficheiro: `camaras-habitacao-${ano}`,
    visual: { tipo: "mapa", nivel: "concelho", linhas, unidade: "euros", casas: 0, coluna: "€", semValor: "Sem despesa nesta rubrica" },
  };
}

/** Os fundos europeus: o PRR e o Portugal 2030, aprovado e pago. */
export function cartaoFundos(): CartaoPartilha | null {
  const d = dadosFundos();
  if (!d) return null;
  const { prr, pt2030 } = d;
  const dia = (iso: string) => dataPorExtenso(iso.slice(0, 10));
  return {
    titulo: "Os fundos europeus em Portugal: PRR e Portugal 2030",
    subtitulo: `Montantes aprovados e pagos no Plano de Recuperação e Resiliência (a ${dia(prr.data)}) e no Portugal 2030 (a ${dia(pt2030.data)}).`,
    fonte: `Fontes: ${lista([d.fontes.prr.nome, d.fontes.pt2030.nome])}`,
    endereco: "lusometro.pt/fundos-europeus",
    ficheiro: "fundos-europeus",
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", colunas: 3, itens: [
          { rotulo: "PRR: aprovado", ...partesEuros(prr.aprovado), detalhe: `${n0(prr.projetos)} projetos` },
          { rotulo: "PRR: pago", ...partesEuros(prr.pago), detalhe: "Pagamentos aos beneficiários" },
          { rotulo: "PRR: projetos concluídos", valor: n0(prr.concluidos) },
          { rotulo: "Portugal 2030: aprovado", ...partesEuros(pt2030.aprovado), detalhe: `${n0(pt2030.operacoes)} operações` },
          { rotulo: "Portugal 2030: executado", ...partesEuros(pt2030.executado), detalhe: "Despesa executada dos projetos" },
          { rotulo: "Portugal 2030: pago", ...partesEuros(pt2030.pago), detalhe: "Pagamentos aos beneficiários" },
        ] },
      ],
    },
  };
}

export { DISTRITOS };

/** Membros do Governo com mais tempo no cargo desde 2015. */
export function cartaoGovernos(d: DadosGovernos): CartaoPartilha {
  const l = pessoas(d).slice(0, 9);
  return {
    titulo: "Membros do Governo com mais tempo no cargo",
    subtitulo: "Tempo total em todos os cargos, nos Governos desde novembro de 2015.",
    fonte: "Fonte: Portal do Governo",
    endereco: "lusometro.pt/governos",
    ficheiro: "governos",
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: p.nome, valor: p.dias, texto: tempoNoGoverno(p.dias) })) },
  };
}
