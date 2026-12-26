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
  title: "Resultados do PISA em Portugal desde 2000",
  description: "Resultados de Portugal em leitura, matemática e ciências em todas as edições do PISA, de 2000 a 2025, comparação com os outros países e diferenças entre raparigas e rapazes e por nível socioeconómico.",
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
          <h1>Resultados do PISA</h1>
          <p>Em 2025, 6945 alunos de 225 escolas realizaram em Portugal o mesmo teste que os alunos de outros 90 países e economias.<Info sobre="o PISA">O PISA é um estudo da OCDE, realizado de três em três anos desde 2000 e, a partir de 2025, de quatro em quatro. Não avalia o programa de cada disciplina, mas a capacidade dos alunos para aplicar os conhecimentos em situações novas. O número de alunos e de escolas é o do relatório nacional.</Info></p>
        </Caderno>
      </div>
    </Pagina>
  );
}
