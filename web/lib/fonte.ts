/**
 * A página do indicador na fonte, para as ligações: nunca o endereço de onde o site lê os dados
 * (no INE, esse endereço descarrega um ficheiro JSON).
 */
export function paginaDaFonte(f: { url: string | null; urlValor?: string | null }): string | null {
  const dados = (u: string) => /json_indicador|\/api\/|\.json(\?|$)|format=json/i.test(u);
  if (f.url && !dados(f.url)) return f.url;
  if (f.urlValor && !dados(f.urlValor)) return f.urlValor;
  return null;
}

