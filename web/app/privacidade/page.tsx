import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";
import { CONTACTO } from "@/lib/site";

import { cartaoIndice } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Tratamento de dados pessoais no site: registos técnicos do alojamento, estatísticas anónimas de visitas sem cookies, localização usada só no navegador, ligações diretas às fontes oficiais e direitos dos titulares.",
  alternates: { canonical: "/privacidade" },
};

/*
 * O endereço de contacto (ponto 1) vem de lib/site.ts. Os pontos sobre a Vercel seguem a documentação pública do
 * fornecedor (plano Hobby e certificação no Quadro de Proteção de Dados UE-EUA,
 * confirmados em outubro de 2026) e a do Vercel Web Analytics (dados recolhidos e código de visitante apagado ao fim
 * de 24 horas, confirmados em novembro de 2026); rever se o plano de alojamento mudar.
 */
export default function Privacidade() {
  const cartao = cartaoIndice("Privacidade no Lusómetro", "Sem cookies, estatísticas anónimas de visitas e a localização usada só no navegador. O que o site faz com os dados.", ["1. Responsável pelo tratamento", "2. Dados recolhidos", "3. Registos técnicos do alojamento", "4. Estatísticas de visitas", "5. Cookies e armazenamento local", "6. Localização", "7. Fontes oficiais e serviços de terceiros", "8. Direitos dos titulares", "9. Alterações"], "privacidade");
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
          <h1>Política de privacidade</h1>
          <p className="tema-resumo">Última atualização: 14 de dezembro de 2026.</p>
        </header>

        <section>
          <h2>1. Responsável pelo tratamento</h2>
          <p>
            O responsável pelo tratamento dos dados pessoais associados a este site é o autor do Lusómetro, que o mantém a
            título pessoal e pode ser contactado através do endereço <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>.
          </p>
        </section>

        <section>
          <h2>2. Dados recolhidos</h2>
          <p>
            O site não solicita dados pessoais. Não existem contas de utilizador, formulários, comentários, subscrições nem
            qualquer outra funcionalidade que implique a introdução de dados por parte de quem o visita.
          </p>
          <p>
            Se alguém optar por escrever para o endereço de contacto, o nome, o endereço e o conteúdo da mensagem são usados
            apenas para responder, com fundamento no interesse legítimo do responsável, e apagados quando deixarem de ser
            necessários para esse fim.
          </p>
        </section>

        <section>
          <h2>3. Registos técnicos do alojamento</h2>
          <p>
            O site está alojado na Vercel Inc. Como qualquer servidor web, a infraestrutura de alojamento regista dados técnicos
            de cada pedido, nomeadamente o endereço IP, a data e hora, o endereço da página pedida e a identificação do
            navegador. Estes dados são tratados com a finalidade exclusiva de disponibilizar o site, assegurar o seu
            funcionamento e protegê-lo contra utilizações abusivas, com fundamento no interesse legítimo do responsável (artigo
            6.º, n.º 1, alínea f), do Regulamento Geral sobre a Proteção de Dados).
          </p>
          <p>
            Os registos não são usados para identificar visitantes nem para criar perfis. O responsável só tem acesso aos
            registos da última hora, que depois deixam de lhe estar disponíveis; a Vercel conserva-os pelo período mínimo
            necessário ao cumprimento das suas obrigações legais e contratuais, nos termos da sua{" "}
            <a href="https://vercel.com/legal/privacy-policy" rel="noopener">política de privacidade</a>.
          </p>
          <p>
            Uma vez que a Vercel tem sede nos Estados Unidos, o tratamento pode implicar a transferência destes dados para
            esse país. A transferência realiza-se ao abrigo do Quadro de Proteção de Dados UE-EUA (EU-U.S. Data Privacy
            Framework), no qual a Vercel está certificada e que foi objeto da decisão de adequação da Comissão Europeia de 10
            de julho de 2023.
          </p>
        </section>

        <section>
          <h2>4. Estatísticas de visitas</h2>
          <p>
            O site usa o Vercel Web Analytics, o serviço de estatísticas do próprio alojamento, para saber quantas pessoas o
            visitam e que páginas são mais consultadas. Por cada página vista são registados o endereço da página, a página de
            origem (quando existe), a localização aproximada (país, região e cidade), o navegador, o sistema operativo e o tipo
            de dispositivo. Não são usados cookies nem é guardada qualquer informação no dispositivo de quem visita.
          </p>
          <p>
            Para distinguir visitas sem identificar ninguém, a Vercel calcula um código a partir dos dados técnicos do pedido,
            que é apagado ao fim de 24 horas; as estatísticas não ficam associadas ao endereço IP. O responsável só tem acesso a
            números agregados (por exemplo, visitas por página ou por país), que não permitem identificar visitantes. O
            tratamento tem fundamento no interesse legítimo do responsável em conhecer a utilização do site, e a transferência
            de dados para os Estados Unidos segue o regime descrito no ponto 3.
          </p>
        </section>

        <section>
          <h2>5. Cookies e armazenamento local</h2>
          <p>
            O site não utiliza cookies. A escolha entre o modo claro e o modo escuro e, quando o utilizador as usa, as listas
            &ldquo;Os meus indicadores&rdquo; e &ldquo;Os meus concelhos&rdquo; são guardadas no armazenamento local do
            navegador (localStorage); o navegador guarda também, só até ser fechado (sessionStorage), a indicação de que a
            animação de abertura já foi vista. Esta informação fica apenas no dispositivo do utilizador, não é transmitida ao
            servidor, é estritamente necessária às funcionalidades pedidas e pode ser apagada a qualquer momento nas definições
            do navegador.
          </p>
        </section>

        <section>
          <h2>6. Localização</h2>
          <p>
            Nas páginas dos combustíveis, dos hospitais do SNS e das Lojas e Espaços Cidadão, o botão que mostra o que fica
            mais perto pede a localização ao navegador, que só a dá depois de o utilizador autorizar; na página dos transportes
            públicos, o mesmo acontece com o botão que usa a localização como ponto de partida. A localização é usada apenas no
            próprio navegador, para calcular as distâncias e o caminho: não é enviada ao servidor nem a terceiros, e não é
            guardada. Os pontos de partida e de chegada escritos ou escolhidos no mapa também ficam só no navegador.
          </p>
        </section>

        <section>
          <h2>7. Fontes oficiais e serviços de terceiros</h2>
          <p>
            Os tipos de letra, os scripts, as imagens e os dados guardados são servidos a partir do próprio site. Para mostrar
            o valor mais recente de alguns indicadores, o navegador pergunta-{"\u2060"}o diretamente às bases de dados públicas do
            Eurostat (ec.europa.eu) e do Banco de Portugal (bpstat.bportugal.pt), que recebem, como qualquer site, o endereço
            IP e os dados técnicos desse pedido, nos termos das suas próprias políticas de privacidade; o pedido identifica
            apenas o indicador, sem qualquer dado sobre quem visita. Os valores do INE são pedidos por uma função do próprio
            alojamento, pelo que o INE não recebe o endereço de quem visita.
          </p>
          <p>
            Além das estatísticas de visitas descritas no ponto 4, o site não utiliza ferramentas de publicidade nem de redes
            sociais. As ligações para as fontes oficiais, para a conta do Lusómetro no X e para a página de contribuições
            voluntárias conduzem a sites externos, que só são contactados quando o utilizador as segue e têm as suas próprias
            políticas de privacidade. Quando um gráfico do site é incorporado noutra página, quem visita essa página carrega o
            gráfico a partir do Lusómetro, com os mesmos registos técnicos do ponto 3.
          </p>
        </section>

        <section>
          <h2>8. Direitos dos titulares</h2>
          <p>
            Nos termos do Regulamento Geral sobre a Proteção de Dados, os titulares têm direito de acesso, retificação,
            apagamento, limitação do tratamento e oposição, que podem exercer através do contacto indicado no ponto 1. Têm
            igualmente o direito de apresentar reclamação à Comissão Nacional de Proteção de Dados (www.cnpd.pt).
          </p>
        </section>

        <section>
          <h2>9. Alterações</h2>
          <p>
            Esta política pode ser atualizada, nomeadamente se forem introduzidas novas funcionalidades. A data da última
            atualização consta do início da página. As condições de utilização do site constam dos{" "}
            <Link href="/termos">termos de utilização</Link>, e o que o site faz pela acessibilidade, da{" "}
            <Link href="/acessibilidade">declaração de acessibilidade</Link>.
          </p>
        </section>
      </div>
    </Pagina>
  );
}
