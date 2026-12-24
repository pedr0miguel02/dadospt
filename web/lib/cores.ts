/**
 * Cor de cada entidade nos gráficos. A cor segue a entidade, nunca a ordem:
 * Espanha é sempre a mesma cor, em qualquer gráfico. Paleta validada para
 * daltonismo e contraste (claro e escuro); as médias europeias são tinta.
 */

export interface Estilo {
  cor: string;       // variável CSS
  traco?: string;    // stroke-dasharray
  espessura: number;
  ordem: number;     // desenho: maior por cima
}

const PAISES: Record<string, Estilo> = {
  pt: { cor: "var(--s-pt)", espessura: 4.25, ordem: 10 },
  es: { cor: "var(--s-es)", espessura: 2.6, ordem: 5 },
  eu27_2020: { cor: "var(--tinta)", traco: "6 4", espessura: 2.6, ordem: 6 },
  ea: { cor: "var(--tinta-2)", traco: "12 5", espessura: 2.4, ordem: 6 },
  ea20: { cor: "var(--tinta-2)", traco: "12 5", espessura: 2.4, ordem: 6 },
  ea21: { cor: "var(--tinta-2)", traco: "12 5", espessura: 2.4, ordem: 6 },
};

const REGIAO: Estilo = { cor: "var(--s-regiao)", espessura: 1.6, ordem: 2 };
const OUTRO: Estilo = { cor: "var(--tinta-3)", espessura: 1.6, ordem: 1 };

/** Código da entidade a partir do id da série (o sufixo das variantes). */
export function codigoEntidade(id: string): string {
  const partes = id.split(".");
  return partes[partes.length - 1];
}

/**
 * Cores para os outros países da UE que o leitor escolhe (até quatro de cada vez).
 * Cada país fica com a cor do lugar que ocupou quando foi escolhido, e não a muda
 * enquanto estiver ligado, mesmo que se tirem outros.
 */
export const CORES_ESCOLHA = ["var(--s-de)", "var(--s-fr)", "var(--s-el)", "var(--s-it)"];
export const MAX_ESCOLHA = CORES_ESCOLHA.length;

/** Países e médias que têm sempre o seu botão (os outros escolhem-se numa lista). */
export const FIXOS_EUROPA = new Set(["pt", "eu27_2020", "ea", "ea20", "ea21", "es"]);

// Cores das outras categorias (ex.: as outras despesas do Estado). A de Espanha fica para trás,
// porque Espanha tem quase sempre o seu botão no mesmo gráfico; o roxo fica no fim, por ser o
// mais parecido com o azul de Portugal. Ordem escolhida pela distância entre cores vizinhas,
// também para daltonismo.
// Castanho e oliva juntaram-se para os grupos com mais linhas (ex.: as sete origens do gás natural),
// para nenhuma linha repetir a cor de outra no mesmo gráfico.
const SLOTS = ["var(--s-de)", "var(--s-fr)", "var(--s-it)", "var(--s-el)", "var(--s-castanho)", "var(--s-oliva)", "var(--s-es)"];

/**
 * `idsGrupo` são as séries do grupo, pela ordem do catálogo; `lugar` é o lugar de cor de um país
 * escolhido pelo leitor. As cores das categorias saltam as que já têm dono no mesmo grupo (ex.: o
 * laranja de Espanha entre as origens do gás), para não haver duas linhas da mesma cor.
 */
export function estiloDe(id: string, principal = false, grupo?: string, idsGrupo: string[] = [], lugar?: number): Estilo {
  if (principal) return PAISES.pt;
  const c = codigoEntidade(id);
  if (grupo && /regi/i.test(grupo)) return REGIAO;
  if (PAISES[c]) return PAISES[c];
  if (lugar !== undefined) return { cor: CORES_ESCOLHA[lugar % MAX_ESCOLHA], espessura: 2.6, ordem: 5 };
  if (grupo && /europa/i.test(grupo)) return OUTRO;
  const ocupadas = new Set(idsGrupo.map(codigoEntidade).filter((x) => PAISES[x]).map((x) => PAISES[x].cor));
  const livres = SLOTS.filter((cor) => !ocupadas.has(cor));
  const k = idsGrupo.filter((x) => !PAISES[codigoEntidade(x)]).indexOf(id);
  if (k >= 0 && k < livres.length) return { cor: livres[k], espessura: 2.6, ordem: 5 };
  return OUTRO;
}

/** Linhas que aparecem logo ao abrir o gráfico (as médias da UE e da Zona Euro ficam desligadas). */
// "precos-correntes": no salário real, a linha sem descontar a inflação aparece logo ao lado.
// "tumores": nas causas de morte, as duas maiores causas aparecem juntas.
export const LIGADAS_POR_OMISSAO = new Set(["precos-correntes", "tumores"]);
/** Códigos da média da Zona Euro (para nomear a lista de países quando não há média da UE). */
export const MEDIAS_ZONA_EURO = new Set(["ea", "ea20", "ea21"]);
