/** As votações da ONU: o que o navegador recebe (app/dados/onu) e os nomes dos países que já não existem. */
import { MEMBROS } from "./onuMembros";
import { nomePais } from "./paisesMundo";

/** U unanimidade, M maioria, S sem votação, V veto, F faltaram votos. */
export type Resultado = "U" | "M" | "S" | "V" | "F";
/** Y a favor, N contra, A abstenção, X não votou, - não era membro. */
export type Letra = "Y" | "N" | "A" | "X" | "-";
/** Dia, resolução (sem «A/RES/»), título (posição), a favor, contra, abstenções, registo na biblioteca, voto de Portugal. */
export type VotoAG = [string, string, number, number, number, number, number, Letra];
/** Dia, resolução ou projeto, título oficial, título em português, resultado, contra, abstenções, não votaram, membros (posição em `mesas`, -1 se não se sabe), registo. */
export type VotoCS = [string, string, string, string, Resultado, string, string, string, number, number | null];
export interface ListaVotos { titulos: [string, string | null][]; ag: VotoAG[]; mesas: string[]; cs: VotoCS[] }
export interface MapaMundoONU { formas: [string, string][]; pontos: [string, number, number][] }

/** Os países que já não existem: o que hoje ocupa a maior parte do seu lugar no mapa e o nome que tinham. */
export const ANTIGOS: Record<string, [string, string]> = { SU: ["RU", "União Soviética"], YU: ["RS", "Jugoslávia"], CS: ["CZ", "Checoslováquia"], DD: ["DE", "República Democrática Alemã"], YD: ["YE", "Iémen Democrático"] };
/** Países que nesse tempo faziam parte de outro: até que ano, e de qual. */
const DENTRO: Record<string, [string, number]> = { KZ: ["RU", 1991], UZ: ["RU", 1991], TM: ["RU", 1991], TJ: ["RU", 1991], KG: ["RU", 1991], AZ: ["RU", 1991], AM: ["RU", 1991], GE: ["RU", 1991], MD: ["RU", 1991], HR: ["RS", 1991], SI: ["RS", 1991], BA: ["RS", 1991], MK: ["RS", 1992], ME: ["RS", 2005], SK: ["CZ", 1992], SS: ["SD", 2010] };
/** De que país é, nesse ano, o voto que se pinta neste lugar do mapa. */
export const quemVotava = (iso: string, ano: number) => { const d = DENTRO[iso]; return d && ano <= d[1] ? d[0] : iso; };
const CURTOS: Record<string, string> = { CD: "R. D. Congo", CG: "R. do Congo", CF: "R. Centro‑Africana", MM: "Mianmar", SV: "El Salvador", BS: "Baamas" };
/** O nome de um país num certo ano. */
export function nomeNoAno(iso: string, ano: number): string {
  if (ANTIGOS[iso]) return ANTIGOS[iso][1];
  if (iso === "RU" && ano < 1992) return "União Soviética"; if (iso === "RS" && ano < 2006) return ano < 2003 ? "Jugoslávia" : "Sérvia e Montenegro"; if (iso === "CZ" && ano < 1993) return "Checoslováquia"; if (iso === "CD" && ano > 1970 && ano < 1997) return "Zaire";
  return CURTOS[iso] ?? nomePais(iso).replace(/-/g, "\u2011");
}
export const eraMembro = (iso: string, ano: number) => !!MEMBROS[iso] && +MEMBROS[iso].slice(0, 4) <= ano;
