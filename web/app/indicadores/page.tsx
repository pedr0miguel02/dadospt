import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Explorar, type ItemExplorar } from "@/components/Explorar";
import { NumerosVivos } from "@/components/NumerosVivos";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { Sparkline } from "@/components/Sparkline";
import { Variacao } from "@/components/Variacao";
import { numeroForaDoSite } from "@/lib/catalogoIne";
import { itensBPortugal, itensFontes } from "@/lib/catalogoBPortugal";
import { itensEurostat } from "@/lib/catalogoEurostat";
import { indicadoresEuropeus, resumosPorTema, serieMinima, type Resumo } from "@/lib/dados";
import { partesDoValor, sufixoFluxo } from "@/lib/formato";
import { periodoCurto } from "@/lib/periodos";
import { NOME_TEMA, TEMAS } from "@/lib/temas";
import { estadoDe as estadoDaVariacao } from "@/lib/variacao";

import { cartaoIndicadores } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Todos os indicadores",
  description: "Todos os indicadores oficiais sobre Portugal reunidos no site, com procura, filtros por tema e evolução, e ordenação.",
  alternates: { canonical: "/indicadores" },
};

function estadoDe(r: Resumo): ItemExplorar["estado"] {
  return estadoDaVariacao(r.variacao);
}

function Cartao({ r }: { r: Resumo }) {
  return (
    <Link href={`/indicadores/${r.slug}`} className="cartao" data-estado={estadoDe(r)}>
      <span className="cartao-tema"><IconeTema tema={r.tema} tamanho={15} />{NOME_TEMA[r.tema]}</span>
      <span className="cartao-nome">{r.nome}</span>
      <NumerosVivos
        tipo="cartao"
        slug={r.slug}
        serie={serieMinima(r.serie)}
        ultimo={r.ultimo}
        variacao={r.variacao}
        fonte={r.fonte}
        linha={<Sparkline serie={r.serie} largura={240} altura={40} classe="cartao-linha" />}
      />
    </Link>
  );
}

export default function Indicadores() {
  const todos = resumosPorTema().flatMap((g) => g.itens);
  const cartao = cartaoIndicadores(todos);
  const eur = new Set(indicadoresEuropeus().map((x) => x.slug));
  const itens: ItemExplorar[] = todos.map((r) => ({
    slug: r.slug,
    nome: r.nome,
    tema: r.tema,
    estado: estadoDe(r),
    europa: eur.has(r.slug),
    termos: `${r.pergunta} ${NOME_TEMA[r.tema]} ${r.fonte}`,
    publicado: r.atualizado ?? "",
  }));
  const cartoes = Object.fromEntries(todos.map((r) => [r.slug, <Cartao key={r.slug} r={r} />]));
  // Os indicadores sem página própria (ver components/Explorar.tsx), contados aqui para o título.
  const extras = numeroForaDoSite() + itensEurostat().length + itensBPortugal().length + itensFontes().length;
  return (
    <Pagina>
      <div className="pagina-explorar">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="indicadores" tamanho={72} classe="tema-icone" />
          <h1>Todos os indicadores</h1>
          <p className="tema-resumo">
            {(todos.length + extras).toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores em {TEMAS.length} temas, com os
            valores mais recentes de cada um. Procure por nome, filtre por tema, pela evolução na última publicação ou pelas
            dimensões disponíveis, e ordene por nome, por tema ou pela data de atualização.
          </p>
        </header>
        <Explorar itens={itens} cartoes={cartoes} totalInicial={todos.length + extras} />
      </div>
    </Pagina>
  );
}
