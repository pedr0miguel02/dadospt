import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { MapaEuropa } from "@/components/MapaEuropa";
import { Pagina } from "@/components/Pagina";
import { RankingEuropa } from "@/components/RankingEuropa";
import { RiquezaDesigualdade } from "@/components/RiquezaDesigualdade";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { dispersaoRiquezaDesigualdade, indicadoresEuropeus } from "@/lib/dados";
import { PAISES_UE } from "@/lib/paisesUE";
import { TEMAS } from "@/lib/temas";

import { cartaoEuropa } from "@/lib/cartoes/mundo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Portugal na Europa",
  description: "Portugal comparado com os outros Estados-membros da União Europeia, a média da UE e a Zona Euro, em indicadores harmonizados pelo Eurostat.",
  alternates: { canonical: "/europa" },
};

export default function Europa() {
  const cartao = cartaoEuropa();
  // Pela ordem em que a lista os mostra (temas e, em cada tema, ordem alfabética), para que o
  // indicador aberto por omissão seja o primeiro da lista.
  const ordemTema = new Map<string, number>(TEMAS.map((t, k) => [t.id, k]));
  const lista = [...indicadoresEuropeus()].sort((a, b) => (ordemTema.get(a.tema) ?? 99) - (ordemTema.get(b.tema) ?? 99));
  const dispersao = dispersaoRiquezaDesigualdade();
  return (
    <Pagina>
      <div className="pagina-europa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="europa-abertura">
          <header className="tema-cabeca">
            <IconeTema tema="europa" tamanho={56} classe="tema-icone" />
            <h1>Portugal na Europa</h1>
            <p className="tema-resumo">
              {lista.length} indicadores medidos com o mesmo método em todos os Estados-{"\u2060"}membros, sobretudo pelo Eurostat. Para cada
              indicador mostra-se o período mais recente com valores de quase todos os países; os que ainda não publicaram são
              indicados por baixo da ordenação.
            </p>
            <p className="perfil-comparar"><Link href="/europa/regioes">As nove regiões de Portugal entre as regiões da União Europeia</Link></p>
            <p className="perfil-comparar"><Link href="/mundo">Portugal no mundo: ao lado do Brasil, dos Estados Unidos, da China e de outros países</Link></p>
          </header>
          <MapaEuropa />
        </div>
        <section className="europa-paises" aria-labelledby="europa-paises-titulo">
          <TituloSeccao id="europa-paises-titulo">Os 27 Estados-{"\u2060"}membros</TituloSeccao>
          <ul>
            {PAISES_UE.map((p, k) => (
              <li key={p.codigo} className={p.codigo === "PT" ? "europa-paises-pt" : undefined}>
                <Link href={`/europa/${p.slug}`}>
                  <img src={ficheiroBandeira(p.codigo)!} width={larguraBandeira(p.codigo, 34)} height={34} alt="" loading="lazy" style={{ "--k": k } as React.CSSProperties} />
                  <span>{p.nome}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {lista.length > 0 && <RankingEuropa indicadores={lista} />}
        {dispersao && <RiquezaDesigualdade dados={dispersao} />}
      </div>
    </Pagina>
  );
}
