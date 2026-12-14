import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { Jogo } from "@/components/acha/Jogo";
import { perguntas } from "@/lib/acha";

import "./acha.css";

import { cartaoAcha } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Acha que sabe? Adivinhe os números de Portugal",
  description: "Dez perguntas sobre Portugal com os valores oficiais mais recentes: desenhe a linha dos estrangeiros residentes, adivinhe o desemprego, a inflação, o salário médio, a dívida pública e mais.",
  alternates: { canonical: "/acha-que-sabe" },
};

export default function AchaQueSabe() {
  const ps = perguntas();
  const cartao = cartaoAcha(ps);
  return (
    <Pagina>
      <div className="pagina-acha">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca aq-cabeca">
          <IconeTema tema="acha" tamanho={56} classe="tema-icone" />
          <h1>Acha que sabe?</h1>
          <p className="tema-resumo">
            {ps.length} perguntas sobre Portugal. Dê o seu palpite antes de ver o número: as respostas são os valores oficiais mais
            recentes, os mesmos das páginas dos indicadores, e mudam quando sai um valor novo.
          </p>
        </header>
        <Jogo perguntas={ps} />
        <p className="aq-nota">
          As respostas ficam só no seu navegador e desaparecem ao fechar a página. Em cheio: a menos de 5 % da largura da
          régua; perto: a menos de 15 %. Na linha, conta a distância média ano a ano.
        </p>
      </div>
    </Pagina>
  );
}
