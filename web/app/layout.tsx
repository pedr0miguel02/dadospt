import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import "@/components/baseDados/baseDados.css";

import { Estatisticas } from "@/components/Estatisticas";
import { AtualizarVersao } from "@/components/AtualizarVersao";
import type { Metadata, Viewport } from "next";

import { DicaToque } from "@/components/DicaToque";
import { Movimento } from "@/components/Movimento";
import { Cabecalho, Rodape } from "@/components/Moldura";
import { Intro, SCRIPT_INTRO } from "@/components/Intro";
import { SCRIPT_TEMA } from "@/components/TrocaTema";
import { ultimaRecolha } from "@/lib/dados";
import { totalIndicadores, totalPorTema } from "@/lib/contagem";
import { URL_SITE, X_CONTA } from "@/lib/site";
import { TEMAS } from "@/lib/temas";

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITE),
  title: { default: "Lusómetro: Portugal em dados oficiais", template: "%s | Lusómetro" },
  description:
    "Indicadores oficiais sobre Portugal, da economia à saúde, com dados do INE, do Banco de Portugal, do Eurostat e de outras entidades, tal como publicados.",
  openGraph: { type: "website", locale: "pt_PT", siteName: "Lusómetro" },
  twitter: { card: "summary_large_image", site: X_CONTA },
  verification: { google: "CCPQEf9oWVxcgy2fINfPRdqLinTl9vIwSHO89vo0spA" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef0ee" },
    { media: "(prefers-color-scheme: dark)", color: "#10151b" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  // Quantos indicadores tem cada tema: todos, como nas páginas dos temas (ver lib/contagem.ts)
  const porTema = totalPorTema();
  const temas = TEMAS.map((t) => ({ ...t, total: porTema[t.id] ?? 0 }));
  return (
    <html lang="pt-PT" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_INTRO }} />
        <link rel="alternate" type="application/rss+xml" title="Lusómetro: atualizações" href="/rss.xml" />
        <noscript>
          <style>{".rolo[data-rolar] .rolo-fita{transform:translateY(calc(-1em * var(--lh) * (var(--d) + 1)))}.rolo[data-rolar] .rolo-c{opacity:1}.marca-viva .marca *{animation:none!important}.marca-viva .marca{opacity:1!important}"}</style>
        </noscript>
      </head>
      <body>
        <Intro />
        <a href="#conteudo" className="saltar">Saltar para o conteúdo</a>
        <Cabecalho temas={temas} />
        <main id="conteudo" className="conteudo">{children}</main>
        <Rodape atualizado={ultimaRecolha()} total={totalIndicadores()} />
        {/* Estatísticas anónimas de visitas (Vercel Web Analytics): sem cookies, servidas pelo próprio domínio,
            sem contar quem se opõe (sinal Global Privacy Control ou o botão da política de privacidade). */}
        <Estatisticas />
        <AtualizarVersao />
        <DicaToque />
        <Movimento />
      </body>
    </html>
  );
}
