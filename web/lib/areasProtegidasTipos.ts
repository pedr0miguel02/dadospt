/** As áreas protegidas (data/temas/areas-protegidas.json). Sem módulos do servidor. */
import type { Cume } from "./relevo";

export type RegiaoArea = "continente" | "madeira" | "acores";
export interface Area {
  id: string; nome: string; tipo: string; gere: string; regiao: RegiaoArea; ano: number; dip: string;
  /** Hectares; nulo nos parques de ilha dos Açores, cuja área só se conhece em conjunto. */
  ha: number | null; mar: number | null; concelhos: string[]; cume: Cume | null; min: number;
  /** Cantos em quilómetros, com o y para baixo: x0, y0, x1, y1. */
  caixa: [number, number, number, number];
  /** Hectares ardidos por ano. */
  ardeu: Record<string, number>; vive: string[];
}
export interface Especie { id: string; nome: string; cient: string; estado: Record<string, [string, string]>; quadriculas: number }
export interface DadosAreas {
  atualizado: string; fogos: [number, number]; areas: Area[]; especies: Especie[]; concelhos: [string, number][]; terra: number; protegida: number;
  contorno: string; caixa: [number, number, number, number]; acores: { areas: number; ha: number; diploma: string };
}

/** Os grupos de cor: quem é o quê, do mais ao menos conhecido. */
export type Grupo = "parque" | "reserva" | "paisagem" | "monumento" | "privada";
export const GRUPOS: { id: Grupo; nome: string; plural: string }[] = [
  { id: "parque", nome: "Parque", plural: "Parques" }, { id: "reserva", nome: "Reserva natural", plural: "Reservas naturais" }, { id: "paisagem", nome: "Paisagem protegida", plural: "Paisagens protegidas" },
  { id: "monumento", nome: "Monumento natural", plural: "Monumentos naturais" }, { id: "privada", nome: "Área privada", plural: "Áreas privadas" },
];
export const grupoDe = (tipo: string): Grupo => (/Privada/.test(tipo) ? "privada" : /Monumento/.test(tipo) ? "monumento" : /Paisagem/.test(tipo) ? "paisagem" : /Reserva|Rede de Áreas Marinhas/.test(tipo) ? "reserva" : "parque");

const n = (v: number, c: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\s/g, "\u00a0");
/** Acima de mil hectares, lê-se melhor em quilómetros quadrados. */
export const areaTexto = (ha: number) => (ha >= 1000 ? `${n(ha / 100, ha >= 10000 ? 0 : 1)}\u00a0km²` : `${n(ha, ha >= 10 ? 0 : 1)}\u00a0hectares`);
const ARTIGO: Record<string, string> = {};
for (const x of ["Arrábida", "Ria Formosa", "Serra da Estrela", "Serra de São Mamede", "Serra da Malcata", "Serra da Gardunha", "Serra do Açor", "Serra de Montejunto", "Peneda-Gerês", "Arriba Fóssil da Costa da Caparica", "Albufeira do Azibo", "Rocha da Pena", "Fonte da Benémola", "Faia Brava", "Foz do Almargem e do Trafal", "Livraria do Mondego", "Gruta de Vale Telheiro", "Pedreira do Avelino", "Pedra da Mua", "Madeira", "Ponta do Pargo", "Ponta do Garajau", "Ponta de São Lourenço", "Praia do Porto Santo", "Disjunção Prismática da Foz da Ribeira do Faial", "Escoada da Foz da Ribeira da Janela", "Queda de Água do Véu da Noiva", "Terceira", "Graciosa"]) ARTIGO[x] = "da";
for (const x of ["Estuário do Sado", "Estuário do Tejo", "Estuário do Douro", "Paul do Boquilobo", "Paul de Arzila", "Paul da Tornada", "Sudoeste Alentejano e Costa Vicentina", "Douro Internacional", "Tejo Internacional", "Vale do Guadiana", "Vale do Tua", "Alvão", "Litoral Norte", "Litoral de Vila do Conde e Reserva Ornitológica do Mindelo", "Corno do Bico", "Açude do Monte da Barca", "Açude da Agolada", "Cabo Mondego", "Cabo Girão", "Canhão Cársico de Ota", "Montado do Freixo do Meio", "Sapal de Castro Marim e Vila Real de Santo António", "Recife do Algarve, Pedra do Valado", "Garajau", "Sítio da Rocha do Navio", "Maciço Montanhoso Central", "Glaciar de Planalto do Paul da Serra", "Ilhéu de Cima", "Ilhéu da Cal", "Ilhéu Mole", "Pico de Ana Ferreira", "Edifício vulcânico das Ilhas Selvagens", "Pico", "Faial", "Corvo", "Porto Santo"]) ARTIGO[x] = "do";
for (const x of ["Berlengas", "Dunas de São Jacinto", "Serras de Aire e Candeeiros", "Serras do Porto", "Serras do Socorro e Archeira", "Lagoas de Santo André e da Sancha", "Lagoas de Bertiandos e São Pedro de Arcos", "Portas de Rodão", "Pegadas de Dinossáurios de Ourém e Torres Novas", "Ilhas Desertas", "Ilhas Selvagens", "Flores"]) ARTIGO[x] = "das";
ARTIGO.Lagosteiros = "dos";
/** «Parque Natural da Serra da Estrela», «Reserva Natural do Paul de Arzila». */
export const nomeInteiro = (a: Pick<Area, "nome" | "tipo">) => (/privada/i.test(a.tipo) ? a.nome : `${a.tipo.includes("de Ilha") ? "Parque Natural da Ilha" : a.tipo.replace(/ (Local|Regional)$/, "")} ${ARTIGO[a.nome] ?? "de"} ${a.nome}`);

/** Os estados de conservação da Diretiva Habitats. */
export const ESTADOS: Record<string, { nome: string; cor: string }> = { FV: { nome: "Favorável", cor: "bom" }, U1: { nome: "Inadequado", cor: "medio" }, U2: { nome: "Mau", cor: "mau" }, XX: { nome: "Desconhecido", cor: "nada" } };
export const TENDENCIAS: Record<string, string> = { S: "estável", D: "a piorar", I: "a melhorar", Unk: "tendência desconhecida" };
export const BIO: Record<string, string> = { ATL: "no noroeste atlântico", MED: "no resto do continente" };
