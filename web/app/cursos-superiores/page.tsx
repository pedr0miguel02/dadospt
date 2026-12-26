import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Cursos } from "@/components/cursos/Cursos";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCursos } from "@/lib/cartoes/pessoas";
import { analiseCursos, dadosCursos, nomesComuns, pontos } from "@/lib/cursos";
import { dataLonga } from "@/lib/periodos";

import "./cursos.css";

export const metadata: Metadata = {
  title: "Cursos superiores: notas de entrada, abandono, conclusão e desemprego",
  description: "Cursos superiores em Portugal: nota média de entrada desde 2012, alunos que continuam ao fim de um ano, conclusão no tempo previsto, notas finais e desemprego registado, por curso e instituição.",
  alternates: { canonical: "/cursos-superiores" },
};

export default function PaginaCursos() {
  const d = dadosCursos();
  if (!d) notFound();
  const p = pontos(d), k = d.anos.length - 1;
  const topo = p.filter((x) => x.notas[k] !== null && x.ficou !== null && x.desemprego !== null && x.tempo !== null).sort((a, b) => b.notas[k]! - a.notas[k]!)[0];
  const cursos = d.cursos.length.toLocaleString("pt-PT", { useGrouping: "always" });
  return (
    <Pagina>
      <div className="pagina-cursos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/educacao">Educação</Link></nav>
          <PartilharPagina cartao={cartaoCursos(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="cursos-superiores" tamanho={72} classe="tema-icone" />
          <h1>Cursos superiores</h1>
          <p className="tema-resumo">{cursos} licenciaturas, mestrados e cursos técnicos, com a nota de entrada, a percentagem de alunos que continuam ao fim de um ano, a conclusão no tempo previsto e o desemprego registado. <Info sobre="estes dados">
              Os dados são da base do portal InfoCursos, da Direção-Geral de Estatísticas da Educação e Ciência, edição de {d.edicao.slice(0, 4)}. Os cursos militares e policiais não estão incluídos. As percentagens de cursos com poucos
              alunos variam muito de um ano para o outro; os gráficos incluem apenas os que têm dez ou mais.
            </Info>
          </p>
        </header>
        <Cursos
          pontos={p} anos={d.anos} areas={d.areas} distritos={d.distritos} escolas={d.escolas} nomes={nomesComuns(d)} letivo={d.letivo} inicial={d.cursos.find((c) => c.id === topo.id)!}
          frases={<section aria-labelledby="csu-frases"><TituloSeccao id="csu-frases">Principais resultados</TituloSeccao><Analise itens={analiseCursos(d)} /></section>}
        />
        <p className="parlamento-nota nota-fim">
          Fonte: DGEEC, <a href={d.url}>InfoCursos</a>, com dados dos estabelecimentos de ensino superior, do Instituto para o Ensino Superior e do IEFP. Edição de {d.edicao.slice(0, 4)}, lida a {dataLonga(d.atualizado.slice(0, 10))}.
        </p>
      </div>
    </Pagina>
  );
}
