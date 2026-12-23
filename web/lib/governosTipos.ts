/** Os membros dos Governos desde 2015 (Portal do Governo). */
export interface Cargo { nome: string; sexo: "F" | "M" | null; tipo: "pm" | "ministro" | "se"; cargo: string; area: string; inicio: string; fim: string | null; url: string }
export interface Governo { codigo: string; nome: string; inicio: string; fim: string | null; membros: Cargo[] }
export interface DadosGovernos {
  atualizado: string; governos: Governo[];
  /** Nome → caminho da fotografia oficial que o site já tem. Quem não está aqui aparece com as iniciais. */
  fotos: Record<string, string>;
}

/** As cadeiras do Conselho de Ministros: os nomes das pastas mudam de Governo para Governo; cada uma junta as que tratam do mesmo. A primeira palavra encontrada decide. */
export const PASTAS: [string, string, RegExp][] = [
  ["negocios", "Negócios Estrangeiros", /negócios estrangeiros/], ["financas", "Finanças", /finanças/], ["defesa", "Defesa", /defesa/], ["interna", "Administração Interna", /administração interna/], ["justica", "Justiça", /justiça/],
  ["parlamentares", "Assuntos Parlamentares", /assuntos parlamentares/], ["estado", "Modernização do Estado", /reforma do estado|modernização do estado|juventude e modernização/], ["agricultura", "Agricultura", /agricultura/], ["cultura", "Cultura", /cultura/],
  ["educacao", "Educação", /educação/], ["ciencia", "Ciência", /ciência/], ["trabalho", "Trabalho", /trabalho/], ["saude", "Saúde", /saúde/], ["ambiente", "Ambiente", /ambiente/], ["infraestruturas", "Infraestruturas", /infraestruturas/], ["habitacao", "Habitação", /habitação/],
  ["economia", "Economia", /economia/], ["coesao", "Coesão Territorial", /coesão/], ["planeamento", "Planeamento", /planeamento/], ["mar", "Mar", /do mar/], ["presidencia", "Presidência", /presidência/], ["adjunto", "Ministro Adjunto", /adjunt/],
];
/** Da esquerda para a direita à mesa e de cima para baixo no quadro. */
export const ORDEM = ["presidencia", "negocios", "financas", "defesa", "interna", "justica", "parlamentares", "adjunto", "economia", "planeamento", "coesao", "infraestruturas", "habitacao", "ambiente", "agricultura", "mar", "trabalho", "saude", "educacao", "ciencia", "cultura", "estado", "outra"];
/** «outra»: uma pasta com um nome novo, que ainda não encaixa em nenhuma. */
export const NOME_PASTA: Record<string, string> = { ...Object.fromEntries(PASTAS.map(([i, n]) => [i, n])), outra: "Outra pasta" };
export const pasta = (c: Cargo) => (c.tipo === "pm" ? "pm" : (PASTAS.find(([, , r]) => r.test(c.cargo.toLowerCase()))?.[0] ?? "outra"));
const MES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
export const dia = (d: string) => `${Number(d.slice(8))} ${MES[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
export const t = (d: string) => Date.parse(`${d}T12:00:00Z`) / 86400000;
export const presente = (c: { inicio: string; fim: string | null }, d: string) => c.inicio <= d && (!c.fim || d < c.fim);
/** «5 anos e 3 meses», «8 meses», «12 dias». */
export function duracao(dias: number): string {
  if (dias < 45) return `${dias} ${dias === 1 ? "dia" : "dias"}`;
  const m = Math.round(dias / 30.4375), a = Math.floor(m / 12), r = m % 12, x = (v: number, s: string, p: string) => `${v} ${v === 1 ? s : p}`;
  return a === 0 ? x(m, "mês", "meses") : r === 0 ? x(a, "ano", "anos") : `${x(a, "ano", "anos")} e ${x(r, "mês", "meses")}`;
}
export interface Pessoa { nome: string; sexo: "F" | "M" | null; cargos: Cargo[]; dias: number; agora: boolean }
/** Uma entrada por pessoa, com os cargos por ordem e os dias no Governo (os dias com dois cargos contam uma vez). */
export function pessoas(d: DadosGovernos): Pessoa[] {
  const hoje = d.atualizado.slice(0, 10), m = new Map<string, Cargo[]>();
  for (const g of d.governos) for (const c of g.membros) m.set(c.nome, [...(m.get(c.nome) ?? []), c]);
  return [...m].map(([nome, l]) => {
    const cargos = l.sort((a, b) => (a.inicio + (a.fim ?? "9")).localeCompare(b.inicio + (b.fim ?? "9"))); let dias = 0, ate = 0;
    for (const c of cargos) { const a = Math.max(t(c.inicio), ate), b = t(c.fim ?? hoje); if (b > a) { dias += b - a; ate = b; } }
    return { nome, sexo: cargos[0].sexo, cargos, dias, agora: cargos.some((c) => !c.fim) };
  }).sort((a, b) => b.dias - a.dias || a.nome.localeCompare(b.nome, "pt"));
}
/** As datas em que o elenco mudou. */
export const momentos = (d: DadosGovernos) => { const hoje = d.atualizado.slice(0, 10); return [...new Set(d.governos.flatMap((g) => g.membros.flatMap((c) => [c.inicio, ...(c.fim ? [c.fim] : [])])))].filter((x) => x <= hoje).sort(); };
