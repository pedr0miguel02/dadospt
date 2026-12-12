import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";
import { CONTACTO } from "@/lib/site";

export const metadata: Metadata = {
  title: "Termos de utilização",
  description: "Condições de utilização do Lusómetro: natureza informativa dos dados, fontes oficiais, reutilização, responsabilidade e contacto.",
  alternates: { canonical: "/termos" },
};

export default function Termos() {
  return (
    <Pagina>
      <div className="pagina-texto">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        <header className="tema-cabeca">
          <h1>Termos de utilização</h1>
          <p className="tema-resumo">Última atualização: 24 de novembro de 2026.</p>
        </header>

        <section>
          <h2>1. O site</h2>
          <p>
            O Lusómetro é um site gratuito e sem fins comerciais, mantido a título pessoal pelo seu autor (o responsável
            referido nestes termos), que reúne indicadores oficiais sobre Portugal publicados pelo Instituto Nacional de Estatística, pelo Banco de Portugal, pelo Eurostat, pelo Banco
            Central Europeu e por outras entidades públicas. Não tem publicidade, não pede registo nem usa cookies, e recolhe
            apenas estatísticas anónimas de visitas, nos termos da <Link href="/privacidade">política de privacidade</Link>.
          </p>
        </section>

        <section>
          <h2>2. Natureza da informação</h2>
          <p>
            Os valores são recolhidos automaticamente das fontes oficiais e apresentados tal como foram publicados, sem
            estimativas próprias. A forma como são recolhidos, validados e apresentados está descrita em{" "}
            <Link href="/fontes">Fontes e metodologia</Link>.
          </p>
          <p>
            A informação tem caráter exclusivamente informativo e não constitui aconselhamento económico, financeiro, jurídico
            ou de investimento. As fontes revêm com frequência os valores que publicam; em caso de diferença, prevalece sempre o
            valor divulgado pela fonte, indicada na ficha técnica de cada indicador.
          </p>
        </section>

        <section>
          <h2>3. Exatidão e disponibilidade</h2>
          <p>
            Apesar das validações automáticas, podem ocorrer erros, atrasos na atualização ou interrupções do serviço. O
            responsável não garante que a informação esteja completa, atualizada ou isenta de erros, nem que o site esteja
            permanentemente disponível. Antes de usar um valor numa decisão ou numa publicação, recomenda-{"\u2060"}se confirmá-{"\u2060"}lo na
            fonte original.
          </p>
        </section>

        <section>
          <h2>4. Responsabilidade</h2>
          <p>
            Na medida permitida pela lei, o responsável não responde por danos resultantes da utilização do site, da
            impossibilidade de o utilizar ou de decisões tomadas com base na informação nele apresentada.
          </p>
        </section>

        <section>
          <h2>5. Reutilização</h2>
          <p>
            Os dados pertencem às respetivas fontes e são reutilizados nos termos das licenças de cada uma, indicadas em{" "}
            <Link href="/fontes#licencas">Licenças e reutilização</Link>. Quem reutilizar valores apresentados neste site deve
            citar a fonte original e respeitar as condições dessa fonte (por exemplo, a Euribor só pode ser usada para fins não
            comerciais). Os textos e o grafismo do site podem ser
            citados em excertos, com indicação da origem.
          </p>
        </section>

        <section>
          <h2>6. Ligações externas</h2>
          <p>
            O site contém ligações para as páginas das fontes oficiais e de outras entidades. O responsável não controla o
            conteúdo desses sites, que têm os seus próprios termos e políticas de privacidade.
          </p>
        </section>

        <section>
          <h2>7. Alterações e lei aplicável</h2>
          <p>
            Estes termos podem ser atualizados a qualquer momento; a data da última atualização consta do início da página.
            Regem-se pela lei portuguesa.
          </p>
        </section>

        <section>
          <h2>8. Contacto</h2>
          <p>
            Para assinalar um erro, sugerir um indicador ou colocar qualquer questão, escreva para{" "}
            <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>.
          </p>
        </section>
      </div>
    </Pagina>
  );
}
