/** [NIF, nome, tem ficha em «Contratos à lupa» (1 como entidade, 2 como empresa, 3 nas duas), o concelho, se for uma câmara municipal] */
export type NomeRecente = [nif: string | null, nome: string, ficha: number, camara?: string];
/** [número no BASE, publicação, celebração, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), valor, procedimento, objeto, concelhos, CPV] */
export type ContratoRecente = [string, string, string, number, number, number, string, string, string[], string];

/** Os concelhos de um contrato: os do local de execução e o da câmara que o celebrou (há câmaras que só indicam «Portugal» como local). */
export function concelhosDe(c: ContratoRecente, nomes: NomeRecente[]): string[] {
  const camara = nomes[c[3]]?.[3];
  return camara && !c[8].includes(camara) ? [...c[8], camara] : c[8];
}
export const ehDoConcelho = (c: ContratoRecente, nomes: NomeRecente[], codigo: string) => c[8].includes(codigo) || nomes[c[3]]?.[3] === codigo;
export interface PacoteContratos { nomes: NomeRecente[]; contratos: ContratoRecente[] }

/** O que se escolhe nos filtros das listas de contratos. «» é tudo. */
export interface FiltrosContratos {
  texto: string; tipo: string; area: string;
  /** Milhares de euros. */
  minimo: string;
  dia?: string | null;
  /** Ano da assinatura (ou, sem ela, o da publicação). */
  ano?: string;
  /** Só os contratos celebrados por câmaras municipais. */
  camaras?: boolean;
  ordem: "data" | "valor";
}
export const anoDoContrato = (c: ContratoRecente): string => (c[2] || c[1]).slice(0, 4);
const limpar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Os contratos que passam nos filtros, quantos há de cada procedimento e de cada tipo de compra (sem contar com o próprio filtro). */
export function filtrarContratos({ nomes, contratos }: PacoteContratos, f: FiltrosContratos): { lista: ContratoRecente[]; contas: Record<string, number>; areas: Map<string, number> } {
  const partes = limpar(f.texto.trim()).split(/\s+/).filter(Boolean), limpos = partes.length ? nomes.map((x) => limpar(x[1])) : [];
  const passaTexto = (c: ContratoRecente) => { const o = limpar(c[7]); return partes.every((p) => o.includes(p) || limpos[c[3]].includes(p) || nomes[c[3]][0] === p || c[0] === p || (c[4] >= 0 && (limpos[c[4]].includes(p) || nomes[c[4]][0] === p))); };
  const comuns = contratos.filter((c) => (!f.camaras || nomes[c[3]][3]) && (!f.dia || c[1] === f.dia) && (!f.ano || anoDoContrato(c) === f.ano) && (!f.minimo || c[5] >= Number(f.minimo) * 1000) && (!partes.length || passaTexto(c)));
  const areas = new Map<string, number>(), contas: Record<string, number> = {};
  for (const c of comuns) { if (!f.tipo || c[6] === f.tipo) areas.set(c[9], (areas.get(c[9]) ?? 0) + 1); if (!f.area || c[9] === f.area) contas[c[6]] = (contas[c[6]] ?? 0) + 1; }
  const lista = comuns.filter((c) => (!f.tipo || c[6] === f.tipo) && (!f.area || c[9] === f.area));
  return { lista: f.ordem === "valor" ? lista.sort((a, b) => b[5] - a[5]) : lista, contas, areas };
}
