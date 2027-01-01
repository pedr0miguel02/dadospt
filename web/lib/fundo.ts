/** A análise contrato a contrato (pipeline/contratos_fundo.py e contratos_historico.py), por entidade e por empresa. Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { arrumarNome } from "./contratos";
import { fichasEmpresas, fichasEntidades } from "./lupa";
import type { AnoFicha, Concorrente } from "./lupaTipos";
import { frase } from "./recentes";
import { dadosSinais } from "./sinais";
import type { MesmasConvidadas, Prova, Provas, ProvaSeguidos } from "./sinaisTipos";

const PASTA = path.join(process.cwd(), "..", "data", "contratos");
const ler = <T,>(nome: string): T | null => { const f = path.join(PASTA, nome); return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null; };

interface Fundo { e: Record<string, { mc: MesmasConvidadas[]; nr: number[] }>; m: Record<string, { par: [string, number, number, number][] }>; nomes: Record<string, string> }
type LinhaProva = [string, string, number, string, number | [number, number] | null];
type LinhaSeguidos = [number, number, [string, number, string, string][], number];
interface FicheiroProvas { e: Record<string, Record<string, LinhaProva[] | LinhaSeguidos[]>> }
type Anuncio = [string, string, number, string, string | null];

let prazos: { casos?: Record<string, Anuncio[]> } | null | undefined;
let fundo: Fundo | null | undefined, provas: FicheiroProvas | null | undefined;
const lerFundo = () => (fundo === undefined ? (fundo = ler<Fundo>("fundo.json")) : fundo);
/** O BASE regista algumas empresas só como «Pessoa Coletiva», sem nome. */
const nomeOuNif = (k: string, nome?: string) => (!nome || nome === k || /^pessoa cole(c)?tiva$/i.test(nome) ? `NIF ${k}, sem nome no BASE` : arrumarNome(nome));

/** Os contratos dos sinais assinalados de uma entidade pública. */
export function provasDaFicha(k: string): Provas | null {
  provas ??= ler<FicheiroProvas>("provas.json");
  const x = provas?.e[k] ?? {}, f = lerFundo()?.e[k], sn = dadosSinais()?.e[k]?.s ?? {}, s: Provas["s"] = {};
  for (const [sinal, l] of Object.entries(x)) if (sinal !== "sg") s[sinal] = (l as LinhaProva[]).map(([id, dia, v, objeto, mais]) => [id, dia, v, frase(objeto), mais] as Prova);
  const r: Provas = { s };
  if (x.sg) r.sg = (x.sg as LinhaSeguidos[]).map(([soma, limite, cs, q]) => [soma, limite, cs.map(([dia, v, id, t]) => [id, dia, v, frase(t)]), q] as ProvaSeguidos);
  if (sn.mc?.[4]) r.mc = f?.mc.slice(0, 12);
  if (sn.nr?.[4]) r.nr = f?.nr;
  if (sn.pq?.[4]) r.pq = (prazos ??= ler("prazos.json"))?.casos?.[k]?.map(([a, d, q, o, url]) => [a, d, q, frase(o), url]);
  return Object.keys(s).length || r.sg || r.mc || r.nr || r.pq ? r : null;
}

/** Com quem uma empresa concorre mais vezes: [NIF ou null, nome, vezes juntas, ganhas por esta, ganhas pela outra]. */
export const concorrentesDa = (k: string): Concorrente[] => (lerFundo()?.m[k]?.par ?? []).map(([c, q, a, b]) => [fichasEmpresas()[c] ? c : null, fichasEmpresas()[c]?.n ?? nomeOuNif(c, lerFundo()?.nomes[c]), q, a, b]);

/** As consultas prévias com as mesmas convidadas e sempre a mesma vencedora, em todo o país. */
export function mesmasConvidadas(): { entidade: [string, string]; g: MesmasConvidadas }[] {
  const e = fichasEntidades();
  return Object.entries(lerFundo()?.e ?? {}).filter(([k]) => e[k]).flatMap(([k, x]) => x.mc.map((g) => ({ entidade: [k, e[k].n] as [string, string], g })))
    .sort((a, b) => b.g.n - a.g.n || b.g.valor - a.g.valor);
}

type Lado = "e" | "m";
type Historico = Record<Lado, Record<string, [number, number, number, number][]>>;
let historico: Historico | undefined;
function lerHistorico(): Historico {
  if (historico) return historico;
  const h: Historico = { e: {}, m: {} };
  for (const [lado, nomes] of [["e", ["historico-e"]], ["m", [0, 1, 2, 3].map((i) => `historico-m-${i}`)]] as const)
    for (const f of nomes) Object.assign(h[lado], ler<{ contratos: Record<string, [number, number, number, number][]> }>(`${f}.json`)?.contratos);
  return (historico = h);
}
/** Os contratos de cada ano, do primeiro em que há algum até ao último da análise: [ano, contratos, valor]. */
export function anosDaFicha(lado: Lado, k: string): AnoFicha[] {
  const antes = (lerHistorico()[lado][k] ?? []).map(([a, q, v]) => [2000 + a, q, v] as AnoFicha);
  const agora = ((lado === "e" ? fichasEntidades() : fichasEmpresas())[k]?.a ?? []).map((x) => [x[0], x[1], x[2]] as AnoFicha);
  const por = new Map([...antes, ...agora].map((x) => [x[0], x]));
  if (!por.size) return [];
  const primeiro = Math.min(...por.keys()), ultimo = Math.max(...por.keys());
  return Array.from({ length: ultimo - primeiro + 1 }, (_, i) => por.get(primeiro + i) ?? [primeiro + i, 0, 0]);
}
