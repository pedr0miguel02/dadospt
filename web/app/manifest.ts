import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** O manifesto da aplicação: o nome e o símbolo do site quando se junta ao ecrã principal do telemóvel. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lusómetro: Portugal em dados oficiais",
    short_name: "Lusómetro",
    description: "Indicadores oficiais sobre Portugal, tal como as fontes os publicam.",
    lang: "pt-PT",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-mascara-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
