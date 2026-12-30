import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";
import { CONTACTO } from "@/lib/site";

import { cartaoIndice } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { ApagarDados } from "@/components/ApagarDados";
import { OpcaoEstatisticas } from "@/components/OpcaoEstatisticas";
export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Dados tratados no site e por quem: registos técnicos do alojamento, estatísticas anónimas sem cookies, localização usada só no navegador e direitos dos titulares.",
  alternates: { canonical: "/privacidade" },
};

/*
 * O endereço de contacto (ponto 1) vem de lib/site.ts. Os pontos sobre a Vercel seguem a documentação pública do
 * fornecedor (plano Hobby e certificação no Quadro de Proteção de Dados UE-EUA,
 * confirmados em outubro de 2026) e a do Vercel Web Analytics (dados recolhidos e código de visitante apagado ao fim
 * de 24 horas, confirmados em novembro de 2026); rever se o plano de alojamento mudar.
 */
export default function Privacidade() {
  const cartao = cartaoIndice("Privacidade no Lusómetro", "Sem cookies, estatísticas anónimas de visitas e a localização usada só no navegador. Tratamento dos dados no site.", ["1. Responsável pelo tratamento", "2. Dados recolhidos", "3. Registos técnicos do alojamento", "4. Estatísticas de visitas", "5. Cookies e armazenamento local", "6. Localização", "7. Fontes oficiais e serviços de terceiros", "8. Dados pessoais publicados no site", "9. Inteligência artificial", "10. Direitos dos titulares", "11. Alterações"], "privacidade");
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
          <p className="tema-resumo">Última atualização: 30 de dezembro de 2026.</p>
        </header>

        <section>
          <h2>1. Responsável pelo tratamento</h2>
          <p>
            O responsável pelo tratamento dos dados pessoais associados a este site é o autor do Lusómetro, que o mantém a
            título pessoal e pode ser contactado através do endereço <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>.
          </p>
          <p>
            O responsável não recolhe diretamente dados de quem visita o site. Os registos técnicos e as estatísticas de visitas
            descritos nos pontos 3 e 4 são feitos pela Vercel Inc., a empresa que aloja o site, por conta do responsável e na
            qualidade de subcontratante.
          </p>
        </section>

        <section>
          <h2>2. Dados recolhidos</h2>
          <p>Ao visitar o site, são recolhidos apenas:</p>
          <ul>
            <li>os registos técnicos de cada pedido feito ao alojamento, que incluem o endereço IP (ponto 3);</li>
            <li>as estatísticas de visitas, sem cookies e sem associação ao endereço IP (ponto 4).</li>
          </ul>
          <p>
            O site não solicita dados pessoais. Não existem contas de utilizador, formulários, comentários, subscrições, envio
            de ficheiros nem qualquer outra funcionalidade que implique a introdução de dados por parte de quem o visita. Os
            valores escritos nos simuladores são calculados no próprio navegador; em alguns simuladores ficam também no endereço
            da página, para se poderem partilhar, e esse endereço só chega ao alojamento, como qualquer outro pedido (ponto 3),
            se a página for recarregada ou a ligação aberta. A localização (ponto 6) e as listas guardadas no navegador (ponto
            5) ficam no dispositivo de quem visita. O site não guarda dados de quem o visita em bases de dados nem em serviços de
            armazenamento.
          </p>
          <p>
            O site pode ser consultado por pessoas de qualquer idade: não pede dados a ninguém, incluindo a menores.
          </p>
          <p>
            Se alguém optar por escrever para o endereço de contacto, o nome, o endereço e o conteúdo da mensagem são usados
            apenas para responder, com fundamento no interesse legítimo do responsável, e apagados quando deixarem de ser
            necessários para esse fim. As mensagens ficam na caixa de correio desse endereço, um serviço Outlook.com da
            Microsoft, que as trata nos termos da sua{" "}
            <a href="https://privacy.microsoft.com/pt-pt/privacystatement" rel="noopener">declaração de privacidade</a>.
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
            de dispositivo. Para contar as visitas, não são usados cookies nem é guardada qualquer informação no dispositivo de
            quem visita.
          </p>
          <p>
            Para distinguir visitas sem identificar ninguém, a Vercel calcula um código a partir dos dados técnicos do pedido,
            que é apagado ao fim de 24 horas; as estatísticas não ficam associadas ao endereço IP. O responsável só tem acesso a
            números agregados (por exemplo, visitas por página ou por país), que não permitem identificar visitantes. O
            tratamento tem fundamento no interesse legítimo do responsável em conhecer a utilização do site, e a transferência
            de dados para os Estados Unidos segue o regime descrito no ponto 3.
          </p>
          <p>
            Quem não quiser ser contado pode opor-se a qualquer momento, sem que nada mude no site: as visitas não são
            enviadas para as estatísticas se o navegador transmitir o sinal Global Privacy Control ou se o pedir com o botão
            abaixo, que guarda essa escolha só neste navegador (ponto 5).
          </p>
          <OpcaoEstatisticas />
        </section>

        <section>
          <h2>5. Cookies e armazenamento local</h2>
          <p>
            O site não utiliza cookies. A escolha entre o modo claro e o modo escuro e, quando o utilizador as usa, as listas
            &ldquo;Os meus indicadores&rdquo; e &ldquo;Os meus concelhos&rdquo;, o lugar escolhido no mapa do tempo e, se for pedido, a indicação de que as
            visitas não devem ser contadas nas estatísticas (ponto 4) são guardadas no armazenamento local do navegador
            (localStorage); o navegador guarda também, só até ser fechado (sessionStorage), a indicação de que a
            animação de abertura já foi vista e, depois de uma atualização do site, a de que a página já foi recarregada
            para a mostrar. Esta informação fica apenas no dispositivo do utilizador, não é transmitida ao
            servidor, é estritamente necessária às funcionalidades pedidas e pode ser apagada a qualquer momento nas definições
            do navegador ou com o botão abaixo, que mantém apenas o pedido para não contar as visitas. Como nada do que é guardado
            serve para seguir quem visita, a lei não exige um aviso de consentimento de cookies.
          </p>
          <ApagarDados />
        </section>

        <section>
          <h2>6. Localização</h2>
          <p>
            Nas páginas dos combustíveis, dos hospitais do SNS, das Lojas e Espaços Cidadão e das áreas protegidas, o botão que
            mostra os locais mais próximos pede a localização ao navegador, que só a disponibiliza depois da autorização do
            utilizador. A localização é usada apenas no próprio navegador, para calcular as distâncias: não é enviada ao
            servidor nem a terceiros, e não é guardada.
          </p>
          <p>
            Na página da meteorologia, o botão da localização serve para escolher o concelho mais próximo. O cálculo é feito no
            navegador, e o pedido da previsão (ponto 7) leva as coordenadas do centro do concelho, não as do utilizador.
          </p>
          <p>
            Na página Em movimento, a localização, a partida e o destino são usados só no navegador, que descarrega os horários
            e calcula ele próprio o itinerário. Não são enviados ao servidor nem a terceiros, e não são guardados.
          </p>
        </section>

        <section>
          <h2>7. Fontes oficiais e serviços de terceiros</h2>
          <p>
            Os tipos de letra, os scripts, as imagens e os dados guardados são servidos a partir do próprio site. Para mostrar
            o valor mais recente de alguns indicadores, o navegador pergunta-{"\u2060"}o diretamente às bases de dados públicas do
            Eurostat (ec.europa.eu) e do Banco de Portugal (bpstat.bportugal.pt), que recebem, como qualquer site, o endereço
            IP e os dados técnicos desse pedido, nos termos das suas próprias políticas de privacidade; o pedido identifica
            apenas o indicador, sem qualquer dado sobre quem visita. Na página da meteorologia, o navegador pede também a previsão do
            lugar escolhido ao Open-Meteo (open-meteo.com), com a latitude e a longitude desse lugar, e as imagens do satélite à EUMETSAT
            (view.eumetsat.int). O lugar escolhido fica guardado só no navegador. Na página do espaço aéreo, quando se escolhe um avião, o navegador
            pede a fotografia ao servidor de imagens do Planespotters.net (t.plnspttrs.net), que recebe o endereço IP e os dados técnicos desse pedido. Na página dos navios
            acontece o mesmo com o Wikimedia Commons (upload.wikimedia.org), quando se escolhe um navio com fotografia. Os valores do INE são pedidos por uma função do próprio
            alojamento, pelo que o INE não recebe o endereço de quem visita.
          </p>
          <p>
            Além das estatísticas de visitas descritas no ponto 4, o site não utiliza ferramentas de publicidade nem de redes
            sociais. As ligações para as fontes oficiais, para a conta do Lusómetro no X e para a página de contribuições
            voluntárias conduzem a sites externos, que só são contactados quando o utilizador as segue e têm as suas próprias
            políticas de privacidade. Quando um gráfico do site é incorporado noutra página, quem visita essa página carrega o
            gráfico a partir do Lusómetro, com os mesmos registos técnicos do ponto 3.
          </p>
          <p>
            Os botões &ldquo;Partilhar&rdquo; criam as imagens no próprio navegador, sem enviar nada ao Lusómetro. A imagem e
            o texto só saem do dispositivo quando o utilizador escolhe descarregá-{"\u2060"}los, copiá-{"\u2060"}los ou enviá-{"\u2060"}los para
            outra aplicação, que os trata nos termos das suas próprias condições.
          </p>
        </section>

        <section>
          <h2>8. Dados pessoais publicados no site</h2>
          <p>
            Os dados estatísticos do site são recolhidos automaticamente das fontes oficiais indicadas em cada página e
            publicados tal como as fontes os divulgam. Não incluem dados de quem visita o site.
          </p>
          <p>
            Algumas páginas mostram o nome de titulares de cargos públicos e de candidatos a eleições (por exemplo, deputados,
            membros do Governo, Presidentes da República e presidentes de câmara), tal como constam das fontes oficiais, e, quando
            a reutilização é permitida, a fotografia oficial (da Assembleia da República, do Parlamento Europeu ou do Portal do
            Governo) ou com licença livre (da Wikimedia Commons), com a origem indicada em{" "}
            <Link href="/fontes#licencas">Licenças e reutilização</Link>. Este tratamento tem
            fundamento no interesse legítimo de informar sobre o exercício de cargos públicos e limita-se ao que as fontes
            oficiais já tornaram público. Nos contratos públicos, as pessoas singulares não são identificadas pelo nome.
          </p>
          <p>
            Quem constar destas páginas pode pedir a correção ou a remoção dos seus dados através do contacto indicado no ponto
            1.
          </p>
        </section>

        <section>
          <h2>9. Inteligência artificial</h2>
          <p>
            O Lusómetro foi desenvolvido com o auxílio de ferramentas de inteligência artificial, usadas na programação do site,
            na tradução para português dos nomes dos indicadores do Eurostat (que os publica em inglês, francês e alemão) e na
            redação dos textos que explicam os indicadores.
          </p>
          <p>
            Os números publicados não são produzidos por inteligência artificial: vêm das fontes oficiais. Quase todos são
            recolhidos automaticamente e mostrados tal como as fontes os publicam. Os que são passados de um documento à mão, e as
            contas feitas pelo site a partir dos valores oficiais (somas, médias e percentagens), estão indicados em{" "}
            <Link href="/fontes">Fontes e metodologia</Link>. O site não usa inteligência artificial durante as visitas, e
            nenhum dado de quem o visita é enviado a serviços de inteligência artificial. Em caso de dúvida sobre um texto ou um
            nome, prevalece a informação da fonte oficial, para a qual cada indicador tem ligação.
          </p>
        </section>

        <section>
          <h2>10. Direitos dos titulares</h2>
          <p>
            Nos termos do Regulamento Geral sobre a Proteção de Dados, os titulares têm direito de acesso, retificação,
            apagamento, limitação do tratamento e oposição, que podem exercer através do contacto indicado no ponto 1 (a
            oposição às estatísticas de visitas faz-{"\u2060"}se também diretamente no ponto 4). Têm
            igualmente o direito de apresentar reclamação à Comissão Nacional de Proteção de Dados (<a href="https://www.cnpd.pt" rel="noopener">www.cnpd.pt</a>).
          </p>
        </section>

        <section>
          <h2>11. Alterações</h2>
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
