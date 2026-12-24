import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { ExplorarTerritorio } from "@/components/ExplorarTerritorio";
import { Pagina } from "@/components/Pagina";
import { indicadoresTerritorio } from "@/lib/territorio";

import { cartaoRegioes } from "@/lib/cartoes/territorio";
import { regioesNuts3 } from "@/lib/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
import { regioesComPagina } from "@/lib/grupos";
import "@/components/territorio/territorio.css";
export const metadata: Metadata = {
  title: "Regiões",
  description: "As regiões NUTS II e as sub-regiões NUTS III de Portugal em números: indicadores oficiais do INE por região, num mapa.",
  alternates: { canonical: "/regioes" },
};

export default async function Regioes() {
  const cartao = cartaoRegioes(new Map((await regioesNuts3()).map((r) => [r.codigo, r.nome])));
  const lista = indicadoresTerritorio("regioes");
  const regioes = await regioesComPagina();
  return (
    <Pagina>
      <div className="pagina-europa pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="superficie" tamanho={72} classe="tema-icone" />
          <h1>Regiões</h1>
          <p className="tema-resumo">
            {lista.length} indicadores que o INE publica por região NUTS II ou por sub-região NUTS III, as divisões usadas nas
            estatísticas regionais da União Europeia. Escolha um indicador para ver o mapa.
          </p>
          <p className="perfil-comparar"><Link href="/regioes/comparar">Comparar duas regiões lado a lado</Link></p>
        </header>
        <ExplorarTerritorio tipo="regioes" indicadores={lista} />
        <section className="tg-seccao" aria-labelledby="lista-regioes">
          <h2 id="lista-regioes" className="tg-todos">A página de cada região</h2>
          <ul className="rg-lista">
            {regioes.filter((r) => r.nivel === "nuts2").map((r) => (
              <li key={r.slug}>
                <Link href={`/regioes/${r.slug}`} className="rg-mae">{r.nome}</Link>
                <span className="rg-quantos">{r.concelhos.length} concelhos</span>
                {r.partes.length > 0 && <ul>{r.partes.map((p) => <li key={p.slug}><Link href={`/regioes/${p.slug}`}>{p.nome}</Link></li>)}</ul>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Pagina>
  );
}
