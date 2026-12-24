import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { Capa } from "@/components/historias/Capas";
import { HistoriaCenas } from "@/components/historias/Historia";
import { historia, historias } from "@/lib/historias";

import "../../parlamento/parlamento.css";
import "../historias.css";

import { cartaoCena, cartaoHistoria } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return historias().map((h) => ({ slug: h.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const h = historia(slug);
  if (!h) return {};
  return { title: `${h.titulo}: uma história com dados`, description: `${h.subtitulo} Com os dados oficiais do Lusómetro.`, alternates: { canonical: `/historias/${h.slug}` } };
}

export default async function PaginaHistoria({ params }: Params) {
  const { slug } = await params, h = historia(slug);
  if (!h) notFound();
  const todas = historias(), i = todas.findIndex((x) => x.slug === h.slug), roda = [...todas.slice(i + 1), ...todas.slice(0, i)], seguinte = roda[0], outras = roda.slice(1, 5);
  return (
    <Pagina>
      <article className="pagina-historia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><Link href="/historias">Histórias com dados</Link></nav>
          <PartilharPagina cartao={cartaoHistoria(h)} />
        </div>
        <header className="hcn-capa" data-fundo={h.fundo}>
          <div>
            <h1>{h.titulo}</h1>
            <p>{h.subtitulo}</p>
          </div>
          <Capa capa={h.capa} pontos={h.miniatura} />
        </header>

        <HistoriaCenas passos={h.passos} fundo={h.fundo} cartoes={h.passos.map((p, k) => cartaoCena(h, p, k))} />

        <Link href={`/historias/${seguinte.slug}`} className="hcn-seguinte" data-fundo={seguinte.fundo}>
          <span>A história seguinte</span>
          <strong>{seguinte.titulo}</strong>
          <Capa capa={seguinte.capa} pontos={seguinte.miniatura} />
        </Link>
        <footer className="hcn-fim">
          <section>
            <TituloSeccao>Outras histórias</TituloSeccao>
            <ul className="hcn-outras">
              {outras.map((o) => <li key={o.slug}><Link href={`/historias/${o.slug}`}><span className="hcn-mini" data-fundo={o.fundo}><Capa capa={o.capa} pontos={o.miniatura} /></span><strong>{o.titulo}</strong></Link></li>)}
            </ul>
          </section>
          <section>
            <TituloSeccao>Os dados desta história</TituloSeccao>
            <ul className="hcn-fontes">{h.fontes.map((f) => <li key={f.href + f.nome}><Link href={f.href}>{f.nome}</Link></li>)}</ul>
          </section>
        </footer>
      </article>
    </Pagina>
  );
}
