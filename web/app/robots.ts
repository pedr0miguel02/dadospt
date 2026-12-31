import type { MetadataRoute } from "next";

import { URL_SITE } from "@/lib/site";

export const dynamic = "force-static";

/** Quem mostra o cartão de uma ligação partilhada. Pode abrir qualquer endereço, também os que levam a escolha de quem partilhou. */
const PARTILHA = ["Twitterbot", "facebookexternalhit", "WhatsApp", "TelegramBot", "LinkedInBot", "Slackbot", "Discordbot", "redditbot", "Bluesky Cardyb"];
/** Recolhas em massa que não trazem ninguém ao site: ferramentas de análise de ligações e treino de modelos. */
const RECOLHA = [
  "AhrefsBot", "SemrushBot", "SERankingBacklinksBot", "MJ12bot", "DotBot", "DataForSeoBot", "BLEXBot", "Barkrowler",
  "GPTBot", "CCBot", "ClaudeBot", "Bytespider", "Amazonbot", "meta-externalagent", "meta-webindexer", "ShapBot",
];

export default function robots(): MetadataRoute.Robots {
  // Pré-visualizações da Vercel não devem ser indexadas: só produção.
  const producao = process.env.VERCEL_ENV === undefined || process.env.VERCEL_ENV === "production";
  // Os pedidos às fontes pelo site (/fonte, /api) não são páginas: os robôs não os fazem, para não gastarem os
  // limites da Vercel nem sobrecarregarem as fontes.
  const fontes = ["/fonte/", "/api/"];
  return {
    rules: producao
      ? [
          // Os endereços com «?» são a mesma página com outra escolha feita: são milhares de combinações e a página já está no mapa
          // do site sem elas. Os ícones, as imagens de partilha e os programas levam a versão depois do «?» e continuam abertos.
          { userAgent: "*", allow: ["/", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/_next/", "/*opengraph-image"], disallow: [...fontes, "/*?"] },
          { userAgent: PARTILHA, allow: "/", disallow: fontes },
          { userAgent: RECOLHA, disallow: "/" },
        ]
      : { userAgent: "*", disallow: "/" },
    sitemap: `${URL_SITE}/sitemap.xml`,
  };
}
