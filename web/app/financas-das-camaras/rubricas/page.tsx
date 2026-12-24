import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { ComparadorRubricas } from "@/components/autarquias/ComparadorRubricas";
import { NotaHistorico } from "@/components/autarquias/NotaHistorico";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { dadosContas } from "@/lib/autarquias";
import { cartaoRubricas } from "@/lib/cartoes/politica";
import { indiceRubricas } from "@/lib/contasLongas";
import { concelhos } from "@/lib/territorio";

import "../../parlamento/parlamento.css";
import "../../orcamento/orcamento.css";
import "../../contratos/contratos.css";
import "../camaras.css";
import "../contas.css";

export const metadata: Metadata = {
  title: "Uma rubrica em todas as câmaras: comparar as contas municipais",
  description: "Quanto gasta ou recebe cada câmara municipal em qualquer rubrica das contas: habitação, refeições, horas extraordinárias, taxa turística, publicidade e centenas de outras, no mapa, por ordem e ano a ano.",
  alternates: { canonical: "/financas-das-camaras/rubricas" },
};

export default async function Rubricas() {
  const c = dadosContas();
  const i = indiceRubricas();
  if (!c || !i.d.length) notFound();
  const todos = await concelhos();
  const cartao = cartaoRubricas(new Map(todos.map((x) => [x.codigo, x.nome])));
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-camaras pagina-contas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/financas-das-camaras">Finanças das câmaras</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="financas-das-camaras" tamanho={72} classe="tema-icone" />
          <h1>Uma rubrica em todas as câmaras</h1>
          <p className="tema-resumo">
            Quanto gasta, recebe ou tem cada câmara em cada uma das {i.r.length + i.d.length + i.b.length} rubricas das contas municipais, no mapa, por
            ordem e ano a ano.{" "}
            <Info sobre="as rubricas">
              <NotaHistorico /> Cada rubrica começa no ano em que a DGAL a publica com o mesmo significado: as do investimento e as principais em
              2003, a maioria em 2020. O mapa só pinta as câmaras com valor na rubrica. O peso é o valor da rubrica a dividir pela receita
              cobrada, pela despesa paga ou pelo ativo da mesma câmara no mesmo ano.
            </Info>
          </p>
        </header>
        <ComparadorRubricas camaras={todos.map((x) => ({ codigo: x.codigo, nome: x.nome, slug: x.slug }))} url={c.url} />
        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: Direção-Geral das Autarquias Locais, Portal Autárquico (<a href={c.url} rel="noopener">contas de gerência</a>), de uso livre
            sem fins lucrativos com indicação da fonte. As contas de cada câmara em <Link href="/financas-das-camaras">finanças das câmaras</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
