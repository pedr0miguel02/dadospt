import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Exames } from "@/components/exames/Exames";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoExames } from "@/lib/cartoes/pessoas";
import { analiseExames, concelhosComEscolas, dadosExames, escolasExames } from "@/lib/exames";
import { n0 } from "@/lib/examesTipos";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./exames.css";

export const metadata: Metadata = {
  title: "Exames nacionais: médias por disciplina, concelho e escola",
  description: "Médias e negativas dos exames nacionais do secundário e das provas finais do 9.º ano desde 2008, por disciplina, concelho e escola, e a comparação da nota do exame com a da escola.",
  alternates: { canonical: "/exames-nacionais" },
};

export default async function PaginaExames() {
  const d = dadosExames();
  if (!d) notFound();
  const com = new Set(concelhosComEscolas()), nomes = (await concelhos()).filter((c) => com.has(c.codigo)).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  const nome = new Map(nomes), { s, b } = d, total = [...Object.values(s.provas), ...Object.values(b.provas)].reduce((a, p) => a + p.n, 0);
  return (
    <Pagina>
      <div className="pagina-exames">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/educacao">Educação</Link></nav>
          <PartilharPagina cartao={cartaoExames(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="exames" tamanho={72} classe="tema-icone" />
          <h1>Exames nacionais</h1>
          <p className="tema-resumo">Médias dos exames do ensino secundário e das provas finais do 9.º ano, por disciplina, concelho e escola. Na 1.ª fase de {s.ano === b.ano ? s.ano : `${s.ano} e ${b.ano}`} realizaram-se {n0(total)} provas.<Info sobre="os dados">
              Os dados são do Júri Nacional de Exames e contam todas as provas nacionais da 1.ª fase, de todos os alunos. Os valores mais recentes do país são os do resumo oficial de cada ano. Os dos concelhos, os das escolas
              e a nota da escola vêm das bases de dados que a Direção-Geral da Educação publica mais tarde: a última é de {s.anoBase} no secundário e de {b.anoBase} no 9.º ano. Essas bases trazem pequenas correções, e por isso a
              média de um ano pode ter mais uma décima do que a anunciada em julho. Um concelho ou uma escola só tem média numa disciplina com {d.minimo} provas ou mais.
            </Info>
          </p>
        </header>
        <Exames d={d} nomes={nomes} primeiras={escolasExames("0603")}
          frases={<section aria-labelledby="exn-frases"><TituloSeccao id="exn-frases">Principais resultados</TituloSeccao><Analise itens={analiseExames(d, (c) => nome.get(c) ?? c)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: Júri Nacional de Exames, <a href={d.urls.bases}>bases de dados</a> publicadas pela Direção-Geral da Educação e <a href={d.urls.resumos}>resumos de {s.ano}</a> publicados pelo Instituto de Educação, Qualidade e Avaliação. Dados lidos a {dataLonga(d.atualizado.slice(0, 10))}. Percentagens, diferenças e médias por concelho e por escola: cálculos do Lusómetro.
        </p>
      </div>
    </Pagina>
  );
}
