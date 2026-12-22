/** O que a página dos donos dos media manda para o navegador, e as contas que servidor e navegador fazem da mesma maneira. */
export type NaturezaM = "empresa" | "associacao" | "igreja" | "publico" | "pessoa" | "propria" | "semficha";
export const NATUREZAS: { id: NaturezaM; nome: string; curto?: string; cor: string }[] = [
  { id: "empresa", nome: "Empresas", cor: "var(--cat-1)" },
  { id: "pessoa", nome: "Pessoas singulares", cor: "var(--cat-3)" },
  { id: "associacao", nome: "Associações, cooperativas e fundações", curto: "Associações e afins", cor: "var(--cat-2)" },
  { id: "igreja", nome: "Entidades religiosas", curto: "Religiosas", cor: "var(--cat-6)" },
  { id: "publico", nome: "Entidades públicas", curto: "Públicas", cor: "var(--cat-4)" },
  { id: "propria", nome: "Ações próprias", cor: "var(--cat-5)" },
  { id: "semficha", nome: "Sem ficha no portal", curto: "Sem ficha", cor: "var(--cat-0)" },
];
export const MEIOS = [
  { nome: "Imprensa", cor: "var(--cat-1)" }, { nome: "Online", cor: "var(--cat-2)" }, { nome: "Rádio", cor: "var(--cat-3)" }, { nome: "Televisão", cor: "var(--cat-5)" }, { nome: "Outros", cor: "var(--cat-0)" },
] as const;

/** Um título: nome (null se for o de uma pessoa), índice em MEIOS, dono (índice da entidade; −1 pessoa singular; −2 sem ficha) e índice do distrito. */
export type Meio = [string | null, number, number, number];
/** Uma entidade: nome, natureza e quem tem o capital ([índice, −1 pessoa ou −2 sem ficha; percentagem]). */
export interface EntidadeM { n: string; k: NaturezaM; d: [number, number | null][] }
export interface DadosMedia { meios: Meio[]; entidades: EntidadeM[]; distritos: string[] }
/** As contas de uma empresa: rendimentos e resultado líquido do último ano e do anterior (euros). */
export interface ContasM { e: number; r: number; l: number; r0: number | null; l0: number | null; titulos: number }

/** O topo do grupo: sobe-se enquanto houver uma entidade com mais de metade do capital. */
export function topoDe(ents: EntidadeM[], i: number): number {
  const visto = new Set([i]);
  for (let a = i; ;) {
    const m = ents[a].d.find(([q, p]) => q >= 0 && (p ?? 0) > 50 && !visto.has(q) && ents[q].k !== "propria");
    if (!m) return a;
    visto.add(a = m[0]);
  }
}

export interface Bloco { chave: string; e: number; nome: string; k: NaturezaM; pct: number | null; x: number; w: number; nivel: number; partes?: number[]; volta?: boolean }

/**
 * Os donos de uma entidade, os donos dos donos e por aí fora, em faixas: a largura de cada bloco é a parte do capital que tem no de cima.
 * As pessoas singulares da mesma empresa juntam-se num bloco. Para quando a mesma empresa volta a aparecer (há participações cruzadas).
 */
export function faixas(ents: EntidadeM[], raiz: number, max = 7): Bloco[] {
  const out: Bloco[] = [];
  const desce = (i: number, x: number, w: number, nivel: number, caminho: number[]) => {
    if (nivel >= max || w < 0.004) return;
    const total = ents[i].d.reduce((s, [, p]) => s + (p ?? 0), 0), base = Math.max(100, total);
    const pessoas = ents[i].d.filter(([q]) => q === -1).map(([, p]) => p ?? 0), sem = ents[i].d.filter(([q]) => q === -2).map(([, p]) => p ?? 0);
    const l = [...ents[i].d.filter(([q]) => q >= 0).map(([q, p]) => ({ q, p: p ?? 0, partes: undefined as number[] | undefined })), ...(pessoas.length ? [{ q: -1, p: pessoas.reduce((a, b) => a + b, 0), partes: pessoas }] : []), ...(sem.length ? [{ q: -2, p: sem.reduce((a, b) => a + b, 0), partes: sem }] : [])].sort((a, b) => b.p - a.p);
    let cx = x;
    for (const f of l) {
      const fw = (f.p / base) * w, volta = f.q >= 0 && caminho.includes(f.q);
      const chave = `${caminho.join(".")}>${f.q}`;
      if (f.q === -1) out.push({ chave, e: -1, nome: pessoas.length === 1 ? "Uma pessoa singular" : `${pessoas.length} pessoas singulares`, k: "pessoa", pct: f.p, x: cx, w: fw, nivel, partes: f.partes });
      else if (f.q === -2) out.push({ chave, e: -2, nome: "Sem ficha no portal", k: "semficha", pct: f.p, x: cx, w: fw, nivel, partes: f.partes });
      else {
        out.push({ chave, e: f.q, nome: ents[f.q].n, k: ents[f.q].k, pct: f.p, x: cx, w: fw, nivel, volta });
        if (!volta) desce(f.q, cx, fw, nivel + 1, [...caminho, f.q]);
      }
      cx += fw;
    }
    // O que falta para os 100 %: quem tem pouco capital não é obrigado a aparecer
    if (l.length && total < 99.5) out.push({ chave: `${caminho.join(".")}>resto`, e: -3, nome: "Outros, por indicar", k: "semficha", pct: 100 - total, x: cx, w: (1 - total / 100) * w, nivel });
  };
  desce(raiz, 0, 1, 0, [raiz]);
  return out;
}
