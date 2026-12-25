import type { Metadata } from "next";

import "./pisa.css";

import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Caderno } from "@/components/pisa/Caderno";
import { cartaoPisa } from "@/lib/cartoes/pessoas";
import { dadosPisa } from "@/lib/pisa";

export const metadata: Metadata = {
  title: "O que sabem os alunos de 15 anos: o PISA desde 2000",
  description: "As notas de Portugal em leitura, matemática e ciências em todas as edições do PISA, de 2000 a 2025, ao lado dos outros países, e o que separa raparigas e rapazes e quem tem mais e menos em casa.",
  alternates: { canonical: "/pisa" },
};

export default function Pisa() {
  const d = dadosPisa();
  return (
    <Pagina>
      <div className="pagina-pisa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/educacao">Educação</Link></nav>
          <PartilharPagina cartao={cartaoPisa(d)} />
        </div>
        <Caderno dados={d} fonte={<>Fonte: OCDE, <a href="https://stat.link/mrq53f">PISA 2025 Results (Volume I)</a> (CC BY 4.0). A próxima edição é a de 2029</>}>
          <h1>O que sabem os alunos de 15 anos</h1>
          <p>Em 2025, 6945 alunos de 225 escolas fizeram em Portugal o mesmo teste que os de outros 90 países e economias.<Info sobre="o PISA">O PISA é um estudo da OCDE, feito de três em três anos desde 2000 e agora de quatro em quatro. Não mede o que vem no programa de cada disciplina: mede se os alunos sabem usar o que aprenderam em situações novas. O número de alunos e de escolas é o do relatório nacional.</Info></p>
        </Caderno>
      </div>
    </Pagina>
  );
}
