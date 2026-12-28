/**
 * Quanto tempo depois de o INE atualizar um indicador vale a pena voltar a perguntar, nas listas com dezenas de indicadores.
 * Um indicador anual atualizado há dois meses não vai ter um ano novo: a cópia guardada, que é revista todos os dias, chega.
 * A página do próprio indicador pergunta sempre.
 */
const DIAS: Record<string, number> = { Mensal: 20, "Mensal acumulado": 20, Trimestral: 70, Semestral: 150, Anual: 300, Bienal: 600, Trienal: 900, Quinquenal: 1500, Decenal: 3000 };

export function podeTerValorNovo(meta: { periodicidade: string; atualizado: string | null }, agora = Date.now()): boolean {
  const dias = DIAS[meta.periodicidade], quando = meta.atualizado && /^\d{4}-\d{2}-\d{2}/.test(meta.atualizado) ? Date.parse(meta.atualizado.slice(0, 10)) : NaN;
  return !dias || Number.isNaN(quando) || agora - quando >= dias * 864e5;
}
