/**
 * Desde o 25 de Abril: quem chefiou o Estado e o Governo em cada dia desde 1974 e como estava composta a Assembleia.
 *
 * - Governos: as datas de posse do Portal do Governo ("Chefes do Governo desde 1821") e, para o Governo em funções,
 *   a data de data/parlamento/governo.json. Os partidos de cada Governo constitucional são os que tinham membros no
 *   Governo; os provisórios (1974–1976) e os de iniciativa presidencial (1978–1979) não contam como de um partido.
 * - Presidentes: as datas de posse da Presidência da República.
 * - Assembleia: os mandatos de cada eleição (Ministério da Administração Interna), já no site.
 *
 * Só há contagens e somas de dias; nada é estimado.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { candidaturas } from "./eleicoesCalc";
import { nacionais } from "./eleicoes";
import { PRESIDENTES as MANDATOS_RECENTES } from "./presidente";
import type { DadosDemocracia, GovernoD, PresidenteD } from "./democraciaTipos";

export const INICIO = "1974-04-25";

const GOVERNOS: Omit<GovernoD, "fim">[] = [
  { n: "I", tipo: "provisorio", pm: "Adelino da Palma Carlos", inicio: "1974-05-16", partidos: [] },
  { n: "II", tipo: "provisorio", pm: "Vasco Gonçalves", inicio: "1974-07-18", partidos: [] },
  { n: "III", tipo: "provisorio", pm: "Vasco Gonçalves", inicio: "1974-09-30", partidos: [] },
  { n: "IV", tipo: "provisorio", pm: "Vasco Gonçalves", inicio: "1975-03-26", partidos: [] },
  { n: "V", tipo: "provisorio", pm: "Vasco Gonçalves", inicio: "1975-08-08", partidos: [] },
  { n: "VI", tipo: "provisorio", pm: "José Pinheiro de Azevedo", inicio: "1975-09-19", partidos: [] },
  { n: "I", tipo: "constitucional", pm: "Mário Soares", inicio: "1976-07-23", partidos: ["ps"] },
  { n: "II", tipo: "constitucional", pm: "Mário Soares", inicio: "1978-01-23", partidos: ["ps", "cds"] },
  { n: "III", tipo: "constitucional", pm: "Alfredo Nobre da Costa", inicio: "1978-08-29", partidos: [], nota: "Iniciativa presidencial" },
  { n: "IV", tipo: "constitucional", pm: "Carlos Mota Pinto", inicio: "1978-11-22", partidos: [], nota: "Iniciativa presidencial" },
  { n: "V", tipo: "constitucional", pm: "Maria de Lourdes Pintasilgo", inicio: "1979-07-07", partidos: [], nota: "Iniciativa presidencial" },
  { n: "VI", tipo: "constitucional", pm: "Francisco Sá Carneiro", inicio: "1980-01-03", partidos: ["psd", "cds", "ppm"], nota: "Depois da morte de Sá Carneiro, a 4 de dezembro de 1980, Diogo Freitas do Amaral foi primeiro-ministro interino" },
  { n: "VII", tipo: "constitucional", pm: "Francisco Pinto Balsemão", inicio: "1981-01-09", partidos: ["psd", "cds", "ppm"] },
  { n: "VIII", tipo: "constitucional", pm: "Francisco Pinto Balsemão", inicio: "1981-09-04", partidos: ["psd", "cds", "ppm"] },
  { n: "IX", tipo: "constitucional", pm: "Mário Soares", inicio: "1983-06-09", partidos: ["ps", "psd"] },
  { n: "X", tipo: "constitucional", pm: "Aníbal Cavaco Silva", inicio: "1985-11-06", partidos: ["psd"] },
  { n: "XI", tipo: "constitucional", pm: "Aníbal Cavaco Silva", inicio: "1987-08-17", partidos: ["psd"] },
  { n: "XII", tipo: "constitucional", pm: "Aníbal Cavaco Silva", inicio: "1991-10-31", partidos: ["psd"] },
  { n: "XIII", tipo: "constitucional", pm: "António Guterres", inicio: "1995-10-28", partidos: ["ps"] },
  { n: "XIV", tipo: "constitucional", pm: "António Guterres", inicio: "1999-10-25", partidos: ["ps"] },
  { n: "XV", tipo: "constitucional", pm: "José Manuel Durão Barroso", inicio: "2002-04-06", partidos: ["psd", "cds"] },
  { n: "XVI", tipo: "constitucional", pm: "Pedro Santana Lopes", inicio: "2004-07-17", partidos: ["psd", "cds"] },
  { n: "XVII", tipo: "constitucional", pm: "José Sócrates", inicio: "2005-03-12", partidos: ["ps"] },
  { n: "XVIII", tipo: "constitucional", pm: "José Sócrates", inicio: "2009-10-26", partidos: ["ps"] },
  { n: "XIX", tipo: "constitucional", pm: "Pedro Passos Coelho", inicio: "2011-06-21", partidos: ["psd", "cds"] },
  { n: "XX", tipo: "constitucional", pm: "Pedro Passos Coelho", inicio: "2015-10-30", partidos: ["psd", "cds"] },
  { n: "XXI", tipo: "constitucional", pm: "António Costa", inicio: "2015-11-26", partidos: ["ps"] },
  { n: "XXII", tipo: "constitucional", pm: "António Costa", inicio: "2019-10-26", partidos: ["ps"] },
  { n: "XXIII", tipo: "constitucional", pm: "António Costa", inicio: "2022-03-30", partidos: ["ps"] },
  { n: "XXIV", tipo: "constitucional", pm: "Luís Montenegro", inicio: "2024-04-02", partidos: ["psd", "cds"] },
  { n: "XXV", tipo: "constitucional", pm: "Luís Montenegro", inicio: "2025-06-05", partidos: ["psd", "cds"] },
];

const PRESIDENTES_ANTIGOS: PresidenteD[] = [
  { nome: "Junta de Salvação Nacional", curto: "", inicio: "1974-04-25", fim: "1974-05-15" },
  { nome: "António de Spínola", curto: "Spínola", inicio: "1974-05-15", fim: "1974-09-30" },
  { nome: "Francisco da Costa Gomes", curto: "Costa Gomes", inicio: "1974-09-30", fim: "1976-07-14" },
  { nome: "António Ramalho Eanes", curto: "Eanes", inicio: "1976-07-14", fim: "1986-03-09" },
  { nome: "Mário Soares", curto: "Soares", inicio: "1986-03-09", fim: "1996-03-09" },
  { nome: "Jorge Sampaio", curto: "Sampaio", inicio: "1996-03-09", fim: "2006-03-09" },
  { nome: "Aníbal Cavaco Silva", curto: "Cavaco", inicio: "2006-03-09", fim: "2016-03-09" },
];

/** Como se diz o nome numa faixa estreita. */
const CURTOS: Record<string, string> = { "Marcelo Rebelo de Sousa": "Marcelo", "António José Seguro": "Seguro" };

function governoEmFuncoes(): { codigo: string; inicio: string } | null {
  const f = path.join(process.cwd(), "..", "data", "parlamento", "governo.json");
  if (!existsSync(f)) return null;
  const d = JSON.parse(readFileSync(f, "utf-8")) as { codigo?: string; inicio?: string };
  return d.codigo && d.inicio ? { codigo: d.codigo, inicio: d.inicio } : null;
}

let cache: DadosDemocracia | null = null;
export function dadosDemocracia(): DadosDemocracia {
  if (cache) return cache;
  const hoje = new Date().toISOString().slice(0, 10);
  // O Governo em funções segundo o Portal do Governo: se a lista acima ficar para trás, avisa ao compilar
  const atual = governoEmFuncoes();
  const ultimo = GOVERNOS[GOVERNOS.length - 1];
  if (atual && atual.inicio !== ultimo.inicio) {
    console.warn(`democracia: o Governo em funções (${atual.codigo}, desde ${atual.inicio}) não é o último da lista (${ultimo.n}, desde ${ultimo.inicio}).`);
  }
  const governos: GovernoD[] = GOVERNOS.map((g, k) => ({ ...g, fim: GOVERNOS[k + 1]?.inicio ?? null }));
  const presidentes: PresidenteD[] = [
    ...PRESIDENTES_ANTIGOS,
    ...MANDATOS_RECENTES.map((p) => ({ nome: p.nome, curto: CURTOS[p.nome] ?? p.nome.split(" ").slice(-1)[0], inicio: p.inicio, fim: p.fim })),
  ];
  const eleicoes = nacionais("legislativas").eleicoes.map((e) => ({
    id: e.id,
    data: e.data,
    constituinte: e.id === "1975",
    cands: candidaturas(e.total).filter((c) => c.mandatos > 0),
  }));
  cache = { inicio: INICIO, hoje, governos, presidentes, eleicoes };
  return cache;
}
