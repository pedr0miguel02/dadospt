import type { MetadataRoute } from "next";

import { URL_SITE } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  // Pré-visualizações da Vercel não devem ser indexadas: só produção.
  const producao = process.env.VERCEL_ENV === undefined || process.env.VERCEL_ENV === "production";
  return {
    // Os pedidos ao INE pelo site (/fonte/ine, /api) não são páginas: os robôs não os fazem, para não
    // gastarem os limites da Vercel nem sobrecarregarem o INE.
    rules: producao ? { userAgent: "*", allow: "/", disallow: ["/fonte/", "/api/"] } : { userAgent: "*", disallow: "/" },
    sitemap: `${URL_SITE}/sitemap.xml`,
  };
}
