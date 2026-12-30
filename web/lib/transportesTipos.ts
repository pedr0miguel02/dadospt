/**
 * O mapa dos transportes (/transportes). As coordenadas estão em unidades de 10 metros, a partir do canto noroeste do mapa
 * (ver web/scripts/preparar-redes-transportes.py). Os traçados vêm em «encoded polyline» nessas unidades.
 */
export const METROS_POR_UNIDADE = 10;

export type ClasseEstrada = "A" | "IP" | "IC" | "EN" | "ER";
export const CLASSES: { c: ClasseEstrada; nome: string; plural: string }[] = [
  { c: "A", nome: "Autoestrada", plural: "Autoestradas" },
  { c: "IP", nome: "Itinerário principal", plural: "Itinerários principais (IP)" },
  { c: "IC", nome: "Itinerário complementar", plural: "Itinerários complementares (IC)" },
  { c: "EN", nome: "Estrada nacional", plural: "Estradas nacionais (EN)" },
  { c: "ER", nome: "Estrada regional", plural: "Estradas regionais (ER)" },
];

/** O país: terra, Espanha, limites dos concelhos, molduras das ilhas e nomes. */
export interface MapaPais {
  largura: number; altura: number;
  continente: [number, number, number, number];
  molduras: [number, number, number, number][];
  terra: string[]; espanha: string[]; limites: string[];
  /** [nome, x, y, 1 se é capital de distrito ou a cidade principal de uma ilha] */
  cidades: [string, number, number, number][];
  /** [nome, x, y, área em km²] */
  concelhos: [string, number, number, number][];
}

export interface Estrada {
  /** Número («A1», «EN125») ou nome */
  n: string;
  c: ClasseEstrada;
  nome?: string;
  km: number;
  /** Quilómetros por entidade que gere a estrada */
  g: Record<string, number>;
  /** Vias em cada sentido («2+2») ou no total («2») */
  v: string[];
  d: string[];
  /** Outros números da mesma estrada (a A37 é também o IC19) */
  t?: string[];
  obra?: number;
  projeto?: number;
  b: [number, number, number, number];
  /** A estrada inteira a que pertence, em «percursos» */
  p: number;
}

/** Uma estrada inteira: a EN125 junta os troços EN125 e ER125 e os que hoje são também o IC4. */
export interface Percurso {
  n: string;
  /** As entradas de «estradas» que a compõem; a primeira dá o nome */
  m: number[];
  /** De ponta a ponta. Não há quando a estrada tem buracos (ver CONTINUA no guião) */
  km: number | null;
  /** Quando a extensão é a que uma entidade publica: [entidade, endereço] */
  oficial?: [string, string];
  de?: string;
  ate?: string;
  /** [número na sinalização, percentagem do percurso] */
  partes?: [string, number][];
  /** [troços com outro número, ligações sem número], em ponto pequeno */
  o: [string[], string[]];
}

/** [estrada, sublanço, km, taxas das classes 1 a 4 (null: na Infraestruturas de Portugal), traçado] */
/** Uma greve anunciada (data/transportes/greves.json), com as horas de Lisboa. Nos períodos «sem_horario», as viagens do horário não se mostram. */
export interface Greve { empresa: string; aviso: [string, string]; sem_horario: [string, string][]; titulo: string; fonte: string; inicio?: string; origem?: string }
/** Uma greve como vem no índice dos horários do mapa «Em movimento», com as horas em segundos. */
export interface GreveIndice { e: string; a: number; b: number; ini?: number; t: string; u: string; o?: string; fora: [number, number][] }
/** Um radar fixo de velocidade: [x, y, limite em km/h, 1 se controla a velocidade média, a estrada (posição em `estradas`)]. */
export type RadarMapa = [number, number, number | null, 0 | 1, number];
/** Onde se paga: [x, y, 1 se é um pórtico e 0 se é uma praça com cabines, o troço (posição em `portagens`), o nome]. */
export type PracaMapa = [number, number, 0 | 1, number, string | null];
export type TrocoPortagem = [string, string, number, number[] | null, string | null];

export interface MapaEstradas {
  estradas: Estrada[];
  percursos: Percurso[];
  /** Por estrada: [traçados feitos, traçados em obra ou em projeto] */
  geral: [string[], string[]][];
  ilhas: { larga: string[]; outra: string[] };
  portagens: TrocoPortagem[];
  /** Do OpenStreetMap (data/transportes/radares.json) */
  radares: RadarMapa[];
  pracas: PracaMapa[];
}

export interface MapaFerrovia {
  /** [nome, km, estações, caixa] */
  linhas: [string, number, number[], [number, number, number, number]][];
  /** [nome, x, y] */
  estacoes: [string, number, number][];
  /** [nó, nó, linha (-1: ligação), metros, traçado] */
  trocos: [number, number, number, number, string][];
  /** Estações que partilham o nó de outra */
  nos: Record<string, number>;
  /** «a-b» (a < b) → troços, pela ordem de a para b */
  caminhos: Record<string, number[]>;
}

/** Um horário: ver agrupar_horario em pipeline/pipeline/gtfs.py. */
export interface Horario {
  de: string;
  dias: number;
  mascaras: string[];
  /** [tipo ou linha, paragens, chegada e partida de cada paragem em meios minutos desde a partida, plano] */
  percursos: [number, number[], number[], (number | string)[]][];
}
export interface HorarioComboios extends Horario {
  ate: Record<string, string>;
  tipos: string[];
  novas?: [string, number, number][];
}
export interface HorarioMetro extends Horario { ate: string }

export interface RedeMetro {
  chave: string;
  nome: string;
  /** [nome, x, y] */
  estacoes: [string, number, number][];
  /** nome curto, nome, cor, km, metros num dia útil, estações, traçados */
  linhas: { id: string; nome: string; cor: string; km: number; estacoes: number[]; t: string[] }[];
}

export interface AeroportoMapa {
  icao: string; iata: string; nome: string; oficial?: string; aerodromo?: boolean;
  x: number; y: number;
  anos: number[]; meses: number[]; voos: number | null; carga: number | null;
}

/** Os serviços da CP e o da Fertagus. */
export const SERVICOS: Record<string, { nome: string; grupo: "longo" | "regional" | "urbano"; empresa: string }> = {
  AP: { nome: "Alfa Pendular", grupo: "longo", empresa: "CP" },
  IC: { nome: "Intercidades", grupo: "longo", empresa: "CP" },
  IR: { nome: "InterRegional", grupo: "regional", empresa: "CP" },
  R: { nome: "Regional", grupo: "regional", empresa: "CP" },
  U: { nome: "Urbano", grupo: "urbano", empresa: "CP" },
  F: { nome: "Fertagus", grupo: "urbano", empresa: "Fertagus" },
};

/** «Encoded polyline» → x0, y0, x1, y1… */
export function descodificarTraco(s: string): Float32Array {
  const saida: number[] = [];
  let x = 0, y = 0, i = 0;
  while (i < s.length) {
    for (const eixo of [0, 1]) {
      let r = 0, b = 0, c: number;
      do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << b; b += 5; } while (c >= 32);
      const v = r & 1 ? ~(r >> 1) : r >> 1;
      if (eixo) y += v; else x += v;
    }
    saida.push(x, y);
  }
  return Float32Array.from(saida);
}

export interface Trafego { ano: number; anos: number[]; media: number[]; estradas: Record<string, (number | null)[]> }
/** As autoestradas que o IMT publica com o número do itinerário. */
export const NO_IMT: Record<string, string> = { A30: "IC2", A36: "IC17", A37: "IC19", A38: "IC20", A39: "IC21", A40: "IC22" };
export const trafegoDe = (t: Trafego, n: string) => t.estradas[NO_IMT[n] ?? n] ?? null;

/** Um nome no endereço da página: «Lisboa - Santa Apolónia» → «lisboa-santa-apolonia». */
export const chaveMapa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
