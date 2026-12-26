/** Lê os preços do mercado da eletricidade e a hora a que o Sol nasce e se põe em cada um desses dias. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { lerDados } from "./estradasDados";
import { cent, type DadosMercado, FONTES_MERCADO, type Horarios, type SolDe } from "./mercadoTipos";
import { dadosLua } from "./meteorologia";
import { MESES } from "./obitosTipos";

export const dadosMercado = () => lerDados<DadosMercado>("temas/eletricidade-mercado.json");
export const dadosHorarios = () => lerDados<Horarios>("temas/eletricidade-horas.json");
/** As horas do ficheiro da meteorologia estão em UTC. */
const emLisboa = (t: string) => new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t));
export function solDosDias(dias: string[]): Record<string, SolDe> {
  const l = dadosLua()?.dias ?? [];
  return Object.fromEntries(dias.flatMap((d) => { const x = l.find((y) => y.data === d); return x?.sol_nasce && x.sol_poe && x.crepusculo_inicio && x.crepusculo_fim ? [[d, { crepusculoInicio: emLisboa(x.crepusculo_inicio), nasce: emLisboa(x.sol_nasce), poe: emLisboa(x.sol_poe), crepusculoFim: emLisboa(x.crepusculo_fim) }]] : []; }));
}
export function analiseMercado(d: DadosMercado, h: Horarios): Achado[] {
  const v = d.mensal.valores, u = v.findLastIndex((x) => x !== null), nome = (i: number) => { const a = +d.mensal.desde.slice(0, 4) * 12 + +d.mensal.desde.slice(5, 7) - 1 + i; return `${MESES[a % 12]} de ${Math.floor(a / 12)}`; };
  const cheio = v.flatMap((x, i) => (x === null ? [] : [{ x, i }])), max = cheio.reduce((a, b) => (b.x > a.x ? b : a)), min = cheio.reduce((a, b) => (b.x < a.x ? b : a)), p = h.precos.slice(-365 * 24), zeros = p.filter((x) => x !== null && x <= 0).length;
  const hora = Array.from({ length: 24 }, (_, k) => { const l = p.filter((x, i) => i % 24 === k && x !== null) as number[]; return l.reduce((a, b) => a + b, 0) / l.length; }), b = hora.indexOf(Math.min(...hora)), c = hora.indexOf(Math.max(...hora));
  const q = d.producao, soma = (l: number[]) => l.reduce((a, y) => a + y, 0), prod = FONTES_MERCADO.filter((f) => f.id !== "importacao" && f.id !== "baterias"), tot = prod.reduce((a, f) => a + soma(q[f.id]), 0), ren = prod.filter((f) => f.renovavel).reduce((a, f) => a + soma(q[f.id]), 0);
  return [
    { destaque: `${b}h às ${b + 1}h`, texto: `Hora com o preço médio mais baixo nos últimos doze meses: **${cent(hora[b])} cêntimos por kWh**. A mais cara é das ${c}h às ${c + 1}h, com ${cent(hora[c])}.` },
    { destaque: String(zeros), texto: `Horas com preço igual ou inferior a zero nos últimos doze meses. Acontece quando a produção é superior à procura.` },
    { destaque: cent(max.x), texto: `Cêntimos por kWh no mês mais caro desde ${d.mensal.desde.slice(0, 4)}: **${nome(max.i)}**. O mais barato foi ${nome(min.i)}, com ${cent(min.x)}. O último mês, ${nome(u)}, foi de ${cent(v[u]!)}.` },
    { destaque: `${Math.round((ren / tot) * 100)}\u00a0%`, texto: `Percentagem renovável da eletricidade produzida em Portugal a ${+q.dia.slice(8)} de ${MESES[+q.dia.slice(5, 7) - 1]} de ${q.dia.slice(0, 4)}, o último dia completo.` },
  ];
}
