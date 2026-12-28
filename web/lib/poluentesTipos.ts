/** O que Portugal lança para o ar, por fonte, e os compromissos europeus (Eurostat e Diretiva (UE) 2016/2284). */
export type Poluente = "PM2_5" | "NOX" | "SOX" | "NH3" | "NMVOC" | "CO";
export type ComMeta = Exclude<Poluente, "CO">;
export interface DadosPoluentes {
  atualizado: string; publicado: string; url: string; anos: number[];
  poluentes: Record<Poluente, { total: number[]; fontes: Record<string, number[]>; fora: Record<string, number[]> }>;
  /** Totais para verificação do cumprimento, em toneladas, e a redução exigida em % de 2005: [2020 a 2029, a partir de 2030]. */
  compromissos: { anos: number[]; paises: Record<ComMeta, Record<string, (number | null)[]>>; metas: Record<ComMeta, Record<string, [number, number]>> };
}
export const POLUENTES: { id: Poluente; nome: string; frase: string; sigla: string; cor: string }[] = [
  { id: "PM2_5", nome: "Partículas finas", frase: "as partículas finas", sigla: "PM₂,₅", cor: "#6d625c" },
  { id: "NOX", nome: "Óxidos de azoto", frase: "os óxidos de azoto", sigla: "NOₓ", cor: "#b0673a" },
  { id: "SOX", nome: "Óxidos de enxofre", frase: "os óxidos de enxofre", sigla: "SOₓ", cor: "#8d8a3c" },
  { id: "NH3", nome: "Amoníaco", frase: "o amoníaco", sigla: "NH₃", cor: "#2f8f83" },
  { id: "NMVOC", nome: "Compostos orgânicos", frase: "os compostos orgânicos voláteis", sigla: "COVNM", cor: "#7f66b0" },
  { id: "CO", nome: "Monóxido de carbono", frase: "o monóxido de carbono", sigla: "CO", cor: "#5e7488" },
];
export const ORDEM_META: ComMeta[] = ["SOX", "NOX", "NMVOC", "PM2_5", "NH3"];
/** Nome curto (no desenho) e o que cada grupo junta. */
export const FONTES: Record<string, [string, string]> = {
  casas: ["Casas", "Lareiras, salamandras, fogões e caldeiras das casas, e máquinas de jardim"], carros: ["Automóveis e motociclos", "Escape dos automóveis e dos motociclos"],
  camioes: ["Carrinhas e camiões", "Escape das carrinhas, dos camiões e dos autocarros"], desgaste: ["Pneus e travões", "Desgaste dos pneus, dos travões e do piso, e evaporação de gasolina dos veículos"],
  transportes: ["Barcos, aviões, comboios", "Barcos entre portos portugueses, aterragens e descolagens nos aeroportos, e comboios"], centrais: ["Centrais elétricas", "Produção de eletricidade e calor"],
  refinacao: ["Combustíveis", "Refinação, armazenagem e distribuição de combustíveis"], fabricas: ["Fábricas e obras", "Cimento, papel, vidro, química, metal, alimentação, pedreiras e construção"],
  tintas: ["Tintas e solventes", "Tintas, colas, desengordurantes, asfalto e produtos de limpeza e higiene"], animais: ["Animais", "Estrume e urina dos animais, nos estábulos, nas pastagens e espalhados nos campos"],
  campos: ["Campos", "Adubos químicos, tratores, barcos de pesca e queimas agrícolas"], residuos: ["Resíduos e esgotos", "Aterros, incineração, esgotos e queimas a céu aberto"], outros: ["Lojas e serviços", "Caldeiras de lojas, escritórios e outros serviços, e outras fontes não incluídas nos restantes grupos"],
  navios: ["Navios de longo curso", "Combustível carregado em Portugal por navios em viagens internacionais"], avioes: ["Aviões em viagem", "Voos internacionais, fora da aterragem e da descolagem"], incendios: ["Incêndios florestais", "Área ardida em cada ano"],
};
export const FORA = ["navios", "avioes", "incendios"];
export const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
/** Variação em %, com sinal: −84 %, +2 %. */
export const variacao = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: Math.abs(v) < 10 ? 1 : 0 })}\u00a0%`;
export const mudou = (l: (number | null)[], i: number) => (l[0] && l[i] != null ? (l[i]! / l[0] - 1) * 100 : null);
