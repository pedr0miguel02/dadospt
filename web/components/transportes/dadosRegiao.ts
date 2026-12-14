/**
 * Os dados de uma região para o mapa e para o caminho entre dois pontos, pedidos quando a região abre: o mapa de
 * base e as redes, tudo passado para as mesmas coordenadas (1/10 000 de grau, com a longitude encolhida pelo
 * cosseno da latitude, para as distâncias saírem certas no ecrã).
 */
import {
  bordaLinha, corSite, descodificar, semAcentos,
  type LinhaCarris, type LugarConhecido, type MapaBase, type MapaCarris, type Modo, type Percurso, type RedeGtfsMapa, type Regiao, type TracadosCarris,
} from "@/lib/transportesTipos";

export interface Desenho {
  id: string;
  cor: string;
  /** Margem escura das linhas amarelas */
  borda: string | null;
  pontos: Float32Array[];
  caminho: Path2D | null;
  x0: number; y0: number; x1: number; y1: number;
}

export interface RedeCliente {
  chave: string;
  nome: string;
  modo: Modo;
  n: number;
  X: Float32Array;
  Y: Float32Array;
  nLinhas: number[];
  nomes: string[] | null;
  /** O município de cada paragem (só na Carris Metropolitana) */
  onde: ((i: number) => string) | null;
  linhas: Map<string, LinhaCarris>;
  desenhos: Desenho[];
  porId: Map<string, Desenho>;
  paragensDaLinha: Map<string, number[]>;
  linhasDaParagem: string[][];
  percursos: Percurso[] | null;
}

export interface Rotulo { nome: string; x: number; y: number; area: number; municipio?: string }

/** Um lugar conhecido no mapa (estádio, museu, hospital, estação…): `links` é o número de Wikipédias que o têm. */
export interface Conhecido { nome: string; tipo: string; x: number; y: number; links: number }

export interface DadosRegiao {
  regiao: Regiao;
  caixa: [number, number, number, number];
  cosf: number;
  terra: Path2D;
  limites: Path2D;
  municipios: Rotulo[];
  freguesias: Rotulo[];
  conhecidos: Conhecido[];
  /** O enquadramento inicial: as paragens de todas as redes */
  x0: number; y0: number; x1: number; y1: number;
  /** Os limites do mapa de base (para não se perder o mapa ao arrastar) */
  largura: number; altura: number;
  redes: RedeCliente[];
}

export const REDES: Record<Regiao, { chave: string; nome: string; modo: Modo }[]> = {
  lisboa: [{ chave: "carris-metropolitana", nome: "Carris Metropolitana", modo: "autocarro" }, { chave: "metro-lisboa", nome: "Metro de Lisboa", modo: "metro" }],
  porto: [{ chave: "stcp", nome: "STCP", modo: "autocarro" }, { chave: "metro-porto", nome: "Metro do Porto", modo: "metro" }],
};

const pedir = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
};
const pt = (a: string, b: string) => a.localeCompare(b, "pt-PT", { numeric: true });

function caminho(aneis: Float32Array[], fechar: boolean): Path2D {
  const p = new Path2D();
  for (const a of aneis) {
    if (a.length < 4) continue;
    p.moveTo(a[0], a[1]);
    for (let k = 2; k < a.length; k += 2) p.lineTo(a[k], a[k + 1]);
    if (fechar) p.closePath();
  }
  return p;
}

export async function carregarRegiao(regiao: Regiao): Promise<DadosRegiao> {
  const [base, lugaresJ] = await Promise.all([
    pedir<MapaBase>(`/dados/transportes/mapa-${regiao}.json`),
    pedir<{ lugares: LugarConhecido[] }>(`/dados/transportes/lugares-${regiao}.json`).catch(() => ({ lugares: [] as LugarConhecido[] })),
  ]);
  const [lon0, lat0, lon1, lat1] = base.caixa;
  const cosf = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
  const passo = base.passo;
  const emMundo = (cod: string, ox = 0, oy = 0) => {
    const pts = descodificar(cod), a = new Float32Array(pts.length * 2);
    for (let k = 0; k < pts.length; k++) { a[2 * k] = (pts[k][0] + ox) * cosf; a[2 * k + 1] = pts[k][1] + oy; }
    return a;
  };
  const terra = caminho(base.terra.map((t) => emMundo(t)), true);
  const limites = caminho(base.limites.map((t) => emMundo(t)), false);
  const conhecidos: Conhecido[] = lugaresJ.lugares
    .filter(([, , lon, lat]) => lon > lon0 && lon < lon1 && lat > lat0 && lat < lat1)
    .map(([nome, tipo, lon, lat, links]) => ({ nome, tipo, x: (lon - lon0) * passo * cosf, y: (lat1 - lat) * passo, links }));
  const rotulos = (l: (MapaBase["municipios"][number] | MapaBase["freguesias"][number])[]) =>
    l.map(([, nome, x, y, area, municipio]) => ({ nome, x: x * cosf, y, area, municipio: municipio as string | undefined }));

  const redes = await Promise.all(REDES[regiao].map(async ({ chave, nome, modo }) => {
    let caixa: [number, number, number, number], xy: number[], nomes: string[] | null, nLinhas: number[], linhas: LinhaCarris[];
    let tracados: Record<string, { t: string[]; p: number[] }>, onde: RedeCliente["onde"] = null;
    if (chave === "carris-metropolitana") {
      const [m, t] = await Promise.all([pedir<MapaCarris>("/dados/transportes/carris.json"), pedir<TracadosCarris>("/dados/transportes/carris-tracados.json")]);
      caixa = m.caixa; xy = m.xy; nomes = null; nLinhas = m.nLinhas; linhas = m.linhas; tracados = t.linhas;
      onde = (i) => m.municipios[m.m[i]]?.[1] ?? "";
    } else {
      const r = await pedir<RedeGtfsMapa>(`/dados/transportes/${chave}.json`);
      caixa = r.caixa; xy = r.xy; nomes = r.nomes; nLinhas = r.nLinhas; linhas = r.linhas; tracados = r.tracados;
    }
    // A grelha de cada rede começa no canto noroeste da sua caixa; passa-se para a da região
    const ox = Math.round((caixa[0] - lon0) * passo), oy = Math.round((lat1 - caixa[3]) * passo);
    const n = xy.length / 2, X = new Float32Array(n), Y = new Float32Array(n);
    for (let i = 0; i < n; i++) { X[i] = (xy[2 * i] + ox) * cosf; Y[i] = xy[2 * i + 1] + oy; }
    const porNumero = new Map<string, LinhaCarris>(linhas.map((l) => [l[0], l]));
    const desenhos: Desenho[] = [];
    const paragensDaLinha = new Map<string, number[]>();
    const linhasDaParagem: string[][] = Array.from({ length: n }, () => []);
    for (const [id, { t, p }] of Object.entries(tracados)) {
      const l = porNumero.get(id);
      if (!l) continue;
      const pontos = t.map((c) => emMundo(c, ox, oy));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const a of pontos) for (let k = 0; k < a.length; k += 2) {
        x0 = Math.min(x0, a[k]); x1 = Math.max(x1, a[k]); y0 = Math.min(y0, a[k + 1]); y1 = Math.max(y1, a[k + 1]);
      }
      for (const i of p) { linhasDaParagem[i]?.push(id); x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); }
      paragensDaLinha.set(id, p);
      desenhos.push({ id, cor: corSite(l[2]), borda: bordaLinha(corSite(l[2])), pontos, caminho: typeof Path2D !== "undefined" ? caminho(pontos, false) : null, x0, y0, x1, y1 });
    }
    // As linhas compridas por baixo, as curtas por cima
    desenhos.sort((a, b) => (porNumero.get(b.id)![3] - porNumero.get(a.id)![3]));
    for (const l of linhasDaParagem) l.sort(pt);
    return {
      chave, nome, modo, n, X, Y, nLinhas, nomes, onde, linhas: porNumero, desenhos,
      porId: new Map(desenhos.map((d) => [d.id, d])), paragensDaLinha, linhasDaParagem, percursos: null,
    } satisfies RedeCliente;
  }));

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of redes) for (let i = 0; i < r.n; i++) {
    x0 = Math.min(x0, r.X[i]); x1 = Math.max(x1, r.X[i]); y0 = Math.min(y0, r.Y[i]); y1 = Math.max(y1, r.Y[i]);
  }
  return {
    regiao, caixa: base.caixa, cosf, terra, limites, municipios: rotulos(base.municipios), freguesias: rotulos(base.freguesias), conhecidos,
    x0, y0, x1, y1, largura: (lon1 - lon0) * passo * cosf, altura: (lat1 - lat0) * passo, redes,
  };
}

/** Os nomes das paragens da Carris Metropolitana (pedidos só quando são precisos). */
export async function carregarNomes(rede: RedeCliente): Promise<void> {
  if (rede.nomes) return;
  if (rede.chave === "carris-metropolitana") {
    const j = await pedir<{ nomes: string[] }>("/dados/transportes/carris-paragens.json");
    rede.nomes = j.nomes;
  }
}

export async function carregarPercursos(rede: RedeCliente): Promise<void> {
  if (rede.percursos) return;
  const j = await pedir<{ percursos: Percurso[] }>(`/dados/transportes/${rede.chave}-percursos.json`);
  rede.percursos = j.percursos;
}

/** Um lugar para procurar pelo nome: paragens e estações (uma por nome), freguesias e municípios. */
export interface Lugar { nome: string; detalhe: string; x: number; y: number; peso: number; chave: string; procura: string }

export function lugares(d: DadosRegiao): Lugar[] {
  const saida: Lugar[] = [];
  for (const r of d.redes) {
    if (!r.nomes) continue;
    const grupos = new Map<string, { nome: string; x: number; y: number; k: number; linhas: number; onde: string }>();
    for (let i = 0; i < r.n; i++) {
      const nome = r.nomes[i];
      if (!nome) continue;
      const onde = r.onde?.(i) ?? "";
      const chave = `${semAcentos(nome)}|${onde}`;
      const g = grupos.get(chave);
      if (g) { g.x += r.X[i]; g.y += r.Y[i]; g.k++; g.linhas = Math.max(g.linhas, r.nLinhas[i]); }
      else grupos.set(chave, { nome, x: r.X[i], y: r.Y[i], k: 1, linhas: r.nLinhas[i], onde });
    }
    for (const [chave, g] of grupos) {
      saida.push({
        nome: g.nome,
        detalhe: r.modo === "metro" ? `Estação do ${r.nome}` : `Paragem ${r.chave === "stcp" ? "da STCP" : "da Carris Metropolitana"}${g.onde ? `, ${g.onde}` : ""}`,
        x: g.x / g.k, y: g.y / g.k, peso: (r.modo === "metro" ? 400 : 0) + g.linhas, chave: `${r.chave}|${chave}`, procura: semAcentos(g.nome),
      });
    }
  }
  for (const c of d.conhecidos) saida.push({ nome: c.nome, detalhe: c.tipo, x: c.x, y: c.y, peso: 350 + c.links * 4, chave: `c|${c.nome}|${c.x}`, procura: semAcentos(c.nome) });
  for (const m of d.municipios) saida.push({ nome: m.nome, detalhe: "Município", x: m.x, y: m.y, peso: 300, chave: `m|${m.nome}`, procura: semAcentos(m.nome) });
  for (const f of d.freguesias) saida.push({ nome: f.nome, detalhe: f.municipio ? `Freguesia, ${f.municipio}` : "Freguesia", x: f.x, y: f.y, peso: 200, chave: `f|${f.nome}|${f.x}`, procura: semAcentos(f.nome) });
  return saida;
}

export function procurarLugares(todos: Lugar[], texto: string, max = 8): Lugar[] {
  const q = semAcentos(texto.trim());
  if (q.length < 2) return [];
  const palavras = q.split(/\s+/);
  const pontuados: [number, Lugar][] = [];
  for (const l of todos) {
    if (!palavras.every((p) => l.procura.includes(p))) continue;
    const comeca = l.procura.startsWith(q) ? 3 : l.procura.split(/[\s(/-]+/).some((w) => w.startsWith(palavras[0])) ? 2 : 1;
    pontuados.push([comeca * 10000 + l.peso, l]);
  }
  pontuados.sort((a, b) => b[0] - a[0] || a[1].nome.length - b[1].nome.length);
  return pontuados.slice(0, max).map(([, l]) => l);
}

/** O nome de um ponto escolhido no mapa: um lugar conhecido (a menos de 150 m), a paragem mais perto (a menos de
 * 250 m) ou a freguesia. */
export function nomeDoPonto(d: DadosRegiao, x: number, y: number): string {
  let conhecido = "", dc = (150 / 11.12) ** 2;
  for (const c of d.conhecidos) { const d2 = (c.x - x) ** 2 + (c.y - y) ** 2; if (d2 < dc) { dc = d2; conhecido = c.nome; } }
  if (conhecido) return conhecido;
  let melhor = "", dist = (250 / 11.12) ** 2;
  for (const r of d.redes) {
    if (!r.nomes) continue;
    for (let i = 0; i < r.n; i++) {
      const d2 = (r.X[i] - x) ** 2 + (r.Y[i] - y) ** 2;
      if (d2 < dist && r.nomes[i]) { dist = d2; melhor = r.nomes[i]; }
    }
  }
  if (melhor) return `Junto a ${melhor}`;
  let f = "", df = Infinity;
  for (const l of d.freguesias) { const d2 = (l.x - x) ** 2 + (l.y - y) ** 2; if (d2 < df) { df = d2; f = l.nome; } }
  return f ? `Ponto no mapa (${f})` : "Ponto no mapa";
}

/** Longitude e latitude para as coordenadas do mapa da região. */
export function deGraus(d: DadosRegiao, lon: number, lat: number): { x: number; y: number } | null {
  const [lon0, lat0, lon1, lat1] = d.caixa;
  if (lon < lon0 || lon > lon1 || lat < lat0 || lat > lat1) return null;
  return { x: (lon - lon0) * 10_000 * d.cosf, y: (lat1 - lat) * 10_000 };
}
