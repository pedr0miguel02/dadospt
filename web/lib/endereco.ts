/**
 * Guarda no endereço da página o que está escolhido (para se poder partilhar a ligação), no máximo uma vez em cada
 * 700 milésimos de segundo. O Safari lança um erro quando uma página muda o endereço mais de 100 vezes em poucos
 * segundos, o que acontece ao arrastar o dedo num gráfico, e o Next.js deixava de mostrar a página. Usar sempre esta
 * função em vez de `history.replaceState`.
 */
const INTERVALO = 700;
let ultima = -Infinity, espera: ReturnType<typeof setTimeout> | undefined, pendente: { url: string; caminho: string } | null = null;

function escrever(): void {
  espera = undefined;
  const p = pendente; pendente = null;
  // Se entretanto se abriu outra página, o estado da anterior já não interessa
  if (!p || location.pathname !== p.caminho || p.url === location.href) return;
  ultima = Date.now();
  try { history.replaceState(null, "", p.url); } catch { /* o navegador recusou: a página continua, só o endereço fica por atualizar */ }
}

export function guardarEndereco(url: string | URL): void {
  pendente = { url: new URL(url, location.href).href, caminho: location.pathname };
  if (espera !== undefined) return;
  const falta = ultima + INTERVALO - Date.now();
  if (falta <= 0) escrever(); else espera = setTimeout(escrever, falta);
}

/** O endereço atual, com a última mudança já incluída mesmo que ainda não esteja escrita. */
export const enderecoAtual = (): URL => new URL(pendente && pendente.caminho === location.pathname ? pendente.url : location.href);
