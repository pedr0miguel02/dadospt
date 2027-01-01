/** Os concursos abertos e o que aconteceu aos anteriores (data/contratos/concursos.json). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { diasAte, hojeLisboa, tipoDe, type AnoAnuncios, type Concurso, type Desfecho, type Lote } from "./concursosTipos";
import { arrumarNome } from "./contratos";
import { euros, percentagem } from "./euros";
import { fichasEntidades } from "./lupa";
import { frase } from "./recentes";

const PASTA = path.join(process.cwd(), "..", "data", "contratos");
export interface DadosConcursos { ate: string; atualizado: string; url: string; anos: AnoAnuncios[]; abertos: Concurso[]; desfecho: Desfecho | null }

let cache: DadosConcursos | null | undefined;
export function dadosConcursos(): DadosConcursos | null {
  if (cache !== undefined) return cache;
  const f = path.join(PASTA, "concursos.json");
  if (!existsSync(f)) return (cache = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as DadosConcursos & { base_lido?: string; abertos: (Omit<Concurso, "e"> & { e: [string, string] })[] };
  const fichas = fichasEntidades();
  const hoje = hojeLisboa();
  cache = {
    ate: d.ate, atualizado: [d.atualizado, d.base_lido ?? ""].sort().at(-1)!, url: d.url, anos: d.anos, desfecho: d.desfecho,
    abertos: d.abertos.filter((c) => c.l >= hoje).map((c) => ({ ...c, e: [c.e[0], arrumarNome(c.e[1]), fichas[c.e[0]] ? 1 : 0], o: c.o.length >= 198 ? `${frase(c.o).replace(/\s+\S*$/, "")}…` : frase(c.o), c: c.c.map(([k, t]) => [k, t] as [string, string]) })),
  };
  return cache;
}
export function lotesDosConcursos(): Record<string, Lote[]> {
  const f = path.join(PASTA, "concursos-lotes.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as { lotes: Record<string, Lote[]> }).lotes : {};
}

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const dia = (d: string) => LONGO.format(new Date(`${d}T12:00:00Z`));
/** Um sistema de aquisição ou de qualificação recebe candidaturas durante anos: não é um concurso com um prazo a chegar. */
export const comPrazo = (c: Concurso) => !c.m.startsWith("Instituição");

export function analiseConcursos(d: DadosConcursos): Achado[] {
  const hoje = hojeLisboa();
  const cs = d.abertos.filter(comPrazo);
  const base = cs.filter((c) => c.v !== null);
  const soma = base.reduce((t, c) => t + c.v!, 0);
  const r: Achado[] = [];
  r.push({ destaque: n(cs.length), texto: `Há **${n(cs.length)} concursos** a receber propostas. Os ${n(base.length)} que indicam o preço base somam ${euros(soma)}.` });
  const semana = cs.filter((c) => diasAte(hoje, c.l) <= 7);
  if (semana.length) r.push({ destaque: n(semana.length), texto: `**${n(semana.length)} terminam nos próximos sete dias**, no valor de ${euros(semana.reduce((t, c) => t + (c.v ?? 0), 0))}.` });
  const maior = [...base].sort((a, b) => b.v! - a.v!)[0];
  if (maior) r.push({ destaque: euros(maior.v!), texto: `O de maior preço base é de **${maior.e[1]}**: «${maior.o.replace(/[.\s]+$/, "")}», até ${dia(maior.l)}.` });
  const por = new Map<string, number>();
  for (const c of cs) por.set(c.e[1], (por.get(c.e[1]) ?? 0) + 1);
  const q = Math.max(...por.values(), 0), primeiras = [...por].filter((x) => x[1] === q).map((x) => x[0]).sort((a, b) => a.localeCompare(b, "pt"));
  if (q > 1) r.push({ destaque: n(q), texto: primeiras.length === 1 ? `A entidade com mais concursos abertos é **${primeiras[0]}**, com ${n(q)}.`
    : primeiras.length === 2 ? `As entidades com mais concursos abertos são **${primeiras[0]}** e **${primeiras[1]}**, com ${n(q)} cada uma.` : `Há ${n(primeiras.length)} entidades com ${n(q)} concursos abertos, o número mais alto.` });
  const curtos = cs.filter((c) => diasAte(c.p, c.l) <= 10).length;
  r.push({ destaque: percentagem((curtos / cs.length) * 100), texto: `**${n(curtos)} têm um prazo de resposta de dez dias ou menos**, contado desde a publicação do anúncio.` });
  const alt = cs.filter((c) => c.a).length;
  if (alt) r.push({ destaque: n(alt), texto: `**${n(alt)} já foram alterados** depois do primeiro anúncio, quase sempre para mudar o prazo ou as peças.` });
  return r;
}

export function analiseDesfecho(x: Desfecho): { tempo: Achado[]; preco: Achado[] } {
  const r: Achado[] = [], q: Achado[] = [];
  const em = (t: string, dias: number) => { const p = x.curvas[t]?.pontos.find((q) => q[0] === dias); return p ? (p[2] / p[1]) * 100 : null; };
  const [o, b] = [em("o", 180), em("b", 180)];
  if (o !== null && b !== null) r.push({ destaque: percentagem(o), texto: `Seis meses depois do anúncio, **${percentagem(o)} dos concursos de obras** tinham contrato assinado e publicado. Nos de bens, a percentagem é de ${percentagem(b)}.` });
  const ano = em("o", 360);
  if (ano !== null) r.push({ destaque: percentagem(100 - ano), texto: `Ao fim de um ano, **${percentagem(100 - ano)} dos concursos de obras** continuavam sem contrato no BASE: por falta de propostas, anulação ou processo ainda em curso.` });
  const [um, muitos] = [x.concorrentes[0], x.concorrentes.at(-1)];
  if (um && muitos && um[0] === 1) q.push({ destaque: percentagem(um[3]), texto: `Com **um só concorrente**, metade dos contratos teve um preço de ${percentagem(um[3])} do preço base ou acima. Com ${muitos[0]} ou mais, a mediana desce para ${percentagem(muitos[3])}.` });
  const total = x.concorrentes.reduce((t, l) => t + l[1], 0);
  if (um && um[0] === 1) q.push({ destaque: percentagem((um[1] / total) * 100), texto: `**${percentagem((um[1] / total) * 100)} destes concursos** tiveram um só concorrente e ${percentagem((x.concorrentes.filter((l) => l[0] >= 5).reduce((t, l) => t + l[1], 0) / total) * 100)} tiveram cinco ou mais.` });
  return { tempo: r, preco: q };
}
export { tipoDe };
