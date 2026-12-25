/** Os dados da página dos voos, lidos na compilação (data/temas/voos.json, do Eurostat). */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { nomePais } from "./paisesMundo";
import { cidade, type Aeroporto, type Mudanca, type PaisVoos, type Rota } from "./voosTipos";

interface Bruto { atualizado: string; anos: number[]; aeroportos: Record<string, [string, string, number, number, string]>; rotas: [string, string, number[], number][]; anosPaises: string[]; meses: string[]; paises: Record<string, { anos: number[] }>; porMes: number[]; paisesMes: Record<string, number[]> }
let bruto: Bruto | null = null;
const ler = () => (bruto ??= JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "temas", "voos.json"), "utf-8")) as Bruto);

export function dadosVoos() {
  const d = ler(), u = d.anos.length - 1, aeroportos: Record<string, Aeroporto> = Object.fromEntries(Object.entries(d.aeroportos).map(([k, [nome, pais, lat, lon, iata]]) => [k, { nome, pais, lat, lon, iata }]));
  const rotas: Rota[] = d.rotas.map(([de, para, v, voos]) => ({ de, para, v, voos })), nossos = [...new Set(rotas.map((r) => r.de))];
  const movimento = (a: string, i = u) => rotas.reduce((s, r) => s + (r.de === a ? r.v[i] : 0), 0), origens = nossos.filter((a) => movimento(a) > 0).sort((a, b) => movimento(b) - movimento(a));
  // Quem ganhou e quem perdeu desde 2019, por cidade e só entre ligações com passageiros nos dois anos: uma rota que falta num deles pode só ser pequena de mais para vir na tabela
  const base = d.anos.indexOf(2019), porCidade = new Map<string, Mudanca>();
  for (const r of rotas) {
    const p = aeroportos[r.para]; if (p.pais === "PT" && origens.includes(r.para) && origens.indexOf(r.de) > origens.indexOf(r.para)) continue; // entre dois nossos, conta só uma vez
    const k = `${r.de}-${cidade(p.nome)}`, q = porCidade.get(k) ?? { de: aeroportos[r.de].nome, para: cidade(p.nome), pais: p.pais, antes: 0, agora: 0 }; q.antes += r.v[base]; q.agora += r.v[u]; porCidade.set(k, q);
  }
  const mudou = [...porCidade.values()].filter((x) => x.antes > 0 && x.agora > 0).sort((a, b) => b.agora - b.antes - (a.agora - a.antes)), subiram = mudou.slice(0, 10), desceram = mudou.slice(-10).reverse();
  const up = d.anosPaises.length - 1;
  const paises: PaisVoos[] = Object.entries(d.paises).filter(([, p]) => p.anos[up] >= 5000).map(([iso, p]) => ({ iso, nome: iso === "PT" ? "Portugal (voos internos)" : nomePais(iso), v: p.anos, meses: d.paisesMes[iso] ?? null })).sort((a, b) => b.v[up] - a.v[up]);
  return { anos: d.anos, aeroportos, rotas, origens, subiram, desceram, anosPaises: d.anosPaises, paises, meses: d.meses, porMes: d.porMes, atualizado: d.atualizado };
}
export type DadosVoos = ReturnType<typeof dadosVoos>;
