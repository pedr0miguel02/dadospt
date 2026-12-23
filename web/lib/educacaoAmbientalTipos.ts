/** Equipamentos de educação ambiental e associações de ambiente (lib/educacaoAmbiental.ts). */
export type TipoEquipamento = "interpretacao" | "educacao" | "museu" | "ciencia" | "parque" | "biblioteca" | "quinta" | "outro";
export const TIPOS_EQUIPAMENTO: { id: TipoEquipamento; nome: string; um: string; cor: string }[] = [
  { id: "interpretacao", nome: "Centros de interpretação", um: "Centro de interpretação ambiental", cor: "var(--cat-2)" },
  { id: "educacao", nome: "Centros de educação ambiental", um: "Centro de educação ambiental", cor: "var(--cat-4)" },
  { id: "museu", nome: "Museus", um: "Museu", cor: "var(--cat-6)" },
  { id: "ciencia", nome: "Centros de ciência viva", um: "Centro de ciência viva", cor: "var(--cat-1)" },
  { id: "parque", nome: "Parques ambientais", um: "Parque ambiental", cor: "var(--eam-parque)" },
  { id: "biblioteca", nome: "Bibliotecas e documentação", um: "Biblioteca ou centro de documentação", cor: "var(--cat-3)" },
  { id: "quinta", nome: "Quintas pedagógicas", um: "Quinta pedagógica", cor: "var(--cat-5)" },
  { id: "outro", nome: "Outros", um: "Outro equipamento", cor: "var(--cat-0)" },
];
export interface Equipamento { id: string; nome: string; tipo: TipoEquipamento; outro?: string; lon: number; lat: number; ano: number | null; horario: string; acesso: 0 | 1 | 2 | null; sitio: string; concelho?: string }
export interface AssociacaoAmbiente { id: number; nome: string; sigla: string; ambito: "nacional" | "regional" | "local" | "sem" | "equiparada"; sitio: string; concelho?: string }
export const AMBITOS_ASSOCIACAO = [["nacional", "Nacionais"], ["regional", "Regionais"], ["local", "Locais"], ["equiparada", "Equiparadas"], ["sem", "Sem âmbito indicado"]] as const;
