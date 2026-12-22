/** A eletricidade por fonte, mês a mês (data/temas/eletricidade.json, ver pipeline/eletricidade.py). Sem módulos do servidor. */
export type Mensal = (number | null)[];

export interface DadosEletricidade {
  /** «2017-01»… */
  meses: string[];
  /** Produção líquida em Portugal, em gigawatts-hora: TOTAL, RA000 (renováveis) e cada fonte. */
  gwh: Record<string, Mensal>;
  /** O mesmo em percentagem do total, tal como publicado. */
  pc: Record<string, Mensal>;
  trocas: { importada: Mensal; exportada: Mensal; consumo: Mensal };
  /** Os 27 e a União (EU), em percentagem do total de cada um, nos últimos meses. */
  paises: { meses: string[]; valores: Record<string, Record<string, Mensal>> };
  fonte: string;
  urls: Record<string, string>;
  atualizado: string;
}

export interface FonteEletrica { id: string; nome: string; de: string; cor: string; escura: string; renovavel: boolean }

/** Pela ordem em que se empilham: primeiro as renováveis. `escura`: o valor mais alto na matriz dos meses. */
export const FONTES_ELETRICAS: FonteEletrica[] = [
  { id: "RA100", nome: "Água", de: "a água", cor: "var(--elt-agua)", escura: "#12397a", renovavel: true },
  { id: "RA300", nome: "Vento", de: "o vento", cor: "var(--elt-vento)", escura: "#0b5558", renovavel: true },
  { id: "RA400", nome: "Sol", de: "o sol", cor: "var(--elt-sol)", escura: "#8f4f00", renovavel: true },
  { id: "CF_R", nome: "Biomassa", de: "a biomassa", cor: "var(--elt-biomassa)", escura: "#3a5714", renovavel: true },
  { id: "RA200", nome: "Geotermia", de: "a geotermia", cor: "var(--elt-geotermia)", escura: "#7d2f21", renovavel: true },
  { id: "RA500_5160", nome: "Outras renováveis", de: "outras renováveis", cor: "var(--elt-geotermia)", escura: "#7d2f21", renovavel: true },
  { id: "N9000", nome: "Nuclear", de: "o nuclear", cor: "var(--elt-nuclear)", escura: "#4a2f86", renovavel: false },
  { id: "G3000", nome: "Gás natural", de: "o gás natural", cor: "var(--elt-gas)", escura: "#37414e", renovavel: false },
  { id: "C0000", nome: "Carvão", de: "o carvão", cor: "var(--elt-carvao)", escura: "#15181d", renovavel: false },
  { id: "O4000XBIO", nome: "Petróleo", de: "o petróleo", cor: "var(--elt-petroleo)", escura: "#4f3320", renovavel: false },
  { id: "CF_NR_OTH", nome: "Resíduos e outros", de: "resíduos e outros combustíveis", cor: "var(--elt-outros)", escura: "#5c5648", renovavel: false },
  { id: "X9900", nome: "Outros combustíveis", de: "outros combustíveis", cor: "var(--elt-outros)", escura: "#5c5648", renovavel: false },
];
