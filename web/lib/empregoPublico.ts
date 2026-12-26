/** Os dados da página «Quem trabalha para o Estado», lidos na compilação (data/temas/emprego-publico.json, da DGAEP). */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { FAMILIAS, type Area, type Carreira, type Familia, type Fluxo, type Vista } from "./empregoPublicoTipos";

type HM = { h: number[]; m: number[] };
interface Bruto {
  excel: string; pagina: string; edicao: string; atualizado: string; trimestres: string[]; subsetores: Record<string, number[]>; areas: [string, number[]][]; sexo: HM; sexoSubsetor: Record<string, HM>;
  salarios: string[]; salario: { base: number[]; ganho: number[] }; salarioMinimo: number; carreiras: (HM & { id: string; nome: string; familia: Familia; v: number[]; base: (number | null)[]; ganho: (number | null)[] })[]; fluxos: Fluxo[]; empresas: number[];
}
let bruto: Bruto | null = null;
const ler = () => (bruto ??= JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "temas", "emprego-publico.json"), "utf-8")) as Bruto);
const soma = (l: number[][]) => l[0].map((_, i) => l.reduce((s, x) => s + x[i], 0));

export function dadosEmpregoPublico() {
  const d = ler(), u = d.trimestres.length - 1, s = d.subsetores;
  const deJulho = d.salarios.map((m, i) => [m, i] as const).filter(([m]) => m.endsWith("-07")), jul = <T,>(l: T[]) => deJulho.map(([, i]) => l[i]);
  const sub = (id: string, nome: string, cor: string) => ({ id, nome, cor, ...d.sexoSubsetor[id] });
  const vistas: Vista[] = [
    { id: "profissao", nome: "Trabalhadores por função", grupos: (Object.keys(FAMILIAS) as Familia[]).map((f) => { const l = d.carreiras.filter((c) => c.familia === f); return { id: f, ...FAMILIAS[f], h: soma(l.map((c) => c.h)), m: soma(l.map((c) => c.m)) }; }) },
    { id: "sexo", nome: "Mulheres e homens", grupos: [{ id: "mulheres", nome: "Mulheres", cor: "#c93418", h: d.sexo.h.map(() => 0), m: d.sexo.m }, { id: "homens", nome: "Homens", cor: "#0b2257", h: d.sexo.h, m: d.sexo.m.map(() => 0) }] },
    { id: "onde", nome: "Tipo de administração", grupos: [sub("central", "Administração central", "#0b2257"), sub("local", "Câmaras e freguesias", "#1764f2"), sub("madeira", "Região da Madeira", "#c93418"), sub("acores", "Região dos Açores", "#ffffff"), sub("seguranca-social", "Segurança Social", "#0a6257")] },
  ];
  const anuais = d.trimestres.map((t, i) => (t.endsWith("-12") || i === u ? i : -1)).filter((i) => i >= 0);
  const carreiras: Carreira[] = d.carreiras.filter((c) => c.v[u] > 0).map((c) => ({ id: c.id, nome: c.nome, familia: c.familia, v: anuais.map((i) => c.v[i]), base: jul(c.base), ganho: jul(c.ganho), h: c.h[u], m: c.m[u] }));
  const par = (nome: string, l: number[]): Area => ({ nome, de: l[0], ate: l[u] });
  const outros = s.local.map((v, i) => v - s.municipios[i] - s.freguesias[i]);
  const areas = [...d.areas.map(([n, l]): Area => ({ ...par(n.replace("Regimes de Requalificação/Valorização Profissional", "Em requalificação profissional").replace("Instituições Sem Fim Lucrativo da Administração Central", "Instituições sem fins lucrativos do Estado"), l), governo: true })),
    par("Municípios", s.municipios), par("Freguesias", s.freguesias), par("Outras entidades locais", outros), par("Região da Madeira", s.madeira), par("Região dos Açores", s.acores), par("Fundos de Segurança Social", s["seguranca-social"])].filter((a) => a.ate >= 500).sort((a, b) => b.ate - a.ate);
  return { trimestres: d.trimestres, anos: anuais.map((i) => d.trimestres[i].slice(0, 4)), total: s.total, sexo: { h: d.sexo.h[u], m: d.sexo.m[u] }, vistas, carreiras, anosSalario: deJulho.map(([m]) => m.slice(0, 4)), mesSalario: d.salarios.at(-1)!, minimo: d.salarioMinimo, mediaBase: jul(d.salario.base), mediaGanho: jul(d.salario.ganho), fluxos: d.fluxos.map(({ ano, recrutados, definitivas, reformas }) => ({ ano, recrutados, definitivas, reformas })), areas, empresas: d.empresas.reduce((a, b) => a + b, 0), excel: d.excel, pagina: d.pagina, atualizado: d.atualizado };
}
export type DadosEmpregoPublico = ReturnType<typeof dadosEmpregoPublico>;
