/** Que país preside ao Conselho da União em cada semestre: Decisão (UE) 2016/1316 do Conselho, que fixa a ordem até ao fim de 2030. */
const ORDEM: [string, string, string][] = [
  ["2026-07-01", "IE", "a Irlanda"], ["2027-01-01", "LT", "a Lituânia"], ["2027-07-01", "EL", "a Grécia"], ["2028-01-01", "IT", "a Itália"], ["2028-07-01", "LV", "a Letónia"],
  ["2029-01-01", "LU", "o Luxemburgo"], ["2029-07-01", "NL", "os Países Baixos"], ["2030-01-01", "SK", "a Eslováquia"], ["2030-07-01", "MT", "Malta"],
];
export interface Presidencia { codigo: string; nome: string; /** «31 de dezembro» */ ate: string; /** Com o artigo: «a Lituânia». */ seguinte: string | null }
/** `hoje` no formato AAAA-MM-DD. Depois de 2030 não há ordem fixada: não se mostra nada. */
export function presidenciaDoConselho(hoje: string): Presidencia | null {
  const k = ORDEM.findLastIndex(([d]) => d <= hoje);
  if (k < 0 || hoje >= "2031-01-01") return null;
  const [d, codigo, nome] = ORDEM[k];
  return { codigo, nome: nome.replace(/^(a|o|os) /, ""), ate: d.slice(5, 7) === "07" ? "31 de dezembro" : "30 de junho", seguinte: ORDEM[k + 1]?.[2] ?? null };
}
