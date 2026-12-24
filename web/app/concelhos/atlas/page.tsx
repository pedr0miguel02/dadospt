import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";

import { Atlas } from "@/components/Atlas";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { indicadoresParaComparar } from "@/lib/comparar";
import { concelhos } from "@/lib/territorio";

import { cartaoAtlas } from "@/lib/cartoes/territorio";
import { concelhos as todosOsConcelhos } from "@/lib/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Atlas dos concelhos",
  description: "Os 308 concelhos de Portugal num gráfico, com dois ou três indicadores oficiais à escolha: rendimentos, população, habitação, educação, saúde e mais.",
  alternates: { canonical: "/concelhos/atlas" },
};

export default async function PaginaAtlas() {
  const cartao = cartaoAtlas(await todosOsConcelhos());
  const indicadores = indicadoresParaComparar("concelho").map((i) => ({ id: i.id, nome: i.nome, tema: i.tema, temaNome: i.temaNome, unidade: i.unidade, casas: i.casas, frequencia: i.frequencia, href: i.href }));
  const lista = (await concelhos()).map((c) => ({ codigo: c.codigo, nome: c.nome, slug: c.slug, distrito: c.distrito })).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const achar = (re: RegExp) => indicadores.find((i) => re.test(i.nome))?.id;
  const x0 = achar(/^ganho médio mensal/i) ?? indicadores[0].id;
  const com = (id: string) => indicadores.find((i) => i.id === id)?.id;
  const y0 = com("pt.habitacao.vendas-m2") ?? indicadores[1].id, z0 = com("pt.populacao.envelhecimento") ?? indicadores[2].id;
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/concelhos">Concelhos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="atlas" tamanho={72} classe="tema-icone" />
          <h1>Atlas dos concelhos</h1>
          <p className="tema-resumo">
            Os 308 concelhos num só gráfico: escolha um indicador para cada eixo, junte um terceiro em 3D e veja quais andam juntos. {indicadores.length} indicadores
            oficiais à escolha.
          </p>
        </header>
        <Atlas indicadores={indicadores} concelhos={lista} x0={x0} y0={y0} z0={z0} />
      </div>
    </Pagina>
  );
}
