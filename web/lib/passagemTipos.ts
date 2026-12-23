/** Os contratos da passagem de ano, como chegam ao navegador (lib/passagem.ts, app/dados/passagem-de-ano). */
import type { EpocaNatal, PaisNatal } from "./natalTipos";

/** «so»: só os contratos da passagem de ano; «tudo»: também os que juntam o Natal ou outras festas. */
export type Modo = "so" | "tudo";
export type PaisPassagem = Record<Modo, PaisNatal["epocas"]>;
export interface VistaPassagem { totais: [number, number][][]; inicial: EpocaNatal; desde: PaisNatal["desde"]; dias: Record<string, [number, number]>; comDia: number }

export const TIPOS = [
  { id: "fogo", nome: "Fogo de artifício", cor: "#ffc94d" },
  { id: "concertos", nome: "Concertos e animação", cor: "#ff6f91" },
  { id: "palco", nome: "Palco, som e luz", cor: "#62b6ff" },
  { id: "producao", nome: "Organização", cor: "#a98bff" },
  { id: "anonovo", nome: "Concertos de Ano Novo", cor: "#62e0d0" },
  { id: "luzes", nome: "Iluminações", cor: "#fff0b8" },
  { id: "seguranca", nome: "Segurança e limpeza", cor: "#a9b8d6" },
  { id: "divulgacao", nome: "Publicidade", cor: "#5fd38a" },
  { id: "mesa", nome: "Jantares", cor: "#ff9d5c" },
  { id: "outros", nome: "Outros", cor: "#8e9bb8" },
] as const;
/** A noite de 31 de dezembro de 2025: «2025/26». */
export const noite = (a: number) => `${a}/${String(a + 1).slice(2)}`;
