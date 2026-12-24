/** Tipos e classes da meteorologia, sem leitura de ficheiros (servem também no navegador). */

export type NivelAviso = "amarelo" | "laranja" | "vermelho";

export interface Aviso {
  area: string;
  /** Código do distrito ou da região autónoma no mapa ("01" a "18", "20", "30"). */
  regiao: string;
  nome: string;
  tipo: string;
  nivel: NivelAviso;
  inicio: string;
  fim: string;
  texto: string;
}

/** Cores oficiais dos avisos (o amarelo só se usa aqui). */
export const NIVEIS_AVISO: { id: NivelAviso; rotulo: string; cor: string; ordem: number }[] = [
  { id: "amarelo", rotulo: "Aviso amarelo", cor: "#f2c200", ordem: 1 },
  { id: "laranja", rotulo: "Aviso laranja", cor: "#ee8326", ordem: 2 },
  { id: "vermelho", rotulo: "Aviso vermelho", cor: "#d3263a", ordem: 3 },
];

/** As classes do perigo de incêndio rural (RCM), de 1 a 5. */
export const CLASSES_INCENDIO: { id: number; rotulo: string; cor: string }[] = [
  { id: 1, rotulo: "Reduzido", cor: "#e3ddd2" },
  { id: 2, rotulo: "Moderado", cor: "#f2c39b" },
  { id: 3, rotulo: "Elevado", cor: "#e8873f" },
  { id: 4, rotulo: "Muito elevado", cor: "#c9412b" },
  { id: 5, rotulo: "Máximo", cor: "#6e1a1a" },
];

/** O desenho de cada tipo de tempo do IPMA (1 a 30). */
export type Ceu = "limpo" | "pouco-nublado" | "nublado" | "aguaceiros" | "chuva-forte" | "trovoada" | "nevoeiro" | "neve" | "granizo" | "geada";
export function ceuDoTipo(tipo: number): Ceu {
  if (tipo === 1) return "limpo";
  if ([2, 3, 25].includes(tipo)) return "pouco-nublado";
  if ([4, 5, 24, 27].includes(tipo)) return "nublado";
  if ([8, 11, 14].includes(tipo)) return "chuva-forte";
  if ([19, 20, 23].includes(tipo)) return "trovoada";
  if ([16, 17, 26].includes(tipo)) return "nevoeiro";
  if ([18, 28, 29, 30].includes(tipo)) return "neve";
  if (tipo === 21) return "granizo";
  if (tipo === 22) return "geada";
  return "aguaceiros";
}

/** Classes do vento da previsão diária do IPMA. */
export const VENTO: Record<number, string> = { 1: "fraco", 2: "moderado", 3: "forte", 4: "muito forte" };
/** Rumos (N, NE...) por extenso, para «vento de …». */
export const RUMOS: Record<string, string> = { N: "norte", NE: "nordeste", E: "leste", SE: "sueste", S: "sul", SW: "sudoeste", W: "oeste", NW: "noroeste" };
/** Ângulo (graus, de onde vem) de cada rumo. */
export const ANGULO_RUMO: Record<string, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };

/** Classes do índice ultravioleta (OMS), numa escala de violetas (o site não usa amarelo fora dos avisos). */
export const CLASSES_UV: { id: string; rotulo: string; cor: string; ate: number }[] = [
  { id: "baixo", rotulo: "Baixo (0 a 2)", cor: "#c6bbe6", ate: 2.99 },
  { id: "moderado", rotulo: "Moderado (3 a 5)", cor: "#b09fdb", ate: 5.99 },
  { id: "alto", rotulo: "Alto (6 e 7)", cor: "#8763c4", ate: 7.99 },
  { id: "muito-alto", rotulo: "Muito alto (8 a 10)", cor: "#5c379c", ate: 10.99 },
  { id: "extremo", rotulo: "Extremo (11 ou mais)", cor: "#35175f", ate: Infinity },
];
export const classeUv = (v: number) => CLASSES_UV.find((c) => v <= c.ate)!;

/** Classes da temperatura máxima prevista (mapa da previsão). */
export const CLASSES_TEMPERATURA: { id: string; rotulo: string; cor: string; ate: number }[] = [
  { id: "t0", rotulo: "Menos de 5 °C", cor: "#3c5aa6", ate: 4.99 },
  { id: "t1", rotulo: "5 a 9 °C", cor: "#7fa1d8", ate: 9.99 },
  { id: "t2", rotulo: "10 a 14 °C", cor: "#c6d7ee", ate: 14.99 },
  { id: "t3", rotulo: "15 a 19 °C", cor: "#f1d9c8", ate: 19.99 },
  { id: "t4", rotulo: "20 a 24 °C", cor: "#eba57c", ate: 24.99 },
  { id: "t5", rotulo: "25 a 29 °C", cor: "#d8673d", ate: 29.99 },
  { id: "t6", rotulo: "30 °C ou mais", cor: "#9e2b1f", ate: Infinity },
];
export const classeTemperatura = (v: number) => CLASSES_TEMPERATURA.find((c) => v <= c.ate)!;
