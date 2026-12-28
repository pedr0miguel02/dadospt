/** As empresas do Estado: os tipos de data/temas/empresas-estado.json e as contas que o navegador também faz. */
export type CampoEmpresa = "trab" | "vn" | "pes" | "fse" | "cmv" | "ativo" | "cp" | "pas" | "cap" | "ebitda" | "ebit" | "rl" | "div";
export interface EmpresaEstado {
  id: string; curto: string; nome: string; setor: string; faz: string; nif: string | null; pct: number | null; acionista: string | null; epr: boolean | null;
  grupo: { nome: string; pct: number; acionista: string }[]; contas: "grupo" | "empresa"; v: Record<CampoEmpresa, (number | null)[]>; notas: string[];
  /** O último ano em que esteve na lista. */ ate?: number;
  /** O ano a partir do qual os valores deixam de ser comparáveis com os anteriores. */ quebra?: number;
  carteira?: { capital: number; valor: number; pct?: number }; financeira?: boolean;
}
export type GrupoSetor = "saude" | "transportes" | "outras" | "financeiras";
export interface ItemCarteira { nome: string; capital: number; titulos?: number; valor: number; pct?: number; epr?: boolean }
export interface DadosEmpresasEstado {
  atualizado: string; fonte: string; anos: number[]; setores: [string, string][]; empresas: EmpresaEstado[];
  evolucao: { anos: number[] } & Record<GrupoSetor, Record<"trab" | "vn" | "ebitda" | "rl", (number | null)[]>>;
  negativas: Record<string, number>;
  esforco: { anos: number[]; recebe: number[]; paga: number[]; indemnizacoes: number[]; emprestimos: number[]; capital: number[] };
  destino: { nome: string; ids: string[]; v: Record<string, [number, number, number]> }[];
  carteira: { data: string; total: number; grupos: { n: string; nome: string; itens: ItemCarteira[]; estado: number }[]; liquidacoes: { nome: string; valor: number; pct?: number }[] };
  relatorios: { anos: number[]; url: string }[]; intercalar: { ano: number; url: string; titulo: string };
}
/** O que cada bolha precisa de saber. */
export interface Bolha { id: string; curto: string; /** O nome completo, para a pesquisa. */ n: string; setor: string; v: Record<"rl" | "cp" | "vn" | "trab", (number | null)[]>; quebra?: number; /** As empresas que lhe pertencem: o nome e a percentagem. */ g?: [string, number][] }
export type MedidaBolha = keyof Bolha["v"];
export const MEDIDAS: { id: MedidaBolha; nome: string; frase: string }[] = [
  { id: "rl", nome: "Resultado líquido", frase: "resultado líquido" }, { id: "cp", nome: "Capital próprio", frase: "capital próprio" }, { id: "vn", nome: "Volume de negócios", frase: "volume de negócios" }, { id: "trab", nome: "Trabalhadores", frase: "trabalhadores" },
];
/** O texto que cabe dentro da bolha das maiores. */
export const SIGLAS: Record<string, string> = { "caixa-geral-de-depositos": "CGD", tap: "TAP", cp: "CP", "infraestruturas-de-portugal": "IP", "aguas-de-portugal": "AdP", rtp: "RTP", "metropolitano-de-lisboa": "Metro", "uls-coimbra": "Coimbra", "uls-sao-jose": "S. José", "uls-sao-joao": "S. João", "uls-santa-maria": "S. Maria", "uls-algarve": "Algarve" };
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\u00a0| /g, "\u00a0");
export const pct = (v: number, c = 1) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 0, maximumFractionDigits: c })}\u00a0%`;
/** O logaritmo dos dois lados do zero: cada marca do eixo vale dez vezes a anterior. */
export const escala = (v: number, base: number) => Math.sign(v) * Math.log10(1 + Math.abs(v) / base);
const MINUSCULAS = ["de", "da", "do", "das", "dos", "e"], SIGLAS_NOMES = ["adp", "ii", "sa", "ace"];
/** Os nomes em maiúsculas da lista da fonte, escritos com maiúsculas só nas iniciais e nas siglas. */
export const bonito = (t: string) => {
  const m = (s: string) => (s === s.toUpperCase() && s.length > 6 ? s.toLowerCase().replace(/\p{L}+/gu, (x) => (MINUSCULAS.includes(x) ? x : SIGLAS_NOMES.includes(x) ? x.toUpperCase() : `${x[0].toUpperCase()}${x.slice(1)}`)) : s);
  return t.replace(/^A\.D\.A\.M\./, "ADAM").split(/\s+[-–]\s+/).map(m).join(" – ");
};
