/** Museus, espetáculos, livros e despesa das câmaras em cultura: tipos e nomes (servem no navegador). */
type S = (number | null)[];
interface Museu { museus: number; visitantes: number; escolas: number; estrangeiros: number }
interface Espetaculos { sessoes: S; bilhetes: S; espectadores: S; receitas: S }
export interface DadosCultura {
  atualizado: string; fonte: string; ano: number;
  museus: { anos: number[]; museus: S; visitantes: S; escolas: S; estrangeiros: S; tipos: Record<string, Museu> };
  espetaculos: { anos: number[]; total: Espetaculos; modalidades: ({ id: string; nome: string } & Espetaculos)[] };
  despesa: { ano: number; dominios: Record<string, { total: number; partes: Record<string, number> }>; total: S; anos: number[] };
  livros: { anos: number[]; total: S; primeiras: S; originais: S; traduzidos: S; temas: Record<string, number>; linguas: Record<string, number> };
  jornais: { anos: number[]; jornais: S; revistas: S };
  zoo: { anos: number[]; zoologicos: S; botanicos: S; aquarios: S };
  emprego: { anos: number[]; milhares: S };
  /** Museus, visitantes, espectadores, preço médio do bilhete, recintos, despesa por habitante, despesa, monumentos nacionais e bens classificados. */
  concelhos: Record<string, (number | null)[]>;
  pais: Record<string, number>;
}
export const TIPOS_MUSEU: Record<string, string> = { arte: "Arte", historia: "História", territorio: "Território", mistos: "Mistos", especializados: "Especializados", ciencia: "Ciência e técnica", arqueologia: "Arqueologia", outros: "Outros", natureza: "História natural", etnografia: "Etnografia" };
/** As modalidades juntam-se em seis grupos, para se distinguirem na plateia. */
export const PLATEIA: { id: string; nome: string; de: string[] }[] = [
  { id: "musica", nome: "Música", de: ["3"] }, { id: "teatro", nome: "Teatro", de: ["1"] }, { id: "varios", nome: "Variedades e multidisciplinares", de: ["7", "9"] }, { id: "danca", nome: "Dança, ópera e coros", de: ["2", "4", "5"] }, { id: "circo", nome: "Circo", de: ["8"] }, { id: "outros", nome: "Folclore e outros", de: ["6", "10"] },
];
export const TEMAS_LIVRO: Record<string, string> = { "1": "Arte, lazer e desporto", "2": "Medicina, tecnologia e ciências aplicadas", "3": "Ciências sociais", "4": "Informação e organizações", "5": "Filosofia e psicologia", "6": "História, geografia e biografias", "7": "Literatura e línguas", "8": "Matemática e ciências naturais", "9": "Religião" };
export const DOMINIOS: Record<string, { nome: string; cor: string; partes: Record<string, string> }> = {
  espetaculo: { nome: "Espetáculos", cor: "#0b2f8a", partes: { "1": "Música", "2": "Dança", "3": "Teatro", "4": "Várias modalidades", "5": "Ensino das artes do espetáculo", "6": "Recintos de espetáculo", "7": "Outras atividades" } },
  interdisciplinares: { nome: "Interdisciplinares", cor: "#1764f2", partes: { "1": "Apoio a entidades culturais e criativas", "2": "Administração", "3": "Outras atividades" } },
  patrimonio: { nome: "Património", cor: "#0e9384", partes: { "1": "Museus", "2": "Monumentos e centros históricos", "3": "Sítios arqueológicos", "4": "Património imaterial", "5": "Outras atividades" } },
  bibliotecas: { nome: "Livros e arquivos", cor: "#8f5d00", partes: { "1": "Bibliotecas", "2": "Arquivos", "3": "Outras atividades" } },
};
