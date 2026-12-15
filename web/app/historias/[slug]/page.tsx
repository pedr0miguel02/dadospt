import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { HistoriaPassos } from "@/components/historias/Historia";
import { historia, historias } from "@/lib/historias";

import "../../parlamento/parlamento.css";
import "../historias.css";

import { cartaoHistoria } from "@/lib/cartoes/explorar";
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
  const { slug } = await params;
  const h = historia(slug);
  if (!h) notFound();
  const outras = historias().filter((x) => x.slug !== h.slug);
  const cartao = cartaoHistoria(h);
  return (
    <Pagina>
      <article className="pagina-parlamento pagina-historia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/historias">Histórias com dados</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="hi-cabeca">
          <p className="hi-tipo">História com dados</p>
          <h1>{h.titulo}</h1>
          <p className="hi-subtitulo">{h.subtitulo}</p>
          <p className="hi-instrucao" aria-hidden="true">Desça para ler; o gráfico muda a cada passo.</p>
        </header>

        <HistoriaPassos passos={h.passos} />

        <footer className="hi-rodape">
          <TituloSeccao>Os dados desta história</TituloSeccao>
          <p>Todos os números vêm das séries oficiais do site e atualizam-se sozinhos quando sai um valor novo.</p>
          <ul className="hi-fontes">
            {h.fontes.map((f) => <li key={f.href + f.nome}><Link href={f.href}>{f.nome}</Link></li>)}
          </ul>
          {outras.length > 0 && (
            <>
              <TituloSeccao>Outras histórias</TituloSeccao>
              <ul className="hi-outras">
                {outras.map((o) => (
                  <li key={o.slug}>
                    <Link href={`/historias/${o.slug}`}>
                      <IconeTema tema="historias" tamanho={22} />
                      <span><strong>{o.titulo}</strong><small>{o.resumo}</small></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </footer>
      </article>
    </Pagina>
  );
}
