/**
 * Feed RSS de um só indicador (/rss/<indicador>.xml): os últimos valores publicados, um por
 * período, do mais recente para o mais antigo, com a data em que o Lusómetro os viu pela
 * primeira vez na fonte. Para quem quer seguir só a inflação, só o desemprego, etc.
 */
import { paginaPorSlug, paginas } from "@/lib/dados";
import { casasPadrao, valorComUnidade } from "@/lib/formato";
import { dataCurta, periodoLongo } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";
import { minuscula, nomeEmPortugal } from "@/lib/texto";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return paginas().map((p) => ({ ficheiro: `${p.slug}.xml` }));
}

const xml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
const dataRss = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toUTCString();

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const { ficheiro } = await params;
  const slug = ficheiro.replace(/\.xml$/, "");
  const p = paginaPorSlug(slug);
  if (!p) return new Response("Indicador não encontrado", { status: 404 });
  const f = p.ficheiro;
  const casas = casasPadrao(f.unidade, f.tipo_valor, f.casas);
  const ligacao = `${URL_SITE}/indicadores/${slug}`;
  const obs = f.observacoes.filter((o) => o.valor !== null).slice(-24).reverse();
  const quando = (o: (typeof obs)[number]) =>
    (o as { visto_pela_1a_vez?: string | null }).visto_pela_1a_vez ?? f.datas.publicado_pela_fonte ?? f.datas.recolhido_em ?? null;
  const itens = obs.map((o) => {
    const periodo = maiuscula(periodoLongo(o.periodo, f.frequencia));
    const visto = quando(o);
    const texto = `${periodo}: ${valorComUnidade(o.valor as number, f.unidade, casas)}${o.provisorio ? " (provisório)" : ""}. Fonte: ${f.fonte.entidade}${visto ? `, visto pela primeira vez a ${dataCurta(visto.slice(0, 10))}` : ""}.`;
    return `    <item>
      <title>${xml(`${f.nome}: ${periodo}`)}</title>
      <link>${xml(ligacao)}</link>
      <guid isPermaLink="false">${xml(`${ligacao}#${o.periodo}`)}</guid>
      ${visto ? `<pubDate>${dataRss(visto)}</pubDate>` : ""}
      <description>${xml(texto)}</description>
    </item>`;
  });
  const corpo = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(`Lusómetro: ${f.nome}`)}</title>
    <link>${xml(ligacao)}</link>
    <atom:link href="${xml(`${URL_SITE}/rss/${slug}.xml`)}" rel="self" type="application/rss+xml"/>
    <description>${xml(`Os novos valores de ${minuscula(nomeEmPortugal(f.nome, f.id))}, à medida que a fonte (${f.fonte.entidade}) os publica.`)}</description>
    <language>pt-PT</language>
${itens.join("\n")}
  </channel>
</rss>
`;
  return new Response(corpo, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
