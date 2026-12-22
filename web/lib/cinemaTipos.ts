/** O que a página do cinema manda para o navegador. */
type Serie = (number | null)[];
export interface DadosCinema {
  longo: { anos: number[]; recintos: Serie; ecras: Serie; sessoes: Serie; espectadores: Serie; receitas: Serie };
  origem: { anos: number[]; partes: string[]; sessoes: Record<string, Serie>; espectadores: Record<string, Serie>; receitas: Record<string, Serie> };
  regioes: { anos: number[]; nomes: Record<string, string>; recintos: Record<string, Serie>; ecras: Record<string, Serie>; sessoes: Record<string, Serie>; espectadores: Record<string, Serie>; receitas: Record<string, Serie>; ocupacao: Record<string, Serie>; porHabitante: Record<string, Serie> };
  meses: { meses: string[]; regioes: Record<string, Serie> };
}
/** De onde vêm os filmes. Portugal sai de dentro da União Europeia, onde o INE o conta. */
export const ORIGENS: { id: string; nome: string; curto: string; cor: string; tinta: string }[] = [
  { id: "US", nome: "Estados Unidos", curto: "EUA", cor: "#2443b5", tinta: "#fff" },
  { id: "C2", nome: "Coproduções da Europa com os Estados Unidos", curto: "Europa e EUA", cor: "#6d8ce0", tinta: "#0d1530" },
  { id: "C3", nome: "Outras coproduções", curto: "Outras coproduções", cor: "#8f98a6", tinta: "#10141a" },
  { id: "C1", nome: "Coproduções europeias", curto: "Coproduções europeias", cor: "#1a9e77", tinta: "#06231a" },
  { id: "PT", nome: "Portugal", curto: "Portugal", cor: "#d8322f", tinta: "#fff" },
  { id: "UE", nome: "Resto da União Europeia", curto: "Resto da UE", cor: "#e0a13a", tinta: "#241700" },
  { id: "1OP", nome: "Outros países da Europa", curto: "Resto da Europa", cor: "#b06bc0", tinta: "#1e0a24" },
  { id: "TOP", nome: "Outros países", curto: "Outros", cor: "#c7ccd1", tinta: "#15191d" },
];
export const parteDe = (s: Record<string, Serie>, id: string, k: number): number => (id === "UE" ? (s["2"]?.[k] ?? 0) - (s.PT?.[k] ?? 0) : s[id]?.[k] ?? 0);
