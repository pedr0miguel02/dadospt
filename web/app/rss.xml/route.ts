/**
 * Feed RSS das atualizações: os indicadores com valores novos, do mais recente para o mais antigo,
 * pela data em que a fonte os publicou (a mesma lista de "Atualizações recentes" da página
 * inicial, mais comprida). Gera-se em cada compilação do site, que acontece sempre que entram
 * dados novos. Sem contas nem emails: quem quiser, segue-o num leitor de RSS.
 */
import { paginaPorSlug, publicacoesRecentes } from "@/lib/dados";
import { casasPadrao, valorComUnidade } from "@/lib/formato";
import { dataCurta, periodoLongo } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";

export const dynamic = "force-static";

const xml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataRss = (dia: string) => new Date(`${dia}T12:00:00Z`).toUTCString();
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

export function GET(): Response {
  // Só os valores novos; as revisões de valores já publicados não são notícia para quem segue o RSS
  const lista = publicacoesRecentes(80).filter((p) => !p.revisto).slice(0, 60);
  const itens = lista.map((p) => {
    const ficheiro = paginaPorSlug(p.slug)?.ficheiro;
    const obs = ficheiro?.observacoes?.filter((o) => o.valor !== null).at(-1);
    const periodo = maiuscula(periodoLongo(p.periodo, p.freq));
    // As mesmas casas decimais e unidade das páginas dos indicadores
    const valor = obs && ficheiro ? valorComUnidade(obs.valor as number, ficheiro.unidade, casasPadrao(ficheiro.unidade, ficheiro.tipo_valor, ficheiro.casas)) : null;
    const ligacao = `${URL_SITE}/indicadores/${p.slug}`;
    const texto = [
      valor ? `${periodo}: ${valor}.` : `Novo valor de ${periodoLongo(p.periodo, p.freq)}.`,
      `Fonte: ${p.fonte}. No Lusómetro desde ${dataCurta(p.data)}.`,
    ].join(" ");
    return `    <item>
      <title>${xml(p.nome)}</title>
      <link>${xml(ligacao)}</link>
      <guid isPermaLink="false">${xml(`${ligacao}#${p.periodo}`)}</guid>
      <pubDate>${dataRss(p.data)}</pubDate>
      <description>${xml(texto)}</description>
    </item>`;
  });
  const corpo = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Lusómetro: atualizações</title>
    <link>${xml(URL_SITE)}</link>
    <atom:link href="${xml(`${URL_SITE}/rss.xml`)}" rel="self" type="application/rss+xml"/>
    <description>Os novos valores dos indicadores do Lusómetro, à medida que as fontes oficiais os publicam.</description>
    <language>pt-PT</language>
    ${lista[0] ? `<lastBuildDate>${dataRss(lista[0].data)}</lastBuildDate>` : ""}
${itens.join("\n")}
  </channel>
</rss>
`;
  return new Response(corpo, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
