/** As alterações aos contratos públicos (data/contratos/alteracoes*.json). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { MOTIVOS, type ContratoAlterado, type LinhaAlteracao, type PacoteAlteracoes, type ResumoAlteracoes } from "./alteracoesTipos";
import { arrumarNome } from "./contratos";
import { euros, percentagem } from "./euros";
import { codigoDaCamara, indiceDosConcelhos } from "./locaisBase";
import { fichasEmpresas, fichasEntidades } from "./lupa";
import { codigosDosLocais, frase } from "./recentes";
import type { NomeRecente } from "./recentesTipos";
import { concelhos } from "./territorio";

const PASTA = path.join(process.cwd(), "..", "data", "contratos");
/** Os nomes arrumados e a indicação de quem tem ficha em «Contratos à lupa» (1 como entidade, 2 como empresa). */
function nomes(lista: [string | null, string][], ent: Set<number>, emp: Set<number>): NomeRecente[] {
  const [fe, fm] = [fichasEntidades(), fichasEmpresas()];
  return lista.map(([k, n], i) => [k, arrumarNome(n), (k && ent.has(i) && fe[k] ? 1 : 0) + (k && emp.has(i) && fm[k] ? 2 : 0)]);
}
/** As câmaras municipais ficam com o código do concelho, para ligarem à lista dos contratos delas. */
async function comCamaras(lista: NomeRecente[]): Promise<NomeRecente[]> {
  const indice = indiceDosConcelhos(await concelhos());
  return lista.map((x) => { const c = codigoDaCamara(x[0], x[1], indice); return c ? [x[0], x[1], x[2], c] : x; });
}

let cache: ResumoAlteracoes | null | undefined;
export function dadosAlteracoes(): ResumoAlteracoes | null {
  if (cache !== undefined) return cache;
  const f = path.join(PASTA, "alteracoes.json");
  if (!existsSync(f)) return (cache = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as ResumoAlteracoes & { nomes: [string | null, string][] };
  const todos = [...d.maiores, ...d.vezes, ...d.seguidas];
  const arrumar = (l: ContratoAlterado[]) => l.map((c) => [c[0], c[1], c[2], frase(c[3]), ...c.slice(4)] as unknown as ContratoAlterado);
  cache = {
    ...d, maiores: arrumar(d.maiores), vezes: arrumar(d.vezes), seguidas: arrumar(d.seguidas),
    nomes: nomes(d.nomes, new Set([...todos.map((c) => c[1]), ...d.entidades.map((e) => e[0])]), new Set(todos.map((c) => c[2]))),
  };
  return cache;
}

type Bruta = [...rest: unknown[]];
export async function trimestreAlteracoes(t: string): Promise<PacoteAlteracoes> {
  const d = JSON.parse(readFileSync(path.join(PASTA, `alteracoes-${t}.json`), "utf-8")) as { nomes: [string | null, string][]; linhas: Bruta[]; locais: string[]; fundamentos: [string, string][]; atos: string[] };
  const codigos = await codigosDosLocais(d.locais);
  return {
    nomes: await comCamaras(nomes(d.nomes, new Set(d.linhas.map((l) => l[3] as number)), new Set(d.linhas.map((l) => l[4] as number)))),
    linhas: d.linhas.map((l) => { const x = [...l] as unknown as LinhaAlteracao; x[5] = frase(x[5]); x[14] = (l[14] as number[]).flatMap((k) => codigos[k] ?? []); return x; }),
    fundamentos: d.fundamentos, atos: d.atos,
  };
}

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
export function analiseAlteracoes(d: ResumoAlteracoes): Achado[] {
  const x = d.doze;
  const r: Achado[] = [];
  r.push({ destaque: n(x.n), texto: `Nos últimos doze meses foram publicadas **${n(x.n)} alterações a ${n(x.contratos)} contratos**. ${n(x.sobe)} aumentaram o preço, ${n(x.desce)} reduziram-no e ${n(x.igual)} não o alteraram.` });
  r.push({ destaque: `+${euros(x.mais)}`, texto: `Os aumentos somam **${euros(x.mais)}** e as reduções ${euros(Math.abs(x.menos))}.` });
  r.push({ destaque: n(x.acima50), texto: `**${n(x.acima50)} contratos** têm agora um preço mais de 50 % superior ao inicial: ${percentagem((x.acima50 / x.comprecos) * 100)} dos contratos alterados. A lei permite-o em alguns casos.` });
  const soma = Object.values(d.grupos).reduce((t, g) => t + g[2], 0);
  const [k, g] = Object.entries(d.grupos).sort((a, b) => b[1][2] - a[1][2])[0];
  r.push({ destaque: percentagem((g[2] / soma) * 100), texto: `O motivo com maior aumento de valor é **${MOTIVOS[k].nome.charAt(0).toLowerCase()}${MOTIVOS[k].nome.slice(1)}**: ${percentagem((g[2] / soma) * 100)} do aumento total e ${percentagem((g[0] / x.n) * 100)} das alterações.` });
  const m = d.maiores[0];
  if (m) r.push({ destaque: `+${euros(m[8] - m[6])}`, texto: `O contrato com maior aumento é de **${d.nomes[m[1]][1]}**: passou de ${euros(m[6])} para ${euros(m[8])}.` });
  const s = d.seguidas[0];
  if (s) r.push({ destaque: `${n(s[9])} vezes`, texto: `O contrato com mais alterações é de **${d.nomes[s[1]][1]}**: «${s[3].replace(/[.\s]+$/, "")}».` });
  return r;
}
