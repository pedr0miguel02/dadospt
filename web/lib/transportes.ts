/** As redes de transportes guardadas pelo pipeline (data/transportes), lidas na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import { tm06 } from "./tm06";
import {
  SERVICOS, descodificarTraco, trafegoDe,
  type AeroportoMapa, type Greve, type Horario, type HorarioComboios, type HorarioMetro, type MapaEstradas, type MapaFerrovia, type MapaPais, type PracaMapa, type RadarMapa, type RedeMetro, type TrocoPortagem,
} from "./transportesTipos";

const cache = new Map<string, unknown>();
function ler<T>(nome: string): T {
  if (!cache.has(nome)) cache.set(nome, JSON.parse(readFileSync(path.join(pastaDados(), "transportes", nome), "utf-8")));
  return cache.get(nome) as T;
}
const catalogo = <T,>(nome: string): T => JSON.parse(readFileSync(path.join(pastaDados(), "..", "catalogo", nome), "utf-8")) as T;

interface PaisGuardado extends MapaPais { origem: [number, number]; ilhas: { epsg: number; graus: [number, number, number, number]; k: number; b: [number, number]; d: [number, number] }[] }
const pais = () => ler<PaisGuardado>("mapa-portugal.json");
/** Metros PT-TM06 → unidades do mapa. */
const unidades = (x: number, y: number): [number, number] => { const [x0, y1] = pais().origem; return [Math.round((x - x0) / 10), Math.round((y1 - y) / 10)]; };

export function mapaPais(): MapaPais {
  const { largura, altura, continente, molduras, terra, espanha, limites, cidades, concelhos } = pais();
  return { largura, altura, continente, molduras, terra, espanha, limites, cidades, concelhos };
}

export const portagens = () => ler<{ ano: number; url: string; trocos: TrocoPortagem[] }>("portagens.json");
/** As greves dos comboios e dos metros anunciadas pelas empresas. */
export const greves = (): Greve[] => ler<{ greves: Greve[] }>("greves.json").greves.filter((g) => ["CP", "FT", "ML", "MP"].includes(g.empresa)).map(({ empresa, aviso, sem_horario, titulo, fonte }) => ({ empresa, aviso, sem_horario, titulo, fonte }));
/** Os radares fixos e os sítios das portagens (OpenStreetMap), nas unidades do mapa (web/scripts/preparar-radares.py). */
export const radaresGuardados = () => ler<{ lido: string; radares: [number, number, number | null, 0 | 1, string][]; portagens: [number, number, 0 | 1, number, string | null][] }>("radares.json");
export function mapaEstradas(): MapaEstradas & { versao: string } {
  const r = radaresGuardados(), no = (lon: number, lat: number) => unidades(...tm06(lon, lat));
  const e = ler<MapaEstradas & { versao: string }>("estradas.json");
  return { versao: e.versao, estradas: e.estradas, percursos: e.percursos, geral: e.geral, ilhas: e.ilhas, portagens: portagens().trocos,
    radares: r.radares.flatMap(([lon, lat, v, m, n]) => { const i = e.estradas.findIndex((q) => q.n === n); return i < 0 ? [] : [[...no(lon, lat), v, m, i] as RadarMapa]; }),
    pracas: r.portagens.map(([lon, lat, p, t, nome]) => [...no(lon, lat), p, t, nome] as PracaMapa),
  };
}
export const estradasDetalhe = () => ler<{ versao: string; detalhe: [string[], string[]][]; percursos: [string[], string[]][] }>("estradas-detalhe.json");

export function mapaFerrovia(): MapaFerrovia & { versao: string } {
  const f = ler<MapaFerrovia & { versao: string }>("ferrovia.json"), h = horarioComboios();
  return { versao: f.versao, linhas: f.linhas, estacoes: [...f.estacoes, ...(h.novas ?? [])], trocos: f.trocos, nos: f.nos, caminhos: f.caminhos };
}
export const horarioComboios = () => ler<HorarioComboios & { verificado: string }>("comboios.json");

interface MetroGuardado {
  nome: string; caixa: [number, number, number, number]; passo: number; valido_ate: string; verificado: string; pagina: string; dados: string; licenca: string; licenca_url: string;
  paragens: { xy: number[]; nomes: string[] }; linhas: [string, string, string, number, number, number][]; tracados: Record<string, { t: string[]; p: number[] }>;
}
export const METROS = ["metro-lisboa", "metro-porto"] as const;
export const metroGuardado = (chave: string) => ler<MetroGuardado>(`${chave}.json`);
/** O que as entidades publicam sobre a extensão das linhas (catalogo/extensoes-oficiais.json). */
export const extensoesOficiais = () => catalogo<{ ferrovia: { url: string; documento: string; por_abrir: Record<string, { ate: string; km: number }> }; metro: Record<string, { url: string; km: Record<string, number> }> }>("extensoes-oficiais.json");
/** As duas redes de metro, com as estações e os traçados nas unidades do mapa do país. */
export function redesMetro(): RedeMetro[] {
  const { metro } = extensoesOficiais();
  return METROS.map((chave) => {
    const r = metroGuardado(chave), [lon0, , , lat1] = r.caixa, no = (x: number, y: number) => unidades(...tm06(lon0 + x / r.passo, lat1 - y / r.passo));
    const linha = (s: string) => { const p = descodificarTraco(s), o: [number, number][] = []; for (let i = 0; i < p.length; i += 2) o.push(no(p[i], p[i + 1])); return codificar(o); };
    return {
      chave, nome: r.nome,
      estacoes: r.paragens.nomes.map((n, i) => [n, ...no(r.paragens.xy[2 * i], r.paragens.xy[2 * i + 1])] as [string, number, number]),
      linhas: r.linhas.map(([id, nome, cor, km]) => ({ id, nome, cor, km: metro[chave]?.km[id] ?? km, estacoes: r.tracados[id].p, t: r.tracados[id].t.map(linha) })),
    };
  });
}
export const horariosMetro = (): Record<string, HorarioMetro> => Object.fromEntries(METROS.map((c) => [c, ler<HorarioMetro>(`${c}-horario.json`)]));

function codificar(pontos: [number, number][]): string {
  let saida = "", px = 0, py = 0;
  for (const [x, y] of pontos) {
    for (let v of [x - px, y - py]) { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { saida += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } saida += String.fromCharCode(v + 63); }
    px = x; py = y;
  }
  return saida;
}

interface AeroportoGuardado extends Omit<AeroportoMapa, "x" | "y"> { lon: number; lat: number }
export function aeroportos(): { anos: number[]; meses: string[]; lista: AeroportoMapa[] } {
  const d = ler<{ anos: number[]; meses: string[]; aeroportos: AeroportoGuardado[] }>("aeroportos.json");
  return { anos: d.anos, meses: d.meses, lista: d.aeroportos.map(({ lon, lat, ...a }) => ({ ...a, ...lugar(lon, lat) })) };
}
/** Um ponto em graus no mapa. Nas ilhas, a posição na moldura calcula-se pela dos concelhos à volta: a escala lá dentro é constante. */
function lugar(lon: number, lat: number): { x: number; y: number } {
  const ilha = pais().ilhas.find((i) => lon >= i.graus[0] && lon <= i.graus[2] && lat >= i.graus[1] && lat <= i.graus[3]);
  if (!ilha) { const [x, y] = unidades(...tm06(lon, lat)); return { x, y }; }
  const [e, n] = utm(lon, lat, { 5014: -33, 5015: -27, 5016: -15 }[ilha.epsg]!), [x, y] = unidades(ilha.d[0] + (e - ilha.b[0]) * ilha.k, ilha.d[1] + (n - ilha.b[1]) * ilha.k);
  return { x, y };
}
/** UTM no elipsoide GRS80, como os sistemas PTRA08 das ilhas. */
function utm(lon: number, lat: number, meridiano: number): [number, number] {
  const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), k0 = 0.9996, fi = (lat * Math.PI) / 180, dl = ((lon - meridiano) * Math.PI) / 180, ep = e2 / (1 - e2);
  const v = a / Math.sqrt(1 - e2 * Math.sin(fi) ** 2), T = Math.tan(fi) ** 2, C = ep * Math.cos(fi) ** 2, B = Math.cos(fi) * dl;
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * fi - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * fi) + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * fi) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * fi));
  return [500000 + k0 * v * (B + ((1 - T + C) * B ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep) * B ** 5) / 120), k0 * (M + v * Math.tan(fi) * (B ** 2 / 2 + ((5 - T + 9 * C + 4 * C * C) * B ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep) * B ** 6) / 720))];
}

/** Tráfego médio diário das autoestradas (catalogo/trafego-autoestradas.json, copiado do anuário do IMT). */
export const trafego = () => catalogo<{ ano: number; anos: number[]; url: string; media: number[]; estradas: Record<string, (number | null)[]>; rede: { ano: number; linhas: [string, number][]; total: number; autoestradas: number; isentas: number } }>("trafego-autoestradas.json");

/** O dia útil de referência: das duas próximas quartas-feiras a contar da compilação, a que tem mais comboios (a outra pode ser feriado). */
function diaReferencia(h: Horario): { iso: string; k: number } {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date()), de = Date.parse(`${h.de}T12:00:00Z`);
  let t = Math.max(de, Date.parse(`${hoje}T12:00:00Z`)), melhor = { k: 0, n: -1 };
  while (new Date(t).getUTCDay() !== 3) t += 864e5;
  for (const k of [0, 7].map((d) => Math.round((t - de) / 864e5) + d)) {
    if (k >= h.dias) continue;
    const dias = h.mascaras.map((m) => temDia(m, k)), n = h.percursos.reduce((s, p) => { for (let i = 1; i < p[3].length; i += 3) if (dias[p[3][i] as number]) s++; return s; }, 0);
    if (n > melhor.n) melhor = { k, n };
  }
  return { iso: new Date(de + melhor.k * 864e5).toISOString().slice(0, 10), k: melhor.k };
}
const temDia = (mascara: string, k: number) => ((BigInt(`0x${mascara}`) >> BigInt(k)) & 1n) === 1n;

/** Os comboios num dia: total, por serviço e por estação. */
export function resumoComboios() {
  const h = horarioComboios(), { iso, k } = diaReferencia(h), dias = h.mascaras.map((m) => temDia(m, k)), porTipo = h.tipos.map(() => 0), porEstacao = new Map<number, number>();
  for (const [tipo, seq, , plano] of h.percursos) {
    let n = 0;
    for (let i = 0; i < plano.length; i += 3) if (dias[plano[i + 1] as number]) n++;
    if (!n) continue;
    porTipo[tipo] += n;
    for (const e of new Set(seq)) porEstacao.set(e, (porEstacao.get(e) ?? 0) + n);
  }
  const f = mapaFerrovia();
  return {
    dia: iso, total: porTipo.reduce((a, b) => a + b, 0),
    tipos: h.tipos.map((t, i) => ({ t, nome: SERVICOS[t].nome, n: porTipo[i] })),
    estacoes: [...porEstacao].map(([i, n]) => ({ i, nome: f.estacoes[i][0], n })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt")),
  };
}

/** As linhas de metro, com as estações à distância umas das outras (em linha reta, ajustada à extensão da linha). */
export function linhasMetroDireitas() {
  const h = horariosMetro();
  return redesMetro().map((r) => ({
    chave: r.chave, nome: r.nome, ate: h[r.chave].ate,
    linhas: r.linhas.map((l, i) => {
      const seq = h[r.chave].percursos.filter((p) => p[0] === i).map((p) => p[1]).sort((a, b) => b.length - a.length)[0] ?? l.estacoes, d = [0];
      for (let k = 1; k < seq.length; k++) { const [, x0, y0] = r.estacoes[seq[k - 1]], [, x1, y1] = r.estacoes[seq[k]]; d.push(d[k - 1] + Math.hypot(x1 - x0, y1 - y0)); }
      return { id: l.id, nome: l.nome, cor: l.cor, km: l.km, n: l.estacoes.length, pontas: [r.estacoes[seq[0]][0], r.estacoes[seq[seq.length - 1]][0]] as [string, string], estacoes: seq.map((e, k) => [r.estacoes[e][0], d[k] / d[d.length - 1]] as [string, number]) };
    }),
  }));
}

/** Tira os pontos que se afastam menos do que `tol` da linha (Douglas‑Peucker). */
function simplificar(p: Float32Array, tol: number): [number, number][] {
  const n = p.length / 2, fica = new Uint8Array(n), pilha: [number, number][] = [[0, n - 1]];
  fica[0] = fica[n - 1] = 1;
  while (pilha.length) {
    const [a, b] = pilha.pop()!, ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, l2 = dx * dx + dy * dy;
    let maior = 0, onde = -1;
    for (let i = a + 1; i < b; i++) { const ex = p[2 * i] - ax, ey = p[2 * i + 1] - ay, u = l2 ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / l2)) : 0, d = Math.hypot(ex - u * dx, ey - u * dy); if (d > maior) { maior = d; onde = i; } }
    if (maior > tol) { fica[onde] = 1; pilha.push([a, onde], [onde, b]); }
  }
  const o: [number, number][] = [];
  for (let i = 0; i < n; i++) if (fica[i]) o.push([Math.round(p[2 * i]), Math.round(p[2 * i + 1])]);
  return o;
}
/** O mapa em ponto pequeno, para a imagem de partilhar. */
export function desenhoTransportes() {
  const m = mapaPais(), e = mapaEstradas(), f = mapaFerrovia(), a = aeroportos(), curto = (ts: string[], tol: number, minimo: number) => ts.flatMap((t) => { const p = descodificarTraco(t); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return x1 - x0 + y1 - y0 < minimo ? [] : [codificar(simplificar(p, tol))]; });
  const de = (c: string) => e.estradas.flatMap((x, i) => (x.c === c ? e.geral[i][0] : [])), pagos = e.portagens.map((p) => p[4]).filter((t): t is string => !!t), u = a.anos.length - 1;
  return {
    largura: m.largura, altura: m.altura, molduras: m.molduras, terra: curto(m.terra, 18, 150),
    camadas: [
      { cor: "#c3d0df", grossura: 0.9, tracos: curto(de("EN"), 90, 500) }, { cor: "#6b7d94", grossura: 1, tracos: curto(e.ilhas.larga, 15, 60) }, { cor: "#6b7d94", grossura: 1.6, tracos: curto(de("IC"), 60, 200) }, { cor: "#0b8457", grossura: 2, tracos: curto(de("IP"), 60, 200) },
      { cor: "#1764f2", grossura: 3.4, tracos: curto(de("A"), 50, 120) }, { cor: "#ffb61f", grossura: 1.3, tracos: curto(pagos, 50, 120) }, { cor: "#ee4a2d", grossura: 1.9, tracos: curto(f.trocos.map((t) => t[4]), 45, 60) },
    ],
    avioes: [...a.lista].sort((p, q) => p.anos[u] - q.anos[u]).map((p) => [p.x, p.y, p.x < m.continente[0] ? (p.anos[u] > 5e5 ? 8.5 : 6) : p.anos[u] > 5e6 ? 13 : 7] as [number, number, number]),
  };
}

/** As autoestradas com o tráfego, a extensão e as portagens. */
export function autoestradas() {
  const t = trafego(), ps = portagens().trocos, k = t.anos.length - 1, m = mapaEstradas();
  return m.estradas.filter((e) => e.c === "A").map((e) => {
    const meus = ps.filter((p) => p[0] === e.n && p[4] && !p[1].startsWith("Ponte 25")), km = meus.reduce((s, p) => s + p[2], 0);
    return { n: e.n, t: e.t, km: m.percursos[e.p].km ?? e.km, tmda: trafegoDe(t, e.n)?.[k] ?? null, pago: km, soma: meus.length && meus.every((p) => p[3]) ? meus.reduce((s, p) => s + p[3]![0], 0) : null };
  });
}

export const haTransportes = () => ["mapa-portugal.json", "estradas.json", "ferrovia.json", "comboios.json", "aeroportos.json"].every((f) => existsSync(path.join(pastaDados(), "transportes", f)));
