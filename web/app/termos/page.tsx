import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";
import { CONTACTO } from "@/lib/site";

import { cartaoIndice } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Termos de utilização",
  description: "Condições de utilização do Lusómetro: natureza informativa dos dados, fontes oficiais, reutilização, responsabilidade e contacto.",
  alternates: { canonical: "/termos" },
};

export default function Termos() {
  const cartao = cartaoIndice("Os termos de utilização do Lusómetro", "Descrição do site, natureza informativa dos dados, os simuladores, a reutilização e o contacto.", ["1. O site", "2. Natureza da informação", "3. Simuladores", "4. Exatidão e disponibilidade", "5. Responsabilidade", "6. Reutilização", "7. Ligações externas", "8. Alterações e lei aplicável", "9. Contacto"], "termos");
  return (
    <Pagina>
      <div className="pagina-texto">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <h1>Termos de utilização</h1>
          <p className="tema-resumo">Última atualização: 27 de dezembro de 2026.</p>
        </header>

        <section>
          <h2>1. O site</h2>
          <p>
            O Lusómetro é um site gratuito e sem fins comerciais, mantido a título pessoal pelo seu autor (o responsável
            referido nestes termos), que reúne indicadores oficiais sobre Portugal publicados pelo Instituto Nacional de Estatística, pelo Banco de Portugal, pelo Eurostat, pelo Banco
            Central Europeu e por outras entidades públicas, e apresenta também mapas, resultados eleitorais, dados do
            Parlamento, simuladores e outras páginas feitas a partir de dados públicos. Não tem publicidade, não pede registo
            nem usa cookies, e recolhe apenas estatísticas anónimas de visitas, nos termos da{" "}
            <Link href="/privacidade">política de privacidade</Link>.
          </p>
          <p>
            O Lusómetro não tem qualquer ligação às entidades cujos dados apresenta nem representa a posição de nenhuma delas.
            Os nomes, os símbolos dos partidos, os logótipos das empresas do Estado e os brasões dos municípios pertencem aos respetivos titulares e servem apenas
            para identificar a quem os dados dizem respeito.
          </p>
          <p>
            O site não vende nada, não tem subscrições e não cobra por nenhuma funcionalidade. As contribuições voluntárias, através do botão
            &ldquo;Oferecer um café&rdquo;, são feitas na página do Lusómetro no Buy Me a Coffee, que trata do pagamento nos termos das suas
            próprias condições. São donativos: não compram nenhum produto nem serviço, não dão acesso a nada e não influenciam o conteúdo do
            site. Quem contribuir por engano pode pedir a devolução através do contacto do ponto 9.
          </p>
        </section>

        <section>
          <h2>2. Natureza da informação</h2>
          <p>
            Os valores vêm das fontes oficiais, quase todos por recolha automática, e são apresentados tal como foram publicados, sem
            estimativas próprias. Quando o site faz uma conta com valores oficiais (uma soma, uma média ou uma percentagem), a página ou a
            metodologia indicam-{"\u2060"}no. A forma como são recolhidos, validados e apresentados está descrita em{" "}
            <Link href="/fontes">Fontes e metodologia</Link>.
          </p>
          <p>
            A informação tem caráter exclusivamente informativo e não constitui aconselhamento económico, financeiro, fiscal,
            jurídico ou de investimento. As fontes reveem com frequência os valores que publicam; em caso de diferença, prevalece sempre o
            valor divulgado pela fonte, indicada na ficha técnica de cada indicador.
          </p>
        </section>

        <section>
          <h2>3. Simuladores</h2>
          <p>
            Os simuladores (salário líquido, IRS, IMI, IMT, crédito, inflação pessoal e outros) aplicam as regras e as taxas
            oficiais publicadas aos valores que o utilizador escreve, que ficam no navegador e não são enviados ao servidor. Os
            resultados são aproximações para fins informativos: não substituem as liquidações, as simulações nem as decisões
            das entidades competentes (por exemplo, a Autoridade Tributária e Aduaneira ou o banco), que prevalecem sempre.
          </p>
          <p>
            O mapa dos transportes mostra os comboios e os metros no lugar previsto pelo horário de cada empresa. Não mostra atrasos, supressões nem
            interrupções, e o Lusómetro não tem ligação às empresas. As taxas de portagem são as da tabela oficial do ano indicado e servem apenas de
            referência. Antes de viajar, confirme na CP, na Fertagus, no Metropolitano de Lisboa, no Metro do Porto ou na concessionária da autoestrada.
          </p>
        </section>

        <section>
          <h2>4. Exatidão e disponibilidade</h2>
          <p>
            Apesar das validações automáticas, podem ocorrer erros, atrasos na atualização ou interrupções do serviço. O
            responsável não garante que a informação esteja completa, atualizada ou isenta de erros, nem que o site esteja
            permanentemente disponível. Antes de usar um valor numa decisão ou numa publicação, recomenda-{"\u2060"}se confirmá-{"\u2060"}lo na
            fonte original.
          </p>
        </section>

        <section>
          <h2>5. Responsabilidade</h2>
          <p>
            Na medida permitida pela lei, o responsável não responde por danos resultantes da utilização do site, da
            impossibilidade de o utilizar ou de decisões tomadas com base na informação nele apresentada.
          </p>
        </section>

        <section>
          <h2>6. Reutilização</h2>
          <p>
            Os dados pertencem às respetivas fontes e são reutilizados nos termos das licenças de cada uma, indicadas em{" "}
            <Link href="/fontes#licencas">Licenças e reutilização</Link>. Quem reutilizar valores apresentados neste site deve
            citar a fonte original e respeitar as condições dessa fonte (por exemplo, a Euribor só pode ser usada para fins não
            comerciais). As fotografias de titulares de cargos públicos são do Wikimedia Commons, com licenças livres e o
            autor indicado em <Link href="/fontes#fotografias">Fontes</Link>; as fotografias oficiais de deputados e de membros do
            Governo pertencem às entidades que as publicam.
          </p>
          <p>
            Os gráficos podem ser incorporados noutros sites com o código fornecido pelo próprio site, mantendo a indicação da
            fonte. As imagens criadas pelos botões &ldquo;Partilhar&rdquo; podem ser partilhadas livremente, sem retirar nem
            alterar a fonte, o nome e o endereço do Lusómetro que nelas constam; as condições de cada fonte continuam a
            aplicar-{"\u2060"}se aos valores que mostram.
          </p>
          <p>
            Os textos, o desenho, o símbolo e o código do Lusómetro pertencem ao seu autor, com todos os direitos reservados.
            Podem ser citados em excertos, com indicação da origem; outras utilizações precisam de autorização prévia, pedida
            pelo contacto do ponto 9.
          </p>
        </section>

        <section>
          <h2>7. Ligações externas</h2>
          <p>
            O site contém ligações para as páginas das fontes oficiais e de outras entidades. O responsável não controla o
            conteúdo desses sites, que têm os seus próprios termos e políticas de privacidade.
          </p>
        </section>

        <section>
          <h2>8. Alterações e lei aplicável</h2>
          <p>
            Estes termos podem ser atualizados a qualquer momento; a data da última atualização consta do início da página.
            Regem-se pela lei portuguesa.
          </p>
        </section>

        <section>
          <h2>9. Contacto</h2>
          <p>
            Para assinalar um erro, uma barreira de acessibilidade, sugerir um indicador ou colocar qualquer questão, escreva
            para <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>. Veja também a{" "}
            <Link href="/acessibilidade">declaração de acessibilidade</Link>.
          </p>
        </section>
      </div>
    </Pagina>
  );
}
