import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IrParaTerritorio } from "@/components/IrParaTerritorio";
import { MapaLugar } from "@/components/concelho/MapaLugar";
import { Pagina } from "@/components/Pagina";
import { PaginaGrupo } from "@/components/territorio/PaginaGrupo";
import { analiseEleicoes, analisePesos, analiseTerritorio, pesosDoDistrito } from "@/lib/analiseTerritorio";
import { MEDIDAS_DISTRITO } from "@/lib/perfis";
import { concelhos, DISTRITOS, valoresDoDistrito } from "@/lib/territorio";

import { cartaoDistrito } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const dynamicParams = false;

export function generateStaticParams() {
  return DISTRITOS.map((d) => ({ slug: d.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const d = DISTRITOS.find((x) => x.slug === slug);
  if (!d) return {};
  const regiao = d.codigo > "18";
  return {
    // «Distrito de Lisboa», para não ter o mesmo título que o concelho com o mesmo nome
    title: `${regiao ? d.nome : `Distrito ${deLugar(d.nome)}`} em números`,
    description: `Indicadores oficiais do INE para ${regiao ? "a" : "o distrito de"} ${d.nome}, comparados com os outros distritos e com o país, e os seus concelhos.`,
    alternates: { canonical: `/distritos/${slug}` },
  };
}

export default async function PaginaDistrito({ params }: Params) {
  const { slug } = await params;
  const d = DISTRITOS.find((x) => x.slug === slug);
  if (!d) notFound();
  const regiao = d.codigo > "18";
  const valores = valoresDoDistrito(d.codigo);
  const cartao = cartaoDistrito(d, valores);
  const seus = (await concelhos()).filter((c) => c.distrito === d.codigo);
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/distritos">Distritos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="perfil-abertura">
          <header className="tema-cabeca">
            <h1 data-nome={regiao ? undefined : `Distrito ${deLugar(d.nome)}`}>{d.nome}</h1>
            <p className="tema-resumo">
              {regiao ? "Região autónoma" : "Distrito"} com {seus.length} concelhos. {valores.length} indicadores do INE, cada um
              com o valor mais recente, a posição entre os distritos e regiões autónomas (1.º é o valor mais alto) e o valor do país.
            </p>
            <IrParaTerritorio
              rotulo="Outro distrito"
              tipo="distrito"
              valor={d.slug}
              opcoes={DISTRITOS.map((x) => ({ valor: x.slug, rotulo: x.nome, grupo: x.codigo > "18" ? "Regiões autónomas" : "Continente" }))}
            />
            <p className="perfil-comparar"><Link href={`/distritos/comparar?a=${d.slug}`}>Comparar com outro distrito ou região autónoma</Link></p>
          </header>
          <MapaLugar nome={d.nome} distrito={d.codigo} dentro={seus} legenda={`${seus.length} concelhos. Escolha um no mapa.`} />
        </div>
        <PaginaGrupo
          nome={d.nome}
          curto={regiao ? (d.codigo === "20" ? "Açores" : "Madeira") : d.nome}
          do={regiao ? `da ${d.nome}` : `do distrito ${deLugar(d.nome)}`}
          no={regiao ? `na ${d.nome}` : `no distrito ${deLugar(d.nome)}`}
          concelhos={seus}
          valores={valores}
          medidas={[]}
          entre="os distritos e regiões autónomas"
          distrito={d.codigo}
          pesos={pesosDoDistrito(valores)}
          analise={[
            ...analisePesos(valores),
            ...analiseTerritorio(valores, MEDIDAS_DISTRITO, { codigo: d.codigo, entre: (n) => `os ${n} distritos e regiões autónomas`, tipo: "distrito", concelhos: seus, dentro: regiao ? "Dentro da região" : "Dentro do distrito" }),
            ...analiseEleicoes(seus.map((c) => c.codigo), d.codigo, regiao ? "na região" : "no distrito"),
          ]}
        />
        <section className="perfil-vizinhos" aria-labelledby="concelhos-do-distrito">
          <h2 id="concelhos-do-distrito">Concelhos {regiao ? `da ${d.nome}` : `do distrito ${deLugar(d.nome)}`}</h2>
          <ul>
            {seus.map((c) => <li key={c.codigo}><Link href={`/concelhos/${c.slug}`}>{c.nome}</Link></li>)}
          </ul>
        </section>
        <p className="ranking-nota">
          Fonte: Instituto Nacional de Estatística (INE). Alguns valores por distrito são a soma dos valores que o INE publica
          para os concelhos, calculada pelo Lusómetro e conferida com o total do país; estão assinalados.
        </p>
      </div>
    </Pagina>
  );
}
