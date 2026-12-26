/** O nível de preços em cada país da Europa, por produto (data/temas/precos-europa.json, ver pipeline/precos_europa.py). Sem módulos do servidor. */
export interface DadosPrecos {
  anos: string[];
  /** Produto, país e ano: a média da União é 100. */
  produtos: Record<string, Record<string, (number | null)[]>>;
  /** Tudo o que as famílias compram, desde 1995. */
  conjunto: { anos: string[]; valores: Record<string, (number | null)[]> };
  fonte: string;
  url: string;
  atualizado: string;
}

export interface Produto { id: string; nome: string; /** «a carne», «os restaurantes e hotéis» */ frase: string; plural?: boolean }

export const GRUPOS_PRODUTOS: { nome: string; produtos: Produto[] }[] = [
  { nome: "Alimentação", produtos: [
    { id: "A0101", nome: "Todos os alimentos", frase: "os alimentos", plural: true },
    { id: "A01010101", nome: "Pão, arroz e massa", frase: "o pão, o arroz e a massa", plural: true },
    { id: "A01010102", nome: "Carne", frase: "a carne" },
    { id: "A01010103", nome: "Peixe e marisco", frase: "o peixe e o marisco", plural: true },
    { id: "A01010104", nome: "Leite, queijo e ovos", frase: "o leite, o queijo e os ovos", plural: true },
    { id: "A01010105", nome: "Azeite, óleos e manteiga", frase: "o azeite, os óleos e a manteiga", plural: true },
    { id: "A01010106", nome: "Fruta", frase: "a fruta" },
    { id: "A01010107", nome: "Legumes e batatas", frase: "os legumes e as batatas", plural: true },
    { id: "A01010108", nome: "Açúcar e doces", frase: "o açúcar e os doces", plural: true },
    { id: "A01010109", nome: "Refeições preparadas", frase: "as refeições preparadas", plural: true },
  ] },
  { nome: "Bebidas e tabaco", produtos: [
    { id: "A010102", nome: "Bebidas sem álcool", frase: "as bebidas sem álcool", plural: true },
    { id: "A010201", nome: "Bebidas alcoólicas", frase: "as bebidas alcoólicas", plural: true },
    { id: "A010203", nome: "Tabaco", frase: "o tabaco" },
  ] },
  { nome: "Habitação", produtos: [
    { id: "A0104", nome: "Habitação, água e energia", frase: "a habitação, a água e a energia", plural: true },
    { id: "A010405", nome: "Eletricidade e gás", frase: "a eletricidade e o gás", plural: true },
    { id: "A010501", nome: "Móveis e tapetes", frase: "os móveis e os tapetes", plural: true },
    { id: "A010503", nome: "Eletrodomésticos", frase: "os eletrodomésticos", plural: true },
  ] },
  { nome: "Vestuário e calçado", produtos: [
    { id: "A010301", nome: "Roupa", frase: "a roupa" },
    { id: "A010302", nome: "Calçado", frase: "o calçado" },
  ] },
  { nome: "Transportes", produtos: [
    { id: "A010701", nome: "Carros", frase: "os carros", plural: true },
    { id: "A010702", nome: "Combustíveis", frase: "os combustíveis", plural: true },
    { id: "A010703", nome: "Transportes de passageiros", frase: "os transportes de passageiros", plural: true },
  ] },
  { nome: "Restaurantes, lazer e comunicações", produtos: [
    { id: "A0111", nome: "Restaurantes e hotéis", frase: "os restaurantes e hotéis", plural: true },
    { id: "A0109", nome: "Desporto, lazer e cultura", frase: "o desporto, o lazer e a cultura", plural: true },
    { id: "A0108", nome: "Comunicações", frase: "as comunicações", plural: true },
    { id: "A010801", nome: "Telemóveis e computadores", frase: "os telemóveis e os computadores", plural: true },
  ] },
  { nome: "Serviços", produtos: [
    { id: "A0106", nome: "Saúde", frase: "a saúde" },
    { id: "A0110", nome: "Educação", frase: "a educação" },
    { id: "A0112", nome: "Outros bens e serviços", frase: "os outros bens e serviços", plural: true },
  ] },
];
export const PRODUTOS = GRUPOS_PRODUTOS.flatMap((g) => g.produtos);

export interface PaisPrecos { codigo: string; numerico: string; nome: string; em: string; de: string; ue: boolean }
