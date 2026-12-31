import "@fontsource-variable/google-sans-flex/rond.css";
import "./globals.css";
import "@/components/baseDados/baseDados.css";

import { Estatisticas } from "@/components/Estatisticas";
import { AncoraFirme } from "@/components/AncoraFirme";
import { AtualizarVersao } from "@/components/AtualizarVersao";
import type { Metadata, Viewport } from "next";

import { ConviteCafe } from "@/components/convite/ConviteCafe";
import { Dica } from "@/components/Dica";
import { Movimento } from "@/components/Movimento";
import { Cabecalho, Rodape } from "@/components/Moldura";
import { Intro, SCRIPT_INTRO } from "@/components/Intro";
import { SCRIPT_TEMA } from "@/components/TrocaTema";
import { SCRIPT_FICHEIROS } from "@/lib/recarregarFicheiro";
import { ultimaRecolha } from "@/lib/dados";
import { totalIndicadores } from "@/lib/contagem";
import { URL_SITE, X_CONTA } from "@/lib/site";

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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#070d16" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_FICHEIROS }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_INTRO }} />
        <link rel="alternate" type="application/rss+xml" title="Lusómetro: atualizações" href="/rss.xml" />
        <noscript>
          <style>{".rolo[data-rolar] .rolo-fita{transform:translateY(calc(-1em * var(--lh) * (var(--d) + 1)))}.rolo[data-rolar] .rolo-c{opacity:1}.marca-viva .marca *{animation:none!important}.marca-viva .marca{opacity:1!important}"}</style>
        </noscript>
      </head>
      <body>
        <Intro />
        <a href="#conteudo" className="saltar">Saltar para o conteúdo</a>
        <Cabecalho />
        <main id="conteudo" className="conteudo">{children}</main>
        <Rodape atualizado={ultimaRecolha()} total={totalIndicadores()} />
        {/* Estatísticas anónimas de visitas (Vercel Web Analytics): sem cookies, servidas pelo próprio domínio,
            sem contar quem se opõe (sinal Global Privacy Control ou o botão da política de privacidade). */}
        <Estatisticas />
        <AtualizarVersao />
        <Dica />
        <ConviteCafe />
        <Movimento />
        <AncoraFirme />
      </body>
    </html>
  );
}
