/** Creches e lares: os tipos de data/temas/carta-social.json, os nomes das respostas e as contas que o navegador também faz. */

/** Respostas (quantas há), lugares, inscritos e, nas quatro principais, taxa de cobertura e taxa de ocupação. Um ano sem taxa certa na fonte fica vazio. */
export type LinhaResposta = [number, number, number, (number | null)?, (number | null)?];
export type Principal = "creche" | "lar" | "dia" | "casa";
export type Resposta = Principal | "pre" | "catl" | "convivio" | "noite";
export interface Rede { total: number[]; lucrativa: number[]; solidaria: number[] }
export interface DadosCreches {
  lido: string; url: string; anos: number[]; nomes: Record<string, string>; sem_taxa: Record<string, number[]>;
  /** Cada concelho do continente: as quatro principais, ano a ano; as outras, só no último ano. */
  concelhos: Record<string, Record<Principal, (LinhaResposta | null)[]> & Partial<Record<"pre" | "catl" | "convivio" | "noite", LinhaResposta>>>;
  redes: Record<Resposta, (Rede | null)[]>; continente: Record<Principal, ([number, number] | null)[]>;
}
export interface Texto { nome: string; plural: string; /** «em creche» */ em: string; /** «crianças com menos de 3 anos» */ quem: string; inscritos: string; uma: string; umas: string; oque: string }
export const RESPOSTAS: Record<Resposta, Texto> = {
  creche: { nome: "Creche", plural: "Creches", em: "em creche", quem: "crianças com menos de 3 anos", inscritos: "crianças inscritas", uma: "creche", umas: "creches", oque: "Até aos 3 anos" },
  pre: { nome: "Pré‑escolar", plural: "Pré‑escolar", em: "no pré‑escolar", quem: "crianças dos 3 aos 5 anos", inscritos: "crianças inscritas", uma: "estabelecimento", umas: "estabelecimentos", oque: "Dos 3 aos 5 anos" },
  catl: { nome: "Atividades de tempos livres", plural: "Tempos livres", em: "nos tempos livres", quem: "crianças e jovens", inscritos: "crianças inscritas", uma: "centro", umas: "centros", oque: "Fora do horário escolar" },
  lar: { nome: "Lar", plural: "Lares", em: "em lar", quem: "pessoas com 75 ou mais anos", inscritos: "residentes", uma: "lar", umas: "lares", oque: "Alojamento temporário ou permanente" },
  dia: { nome: "Centro de dia", plural: "Centros de dia", em: "em centro de dia", quem: "pessoas dos 65 aos 74 anos", inscritos: "pessoas inscritas", uma: "centro de dia", umas: "centros de dia", oque: "Durante o dia, com regresso a casa" },
  casa: { nome: "Apoio domiciliário", plural: "Apoio domiciliário", em: "no apoio domiciliário", quem: "pessoas com 65 ou mais anos", inscritos: "pessoas apoiadas", uma: "serviço", umas: "serviços", oque: "Refeições, higiene e limpeza em casa" },
  convivio: { nome: "Centro de convívio", plural: "Centros de convívio", em: "em centro de convívio", quem: "pessoas idosas", inscritos: "pessoas inscritas", uma: "centro", umas: "centros", oque: "Atividades sociais e convívio" },
  noite: { nome: "Centro de noite", plural: "Centros de noite", em: "em centro de noite", quem: "pessoas idosas", inscritos: "pessoas inscritas", uma: "centro", umas: "centros", oque: "Apenas durante a noite" },
};
export const PRINCIPAIS: Principal[] = ["creche", "lar", "casa", "dia"];
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;

/** De 100 pessoas da idade certa: quantas ocupam um lugar, quantos lugares sobram e quantas ficam sem lugar. */
export function cem(cobertura: number, ocupacao: number): { ocupados: number; livres: number; sem: number } {
  const lugares = Math.min(100, Math.round(cobertura)), ocupados = Math.min(lugares, Math.round((cobertura * Math.min(100, ocupacao)) / 100));
  return { ocupados, livres: lugares - ocupados, sem: 100 - lugares };
}
