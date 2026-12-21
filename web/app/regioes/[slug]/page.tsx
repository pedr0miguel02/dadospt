/** Página de cada região: as nove NUTS II e as sub-regiões NUTS III da divisão de 2024. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IrParaTerritorio } from "@/components/IrParaTerritorio";
import { Localizador } from "@/components/Localizador";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { PaginaGrupo } from "@/components/territorio/PaginaGrupo";
import { analiseEleicoes, analiseTerritorio } from "@/lib/analiseTerritorio";
import { cartaoRegiao } from "@/lib/cartoes/territorio";
import { regioesComPagina, type RegiaoPagina } from "@/lib/grupos";
import { FORMAS_NUTS2_2024, FORMAS_NUTS3_2024 } from "@/lib/mapaNuts";
import { MEDIDAS, MEDIDAS_NUTS2 } from "@/lib/perfis";
import { nomeComprido } from "@/lib/texto";
import { valoresDaRegiao } from "@/lib/territorio";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await regioesComPagina()).map((r) => ({ slug: r.slug }));
}

type Params = { params: Promise<{ slug: string }> };

const FEMININAS = /^(Área|Beira|Beiras|Grande|Lezíria|Península|Região|Terras)/;
const PLURAIS = /^(Beiras|Terras)/;
/** «da Região de Leiria», «do Oeste», «das Beiras e Serra da Estrela», «de Viseu Dão Lafões». */
function artigo(nome: string): { de: string; em: string } {
  if (/^(Viseu|Terras)/.test(nome)) return { de: `de ${nome}`, em: `em ${nome}` };
  const [f, p] = [FEMININAS.test(nome), PLURAIS.test(nome)];
  return { de: `d${f ? "a" : "o"}${p ? "s" : ""} ${nome}`, em: `n${f ? "a" : "o"}${p ? "s" : ""} ${nome}` };
}

function tipo(r: RegiaoPagina): string {
  if (r.codigo === "20" || r.codigo === "30") return "Região autónoma, NUTS II e NUTS III";
  return r.ambas ? "Região NUTS II e NUTS III" : r.nivel === "nuts2" ? "Região NUTS II" : "Sub-região NUTS III";
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const r = (await regioesComPagina()).find((x) => x.slug === slug);
  if (!r) return {};
  return {
    title: `${r.nome}: a região em números`,
    description: `Os indicadores oficiais ${artigo(r.nome).de}: o perfil da região, os ${r.concelhos.length} concelhos um a um, as eleições, as contas das câmaras e a chuva.`,
    alternates: { canonical: `/regioes/${slug}` },
  };
}

export default async function PaginaRegiao({ params }: Params) {
  const { slug } = await params;
  const todas = await regioesComPagina();
  const r = todas.find((x) => x.slug === slug);
  if (!r) notFound();
  const v3 = r.nivel === "nuts3" || r.ambas ? valoresDaRegiao(r.nivel === "nuts3" ? r.codigo : `${r.codigo}0`) : [];
  const v2 = r.nivel === "nuts2" ? valoresDaRegiao(r.codigo, "nuts2") : [];
  const valores = [...v3, ...v2];
  const forma = (r.nivel === "nuts3" ? FORMAS_NUTS3_2024 : FORMAS_NUTS2_2024).find((f) => f.codigo === r.codigo)?.d;
  const { de, em } = artigo(r.nome);
  const cartao = cartaoRegiao(r, valores, de);
  const medidas = v3.length ? MEDIDAS : MEDIDAS_NUTS2;
  const n3 = v3.length > 0;
  const autonoma = r.codigo === "20" || r.codigo === "30";
  const entre = (n: number) => (n > 9 ? `as ${n} sub-regiões` : `as ${n} regiões`);
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/regioes">Regiões</Link>
            {r.pai && <><span aria-hidden="true">/</span><Link href={`/regioes/${r.pai.slug}`}>{r.pai.nome}</Link></>}
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="perfil-abertura">
          <header className="tema-cabeca">
            <h1 className={nomeComprido(r.nome) ? "nome-comprido" : undefined}>{r.nome}</h1>
            <p className="tema-resumo">
              {tipo(r)} com {r.concelhos.length} concelhos. {valores.length} indicadores do INE, cada um com o valor mais recente, a
              posição entre as {n3 ? "sub-regiões" : "regiões"} (1.º é o valor mais alto) e o valor do país.
            </p>
            {r.partes.length > 0 && <ul className="rg-partes">{r.partes.map((p) => <li key={p.slug}><Link href={`/regioes/${p.slug}`}>{p.nome}</Link></li>)}</ul>}
            <IrParaTerritorio
              rotulo="Outra região"
              tipo="regiao"
              valor={r.slug}
              opcoes={todas.map((x) => ({ valor: x.slug, rotulo: x.nome, grupo: x.nivel === "nuts2" ? "Regiões NUTS II" : "Sub-regiões NUTS III" }))}
            />
            {n3 && <p className="perfil-comparar"><Link href={`/regioes/comparar?a=${r.slug}`}>Comparar com outra região</Link></p>}
          </header>
          <Localizador distrito={autonoma ? r.codigo : ""} concelho={forma} nome={r.nome} />
        </div>
        <PaginaGrupo
          nome={r.nome}
          curto={autonoma ? (r.codigo === "20" ? "Açores" : "Madeira") : r.nome}
          do={de}
          no={em}
          concelhos={r.concelhos}
          valores={valores}
          medidas={medidas}
          entre={n3 ? "as 26 sub-regiões" : "as 9 regiões"}
          distrito={autonoma ? r.codigo : null}
          analise={[
            ...analiseTerritorio(valores, medidas, { codigo: n3 ? (r.nivel === "nuts3" ? r.codigo : `${r.codigo}0`) : r.codigo, entre, concelhos: r.concelhos, dentro: "Dentro da região" }),
            ...analiseEleicoes(r.concelhos.map((c) => c.codigo), autonoma ? r.codigo : null, "na região"),
          ]}
        />
        <section className="perfil-vizinhos" aria-labelledby="concelhos-da-regiao">
          <h2 id="concelhos-da-regiao">Concelhos {de}</h2>
          <ul>{r.concelhos.map((c) => <li key={c.codigo}><Link href={`/concelhos/${c.slug}`}>{c.nome}</Link></li>)}</ul>
        </section>
        <p className="ranking-nota">
          Fonte: Instituto Nacional de Estatística (INE). As regiões são as da nomenclatura NUTS de 2024, usada nas estatísticas
          oficiais. Limites: CAOP, Direção-Geral do Território.
        </p>
      </div>
    </Pagina>
  );
}
