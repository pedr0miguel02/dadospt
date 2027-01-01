/** Os tipos de «Contratos à lupa» (data/contratos/lupa*.json, pipeline/contratos_lupa.py), sem ficheiros: servem no navegador. */
import type { SinaisFicha } from "./sinaisTipos";

export type Par = [number, number];
export interface Quem { nif: string | null; nome: string }
export type Tipo = "bens" | "obras";
export interface AnoLupa {
  ano: number;
  n: number;
  /** a: ajuste direto, c: consulta prévia, p: concursos, q: acordos-quadro, o: outros → [contratos, valor]. */
  grupos: Record<string, Par>;
  limites: Record<Tipo, number[]>;
  /** Os ajustes diretos celebrados desde 1 de outubro de 2026, com os limites novos. */
  limites_nova?: Record<Tipo, number[]>;
  razoes: Record<string, Par>;
  /** Concursos com 1, 2, … 9 e 10 ou mais concorrentes. */
  concorrentes: number[];
  concursos: number;
  dias: number[];
  atrasos: number[];
  atraso_mediano: number | null;
  /** Consultas prévias com 1, 2, … 9 e 10 ou mais respostas; publicados fora do prazo e depois de terminados: [quantos, de quantos]. */
  respostas: number[]; tarde: Par; fim: Par;
  cpv: Record<string, Par>;
  fecho: { igual: number; menos: number; mais: number; fora: number; contratado: number; efetivo: number };
  /** Nos anos anteriores aos três da análise diária, o último dia do ficheiro de onde vieram as contas. */
  ate?: string;
  fluxos: (Quem & { valor: number; empresas: (Quem & { valor: number })[]; outras: number })[];
}
/** Nos casos que passam um limite da lei fica só a entidade, que é quem decide: o nome da empresa está no contrato. */
export interface ParLupa { entidade: Quem; n: number; valor: number; de: string; ate: string; ids: string[] }
export interface Repetido { entidade: Quem; dia: string; valor: number; acumulado: number; limite: number; consulta: boolean; id: string; objeto: string }
export interface Seguido { entidade: Quem; valor: number; limite: number; contratos: [string, number, string, string][] }
export interface Acima { entidade: Quem; contratado: number; efetivo: number; dia: string; id: string; objeto: string; causa: string; obra: boolean }
export interface Lupa {
  fonte: string; url: string; atualizado: string; publicados_ate: string | null;
  /** Até que dia estão contadas as entidades e as empresas com mais valor de cada ano (`fluxos`): pode ser depois de `publicados_ate`. */
  fluxos_ate?: string;
  anos: AnoLupa[];
  janela: {
    ano: number; de: string; pares: ParLupa[];
    repetidos: { n: number; de: number; valor: number; entidades: (Quem & { n: number; de: number })[]; lista: Repetido[] };
    seguidos: { n: number; lista: Seguido[] };
    acima: Acima[];
    so_um: (Quem & { um: number; concursos: number })[];
  };
}
/** [ano, contratos, valor] */
export type AnoFicha = [number, number, number];
/** [NIF ou null, nome, vezes que concorreram juntas, ganhas por esta, ganhas pela outra] */
export type Concorrente = [string | null, string, number, number, number];
/** Nas câmaras: a: [ano, contratos, valor, valor por ajuste direto] e p: [data da eleição, sigla, nome, cor, cor no tema escuro] da lista que a venceu. */
export interface Governo { ate?: string; a: [number, number, number, number][]; p: [string, string, string, string, string][] }
/** Uma entidade nos últimos três anos (as chaves são curtas para o ficheiro ser leve; ver o pipeline). */
export interface FichaEntidade {
  /** Nas câmaras municipais, a lista de todos os contratos delas, na página do concelho. */
  h?: string;
  /** Os sinais de alerta (lib/sinais.ts) e, nas câmaras, quem a presidia. */
  sn?: SinaisFicha; gov?: Governo;
  /** Os contratos de cada ano desde 2012 (nas câmaras, estão em «gov»). */
  hi?: AnoFicha[];
  n: string; t: Par; g: Record<string, Par>; c: Par; l: Par; r: number; s: number; d: number | null; f: Par; v: number;
  a: [number, number, number, number, number][]; e: [string, string | null, number, number][];
  /** As empresas que mais receberam em todos os procedimentos (e: só por ajuste direto e consulta prévia) e quantas foram ao todo. */
  p: [string, string | null, number, number, string][]; q: number;
}
export interface FichaEmpresa { hi?: AnoFicha[]; n: string; t: Par; g: Record<string, Par>; q: number; /** A divisão do CPV em que mais recebeu. */ x: string; a: [number, number, number][]; e: [string, string | null, number, number][] }

/** A ficha de uma entidade pública ou de uma empresa, em /contratos/entidades. */
export const urlFicha = (chave: string, empresa = false) => `/contratos/entidades?nif=${encodeURIComponent(chave)}${empresa ? "&empresa=1" : ""}`;
export const urlBase = (id: string) => `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${encodeURIComponent(id)}`;

export const GRUPOS: { chave: string; nome: string; cor: number }[] = [
  { chave: "a", nome: "Ajuste direto", cor: 3 },
  { chave: "c", nome: "Consulta prévia", cor: 5 },
  { chave: "p", nome: "Concurso", cor: 2 },
  { chave: "q", nome: "Acordo-quadro", cor: 4 },
  { chave: "o", nome: "Outros", cor: 0 },
];
export const RAZOES: Record<string, { nome: string; texto: string; cor: number }> = {
  valor: { nome: "Valor baixo", texto: "o preço é inferior ao limite legal (artigos 19.º, 20.º e 21.º do CCP)", cor: 1 },
  urgencia: { nome: "Urgência imperiosa", texto: "acontecimentos imprevisíveis (artigo 24.º, n.º 1, alínea c)", cor: 3 },
  exclusivo: { nome: "Fornecedor único", texto: "obra de arte ou espetáculo, razões técnicas ou direitos exclusivos (artigo 24.º, n.º 1, alínea e)", cor: 2 },
  continuidade: { nome: "Casos previstos na lei", texto: "repetição ou continuidade com o mesmo fornecedor e outros casos específicos das obras, dos bens e dos serviços (artigos 25.º a 27.º)", cor: 4 },
  deserto: { nome: "Concurso sem propostas", texto: "o concurso não teve concorrentes ou todas as propostas foram excluídas (artigo 24.º, n.º 1, alíneas a e b)", cor: 5 },
  outros: { nome: "Outras razões", texto: "outros artigos e regimes especiais", cor: 6 },
  sem: { nome: "Sem indicação", texto: "a entidade não registou o artigo", cor: 0 },
};
/** As divisões do vocabulário comum da contratação pública (CPV), com nomes curtos. */
export const DIVISOES: Record<string, string> = {
  "03": "Produtos agrícolas e da pesca", "09": "Combustíveis e eletricidade", "14": "Minerais e metais", "15": "Alimentos e bebidas", "16": "Máquinas agrícolas",
  "18": "Vestuário e calçado", "19": "Têxteis, couro e plástico", "22": "Livros e impressos", "24": "Produtos químicos", "30": "Computadores e escritório",
  "31": "Material elétrico", "32": "Telecomunicações e som", "33": "Medicamentos e material médico", "34": "Veículos e transporte", "35": "Segurança, bombeiros e defesa",
  "37": "Desporto, música e jogos", "38": "Laboratório e precisão", "39": "Mobiliário e limpeza", "41": "Água", "42": "Máquinas industriais", "43": "Máquinas de construção",
  "44": "Materiais de construção", "45": "Obras", "48": "Programas informáticos", "50": "Reparação e manutenção", "51": "Instalação de equipamento", "55": "Refeições e alojamento",
  "60": "Transporte de pessoas e carga", "63": "Viagens e apoio ao transporte", "64": "Correio e comunicações", "65": "Água, luz e gás", "66": "Bancos e seguros",
  "70": "Imobiliário", "71": "Arquitetura e engenharia", "72": "Serviços informáticos", "73": "Investigação", "75": "Administração e defesa", "76": "Petróleo e gás",
  "77": "Jardins e florestas", "79": "Consultoria, segurança e outros serviços", "80": "Ensino e formação", "85": "Saúde e apoio social", "90": "Lixo, esgotos e limpeza",
  "92": "Cultura, lazer e desporto", "98": "Outros serviços",
};

/** A rede: entidades [nif, nome, contratos, valor, empresas], empresas [nif, nome, contratos, valor, entidades, CPV] e ligações [entidade, empresa, contratos, valor]. */
export interface ModoRede {
  e: [string | null, string, number, number, number][];
  m: [string | null, string, number, number, number, string][];
  l: [number, number, number, number][];
  total: { entidades: number; empresas: number; pares: number; valor: number; milhao: number; uma_so: number; cem: number; mais: [string | null, string, number, number][] };
}
export interface Rede { de: string; ate: string; todos: ModoRede; sem: ModoRede; atualizado: string }
/** O que as empresas vendem, em grupos de divisões do CPV (a cor na rede). */
export const RAMOS: { nome: string; cor: number; cpv: string[] }[] = [
  { nome: "Saúde", cor: 2, cpv: ["33", "85"] },
  { nome: "Obras e projetos", cor: 3, cpv: ["43", "44", "45", "71"] },
  { nome: "Energia e combustíveis", cor: 5, cpv: ["09", "65", "76"] },
  { nome: "Informática e comunicações", cor: 1, cpv: ["30", "32", "48", "64", "72"] },
  { nome: "Transportes e veículos", cor: 4, cpv: ["34", "60", "63"] },
  { nome: "Limpeza, refeições e outros serviços", cor: 6, cpv: ["15", "50", "55", "66", "75", "77", "79", "80", "90", "92", "98"] },
];
export const ramoDe = (cpv: string | undefined) => RAMOS.find((r) => cpv && r.cpv.includes(cpv))?.cor ?? 0;

/** Em quantas partes se dividem as fichas, para o navegador só pedir a que precisa. */
export const FATIAS = { e: 20, m: 40 } as const;
export const fatiaDe = (chave: string, n: number) => { let h = 0; for (const c of chave) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % n; };
