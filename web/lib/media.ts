/** Lê data/temas/media.json (Portal da Transparência da ERC) e prepara a página dos donos dos media. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type ContasM, type DadosMedia, type EntidadeM, type Meio, MEIOS, type NaturezaM, NATUREZAS, topoDe } from "./mediaTipos";
import { nomeEntidade } from "./nomeEntidade";

interface Ent { nome: string | null; tipo: string; media: boolean; distrito: string; fora?: boolean; donos?: [string, number | null][]; contas?: Record<string, [number | null, number | null, number | null]> }
interface Ficheiro { fonte: string; url: string; lido: string; meios: [string | null, string, string | [string, string], string][]; entidades: Record<string, Ent> }

const TIPO: Record<string, NaturezaM> = {
  Associação: "associacao", Cooperativa: "associacao", Fundação: "associacao", Federação: "associacao", Instituto: "associacao", "Ordem profissional": "associacao", "Partido político": "associacao", "Sindicato/organização sindical": "associacao",
  "Instituição particular de solidariedade social": "associacao", "Pessoa coletiva de utilidade pública": "associacao", "Entidade religiosa": "igreja", "Pessoas coletivas de direito público": "publico", "Comunidade intermunicipal": "publico", "Junta de Freguesia": "publico", Município: "publico",
};
function natureza(nome: string, tipo: string): NaturezaM {
  if (/\((a[çc][õo]es|capital) pr[óo]pri[ao]s?\)/i.test(nome)) return "propria";
  if (TIPO[tipo]) return TIPO[tipo];
  if (tipo) return "empresa";
  if (/dioc|patriarcado|par[óo]qui|igreja|semin[áa]rio|episcopal|mission[áa]ri|assembleias de deus/i.test(nome)) return "igreja";
  if (/dire[c]?[çc][ãa]o-geral|regi[ãa]o aut[óo]noma|c[âa]mara municipal|munic[íi]pio|junta de freguesia|estado portugu[êe]s/i.test(nome)) return "publico";
  if (/associa[çc][ãa]o|\bassoc\b|funda[çc][ãa]o|foundation|cooperativa|\bcrl\b|sindicato|miseric[óo]rdia|centro cultural|uni[ãa]o b[íi]blica/i.test(nome)) return "associacao";
  return "empresa";
}
/** O nome para mostrar: sem maiúsculas a mais e com SGPS no lugar do nome por extenso. */
const legivel = (n: string) => nomeEntidade(n.replace(/\s*[-–,]?\s*sociedade gestora de participa[çc][õo]es sociais/i, " SGPS")).replace(/\bSgps\b/g, "SGPS").replace(/ SGPS,? SGPS/, " SGPS");
const nomeTitulo = (n: string | null) => (n && n === n.toLocaleUpperCase("pt") && (n.includes(" ") || n.length > 6) && /\p{L}/u.test(n) ? nomeEntidade(n) : n);
const DISTRITO: Record<string, string> = { "Região Autónoma dos Açores": "Açores", "Região Autónoma da Madeira": "Madeira" };

let c: (DadosMedia & { fonte: string; url: string; lido: string; contas: ContasM[]; ano: number }) | null | undefined;
export function dadosMedia() {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "media.json");
  if (!existsSync(f)) return (c = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as Ficheiro;
  const ids = Object.keys(d.entidades), indice = new Map(ids.map((i, k) => [i, k]));
  const entidades: EntidadeM[] = ids.map((i) => {
    const e = d.entidades[i], nome = e.nome ?? "Entidade sem nome no portal";
    return { n: legivel(nome), k: e.nome ? natureza(nome, e.tipo) : "semficha", d: (e.donos ?? []).map(([q, p]) => [q === "pessoa" ? -1 : indice.get(q) ?? -2, p]) };
  });
  const distritos = [...new Set(d.meios.map((m) => DISTRITO[m[3]] ?? m[3]))].filter((x) => x && !/n\/a|não aplicável|estrangeiro|na2/i.test(x)).sort((a, b) => a.localeCompare(b, "pt"));
  // Os donos sem ficha própria mas com nome de organização passam a entidades, sem capital conhecido
  const soltas = new Map<string, number>();
  const meios: Meio[] = d.meios.map(([nome, tipo, dono, dis]) => {
    let k = dono === "pessoa" ? -1 : dono === "?" ? -2 : typeof dono === "string" ? indice.get(dono)! : -2;
    if (typeof dono !== "string") {
      if (!soltas.has(dono[1])) { soltas.set(dono[1], entidades.length); entidades.push({ n: legivel(dono[1]), k: natureza(dono[1], ""), d: [] }); }
      k = soltas.get(dono[1])!;
    }
    const t = MEIOS.findIndex((m) => m.nome === tipo);
    return [nomeTitulo(nome), t < 0 ? 4 : t, k, distritos.indexOf(DISTRITO[dis] ?? dis)];
  });
  const n = new Map<number, number>();
  for (const m of meios) n.set(m[2], (n.get(m[2]) ?? 0) + 1);
  const comContas = ids.map((i, k) => [d.entidades[i], k] as const).filter(([e]) => e.contas && Object.keys(e.contas).length), anos = comContas.flatMap(([e]) => Object.keys(e.contas!).map(Number));
  // O ano mais recente que já tenha contas de pelo menos metade das empresas lidas
  const ano = [...new Set(anos)].sort((a, b) => b - a).find((a) => anos.filter((x) => x === a).length >= comContas.length / 2) ?? 0;
  const contas = comContas.flatMap(([e, k]) => { const a = e.contas![ano], b = e.contas![ano - 1]; return a && a[0] !== null && a[0] > 0 && a[1] !== null ? [{ e: k, r: a[0], l: a[1], r0: b?.[0] || null, l0: b?.[1] ?? null, titulos: n.get(k) ?? 0 }] : []; }).sort((a, b) => b.r - a.r);
  return (c = { fonte: d.fonte, url: d.url, lido: d.lido, meios, entidades, distritos, contas, ano });
}

/** Os grupos com mais títulos: cada título conta para a empresa que está no topo, enquanto uma tiver mais de metade da seguinte. */
export function gruposMedia(d: DadosMedia): { topo: number; titulos: number }[] {
  const g = new Map<number, number>();
  for (const m of d.meios) if (m[2] >= 0) { const t = topoDe(d.entidades, m[2]); g.set(t, (g.get(t) ?? 0) + 1); }
  return [...g].map(([topo, titulos]) => ({ topo, titulos })).sort((a, b) => b.titulos - a.titulos);
}

// Alguns títulos nacionais, por ordem alfabética, para começar. As rádios e as televisões registam-se com o nome da empresa que emite.
const NACIONAIS: [string, RegExp, number][] = [["A Bola", /^A Bola$/, 0], ["Correio da Manhã", /^Correio da Manhã$/, 0], ["Diário de Notícias", /^Diário de Notícias$/, 0], ["Expresso", /^Expresso$/, 0], ["Jornal de Notícias", /^Jornal de Notícias$/, 0], ["Observador", /^Observador$/, 1], ["Público", /^Público$/, 0], ["Renascença", /^Rádio Renascença, Lda/, 2], ["RTP", /^Rádio e Televisão de Portugal/, 3], ["Sábado", /^Sábado$/i, 0], ["SIC", /^SIC - Sociedade/, 3], ["TSF", /^TSF - Rádio Jornal Lisboa/, 2], ["TVI", /^TVI - Televis/, 3], ["Visão", /^Visão$/, 0]];
/** [nome por que se conhece, índice do título] */
export function nacionaisMedia(d: DadosMedia): [string, number][] {
  return NACIONAIS.flatMap(([n, re, meio]) => { const i = d.meios.findIndex((m) => m[1] === meio && m[2] >= 0 && re.test(m[0] ?? "")); return i < 0 ? [] : [[n, i] as [string, number]]; });
}

export function analiseMedia(d: NonNullable<ReturnType<typeof dadosMedia>>): Achado[] {
  const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), out: Achado[] = [], total = d.meios.length, E = d.entidades;
  const quantos = (i: number) => n0(d.meios.filter((x) => x[1] === i).length);
  out.push({ destaque: n0(total), texto: `Títulos registados: ${quantos(0)} de **imprensa**, ${quantos(1)} **online**, ${quantos(2)} **rádios** e ${quantos(3)} **canais de televisão**. Os restantes são distribuidores, serviços a pedido e agências.` });
  const pes = d.meios.filter((m) => m[2] === -1), on = pes.filter((m) => m[1] === 1).length;
  out.push({ destaque: `${n1((pes.length / total) * 100)} %`, texto: `Dos títulos são de uma **pessoa singular**, sem empresa: ${n0(pes.length)}, dos quais ${n0(on)} só existem na internet.` });
  const g = gruposMedia(d)[0], publica = new Set(d.meios.filter((m) => m[2] >= 0 && topoDe(E, m[2]) === g.topo).map((m) => m[2]));
  out.push({ destaque: n0(g.titulos), texto: `É o maior número de títulos no mesmo grupo: **${E[g.topo].n}**${publica.size > 1 ? `, através de ${publica.size} empresas` : ""}.` });
  const donos = new Set(d.meios.map((m) => m[2]).filter((i) => i >= 0 && E[i].k === "empresa" && E[i].d.length)), so = [...donos].filter((i) => E[i].d.every(([q]) => q === -1 || (q >= 0 && E[q].k === "propria"))).length;
  out.push({ destaque: `${n1((so / donos.size) * 100)} %`, texto: `Das ${n0(donos.size)} empresas que publicam títulos e têm o capital no portal pertencem **só a pessoas singulares**. Nas outras há pelo menos uma empresa, associação ou entidade religiosa entre os donos.` });
  const m = d.contas[0], perdas = d.contas.filter((x) => x.l < 0);
  if (m) {
    out.push({ destaque: `${n1(m.r / 1e6)} M€`, texto: `Foram os rendimentos da **${E[m.e].n}** em ${d.ano}, os maiores entre as empresas de comunicação social aqui lidas.` });
    out.push({ destaque: `${perdas.length} em ${d.contas.length}`, texto: `Empresas de comunicação social com **prejuízo** em ${d.ano}, entre as sociedades anónimas e as que têm quatro ou mais títulos. O maior foi o da ${E[[...perdas].sort((a, b) => a.l - b.l)[0]?.e ?? m.e].n.replace(/\.$/, "")}.` });
  }
  return out;
}
