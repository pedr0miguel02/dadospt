/** As urgências (data/temas/urgencias.json e urgencias-diario.json, ver pipeline/urgencias.py). Sem módulos do servidor. */
export type Medida = "espera" | "episodios" | "leves" | "internados";
export type Dias = Record<Medida, (number | null)[]>;
export interface PorAno { anos: Record<string, number[]>; curso: { mes: string; agora: number[]; antes: number[] } | null }
export interface HospitalUrg { nome: string; regiao: string; lat: number | null; lon: number | null; cores: number[] }
export interface DadosUrgencias { fonte: string; atualizado: string; urls: Record<string, string>; cores: PorAno; tipos: PorAno; anoHospitais: string; hospitais: HospitalUrg[] }
export interface DadosDiarios { inicio: string; fim: string; atualizado: string; valores: Record<string, Dias> }

export const REGIOES_URG: [string, string][] = [["pt", "Continente"], ["norte", "Norte"], ["centro", "Centro"], ["lisboa", "Lisboa e Vale do Tejo"], ["alentejo", "Alentejo"], ["algarve", "Algarve"]];
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** «85 min» ou «1 h 25 min». */
export const minutos = (v: number) => (v < 60 ? `${Math.round(v)} min` : `${Math.floor(Math.round(v) / 60)} h ${String(Math.round(v) % 60).padStart(2, "0")}`);
export const MEDIDAS_URG: { id: Medida; botao: string; titulo: string; nome: string; legenda: string; formatar: (v: number) => string; info: string }[] = [
  { id: "espera", botao: "Espera", titulo: "Tempo médio de espera nas urgências, por dia", nome: "Espera até ao médico", legenda: "Minutos entre a triagem e o médico, em média", formatar: minutos, info: "Tempo médio entre a triagem e a primeira observação por um médico, na rede de urgência hospitalar. É a média diária de todas as cores de triagem: as situações graves têm uma espera inferior e as situações ligeiras, superior." },
  { id: "episodios", botao: "Episódios", titulo: "Episódios de urgência, por dia", nome: "Episódios de urgência", legenda: "Episódios de urgência", formatar: n0, info: "Número estimado de episódios de urgência nos hospitais, em cada dia." },
  { id: "leves", botao: "Verdes e azuis", titulo: "Casos pouco urgentes nas urgências, por dia", nome: "Verdes, azuis e brancos", legenda: "Percentagem dos episódios com pulseira verde, azul ou branca", formatar: (v) => `${n1(v)} %`, info: "Percentagem dos episódios com prioridade verde, azul ou branca na triagem de Manchester." },
  { id: "internados", botao: "Internados", titulo: "Episódios que terminaram em internamento, por dia", nome: "Internamentos", legenda: "Percentagem dos episódios que terminaram em internamento", formatar: (v) => `${n1(v)} %`, info: "Percentagem dos episódios de urgência que terminou em internamento." },
];
/** As cores da triagem de Manchester, com o tempo-alvo até à observação pelo médico. */
export const CORES_URG = [
  { nome: "Vermelha", classe: "Emergente", alvo: "imediato", cor: "#c9282d" },
  { nome: "Laranja", classe: "Muito urgente", alvo: "10 minutos", cor: "#ec7f22" },
  { nome: "Amarela", classe: "Urgente", alvo: "60 minutos", cor: "#f2c230" },
  { nome: "Verde", classe: "Pouco urgente", alvo: "120 minutos", cor: "#3f9e57" },
  { nome: "Azul", classe: "Não urgente", alvo: "240 minutos", cor: "#2f6fc4" },
  { nome: "Branca", classe: "Não classificável", alvo: "", cor: "var(--urg-branca)" },
  { nome: "Sem triagem", classe: "Sem triagem de Manchester", alvo: "", cor: "var(--urg-sem)" },
];
export const TIPOS_URG = ["Geral", "Pediátrica", "Obstétrica", "Psiquiátrica"];
export const nomeUrg = (n: string) => n.replace(/,? (EPE|PPP)$/, "").replace(/^Unidade Local de Saúde/, "ULS").replace("ULS Castelo Branco", "ULS de Castelo Branco").replace("Vila Nova de Gaia", "Gaia");
