/** Os cursos superiores do InfoCursos (data/temas/cursos.json, ver pipeline/cursos.py). Sem módulos do servidor. */
export interface Curso {
  id: string; nome: string; grau: "T" | "L" | "I" | "M"; area: number; distrito: number;
  /** Por ano: nota média de entrada, percentil e colocados pelo concurso nacional. */
  notas?: ([number, number | null, number | null] | null)[];
  via?: (number | null)[]; depois?: (number | null)[]; finais?: (number | null)[]; sexo?: (number | null)[]; origem?: (number | null)[]; idades?: (number | null)[]; fim?: (number | null)[];
  desemprego?: [number, number]; inscritos?: (number | null)[];
}
/** Nome do estabelecimento, da unidade orgânica, se é público e se é universitário. */
export type Escola = [string, string, 0 | 1, 0 | 1];
export interface DadosCursos {
  edicao: string; fonte: string; url: string; atualizado: string; anos: number[]; letivo: string; letivos: string[];
  areas: string[]; distritos: string[]; escolas: Record<string, Escola>; cursos: Curso[];
}
/** Um ponto do desenho: um curso com nota de entrada. */
export interface PontoCurso {
  id: string; nome: string; escola: string; area: number; distrito: number; grau: Curso["grau"];
  notas: (number | null)[]; ficou: number | null; saiu: number | null; tempo: number | null; desemprego: number | null; mulheres: number | null; fora: number | null; inscritos: number;
}
/** Um curso na lista da procura: id, nome, escola e grau. */
export type LinhaProcura = [string, string, string, Curso["grau"]];

export const NOME_GRAU: Record<Curso["grau"], string> = { T: "Curso técnico superior profissional", L: "Licenciatura", I: "Mestrado integrado", M: "Mestrado" };
export const VIAS = ["Primeira opção no concurso nacional", "Segunda opção", "Concurso da própria escola", "Outras opções do concurso nacional", "Mudança de curso ou de escola", "Provas para maiores de 23 anos", "Outros concursos e regimes"];
export const DEPOIS: { nome: string; cor: string }[] = [
  { nome: "Já tinham acabado o curso", cor: "#0b7a5b" }, { nome: "Continuavam no mesmo curso", cor: "#2442b8" }, { nome: "Tinham mudado de curso, na mesma escola", cor: "#7d9be8" },
  { nome: "Tinham mudado de escola", cor: "#d99a1c" }, { nome: "Não estavam no ensino superior em Portugal", cor: "#b43a2a" },
];
export const IDADES = ["18 ou menos", "19", "20", "21", "22", "23", "24", "25 a 27", "28 a 30", "31 a 39", "40 ou mais"];
export const chaveNome = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
export const idEscola = (id: string) => id.split("-").slice(0, 2).join("-");
/** O nome de uma escola numa linha: a unidade só entra quando acrescenta alguma coisa. */
export const nomeEscola = (e: Escola) => (e[1] && e[1] !== e[0] && !e[0].includes(e[1]) ? `${e[1].replace(/^(Universidade|Instituto Politécnico) (de|da|do|dos) .+? [-–] /, "")}, ${e[0]}` : e[0]);
