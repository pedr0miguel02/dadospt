/** Os cartões para partilhar das páginas da comunicação social: sondagens, donos dos media, publicidade do Estado e partidos nos noticiários. */
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import type { DadosMedia } from "@/lib/comunicacaoSocial";
import { partido } from "@/lib/partidos";
import { type DadosTv, FORMACOES, ordemPartidos, somar } from "@/lib/partidosTv";
import { curto, type DadosPublicidade, mesLongo } from "@/lib/publicidade";
import { casasDe, lista, LISTAS, num, periodo, type Sigla, type Sondagem } from "@/lib/sondagens";

export function cartaoSondagens(s: Sondagem, ordem: Sigla[]): CartaoPartilha {
  const c = casasDe(s), MODO: Record<string, string> = { telefone: "por telefone", online: "pela internet", presencial: "em casa" };
  return {
    titulo: "Última sondagem depositada na ERC",
    subtitulo: `${s.e} para ${lista(s.cliente)}. ${num(s.pessoas)} entrevistas ${MODO[s.modo] ?? ""}, ${periodo(s.campo)}. Margem de erro máxima: ${num(s.erro, 1)} pontos.${s.distribuidos ? "" : " Os indecisos estão incluídos na conta."}`,
    fonte: `Fonte: ERC, depósito n.º ${s.n}`,
    endereco: "lusometro.pt/sondagens",
    ficheiro: "ultima-sondagem",
    visual: { tipo: "barras", itens: ordem.flatMap((p) => (s.v[p] === undefined ? [] : [{ nome: LISTAS[p].nome, valor: s.v[p]!, texto: `${num(s.v[p]!, c)}\u00a0%`, cor: LISTAS[p].cor === "outros" ? "#8b949c" : partido(LISTAS[p].cor).claro }])) },
  };
}

export function cartaoPartidosTv(d: DadosTv): CartaoPartilha {
  const u = Object.keys(d.anos).sort().at(-1)!, t = somar(Object.values(d.anos[u])), n = Object.keys(d.anos[u]);
  const COR: Record<string, string> = { PSD: "psd", AD: "psd", CH: "ch", PS: "ps", IL: "il", L: "livre", PCP: "cdu", "CDS-PP": "cds", BE: "be", PAN: "pan", JPP: "jpp" };
  return {
    titulo: `Presenças nos noticiários em ${u}`,
    subtitulo: `Vezes em que cada partido, o Governo e o Presidente da República apareceram ou foram referidos nos noticiários de horário nobre da ${n.slice(0, -1).join(", ")} e ${n.at(-1)}.`,
    fonte: `Fonte: ERC, relatório do pluralismo político de ${u}`,
    endereco: "lusometro.pt/partidos-na-televisao",
    ficheiro: "partidos-nos-noticiarios",
    visual: { tipo: "barras", itens: [...ordemPartidos(d, Boolean(t.g.AD)), "gov", "pr"].map((p) => ({ nome: FORMACOES[p].nome.replace(/ \(.*/, ""), valor: t.g[p]?.n ?? 0, texto: num(t.g[p]?.n ?? 0), cor: COR[p] ? partido(COR[p]).claro : p === "gov" ? "#0b2257" : "#5f7391" })) },
  };
}

export function cartaoPublicidade(d: DadosPublicidade): CartaoPartilha {
  const m = new Map<number, number>(); for (const c of d.campanhas) for (const [k, v] of c.l) if (d.orgaos[k].tipo !== "outros") m.set(k, (m.get(k) ?? 0) + v);
  const COR: Record<string, string> = { televisao: "#1764f2", imprensa: "#f2593d", radio: "#0e9384", digital: "#ffb000" };
  return {
    titulo: "Meios com mais publicidade do Estado",
    subtitulo: `Valor recebido nas campanhas comunicadas à ERC de janeiro de 2021 a ${mesLongo(d.ate)}. Azul: televisão. Vermelho: imprensa. Verde: rádio.`,
    fonte: "Fonte: ERC, publicidade institucional do Estado",
    endereco: "lusometro.pt/publicidade-do-estado",
    ficheiro: "publicidade-do-estado",
    visual: { tipo: "barras", itens: [...m].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => ({ nome: d.orgaos[k].nome, valor: v, texto: curto(v), cor: COR[d.orgaos[k].tipo] })) },
  };
}

export function cartaoMedia(d: DadosMedia, nomes: Record<string, string>): CartaoPartilha {
  const m = new Map<string, number>(); for (const o of d.orgaos) if (o.c && o.t !== 2) m.set(o.c, (m.get(o.c) ?? 0) + 1);
  return {
    titulo: "Órgãos de comunicação social por concelho",
    subtitulo: "Publicações com redação no concelho, rádios com licença para o concelho e rádios e televisões na internet, com registo ativo na ERC.",
    fonte: "Fonte: ERC, listas de registos ativos",
    endereco: "lusometro.pt/comunicacao-social",
    ficheiro: "comunicacao-social-por-concelho",
    visual: { tipo: "mapa", nivel: "concelho", linhas: Object.entries(nomes).map(([codigo, nome]) => ({ codigo, nome, valor: m.get(codigo) ?? 0 })), unidade: "", casas: 0, coluna: "Órgãos registados" },
  };
}
