/** Os eurodeputados portugueses e as votações do Parlamento Europeu: tipos e contas que servem o servidor e o navegador. */

export type GrupoPE = "PPE" | "S&D" | "PfE" | "ECR" | "Renew" | "Verts/ALE" | "The Left" | "ESN" | "NI";
export type SiglaPT = "PS" | "PSD" | "CH" | "IL" | "CDS" | "BE" | "PCP" | "L";
export interface CargoPE { orgao: string; nome: string; curto: string; tipo: "parlamento" | "grupo" | "comissao" | "subcomissao" | "especial" | "delegacao"; papel: string }
export interface Eurodeputado {
  id: string; nome: string; partido: SiglaPT; grupo: GrupoPE; desde: string; ate?: string; sexo: "F" | "M"; nascimento: string | null; mandatos: number; cargos: CargoPE[];
  /** Presente, sessões, ausência justificada. */
  sessoes: [number, number, number];
  /** Votou, votações nominais do seu mandato. */
  votos: [number, number];
  /** Votou como a maioria do seu grupo, votações com posição do grupo. */
  leal: [number, number];
  /** Intervenções nos debates, declarações escritas, declarações de voto orais. */
  falas: [number, number, number];
  /** Perguntas escritas que assinou e quantas têm resposta. */
  perguntas: [number, number];
  relatorios: number;
  /** Endereço da fotografia; só quando todos os que estão em funções a têm (lib/europeuDados.ts). */
  foto?: string;
}
export type Par = [iguais: number, total: number, iguaisFinais: number, finais: number, iguaisDesde: number, desde: number];
export interface DadosEuropeu {
  atualizado: string; desde: string; ultima: string; grupos: GrupoPE[]; comissoesNomes: Record<string, string>; meps: Eurodeputado[];
  resumo: {
    nominais: number; finais: number; unanimes: number; desde: string; pares: Record<string, Par>; comissoes: Record<string, Record<string, [number, number]>>;
    autores: Record<string, Record<string, [number, number]>>; leal: Record<string, [number, number]>; venceu: Record<string, [number, number]>; juntos: [number, number]; decidiram: number;
    medias: { sessoes: number; votos: number; perguntas: number; relatorios: number }; lugares: Record<GrupoPE, number>; total: number; locais: { E: number; B: number };
  };
}
export type LetraVoto = "F" | "C" | "A" | "-";
/** O que foi a votos: o texto inteiro (T), abrir negociações (M), rejeitar o texto (R), tratá-lo com urgência (U), adiá-lo (D) ou só um ponto (P). */
export type Passo = "T" | "M" | "R" | "U" | "D" | "P";
/** Um texto votado: data, título, documento, tipo, a favor, contra, abstenções, aprovado, votos dos portugueses e de cada grupo, o passo, o ponto votado, se exigia a maioria absoluta e quantas votações nominais teve o texto. */
export type TextoVotado = [data: string, titulo: string, doc: string | null, tipo: TipoTexto, f: number, c: number, a: number, ok: 0 | 1, pos: string, grupos: [number, number, number][], passo: Passo, ref: string, absoluta: 0 | 1, votacoes: number];
/** Todas as votações nominais de cada texto (chave: `chaveTexto`): data, ponto, quem propôs, a favor, contra, abstenções, aprovado e votos dos portugueses. */
export type PontoVotado = [data: string, ref: string, autor: string, f: number, c: number, a: number, ok: 0 | 1, pos: string];
export const chaveTexto = (titulo: string, doc: string | null) => doc ?? titulo;
export const PASSOS: Record<Exclude<Passo, "T">, { nome: string; sim: string; nao: string; explica: string }> = {
  M: { nome: "Abrir negociações", sim: "Negociações abertas", nao: "Negociações recusadas", explica: "O Parlamento decide se inicia a negociação desta lei com os governos. Não é ainda o texto final." },
  R: { nome: "Proposta de rejeição", sim: "Texto rejeitado", nao: "A rejeição não foi aprovada", explica: "Quem votou a favor queria rejeitar o texto; quem votou contra queria que o processo continuasse." },
  U: { nome: "Pedido de urgência", sim: "Urgência aceite", nao: "Urgência recusada", explica: "O Parlamento decide se analisa este texto com um prazo mais curto do que o habitual." },
  D: { nome: "Adiar a votação", sim: "Adiado", nao: "Não foi adiado", explica: "Pedido para adiar a votação ou devolver o texto à comissão." },
  P: { nome: "Votação de um ponto", sim: "Aprovado", nao: "Rejeitado", explica: "Nesse dia, o texto completo não teve votação nominal. Esta foi a última votação nominal sobre um ponto do texto." },
};
export type TipoTexto = "lei" | "conselho" | "orcamento" | "contas" | "resolucao" | "delegado" | "censura" | "outro";
export const NOME_TIPO: Record<TipoTexto, string> = {
  lei: "Lei europeia", conselho: "Decisão ou acordo do Conselho", orcamento: "Orçamento da União", contas: "Contas das instituições", resolucao: "Resolução",
  delegado: "Regra da Comissão", censura: "Moção de censura", outro: "Outra decisão",
};

/** Como se sentam no hemiciclo, da esquerda para a direita. */
export const ORDEM_GRUPOS: GrupoPE[] = ["The Left", "S&D", "Verts/ALE", "Renew", "PPE", "ECR", "PfE", "ESN", "NI"];
export const NOME_GRUPO: Record<GrupoPE, { curto: string; nome: string; /** «PS, no grupo dos Socialistas e Democratas» */ no: string }> = {
  "The Left": { curto: "A Esquerda", nome: "Grupo da Esquerda", no: "no grupo da Esquerda" }, "S&D": { curto: "Socialistas", nome: "Aliança Progressista dos Socialistas e Democratas", no: "no grupo dos Socialistas e Democratas" },
  "Verts/ALE": { curto: "Verdes", nome: "Verdes e Aliança Livre Europeia", no: "no grupo dos Verdes" }, Renew: { curto: "Renew", nome: "Renew Europe, liberais", no: "no grupo Renew Europe" },
  PPE: { curto: "PPE", nome: "Partido Popular Europeu", no: "no grupo do Partido Popular Europeu" }, ECR: { curto: "Conservadores", nome: "Conservadores e Reformistas Europeus", no: "no grupo dos Conservadores e Reformistas" },
  PfE: { curto: "Patriotas", nome: "Patriotas pela Europa", no: "no grupo dos Patriotas pela Europa" }, ESN: { curto: "Soberanistas", nome: "Europa das Nações Soberanas", no: "no grupo da Europa das Nações Soberanas" },
  NI: { curto: "Não inscritos", nome: "Deputados sem grupo", no: "sem grupo político" },
};
export interface PartidoPE { sigla: SiglaPT; nome: string; do: string; o: string; gp: string; cor: string; escuro: string }
/** Da esquerda para a direita. `gp` é a sigla na Assembleia da República (símbolo e página do partido). */
export const PARTIDOS_PE: PartidoPE[] = [
  { sigla: "BE", nome: "Bloco de Esquerda", do: "do BE", o: "o BE", gp: "BE", cor: "be", escuro: "#ff6b60" }, { sigla: "PCP", nome: "PCP", do: "do PCP", o: "o PCP", gp: "PCP", cor: "cdu", escuro: "#e5484d" },
  { sigla: "L", nome: "Livre", do: "do Livre", o: "o Livre", gp: "L", cor: "livre", escuro: "#96c964" }, { sigla: "PS", nome: "PS", do: "do PS", o: "o PS", gp: "PS", cor: "ps", escuro: "#ec6aa6" },
  { sigla: "IL", nome: "Iniciativa Liberal", do: "da IL", o: "a IL", gp: "IL", cor: "il", escuro: "#46c5e3" }, { sigla: "PSD", nome: "PSD", do: "do PSD", o: "o PSD", gp: "PSD", cor: "psd", escuro: "#f2944a" },
  { sigla: "CDS", nome: "CDS-PP", do: "do CDS-PP", o: "o CDS-PP", gp: "CDS-PP", cor: "cds", escuro: "#4ea6e4" }, { sigla: "CH", nome: "Chega", do: "do Chega", o: "o Chega", gp: "CH", cor: "ch", escuro: "#8494e4" },
];
export const partidoPE = (s: string) => PARTIDOS_PE.find((p) => p.sigla === s)!;

export const num = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });
export const pct = (a: number, b: number) => (b ? (100 * a) / b : 0);
export const pct0 = (a: number, b: number) => `${Math.round(pct(a, b))}\u00a0%`;
export const dec = (v: number, c = 1) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 0, maximumFractionDigits: c });
export const par = (r: DadosEuropeu["resumo"], a: string, b: string): Par => r.pares[[a, b].sort().join("|")] ?? [0, 0, 0, 0, 0, 0];
export const parComissao = (r: DadosEuropeu["resumo"], com: string, a: string, b: string): [number, number] => r.comissoes[com]?.[[a, b].sort().join("|")] ?? [0, 0];
export const slugMep = (nome: string) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const iniciaisMep = (nome: string) => { const p = nome.split(" ").filter((x) => x.length > 2 || /^[A-ZÁÉÍÓÚÂÊÔ]/.test(x)).filter((x) => !/^(de|do|da|dos|das)$/i.test(x)); return `${p[0][0]}${p[p.length - 1][0]}`; };
/** A posição da maioria de um conjunto de votos; null quando há empate ou ninguém votou. */
export function maioria(vs: string[]): LetraVoto | null {
  const n = { F: 0, C: 0, A: 0 }; for (const v of vs) if (v !== "-") n[v as "F" | "C" | "A"]++;
  const [a, b] = (Object.entries(n) as ["F" | "C" | "A", number][]).sort((x, y) => y[1] - x[1]); return a[1] === 0 || a[1] === b[1] ? null : a[0];
}
export const SENTIDO: Record<"F" | "C" | "A", { chave: string; nome: string }> = { F: { chave: "favor", nome: "A favor" }, C: { chave: "contra", nome: "Contra" }, A: { chave: "abstencao", nome: "Abstenção" } };
/** Endereços no Parlamento Europeu. */
export const urlDoc = (doc: string) => { const m = doc.match(/^(RC-)?([ABCE])10-(\d{4})\/(\d{4})$/); return m ? `https://www.europarl.europa.eu/doceo/document/${m[1] ?? ""}${m[2]}-10-${m[4]}-${m[3]}_PT.html` : null; };
export const urlAta = (data: string) => `https://data.europarl.europa.eu/distribution/doc/PV-10-${data}-RCV_pt.pdf`;
export const urlPergunta = (id: string) => `https://www.europarl.europa.eu/doceo/document/${id}_PT.html`;
export const urlMep = (id: string) => `https://www.europarl.europa.eu/meps/pt/${id}`;
export const URL_ASSISTENTES = "https://www.europarl.europa.eu/meps/pt/assistants";
