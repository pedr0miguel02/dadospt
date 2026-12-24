/** As listas de espera do SNS: os tipos de data/temas/espera.json, os prazos da lei e o que a ERS mediu. Sem módulos do servidor. */

/** `t`: inscritos para cirurgia em cada mês; `d`: os que ainda estão dentro do prazo; `c`: [ano, último mês, primeiras consultas feitas, as que respeitaram o prazo], somadas desde janeiro. */
export interface HospitalEspera { n: string; ipo: 0 | 1; lon: number; lat: number; t: (number | null)[]; d: (number | null)[]; c: [number, number, number, number][] }
export interface DadosEspera {
  lido: string; meses: string[]; total: number[]; dentro: number[]; antes: [string, number][];
  consultas: [number, number, number, number][]; cirurgias: [number, number, number, number][];
  mesesHospitais: string[]; hospitais: HospitalEspera[];
}
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** «2026-09» → «setembro de 2026». */
export const mesLongo = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
export const mesNome = (n: number) => MESES[n - 1];
/** «2026-09» → «set. 2026». */
export const mesCurto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1].slice(0, 3)}. ${m.slice(0, 4)}`;
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
export const nomeULS = (h: HospitalEspera) => (h.ipo || h.n.startsWith("Hospital") ? h.n : `ULS ${DE[h.n] ?? "de"} ${h.n}`);
const DE: Record<string, string> = { Algarve: "do", "Alto Ave": "do", "Entre Douro e Vouga": "de", Arrábida: "da", "Estuário do Tejo": "do", "Alto Minho": "do", "Alentejo Central": "do", Lezíria: "da", "Tâmega e Sousa": "do", "Médio Tejo": "do", "Médio Ave": "do", Oeste: "do", "Arco Ribeirinho": "do", "Baixo Mondego": "do", "Litoral Alentejano": "do", "Baixo Alentejo": "do", "Alto Alentejo": "do", Nordeste: "do", "Cova da Beira": "da", Guarda: "da", "Póvoa de Varzim/Vila do Conde": "da" };
/** Onde fica o hospital principal, para quem não conhece o nome da unidade local de saúde. */
export const ONDE: Record<string, string> = { "São José": "Lisboa", "Santa Maria": "Lisboa", "São João": "Porto", "Santo António": "Porto", "Lisboa Ocidental": "Lisboa", Algarve: "Faro e Portimão", "Alto Ave": "Guimarães", "Entre Douro e Vouga": "Santa Maria da Feira", Arrábida: "Setúbal", "Estuário do Tejo": "Vila Franca de Xira", "Alto Minho": "Viana do Castelo", "Dão-Lafões": "Viseu", "Alentejo Central": "Évora", Lezíria: "Santarém", "Tâmega e Sousa": "Penafiel", "Médio Tejo": "Abrantes, Tomar e Torres Novas", "Trás-os-Montes": "Vila Real", "Médio Ave": "Vila Nova de Famalicão e Santo Tirso", Oeste: "Caldas da Rainha", "Arco Ribeirinho": "Barreiro", "Baixo Mondego": "Figueira da Foz", "Litoral Alentejano": "Santiago do Cacém", "Baixo Alentejo": "Beja", "Alto Alentejo": "Portalegre", Nordeste: "Bragança", "Cova da Beira": "Covilhã" };

export type Cuidado = "consulta" | "cirurgia";
export type Doenca = "geral" | "cancro" | "coracao";
export const DOENCAS: { k: Doenca; n: string }[] = [{ k: "geral", n: "Outras doenças" }, { k: "cancro", n: "Cancro" }, { k: "coracao", n: "Coração" }];
/** Os tempos máximos de resposta garantidos, em dias seguidos (Portaria n.º 153/2017, de 4 de maio, com os prazos da Portaria n.º 137/2026/1, de 1 de abril), e a mediana de dias que esperou quem foi atendido no 1.º semestre de 2026 (ERS): [prioridade, prazo, mediana]. */
export const PRAZOS: Record<Cuidado, Record<Doenca, [string, number, number][]>> = {
  consulta: { geral: [["Normal", 120, 130], ["Prioritária", 60, 49], ["Muito prioritária", 30, 25]], cancro: [["Prioritária", 30, 12], ["Muito prioritária", 7, 12]], coracao: [["Prioritária", 30, 54], ["Muito prioritária", 15, 29]] },
  cirurgia: { geral: [["Normal", 180, 69.8], ["Prioritária", 30, 14.5]], cancro: [["Normal", 60, 36.5], ["Prioritária", 30, 23.4]], coracao: [["Normal", 90, 154.4], ["Prioritária", 30, 13.4]] },
};
/** O que a Entidade Reguladora da Saúde contou a 30 de junho de 2026 (relatório de novembro de 2026): `n`, os utentes em espera; `fora`, a percentagem que já passou do prazo, entre os que têm uma das prioridades da lei em vigor. */
export const ERS = {
  quando: "30 de junho de 2026", url: "https://ers.pt/media/ci4lus1d/2026-10_monit_tempos-espera_v01.pdf", consultas: 1223110,
  valores: [
    { c: "consulta", d: "geral", n: 1190938, fora: 59.8 }, { c: "consulta", d: "cancro", n: 5633, fora: 52 }, { c: "consulta", d: "coracao", n: 26539, fora: 65.8 },
    { c: "cirurgia", d: "geral", n: 271170, fora: 17 }, { c: "cirurgia", d: "cancro", n: 9879, fora: 19.8 }, { c: "cirurgia", d: "coracao", n: 1744, fora: 62.5 },
  ] as { c: Cuidado; d: Doenca; n: number; fora: number }[],
};
